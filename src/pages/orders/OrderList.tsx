import React, { useState, useEffect } from 'react';
import { Search, Filter, Eye, Calendar } from 'lucide-react';
import { DataTable, Column, Modal } from '@/components/Common';
import { orders } from '@/api';
import type { Order } from '../../../shared/types';

const statusMap: Record<string, { label: string; color: string }> = {
  pending: { label: '待支付', color: 'bg-amber-100 text-amber-700' },
  paid: { label: '已支付', color: 'bg-blue-100 text-blue-700' },
  shipped: { label: '已发货', color: 'bg-purple-100 text-purple-700' },
  completed: { label: '已完成', color: 'bg-green-100 text-green-700' },
  refunded: { label: '已退款', color: 'bg-red-100 text-red-700' },
};

const typeMap: Record<string, { label: string; color: string }> = {
  online: { label: '线上', color: 'bg-indigo-100 text-indigo-700' },
  offline: { label: '线下', color: 'bg-emerald-100 text-emerald-700' },
};

const OrderList: React.FC = () => {
  const [data, setData] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [detailOpen, setDetailOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<Order | null>(null);

  useEffect(() => {
    loadData();
  }, [page, pageSize, type, status, startDate, endDate]);

  const loadData = async () => {
    setLoading(true);
    try {
      let res = await orders.getList({
        page,
        pageSize,
        status: status || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      if (type) {
        res.list = res.list.filter((o) => o.type === type);
      }
      setData(res.list);
      setTotal(res.total);
    } catch (error) {
      console.error('加载订单列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleView = async (item: Order) => {
    try {
      const detail = await orders.getById(item.id);
      setViewingItem(detail);
      setDetailOpen(true);
    } catch (error) {
      console.error('获取订单详情失败:', error);
    }
  };

  const columns: Column<Order>[] = [
    { key: 'orderNo', title: '订单号', dataIndex: 'orderNo' },
    {
      key: 'type',
      title: '类型',
      align: 'center',
      render: (r) => {
        const t = typeMap[r.type] || typeMap.offline;
        return (
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${t.color}`}>
            {t.label}
          </span>
        );
      },
    },
    {
      key: 'memberName',
      title: '会员',
      render: (r) => r.memberName || '散客',
    },
    {
      key: 'totalAmount',
      title: '总金额',
      align: 'right',
      render: (r) => `¥${Number(r.totalAmount).toFixed(2)}`,
    },
    {
      key: 'discountAmount',
      title: '优惠金额',
      align: 'right',
      render: (r) => `¥${Number(r.discountAmount).toFixed(2)}`,
    },
    {
      key: 'payAmount',
      title: '实付金额',
      align: 'right',
      render: (r) => (
        <span className="font-medium text-green-600">
          ¥{Number(r.payAmount).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'payMethod',
      title: '支付方式',
      align: 'center',
      render: (r) => r.payMethod || '-',
    },
    {
      key: 'status',
      title: '状态',
      align: 'center',
      render: (r) => {
        const s = statusMap[r.status] || statusMap.pending;
        return (
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${s.color}`}>
            {s.label}
          </span>
        );
      },
    },
    {
      key: 'cashierName',
      title: '收银员',
      render: (r) => r.cashierName || '-',
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (r) => new Date(r.createdAt).toLocaleString('zh-CN'),
    },
    {
      key: 'action',
      title: '操作',
      width: 80,
      align: 'center',
      render: (record) => (
        <button
          onClick={() => handleView(record)}
          className="px-2 py-1 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors text-sm flex items-center gap-1 mx-auto"
        >
          <Eye className="w-3.5 h-3.5" />
          详情
        </button>
      ),
    },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">订单列表</h1>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">全部类型</option>
              <option value="online">线上订单</option>
              <option value="offline">线下订单</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">全部状态</option>
              <option value="pending">待支付</option>
              <option value="paid">已支付</option>
              <option value="shipped">已发货</option>
              <option value="completed">已完成</option>
              <option value="refunded">已退款</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-gray-400">至</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      <DataTable<Order>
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
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="订单详情"
        width={1000}
        footer={
          <button
            onClick={() => setDetailOpen(false)}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
          >
            关闭
          </button>
        }
      >
        {viewingItem && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-sm text-gray-500">订单号：</span>
                <span className="font-medium">{viewingItem.orderNo}</span>
              </div>
              <div>
                <span className="text-sm text-gray-500">类型：</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    typeMap[viewingItem.type]?.color
                  }`}
                >
                  {typeMap[viewingItem.type]?.label}
                </span>
              </div>
              <div>
                <span className="text-sm text-gray-500">会员：</span>
                <span className="font-medium">{viewingItem.memberName || '散客'}</span>
              </div>
              <div>
                <span className="text-sm text-gray-500">状态：</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    statusMap[viewingItem.status]?.color
                  }`}
                >
                  {statusMap[viewingItem.status]?.label}
                </span>
              </div>
              <div>
                <span className="text-sm text-gray-500">支付方式：</span>
                <span className="font-medium">{viewingItem.payMethod || '-'}</span>
              </div>
              <div>
                <span className="text-sm text-gray-500">收银员：</span>
                <span className="font-medium">{viewingItem.cashierName || '-'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-sm text-gray-500">创建时间：</span>
                <span className="font-medium">
                  {new Date(viewingItem.createdAt).toLocaleString('zh-CN')}
                </span>
              </div>
            </div>

            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">商品总金额：</span>
                <span>¥{Number(viewingItem.totalAmount).toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-sm mt-2">
                <span className="text-gray-500">优惠金额：</span>
                <span className="text-red-500">-¥{Number(viewingItem.discountAmount).toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between pt-3 mt-3 border-t border-gray-200">
                <span className="font-medium">实付金额：</span>
                <span className="text-xl font-bold text-green-600">
                  ¥{Number(viewingItem.payAmount).toFixed(2)}
                </span>
              </div>
            </div>

            <div>
              <h4 className="font-medium text-gray-900 mb-2">商品明细</h4>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">商品</th>
                      <th className="px-3 py-2 text-center font-medium text-gray-700">单价</th>
                      <th className="px-3 py-2 text-center font-medium text-gray-700">数量</th>
                      <th className="px-3 py-2 text-center font-medium text-gray-700">小计</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {viewingItem.items?.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2">{item.productName}</td>
                        <td className="px-3 py-2 text-center">
                          ¥{Number(item.price).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {item.weight
                            ? `${item.weight}kg`
                            : item.quantity}
                        </td>
                        <td className="px-3 py-2 text-center font-medium">
                          ¥{Number(item.subtotal).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default OrderList;
