import React, { useState, useEffect, useMemo } from 'react';
import { Calendar, Filter, Download, Package, ArrowUpCircle, ArrowDownCircle, Edit3, ClipboardList, DollarSign, AlertTriangle, Clock } from 'lucide-react';
import { DataTable, Column } from '@/components/Common';
import { reports, inventory, categories } from '@/api';
import type { InventoryLog, Inventory, Category } from '../../../shared/types';

const logTypeMap: Record<string, { label: string; color: string; icon: any }> = {
  in: { label: '入库', color: 'bg-green-100 text-green-700', icon: ArrowDownCircle },
  out: { label: '出库', color: 'bg-red-100 text-red-700', icon: ArrowUpCircle },
  adjust: { label: '调整', color: 'bg-amber-100 text-amber-700', icon: Edit3 },
  check: { label: '盘点', color: 'bg-blue-100 text-blue-700', icon: ClipboardList },
};

const InventoryReportPage: React.FC = () => {
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [inventoryData, setInventoryData] = useState<Inventory[]>([]);
  const [loading, setLoading] = useState(false);
  const [logType, setLogType] = useState<string>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [categoryList, setCategoryList] = useState<Category[]>([]);
  const [activeTab, setActiveTab] = useState<'logs' | 'summary'>('logs');
  const [logPage, setLogPage] = useState(1);
  const [logPageSize, setLogPageSize] = useState(10);
  const [logTotal, setLogTotal] = useState(0);

  useEffect(() => {
    loadData();
    loadCategories();
  }, [logType, startDate, endDate, categoryId, logPage, logPageSize, activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'logs') {
        const res = await inventory.getLogs({
          page: logPage,
          pageSize: logPageSize,
          type: logType || undefined,
        });
        setLogs(res.list);
        setLogTotal(res.total);
      } else {
        const res = await reports.getInventory({
          categoryId,
          lowStock: false,
        });
        setInventoryData(res);
      }
    } catch (error) {
      console.error('加载库存报表失败:', error);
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

  const handleExport = async () => {
    try {
      const blob = await reports.exportReport('inventory', {
        type: logType,
        startDate,
        endDate,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `库存报表_${new Date().toLocaleDateString('zh-CN')}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('导出失败:', error);
    }
  };

  const logColumns: Column<InventoryLog>[] = [
    {
      key: 'type',
      title: '类型',
      align: 'center',
      render: (r) => {
        const t = logTypeMap[r.type] || logTypeMap.in;
        const Icon = t.icon;
        return (
          <span
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${t.color}`}
          >
            <Icon className="w-3 h-3" />
            {t.label}
          </span>
        );
      },
    },
    {
      key: 'productName',
      title: '商品',
      render: (r) => r.productName || '-',
    },
    {
      key: 'quantity',
      title: '数量',
      align: 'right',
      render: (r) => (
        <span className={r.quantity > 0 ? 'text-green-600' : 'text-red-600'}>
          {r.quantity > 0 ? '+' : ''}
          {r.quantity}
        </span>
      ),
    },
    {
      key: 'operatorName',
      title: '操作人',
      render: (r) => r.operatorName || '-',
    },
    { key: 'remark', title: '备注', render: (r) => r.remark || '-' },
    {
      key: 'createdAt',
      title: '时间',
      render: (r) => new Date(r.createdAt).toLocaleString('zh-CN'),
    },
  ];

  const summaryColumns: Column<Inventory>[] = [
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
      key: 'batchNo',
      title: '批次号',
      dataIndex: 'batchNo',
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
      render: (r) => {
        const days = r.daysLeft;
        const color =
          days === undefined
            ? 'text-gray-600'
            : days < 3
            ? 'text-red-600'
            : days < 7
            ? 'text-orange-600'
            : days < 15
            ? 'text-yellow-600'
            : 'text-green-600';
        return (
          <span className={`font-medium ${color}`}>
            {days !== undefined ? `${days}天` : '-'}
          </span>
        );
      },
    },
  ];

  const summaryStats = useMemo(() => {
    const totalItems = inventoryData.reduce((sum, d) => sum + d.quantity, 0);
    const totalValue = inventoryData.reduce((sum, d) => sum + d.quantity, 0);
    const lowStockCount = inventoryData.filter((d) => d.quantity < 10).length;
    const expiringCount = inventoryData.filter(
      (d) => (d.daysLeft || 999) < 15
    ).length;

    return { totalItems, totalValue, lowStockCount, expiringCount };
  }, [inventoryData]);

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">库存报表</h1>

        <div className="flex flex-wrap items-center gap-4 mb-4">
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setActiveTab('logs')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'logs'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              出入库流水
            </button>
            <button
              onClick={() => setActiveTab('summary')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'summary'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              库存台账
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {activeTab === 'logs' && (
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-400" />
              <select
                value={logType}
                onChange={(e) => {
                  setLogType(e.target.value);
                  setLogPage(1);
                }}
                className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">全部类型</option>
                <option value="in">入库</option>
                <option value="out">出库</option>
                <option value="adjust">调整</option>
                <option value="check">盘点</option>
              </select>
            </div>
          )}
          {activeTab === 'summary' && (
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-400" />
              <select
                value={categoryId || ''}
                onChange={(e) =>
                  setCategoryId(
                    e.target.value ? Number(e.target.value) : undefined
                  )
                }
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
          )}
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-gray-400">至</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex-1" />
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            导出Excel
          </button>
        </div>
      </div>

      {activeTab === 'summary' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Package className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">库存总量</p>
                <p className="text-2xl font-bold text-blue-600">
                  {summaryStats.totalItems}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <DollarSign className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">库存品种</p>
                <p className="text-2xl font-bold text-green-600">
                  {inventoryData.length}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <AlertTriangle className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">低库存预警</p>
                <p className="text-2xl font-bold text-amber-600">
                  {summaryStats.lowStockCount}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <Clock className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">临期商品</p>
                <p className="text-2xl font-bold text-red-600">
                  {summaryStats.expiringCount}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'logs' ? (
        <DataTable<InventoryLog>
          columns={logColumns}
          data={logs}
          loading={loading}
          rowKey="id"
          pagination={{
            current: logPage,
            pageSize: logPageSize,
            total: logTotal,
            onChange: (p, ps) => {
              setLogPage(p);
              setLogPageSize(ps);
            },
          }}
        />
      ) : (
        <DataTable<Inventory>
          columns={summaryColumns}
          data={inventoryData}
          loading={loading}
          rowKey="id"
          emptyText="暂无库存数据"
        />
      )}
    </div>
  );
};

export default InventoryReportPage;
