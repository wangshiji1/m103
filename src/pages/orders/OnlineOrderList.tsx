import React, { useState, useEffect } from 'react';
import { Filter, Package, Truck, CheckCircle, ShoppingBag, Clock } from 'lucide-react';
import { DataTable, Column, ConfirmDialog } from '@/components/Common';
import { orders } from '@/api';
import type { Order } from '../../../shared/types';

const statusMap: Record<string, { label: string; color: string }> = {
  pending: { label: '待接单', color: 'bg-red-100 text-red-700' },
  paid: { label: '待发货', color: 'bg-amber-100 text-amber-700' },
  shipped: { label: '配送中', color: 'bg-blue-100 text-blue-700' },
  completed: { label: '已完成', color: 'bg-green-100 text-green-700' },
  refunded: { label: '已退款', color: 'bg-gray-100 text-gray-600' },
};

const OnlineOrderList: React.FC = () => {
  const [data, setData] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [actionType, setActionType] = useState<'accept' | 'ship' | 'complete' | null>(null);
  const [actionId, setActionId] = useState<number | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    loadData();
  }, [page, pageSize, status]);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await orders.getList({
        page,
        pageSize,
        status: status || undefined,
      });
      const onlineOrders = res.list.filter((o) => o.type === 'online');
      setData(onlineOrders);
      setTotal(res.total);

      const pending = onlineOrders.filter((o) => o.status === 'pending');
      setPendingCount(pending.length);
    } catch (error) {
      console.error('加载线上订单失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = (id: number) => {
    setActionType('accept');
    setActionId(id);
    setConfirmOpen(true);
  };

  const handleShip = (id: number) => {
    setActionType('ship');
    setActionId(id);
    setConfirmOpen(true);
  };

  const handleComplete = (id: number) => {
    setActionType('complete');
    setActionId(id);
    setConfirmOpen(true);
  };

  const confirmAction = async () => {
    if (actionId && actionType) {
      try {
        let newStatus: Order['status'];
        switch (actionType) {
          case 'accept':
            newStatus = 'paid';
            break;
          case 'ship':
            newStatus = 'shipped';
            break;
          case 'complete':
            newStatus = 'completed';
            break;
          default:
            return;
        }
        await orders.updateStatus(actionId, newStatus);
        loadData();
      } catch (error) {
        console.error('操作失败:', error);
      }
    }
  };

  const getActionTitle = () => {
    switch (actionType) {
      case 'accept':
        return '确认接单';
      case 'ship':
        return '确认发货';
      case 'complete':
        return '确认完成';
      default:
        return '确认操作';
    }
  };

  const getActionMessage = () => {
    switch (actionType) {
      case 'accept':
        return '确定要接受这个订单吗？';
      case 'ship':
        return '确定商品已经发货了吗？';
      case 'complete':
        return '确定订单已经完成了吗？';
      default:
        return '确定要执行此操作吗？';
    }
  };

  const columns: Column<Order>[] = [
    {
      key: 'orderNo',
      title: '订单号',
      dataIndex: 'orderNo',
      render: (r) => (
        <div className="flex items-center gap-2">
          {r.status === 'pending' && (
            <Clock className="w-4 h-4 text-red-500 animate-pulse" />
          )}
          <span
            className={
              r.status === 'pending'
                ? 'font-bold text-red-600'
                : ''
            }
          >
            {r.orderNo}
          </span>
        </div>
      ),
    },
    {
      key: 'items',
      title: '商品明细',
      render: (r) => (
        <div className="max-w-xs">
          {r.items?.slice(0, 2).map((item) => (
            <div key={item.id} className="text-sm truncate">
              {item.productName} × {item.quantity}
            </div>
          ))}
          {r.items && r.items.length > 2 && (
            <div className="text-xs text-gray-400">
              等{r.items.length}件商品
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'totalAmount',
      title: '总金额',
      align: 'right',
      render: (r) => `¥${Number(r.totalAmount).toFixed(2)}`,
    },
    {
      key: 'createdAt',
      title: '下单时间',
      render: (r) => new Date(r.createdAt).toLocaleString('zh-CN'),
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
      key: 'action',
      title: '操作',
      width: 200,
      align: 'center',
      render: (record) => (
        <div className="flex items-center justify-center gap-1">
          {record.status === 'pending' && (
            <button
              onClick={() => handleAccept(record.id)}
              className="px-3 py-1.5 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all text-sm flex items-center gap-1 transform hover:scale-105 animate-pulse"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              接单
            </button>
          )}
          {record.status === 'paid' && (
            <button
              onClick={() => handleShip(record.id)}
              className="px-3 py-1.5 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-all text-sm flex items-center gap-1 transform hover:scale-105"
            >
              <Truck className="w-3.5 h-3.5" />
              发货
            </button>
          )}
          {record.status === 'shipped' && (
            <button
              onClick={() => handleComplete(record.id)}
              className="px-3 py-1.5 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-all text-sm flex items-center gap-1 transform hover:scale-105"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              完成
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">线上订单</h1>
            {pendingCount > 0 && (
              <div className="flex items-center gap-2 px-3 py-1 bg-red-100 rounded-full animate-bounce">
                <Package className="w-4 h-4 text-red-600" />
                <span className="text-sm font-medium text-red-600">
                  {pendingCount} 个待接单
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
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
              <option value="pending">待接单</option>
              <option value="paid">待发货</option>
              <option value="shipped">配送中</option>
              <option value="completed">已完成</option>
              <option value="refunded">已退款</option>
            </select>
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

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={confirmAction}
        title={getActionTitle()}
        message={getActionMessage()}
        type="warning"
        confirmText="确认"
      />
    </div>
  );
};

export default OnlineOrderList;
