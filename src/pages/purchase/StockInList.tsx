import { useState, useEffect } from 'react';
import { Package, Search, CheckCircle, FileText, Barcode } from 'lucide-react';
import { DataTable, Modal, ConfirmDialog, StatusBadge, Loading } from '@/components/Common';
import type { Column } from '@/components/Common';
import * as api from '@/api';
import type { PurchaseOrder } from '../../../shared/types';

export default function StockInList() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [receiveVisible, setReceiveVisible] = useState(false);
  const [receiveItems, setReceiveItems] = useState<{ id: number; productId: number; quantity: number; productionDate: string; expiryDate: string }[]>([]);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.purchase.getList({ status: 'approved', page: pagination.current, pageSize: pagination.pageSize });
      const filteredList = res.list.filter((o: PurchaseOrder) => o.status === 'approved' || o.status === 'received');
      setOrders(filteredList);
      setPagination(prev => ({ ...prev, total: res.total }));
    } catch (error) {
      console.error('加载入库单失败', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredOrders = orders.filter(o =>
    o.orderNo.includes(keyword) || o.supplierName?.includes(keyword)
  );

  const handleViewDetail = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setDetailVisible(true);
  };

  const handleReceive = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setReceiveItems(order.items.map(item => ({
      id: item.id,
      productId: item.productId,
      quantity: item.quantity - item.receivedQty,
      productionDate: new Date().toISOString().split('T')[0],
      expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    })));
    setReceiveVisible(true);
  };

  const handleConfirmReceive = async () => {
    if (!selectedOrder) return;
    setConfirmLoading(true);
    try {
      const batchNo = `BATCH${Date.now()}`;
      const items = receiveItems.map(item => ({
        id: item.id,
        productId: item.productId,
        receivedQty: item.quantity,
      }));
      await api.purchase.receive(selectedOrder.id, {
        items,
        batchNo,
        productionDate: receiveItems[0]?.productionDate || new Date().toISOString().split('T')[0],
        expiryDate: receiveItems[0]?.expiryDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      });
      setReceiveVisible(false);
      setConfirmVisible(false);
      loadData();
    } catch (error) {
      console.error('入库失败', error);
    } finally {
      setConfirmLoading(false);
    }
  };

  const columns: Column<PurchaseOrder>[] = [
    {
      key: 'orderNo',
      title: '采购单号',
      render: (row) => <span className="font-mono text-sm">{row.orderNo}</span>,
    },
    {
      key: 'supplierName',
      title: '供应商',
    },
    {
      key: 'totalAmount',
      title: '总金额',
      render: (row) => <span className="font-semibold text-green-600">¥{row.totalAmount?.toFixed(2)}</span>,
    },
    {
      key: 'itemCount',
      title: '商品种类',
      render: (row) => `${row.items.length}种`,
    },
    {
      key: 'receivedStatus',
      title: '入库进度',
      render: (row) => {
        const total = row.items.reduce((sum, item) => sum + item.quantity, 0);
        const received = row.items.reduce((sum, item) => sum + item.receivedQty, 0);
        const percent = Math.round((received / total) * 100);
        return (
          <div className="flex items-center gap-2">
            <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-green-500 transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
            <span className="text-sm text-gray-600">{received}/{total} ({percent}%)</span>
          </div>
        );
      },
    },
    {
      key: 'status',
      title: '状态',
      render: (row) => (
        <StatusBadge 
          status={row.status === 'approved' ? 'pending' : 'success'} 
          text={row.status === 'approved' ? '待入库' : '部分入库'}
        />
      ),
    },
    {
      key: 'operatorName',
      title: '采购员',
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (row) => new Date(row.createdAt).toLocaleString('zh-CN'),
    },
    {
      key: 'action',
      title: '操作',
      render: (row) => (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleViewDetail(row)}
            className="px-3 py-1 text-sm text-blue-600 hover:bg-blue-50 rounded transition-colors"
          >
            详情
          </button>
          {row.status === 'approved' && (
            <button
              type="button"
              onClick={() => handleReceive(row)}
              className="px-3 py-1 text-sm text-white bg-green-500 hover:bg-green-600 rounded transition-colors"
            >
              入库
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg p-6 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Package className="w-6 h-6 text-green-600" />
            <h2 className="text-xl font-semibold">入库验收</h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="搜索采购单号、供应商"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none w-72"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <Loading />
        ) : (
          <DataTable
            columns={columns}
            data={filteredOrders}
            rowKey="id"
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: pagination.total,
              onChange: (page, pageSize) => {
                setPagination(prev => ({ ...prev, current: page, pageSize }));
              },
            }}
          />
        )}
      </div>

      {detailVisible && selectedOrder && (
        <Modal
          title="采购单详情"
          width={800}
          open={detailVisible}
          onClose={() => setDetailVisible(false)}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-500">采购单号：</span>
                <span className="font-mono">{selectedOrder.orderNo}</span>
              </div>
              <div>
                <span className="text-gray-500">供应商：</span>
                <span>{selectedOrder.supplierName}</span>
              </div>
              <div>
                <span className="text-gray-500">采购员：</span>
                <span>{selectedOrder.operatorName}</span>
              </div>
              <div>
                <span className="text-gray-500">创建时间：</span>
                <span>{new Date(selectedOrder.createdAt).toLocaleString('zh-CN')}</span>
              </div>
            </div>
            <div className="border-t pt-4">
              <h4 className="font-medium mb-3">商品明细</h4>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500 border-b">
                    <th className="pb-2">商品名称</th>
                    <th className="pb-2">单价</th>
                    <th className="pb-2">采购数量</th>
                    <th className="pb-2">已入库</th>
                    <th className="pb-2">小计</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((item) => (
                    <tr key={item.id} className="border-b last:border-0">
                      <td className="py-3">{item.productName}</td>
                      <td className="py-3">¥{item.price.toFixed(2)}</td>
                      <td className="py-3">{item.quantity}</td>
                      <td className="py-3">{item.receivedQty}</td>
                      <td className="py-3">¥{(item.price * item.quantity).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-semibold">
                    <td colSpan={4} className="pt-3 text-right">合计：</td>
                    <td className="pt-3 text-green-600">¥{selectedOrder.totalAmount?.toFixed(2)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </Modal>
      )}

      {receiveVisible && selectedOrder && (
        <Modal
          title="入库验收"
          width={900}
          open={receiveVisible}
          onClose={() => setReceiveVisible(false)}
          footer={
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReceiveVisible(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => setConfirmVisible(true)}
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4" />
                确认入库
              </button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
              <FileText className="w-8 h-8 text-green-600" />
              <div>
                <div className="font-medium">{selectedOrder.orderNo}</div>
                <div className="text-sm text-gray-500">供应商：{selectedOrder.supplierName}</div>
              </div>
            </div>
            <div>
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <Barcode className="w-4 h-4" />
                扫码验收商品
              </h4>
              <div className="space-y-3">
                {receiveItems.map((item, index) => {
                  const orderItem = selectedOrder.items.find(i => i.id === item.id);
                  return (
                    <div key={item.id} className="grid grid-cols-5 gap-4 p-4 border rounded-lg items-center">
                      <div className="col-span-1">
                        <div className="font-medium">{orderItem?.productName}</div>
                        <div className="text-sm text-gray-500">待入库：{orderItem ? orderItem.quantity - orderItem.receivedQty : 0}</div>
                      </div>
                      <div>
                        <label className="text-sm text-gray-500 block mb-1">入库数量</label>
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => {
                            const newItems = [...receiveItems];
                            newItems[index].quantity = Number(e.target.value);
                            setReceiveItems(newItems);
                          }}
                          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-500 block mb-1">生产日期</label>
                        <input
                          type="date"
                          value={item.productionDate}
                          onChange={(e) => {
                            const newItems = [...receiveItems];
                            newItems[index].productionDate = e.target.value;
                            setReceiveItems(newItems);
                          }}
                          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-500 block mb-1">到期日期</label>
                        <input
                          type="date"
                          value={item.expiryDate}
                          onChange={(e) => {
                            const newItems = [...receiveItems];
                            newItems[index].expiryDate = e.target.value;
                            setReceiveItems(newItems);
                          }}
                          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                        />
                      </div>
                      <div className="text-right">
                        <div className="text-sm text-gray-500">小计</div>
                        <div className="font-semibold text-green-600">
                          ¥{((orderItem?.price || 0) * item.quantity).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {confirmVisible && (
        <ConfirmDialog
          title="确认入库"
          message="确认以上商品入库？入库后库存将增加，并生成库存流水记录。"
          open={confirmVisible}
          confirmLoading={confirmLoading}
          onConfirm={handleConfirmReceive}
          onCancel={() => setConfirmVisible(false)}
        />
      )}
    </div>
  );
}
