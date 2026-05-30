import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Trash2, Filter, Tag, Percent, DollarSign } from 'lucide-react';
import { DataTable, Column, Modal, ConfirmDialog, StatusBadge } from '@/components/Common';
import { promotions, products } from '@/api';
import type { Promotion, Product } from '../../../shared/types';

const PromotionList: React.FC = () => {
  const [data, setData] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(false);
  const [productList, setProductList] = useState<Product[]>([]);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [typeFilter, setTypeFilter] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Promotion | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'discount' as 'discount' | 'fullcut',
    discountRate: '',
    fullAmount: '',
    cutAmount: '',
    startTime: '',
    endTime: '',
    status: 'draft' as 'draft' | 'active' | 'expired',
    productIds: [] as number[],
  });

  useEffect(() => {
    loadData();
    loadProducts();
  }, [page, pageSize, statusFilter, typeFilter]);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await promotions.getList({
        page,
        pageSize,
        status: statusFilter || undefined,
        type: typeFilter || undefined,
      });
      let list = res.list;
      if (keyword) {
        list = list.filter((item) =>
          item.name.toLowerCase().includes(keyword.toLowerCase())
        );
      }
      setData(list);
      setTotal(res.total);
    } catch (error) {
      console.error('加载活动列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async () => {
    try {
      const res = await products.getList({ pageSize: 1000 });
      setProductList(res.list);
    } catch (error) {
      console.error('加载商品列表失败:', error);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadData();
  };

  const handleAdd = () => {
    setEditingItem(null);
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    setFormData({
      name: '',
      type: 'discount',
      discountRate: '0.8',
      fullAmount: '',
      cutAmount: '',
      startTime: now.toISOString().slice(0, 16),
      endTime: nextWeek.toISOString().slice(0, 16),
      status: 'draft',
      productIds: [],
    });
    setModalOpen(true);
  };

  const handleEdit = (item: Promotion) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      type: item.type,
      discountRate: item.discountRate?.toString() || '',
      fullAmount: item.fullAmount?.toString() || '',
      cutAmount: item.cutAmount?.toString() || '',
      startTime: item.startTime.replace('T', ' ').slice(0, 16),
      endTime: item.endTime.replace('T', ' ').slice(0, 16),
      status: item.status,
      productIds: item.productIds || [],
    });
    setModalOpen(true);
  };

  const handleDelete = (id: number) => {
    setDeleteId(id);
    setConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (deleteId) {
      try {
        await promotions.remove(deleteId);
        loadData();
      } catch (error) {
        console.error('删除活动失败:', error);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const submitData: any = {
        name: formData.name,
        type: formData.type,
        startTime: formData.startTime.replace('T', ' '),
        endTime: formData.endTime.replace('T', ' '),
        status: formData.status,
        productIds: formData.productIds,
      };

      if (formData.type === 'discount') {
        submitData.discountRate = Number(formData.discountRate);
      } else {
        submitData.fullAmount = Number(formData.fullAmount);
        submitData.cutAmount = Number(formData.cutAmount);
      }

      if (editingItem) {
        await promotions.update(editingItem.id, submitData);
      } else {
        await promotions.create(submitData);
      }
      setModalOpen(false);
      loadData();
    } catch (error) {
      console.error('保存活动失败:', error);
    }
  };

  const handleProductToggle = (productId: number) => {
    setFormData((prev) => {
      const exists = prev.productIds.includes(productId);
      return {
        ...prev,
        productIds: exists
          ? prev.productIds.filter((id) => id !== productId)
          : [...prev.productIds, productId],
      };
    });
  };

  const handleSelectAllProducts = () => {
    if (formData.productIds.length === productList.length) {
      setFormData((prev) => ({ ...prev, productIds: [] }));
    } else {
      setFormData((prev) => ({
        ...prev,
        productIds: productList.map((p) => p.id),
      }));
    }
  };

  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'draft':
        return { status: 'pending' as const, text: '草稿' };
      case 'active':
        return { status: 'success' as const, text: '进行中' };
      case 'expired':
        return { status: 'error' as const, text: '已过期' };
      default:
        return { status: 'info' as const, text: status };
    }
  };

  const getTypeInfo = (type: string) => {
    switch (type) {
      case 'discount':
        return { text: '限时折扣', icon: <Percent className="w-4 h-4" /> };
      case 'fullcut':
        return { text: '满减', icon: <DollarSign className="w-4 h-4" /> };
      default:
        return { text: type, icon: <Tag className="w-4 h-4" /> };
    }
  };

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const columns: Column<Promotion>[] = [
    { key: 'name', title: '活动名称', dataIndex: 'name', width: 200 },
    {
      key: 'type',
      title: '活动类型',
      width: 120,
      align: 'center',
      render: (_, record) => {
        const typeInfo = getTypeInfo(record.type);
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">
            {typeInfo.icon}
            {typeInfo.text}
          </span>
        );
      },
    },
    {
      key: 'value',
      title: '折扣率/满减金额',
      width: 150,
      align: 'center',
      render: (_, record) => {
        if (record.type === 'discount') {
          return (
            <span className="text-orange-600 font-semibold">
              {(Number(record.discountRate) * 10).toFixed(1)}折
            </span>
          );
        }
        return (
          <span className="text-green-600 font-semibold">
            满¥{record.fullAmount}减¥{record.cutAmount}
          </span>
        );
      },
    },
    {
      key: 'time',
      title: '活动时间',
      width: 280,
      render: (_, record) => (
        <div className="text-sm text-gray-600">
          <div>开始：{formatDateTime(record.startTime)}</div>
          <div>结束：{formatDateTime(record.endTime)}</div>
        </div>
      ),
    },
    {
      key: 'status',
      title: '状态',
      width: 100,
      align: 'center',
      render: (_, record) => {
        const statusInfo = getStatusInfo(record.status);
        return (
          <StatusBadge status={statusInfo.status} text={statusInfo.text} />
        );
      },
    },
    {
      key: 'products',
      title: '适用商品',
      width: 120,
      align: 'center',
      render: (_, record) => {
        const count = record.productIds?.length || 0;
        return count === 0 ? (
          <span className="text-gray-400">全部商品</span>
        ) : (
          <span className="text-gray-600">{count} 件商品</span>
        );
      },
    },
    {
      key: 'action',
      title: '操作',
      width: 120,
      align: 'center',
      render: (_, record) => (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => handleEdit(record)}
            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="编辑"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete(record.id)}
            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="删除"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">营销活动管理</h1>
        <div className="flex flex-wrap items-center gap-4">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="搜索活动名称"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
              />
            </div>
          </form>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={statusFilter || ''}
              onChange={(e) => {
                setStatusFilter(e.target.value || undefined);
                setPage(1);
              }}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">全部状态</option>
              <option value="draft">草稿</option>
              <option value="active">进行中</option>
              <option value="expired">已过期</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-gray-400" />
            <select
              value={typeFilter || ''}
              onChange={(e) => {
                setTypeFilter(e.target.value || undefined);
                setPage(1);
              }}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">全部类型</option>
              <option value="discount">限时折扣</option>
              <option value="fullcut">满减</option>
            </select>
          </div>
          <button
            onClick={handleAdd}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            新增活动
          </button>
        </div>
      </div>

      <DataTable<Promotion>
        columns={columns}
        data={data}
        loading={loading}
        rowKey="id"
        pagination={{
          current: page,
          pageSize,
          total,
          onChange: (p, ps) => {
            setPage(p);
            setPageSize(ps);
          },
        }}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? '编辑活动' : '新增活动'}
        width={900}
        footer={
          <>
            <button
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              取消
            </button>
            <button
              onClick={handleSubmit}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              保存
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                活动名称 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="请输入活动名称"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                活动类型 <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="type"
                    value="discount"
                    checked={formData.type === 'discount'}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        type: e.target.value as 'discount',
                      })
                    }
                    className="w-4 h-4 text-green-600 focus:ring-green-500"
                  />
                  <span className="text-sm">限时折扣</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="type"
                    value="fullcut"
                    checked={formData.type === 'fullcut'}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        type: e.target.value as 'fullcut',
                      })
                    }
                    className="w-4 h-4 text-green-600 focus:ring-green-500"
                  />
                  <span className="text-sm">满减</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                状态 <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.status}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    status: e.target.value as 'draft' | 'active' | 'expired',
                  })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                <option value="draft">草稿</option>
                <option value="active">进行中</option>
                <option value="expired">已过期</option>
              </select>
            </div>

            {formData.type === 'discount' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  折扣率 <span className="text-red-500">*</span>
                  <span className="text-gray-400 ml-1">(0-1，如0.8表示8折)</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="0.99"
                  required
                  value={formData.discountRate}
                  onChange={(e) =>
                    setFormData({ ...formData, discountRate: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  placeholder="请输入折扣率，如0.8"
                />
                {formData.discountRate && (
                  <p className="mt-1 text-sm text-orange-600">
                    相当于 {(Number(formData.discountRate) * 10).toFixed(1)} 折
                  </p>
                )}
              </div>
            )}

            {formData.type === 'fullcut' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    满额金额 <span className="text-red-500">*</span>
                    <span className="text-gray-400 ml-1">(元)</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formData.fullAmount}
                    onChange={(e) =>
                      setFormData({ ...formData, fullAmount: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                    placeholder="请输入满额金额"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    减额金额 <span className="text-red-500">*</span>
                    <span className="text-gray-400 ml-1">(元)</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formData.cutAmount}
                    onChange={(e) =>
                      setFormData({ ...formData, cutAmount: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                    placeholder="请输入减额金额"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                开始时间 <span className="text-red-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={formData.startTime}
                onChange={(e) =>
                  setFormData({ ...formData, startTime: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                结束时间 <span className="text-red-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={formData.endTime}
                onChange={(e) =>
                  setFormData({ ...formData, endTime: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">
                适用商品
                <span className="text-gray-400 ml-1">
                  (不选则表示全部商品适用)
                </span>
              </label>
              <button
                type="button"
                onClick={handleSelectAllProducts}
                className="text-sm text-green-600 hover:text-green-700"
              >
                {formData.productIds.length === productList.length
                  ? '取消全选'
                  : '全选'}
              </button>
            </div>
            <div className="border border-gray-200 rounded-lg p-3 max-h-60 overflow-y-auto">
              {productList.length === 0 ? (
                <p className="text-gray-400 text-center py-4">暂无商品</p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {productList.map((product) => (
                    <label
                      key={product.id}
                      className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={formData.productIds.includes(product.id)}
                        onChange={() => handleProductToggle(product.id)}
                        className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-700 truncate">
                          {product.name}
                        </p>
                        <p className="text-xs text-gray-400">
                          ¥{product.price.toFixed(2)}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <p className="mt-1 text-sm text-gray-500">
              已选择 {formData.productIds.length} / {productList.length} 件商品
            </p>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={confirmDelete}
        title="确认删除"
        message="确定要删除这个营销活动吗？此操作不可恢复。"
        type="danger"
        confirmText="删除"
      />
    </div>
  );
};

export default PromotionList;
