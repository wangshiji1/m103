import { useState, useEffect, useRef } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  User,
  Tag,
  CreditCard,
  Smartphone,
  Banknote,
  Wallet,
  X,
  Check,
  Receipt,
  RotateCcw,
  ChevronDown,
  Zap,
} from 'lucide-react';
import { useCartStore } from '@/store/cartStore';
import { useUserStore } from '@/store/userStore';
import { products, categories, members, coupons, orders, promotions } from '@/api';
import type { Category, Product, Member, Coupon, ActivityDiscount } from '../../shared/types';
import { cn } from '@/lib/utils';

type PayMethod = 'cash' | 'wechat' | 'alipay' | 'card';

const payMethodConfig: { key: PayMethod; label: string; icon: typeof Banknote }[] = [
  { key: 'cash', label: '现金', icon: Banknote },
  { key: 'wechat', label: '微信', icon: Smartphone },
  { key: 'alipay', label: '支付宝', icon: CreditCard },
  { key: 'card', label: '会员卡', icon: Wallet },
];

export default function Cashier() {
  const { user } = useUserStore();
  const {
    items,
    member,
    selectedCoupon,
    addItem,
    updateItemQuantity,
    updateItemWeight,
    removeItem,
    clearCart,
    setMember,
    setSelectedCoupon,
    getTotalAmount,
    getDiscountAmount,
    getPayAmount,
  } = useCartStore();

  const [categoryList, setCategoryList] = useState<Category[]>([]);
  const [productList, setProductList] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [memberInput, setMemberInput] = useState('');
  const [payMethod, setPayMethod] = useState<PayMethod>('wechat');
  const [cashReceived, setCashReceived] = useState('');
  const [memberCoupons, setMemberCoupons] = useState<Coupon[]>([]);
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastOrder, setLastOrder] = useState<{
    orderId: number;
    orderNo: string;
    activityDiscount?: ActivityDiscount;
    activityDiscountAmount?: number;
    upgradeResult?: {
      upgraded: boolean;
      oldLevel: number;
      newLevel: number;
      upgradeType: string;
    };
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [activityDiscount, setActivityDiscount] = useState<{
    bestPromotion: ActivityDiscount | null;
    discountAmount: number;
    itemDiscounts: number[];
  } | null>(null);
  const [calculatingDiscount, setCalculatingDiscount] = useState(false);

  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const memberInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadCategories();
    loadProducts();
    loadCoupons();
  }, []);

  useEffect(() => {
    if (barcodeInputRef.current) {
      barcodeInputRef.current.focus();
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F9') {
        e.preventDefault();
        handleCheckout();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClearCart();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [items, payMethod, cashReceived, member, selectedCoupon, activityDiscount]);

  useEffect(() => {
    const calculateActivityDiscount = async () => {
      if (items.length === 0) {
        setActivityDiscount(null);
        return;
      }

      setCalculatingDiscount(true);
      try {
        const totalAmount = getTotalAmount();
        const data = await promotions.calculate({
          items: items.map((item) => ({
            productId: item.productId,
            price: item.price,
            quantity: item.quantity,
            subtotal: item.subtotal,
          })),
          totalAmount,
        });
        setActivityDiscount(data);
      } catch (error) {
        console.error('计算活动优惠失败:', error);
        setActivityDiscount(null);
      } finally {
        setCalculatingDiscount(false);
      }
    };

    const timer = setTimeout(calculateActivityDiscount, 300);
    return () => clearTimeout(timer);
  }, [items]);

  const loadCategories = async () => {
    try {
      const data = await categories.getList();
      setCategoryList(data);
    } catch (error) {
      console.error('加载分类失败:', error);
    }
  };

  const loadProducts = async (categoryId?: number, keyword?: string) => {
    try {
      const data = await products.getList({
        page: 1,
        pageSize: 100,
        categoryId,
        keyword,
      });
      setProductList(data.list);
    } catch (error) {
      console.error('加载商品失败:', error);
    }
  };

  const loadCoupons = async () => {
    try {
      const data = await coupons.getList();
      setMemberCoupons(data);
    } catch (error) {
      console.error('加载优惠券失败:', error);
    }
  };

  const handleCategoryClick = (categoryId: number | null) => {
    setSelectedCategory(categoryId);
    setSearchKeyword('');
    loadProducts(categoryId ?? undefined);
  };

  const handleSearch = () => {
    loadProducts(selectedCategory ?? undefined, searchKeyword);
  };

  const handleAddProduct = (product: Product) => {
    if (product.isWeighed) {
      const weight = prompt(`请输入 ${product.name} 的重量(kg):`, '1');
      if (weight && !isNaN(parseFloat(weight)) && parseFloat(weight) > 0) {
        addItem(product, 1, parseFloat(weight));
      }
    } else {
      addItem(product);
    }
  };

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;

    try {
      const product = await products.getByBarcode(barcodeInput);
      if (product) {
        handleAddProduct(product);
      }
    } catch (error) {
      console.error('商品不存在:', error);
    }

    setBarcodeInput('');
    barcodeInputRef.current?.focus();
  };

  const handleMemberSearch = async () => {
    if (!memberInput.trim()) {
      setMember(null);
      return;
    }

    try {
      const data = await members.getByPhone(memberInput);
      setMember(data);
      if (data) {
        const memberCouponsData = await members.getCoupons(data.id);
        const availableCoupons = memberCouponsData
          .filter((mc) => mc.status === 'unused' && mc.coupon)
          .map((mc) => mc.coupon!);
        setMemberCoupons(availableCoupons);
      }
    } catch (error) {
      console.error('会员不存在:', error);
      setMember(null);
    }
  };

  const handleCheckout = async () => {
    if (items.length === 0) {
      alert('购物车为空');
      return;
    }

    const payAmount = getFinalPayAmount();
    if (payMethod === 'cash') {
      const received = parseFloat(cashReceived);
      if (isNaN(received) || received < payAmount) {
        alert('收款金额不足');
        return;
      }
    }

    setLoading(true);
    try {
      const totalAmount = getTotalAmount();
      const discountAmount = getTotalDiscount();
      const payAmount = getFinalPayAmount();

      const order = await orders.create({
        type: 'offline',
        memberId: member?.id,
        memberCouponId: selectedCoupon?.id,
        payMethod,
        items: items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          price: item.price,
          quantity: item.quantity,
          weight: item.weight,
          subtotal: item.subtotal,
        })),
        totalAmount,
        discountAmount,
        payAmount,
      });

      setLastOrder(order);
      setShowSuccess(true);
      clearCart();
      setCashReceived('');
      setMemberInput('');
      setMember(null);
      setSelectedCoupon(null);
      setActivityDiscount(null);

      setTimeout(() => {
        setShowSuccess(false);
        setLastOrder(null);
      }, 3000);
    } catch (error) {
      console.error('结算失败:', error);
      alert('结算失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleClearCart = () => {
    if (items.length === 0) return;
    if (confirm('确定要清空购物车吗？')) {
      clearCart();
      setCashReceived('');
    }
  };

  const handleQuantityChange = (productId: number, delta: number) => {
    const item = items.find((i) => i.productId === productId);
    if (item) {
      updateItemQuantity(productId, item.quantity + delta);
    }
  };

  const handleWeightChange = (productId: number, weight: string) => {
    const w = parseFloat(weight);
    if (!isNaN(w) && w >= 0) {
      updateItemWeight(productId, w);
    }
  };

  const getCouponDiscount = () => {
    const totalAmount = getTotalAmount();
    if (selectedCoupon && totalAmount >= selectedCoupon.minAmount) {
      if (selectedCoupon.type === 'fixed') {
        return selectedCoupon.value;
      } else if (selectedCoupon.type === 'discount') {
        return Number((totalAmount * (1 - selectedCoupon.value / 100)).toFixed(2));
      }
    }
    return 0;
  };

  const getActivityDiscountAmount = () => {
    return activityDiscount?.discountAmount || 0;
  };

  const getMemberDiscount = () => {
    if (member) {
      const totalAmount = getTotalAmount();
      const levelDiscount = member.level * 0.01;
      return Number((totalAmount * levelDiscount).toFixed(2));
    }
    return 0;
  };

  const getTotalDiscount = () => {
    const couponDiscount = getCouponDiscount();
    const activityDiscountAmount = getActivityDiscountAmount();
    const memberDiscount = getMemberDiscount();
    const totalAmount = getTotalAmount();
    const totalDiscount = couponDiscount + activityDiscountAmount + memberDiscount;
    return Math.min(totalDiscount, totalAmount);
  };

  const getFinalPayAmount = () => {
    const totalAmount = getTotalAmount();
    const totalDiscount = getTotalDiscount();
    return Number(Math.max(0, totalAmount - totalDiscount).toFixed(2));
  };

  const changeAmount = getFinalPayAmount() > 0 && payMethod === 'cash' && parseFloat(cashReceived) >= getFinalPayAmount()
    ? (parseFloat(cashReceived) - getFinalPayAmount()).toFixed(2)
    : '0.00';

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-gray-800">收银台</h1>
          <span className="text-sm text-gray-500">
            收银员：{user?.name || '未登录'}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500">
            {new Date().toLocaleDateString('zh-CN', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              weekday: 'long',
            })}
          </span>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
          <div className="p-4 border-b border-gray-100">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="搜索商品..."
                className="input-field pl-10 pr-4"
              />
            </div>
          </div>

          <div className="p-3 border-b border-gray-100">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleCategoryClick(null)}
                className={cn(
                  'px-3 py-1.5 rounded-full text-sm font-medium transition-colors',
                  selectedCategory === null
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                )}
              >
                全部
              </button>
              {categoryList.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => handleCategoryClick(cat.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-sm font-medium transition-colors',
                    selectedCategory === cat.id
                      ? 'bg-primary-500 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  )}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-3 gap-2">
              {productList.map((product) => (
                <button
                  key={product.id}
                  onClick={() => handleAddProduct(product)}
                  className="card-hover p-3 text-center hover:border-primary-300 transition-all"
                >
                  <div className="w-full aspect-square bg-gray-100 rounded-lg mb-2 flex items-center justify-center">
                    <span className="text-2xl">{product.isWeighed ? '⚖️' : '🛒'}</span>
                  </div>
                  <p className="text-sm font-medium text-gray-800 truncate">{product.name}</p>
                  <p className="text-sm font-bold text-primary-600">
                    ¥{product.price.toFixed(2)}
                    <span className="text-xs text-gray-400 font-normal">/{product.unit}</span>
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col bg-gray-50">
          <div className="p-4 bg-white border-b border-gray-200">
            <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
              <input
                ref={barcodeInputRef}
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder="扫描条码或输入商品编码..."
                className="input-field flex-1"
                autoComplete="off"
              />
              <button type="submit" className="btn-primary">
                添加
              </button>
            </form>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400">
                <Receipt className="w-16 h-16 mb-4" />
                <p className="text-lg">购物车为空</p>
                <p className="text-sm">请扫描商品条码或点击左侧商品添加</p>
              </div>
            ) : (
              <div className="space-y-2">
                {items.map((item) => (
                  <div
                    key={item.productId}
                    className="card p-4 flex items-center gap-4"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-800">{item.productName}</span>
                        {item.isWeighed && (
                          <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded">
                            称重
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        单价: ¥{item.price.toFixed(2)}
                      </div>
                    </div>

                    {item.isWeighed ? (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-500">重量:</span>
                        <input
                          type="number"
                          value={item.weight || ''}
                          onChange={(e) => handleWeightChange(item.productId, e.target.value)}
                          className="w-20 input-field text-center"
                          step="0.01"
                          min="0"
                        />
                        <span className="text-sm text-gray-500">kg</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleQuantityChange(item.productId, -1)}
                          className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-12 text-center font-medium">{item.quantity}</span>
                        <button
                          onClick={() => handleQuantityChange(item.productId, 1)}
                          className="w-8 h-8 rounded-full bg-primary-100 hover:bg-primary-200 text-primary-600 flex items-center justify-center"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <div className="w-24 text-right">
                      <div className="font-bold text-primary-600 text-lg">
                        ¥{item.subtotal.toFixed(2)}
                      </div>
                    </div>

                    <button
                      onClick={() => removeItem(item.productId)}
                      className="w-8 h-8 rounded-full hover:bg-red-50 text-gray-400 hover:text-red-500 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="w-96 bg-white border-l border-gray-200 flex flex-col">
          <div className="p-4 border-b border-gray-100">
            <label className="block text-sm font-medium text-gray-700 mb-2">会员信息</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  ref={memberInputRef}
                  type="text"
                  value={memberInput}
                  onChange={(e) => setMemberInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleMemberSearch()}
                  placeholder="手机号/会员卡号"
                  className="input-field pl-10"
                />
              </div>
              <button onClick={handleMemberSearch} className="btn-secondary">
                查询
              </button>
            </div>

            {member && (
              <div className="mt-3 p-3 bg-primary-50 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-800">{member.name}</p>
                    <p className="text-sm text-gray-500">{member.phone}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-primary-600">
                      等级: Lv.{member.level}
                    </p>
                    <p className="text-sm text-gray-500">
                      积分: {member.points}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="p-4 border-b border-gray-100">
            <label className="block text-sm font-medium text-gray-700 mb-2">优惠券</label>
            <div className="relative">
              <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <select
                value={selectedCoupon?.id || ''}
                onChange={(e) => {
                  const coupon = memberCoupons.find((c) => c.id === Number(e.target.value));
                  setSelectedCoupon(coupon || null);
                }}
                className="input-field pl-10 appearance-none"
              >
                <option value="">不使用优惠券</option>
                {memberCoupons.map((coupon) => (
                  <option key={coupon.id} value={coupon.id}>
                    {coupon.name} - {coupon.type === 'fixed' ? `减¥${coupon.value}` : `${coupon.value}折`}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
            </div>

            {selectedCoupon && (
              <div className="mt-3 p-3 bg-secondary-50 rounded-lg">
                <p className="font-medium text-secondary-700">{selectedCoupon.name}</p>
                <p className="text-sm text-gray-600">
                  {selectedCoupon.type === 'fixed'
                    ? `满¥${selectedCoupon.minAmount}减¥${selectedCoupon.value}`
                    : `满¥${selectedCoupon.minAmount}享${selectedCoupon.value}折`}
                </p>
              </div>
            )}
          </div>

          <div className="p-4 border-b border-gray-100 flex-1">
            {activityDiscount?.bestPromotion && (
              <div className="mb-4 p-3 bg-gradient-to-r from-orange-50 to-orange-100 border border-orange-200 rounded-lg">
                <div className="flex items-center gap-2 text-orange-700 font-medium mb-1">
                  <Zap className="w-4 h-4" />
                  <span>{activityDiscount.bestPromotion.promotionName}</span>
                </div>
                <p className="text-sm text-orange-600">
                  {activityDiscount.bestPromotion.promotionType === 'discount'
                    ? `限时折扣: 已优惠 ¥${activityDiscount.discountAmount.toFixed(2)}`
                    : `满减活动: 已优惠 ¥${activityDiscount.discountAmount.toFixed(2)}`}
                </p>
              </div>
            )}
            {calculatingDiscount && items.length > 0 && (
              <div className="mb-4 p-3 bg-gray-50 rounded-lg text-center text-sm text-gray-500">
                正在计算活动优惠...
              </div>
            )}

            <div className="space-y-3 text-cashier-lg">
              <div className="flex justify-between">
                <span className="text-gray-600">商品合计</span>
                <span className="font-medium">¥{getTotalAmount().toFixed(2)}</span>
              </div>
              {getActivityDiscountAmount() > 0 && (
                <div className="flex justify-between text-orange-500">
                  <span>活动优惠</span>
                  <span>-¥{getActivityDiscountAmount().toFixed(2)}</span>
                </div>
              )}
              {getCouponDiscount() > 0 && (
                <div className="flex justify-between text-secondary-500">
                  <span>优惠券抵扣</span>
                  <span>-¥{getCouponDiscount().toFixed(2)}</span>
                </div>
              )}
              {getMemberDiscount() > 0 && (
                <div className="flex justify-between text-primary-500">
                  <span>会员折扣</span>
                  <span>-¥{getMemberDiscount().toFixed(2)}</span>
                </div>
              )}
              {getTotalDiscount() > 0 && (
                <div className="flex justify-between text-red-500 font-medium">
                  <span>优惠合计</span>
                  <span>-¥{getTotalDiscount().toFixed(2)}</span>
                </div>
              )}
              <div className="border-t border-gray-200 pt-3">
                <div className="flex justify-between items-baseline">
                  <span className="text-gray-700 font-medium">应付金额</span>
                  <span className="text-cashier-3xl font-bold text-primary-600">
                    ¥{getFinalPayAmount().toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">支付方式</label>
              <div className="grid grid-cols-4 gap-2">
                {payMethodConfig.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    onClick={() => setPayMethod(key)}
                    className={cn(
                      'p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1',
                      payMethod === key
                        ? 'border-primary-500 bg-primary-50 text-primary-600'
                        : 'border-gray-200 hover:border-gray-300 text-gray-600'
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-xs font-medium">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {payMethod === 'cash' && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">收款金额</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-cashier-xl">¥</span>
                  <input
                    type="number"
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                    placeholder="0.00"
                    className="input-field pl-8 text-cashier-xl font-bold"
                    step="0.01"
                  />
                </div>
                {parseFloat(cashReceived) >= getFinalPayAmount() && getFinalPayAmount() > 0 && (
                  <div className="mt-3 p-3 bg-green-50 rounded-lg">
                    <p className="text-green-700 font-medium flex items-center gap-2">
                      <span>找零:</span>
                      <span className="text-cashier-xl font-bold">¥{changeAmount}</span>
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="p-4 border-t border-gray-100 space-y-3">
            <button
              onClick={handleCheckout}
              disabled={loading || items.length === 0}
              className={cn(
                'w-full py-4 rounded-xl text-white font-bold text-cashier-xl transition-all',
                'bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700',
                (loading || items.length === 0) && 'opacity-50 cursor-not-allowed'
              )}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  结算中...
                </span>
              ) : (
                `结算 ¥${getFinalPayAmount().toFixed(2)} (F9)`
              )}
            </button>

            <button
              onClick={handleClearCart}
              disabled={items.length === 0}
              className={cn(
                'w-full py-3 rounded-xl font-medium transition-all flex items-center justify-center gap-2',
                'bg-gray-100 text-gray-600 hover:bg-gray-200',
                items.length === 0 && 'opacity-50 cursor-not-allowed'
              )}
            >
              <RotateCcw className="w-4 h-4" />
              清空购物车 (ESC)
            </button>

            <div className="text-center text-xs text-gray-400">
              <p>快捷键: F9 结算 | ESC 清空</p>
            </div>
          </div>
        </div>
      </div>

      {showSuccess && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 fade-in">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4 scale-in">
            <div className="text-center">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="w-10 h-10 text-green-500" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">结算成功</h2>
              <p className="text-gray-500 mb-4">订单号: {lastOrder?.orderNo}</p>
              <p className="text-cashier-3xl font-bold text-primary-600 mb-6">
                ¥{getFinalPayAmount().toFixed(2)}
              </p>

              {lastOrder?.activityDiscount && (
                <div className="bg-orange-50 rounded-xl p-4 text-left text-sm mb-4">
                  <p className="font-medium text-orange-700 mb-1">
                    🎉 享受活动优惠
                  </p>
                  <p className="text-orange-600">
                    {lastOrder.activityDiscount.promotionName} - 已优惠 ¥{lastOrder.activityDiscountAmount?.toFixed(2)}
                  </p>
                </div>
              )}

              {lastOrder?.upgradeResult?.upgraded && (
                <div className="bg-primary-50 rounded-xl p-4 text-left text-sm mb-4">
                  <p className="font-medium text-primary-700 mb-1">
                    🎊 会员等级{lastOrder.upgradeResult.upgradeType === 'upgrade' ? '升级' : '调整'}
                  </p>
                  <p className="text-primary-600">
                    Lv.{lastOrder.upgradeResult.oldLevel} → Lv.{lastOrder.upgradeResult.newLevel}
                  </p>
                </div>
              )}

              <button
                onClick={() => setShowSuccess(false)}
                className="btn-primary w-full py-3"
              >
                完成
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
