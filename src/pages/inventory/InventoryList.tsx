import React, { useState, useEffect } from 'react';
import { Search, Filter, History, Edit3 } from 'lucide-react';
import { DataTable, Column, Modal } from '@/components/Common';
import { inventory, products, categories } from '@/api';
import type { Inventory, InventoryLog, Category } from '../../../shared/types';

const getDaysLeftColor = (days?: number) => {
  if (!days) return 'text-gray-600';
  if (days < 3) return 'text-red-600 font-medium';
  if (days < 7) return 'text-orange-600 font-medium';
  if (days < 15) return 'text-yellow-600 font-medium';
  return 'text-green-600';
};

const getDaysLeftBg = (days?: number) => {
  if (!days) return 'bg-gray-100';
  if (days < 3) return 'bg-red-100';
  if (days < 7) return 'bg-orange-100';
  if (days < 15) return 'bg-yellow-100';
  return 'bg-green-100';
};

const InventoryList: React.FC = () => {
  const [data, setData] = useState<Inventory[]>([]);
  const [loading, setLoading] = useState(false);
  const [categoryList, setCategoryList] = useState<Category[]>([]);
  const [keyword, setKeyword] = useState('');
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [currentItem, setCurrentItem] = useState<Inventory | null>(null);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustRemark, setAdjustRemark] = useState('');

  useEffect(() => {
    loadData();
    loadCategories();
  }, [page, pageSize, keyword, categoryId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await inventory.getList({
        page,
        pageSize,
      });
      let filtered = res.list;
      if (keyword) {
        const productsRes = await products.getList({ keyword, pageSize: 1000 });
        const matchedProductIds = productsRes.list.map((p) => p.id);
        filtered = res.list.filter((item) => matchedProductIds.includes(item.productId));
      }
      if (categoryId) {
        const productsRes = await products.getList({ categoryId, pageSize: 1000 });
        const matchedProductIds = productsRes.list.map((p) => p.id);
        filtered = filtered.filter((item) => matchedProductIds.includes(item.productId));
      }
      setData(filtered);
      setTotal(res.total);
    } catch (error) {
      console.error('加载库存列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const res = await categories.getList();
      setCategoryList(res);
    } catch (error) {
      console.error('加载分类失败:', error);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadData();
  };

  const handleViewLogs = async (item: Inventory) => {
    setCurrentItem(item);
    setLogsLoading(true);
    try {
      const res = await inventory.getLogs({ productId: item.productId, pageSize: 50 });
      setLogs(res.list);
      setLogModalOpen(true);
    } catch (error) {
      console.error('加载流水失败:', error);
    } finally {
      setLogsLoading(false);
    }
  };

  const handleAdjust = (item: Inventory) => {
    setCurrentItem(item);
    setAdjustQty('');
    setAdjustRemark('');
    setAdjustModalOpen(true);
  };

  const confirmAdjust = async () => {
    if (currentItem && adjustQty) {
      try {
        const items = [
          {
            productId: currentItem.productId,
            systemQty: currentItem.quantity,
            actualQty: currentItem.quantity + Number(adjustQty),
            diffQty: Number(adjustQty),
          },
        ];
        await inventory.createCheck();
        setAdjustModalOpen(false);
        loadData();
      } catch (error) {
        console.error('调整库存失败:', error);
      }
    }
  };

  const columns: Column<Inventory>[] = [
    {
      key: 'productName',
      title: '商品名称',
      render: (r) => r.productName || '-',
    },
    {
      key: 'categoryName',
      title: '分类',
      render: () => '-',
    },
    {
      key: 'quantity',
      title: '库存数量',
      align: 'right',
      render: (r) => r.quantity,
    },
    {
      key: 'unit',
      title: '单位',
      render: () => '-',
    },
    { key: 'batchNo', title: '批次号', dataIndex: 'batchNo' },
    {
      key: 'productionDate',
      title: '生产日期',
      render: (r) => new Date(r.productionDate).toLocaleDateString('zh-CN'),
    },
    {
      key: 'expiryDate',
      title: '到期日期',
      render: (r) => new Date(r.expiryDate).toLocaleDateString('zh-CN'),
    },
    {
      key: 'daysLeft',
      title: '剩余天数',
      align: 'center',
      render: (r) => (
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${getDaysLeftBg(
            r.daysLeft
          )} ${getDaysLeftColor(r.daysLeft)}`}
        >
          {r.daysLeft !== undefined ? `${r.daysLeft}天` : '-'}
        </span>
      ),
    },
    {
      key: 'action',
      title: '操作',
      width: 160,
      align: 'center',
      render: (record) => (
        <div className="flex items-center justify-center gap-1">
          <button
            onClick={() => handleViewLogs(record)}
            className="px-2 py-1 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors text-sm flex items-center gap-1"
          >
            <History className="w-3.5 h-3.5" />
            流水
          </button>
          <button
            onClick={() => handleAdjust(record)}
            className="px-2 py-1 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors text-sm flex items-center gap-1"
          >
            <Edit3 className="w-3.5 h-3.5" />
            调整
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">库存查询</h1>
        <div className="flex flex-wrap items-center gap-4">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="搜索商品名称、条码"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
              />
            </div>
          </form>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={categoryId || ''}
              onChange={(e) => {
                setCategoryId(e.target.value ? Number(e.target.value) : undefined);
                setPage(1);
              }}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">全部分类</option>
              {categoryList.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <DataTable<Inventory>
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
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title="库存流水"
        width={1000}
        footer={
          <button
            onClick={() => setLogModalOpen(false)}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
          >
            关闭
          </button>
        }
      >
        {currentItem && (
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 rounded-lg">
              <span className="text-sm text-gray-500">商品：</span>
              <span className="font-medium">{currentItem.productName}</span>
              <span className="ml-4 text-sm text-gray-500">当前库存：</span>
              <span className="font-medium">{currentItem.quantity}</span>
            </div>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-gray-700">类型</th>
                    <th className="px-3 py-2 text-center font-medium text-gray-700">数量</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-700">操作人</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-700">备注</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-700">时间</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {logsLoading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                        加载中...
                      </td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                        暂无流水记录
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-3 py-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              log.type === 'in'
                                ? 'bg-green-100 text-green-700'
                                : log.type === 'out'
                                ? 'bg-red-100 text-red-700'
                                : log.type === 'adjust'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-blue-100 text-blue-700'
                            }`}
                          >
                            {log.type === 'in'
                              ? '入库'
                              : log.type === 'out'
                              ? '出库'
                              : log.type === 'adjust'
                              ? '调整'
                              : '盘点'}
                          </span>
                        </td>
                        <td
                          className={`px-3 py-2 text-center font-medium ${
                            log.quantity > 0 ? 'text-green-600' : 'text-red-600'
                          }`}
                        >
                          {log.quantity > 0 ? '+' : ''}
                          {log.quantity}
                        </td>
                        <td className="px-3 py-2">{log.operatorName || '-'}</td>
                        <td className="px-3 py-2">{log.remark || '-'}</td>
                        <td className="px-3 py-2">
                          {new Date(log.createdAt).toLocaleString('zh-CN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={adjustModalOpen}
        onClose={() => setAdjustModalOpen(false)}
        title="调整库存"
        footer={
          <>
            <button
              onClick={() => setAdjustModalOpen(false)}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              取消
            </button>
            <button
              onClick={confirmAdjust}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              确认
            </button>
          </>
        }
      >
        {currentItem && (
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 rounded-lg">
              <div>
                <span className="text-sm text-gray-500">商品：</span>
                <span className="font-medium">{currentItem.productName}</span>
              </div>
              <div className="mt-1">
                <span className="text-sm text-gray-500">当前库存：</span>
                <span className="font-medium">{currentItem.quantity}</span>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                调整数量 <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
                placeholder="正数增加，负数减少"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                备注
              </label>
              <textarea
                value={adjustRemark}
                onChange={(e) => setAdjustRemark(e.target.value)}
                placeholder="请输入调整原因"
                rows={3}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default InventoryList;
