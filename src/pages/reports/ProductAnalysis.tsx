import { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, TrendingDown, Download, Calendar, Package, AlertTriangle, Activity } from 'lucide-react';
import { DataTable, Loading } from '@/components/Common';
import type { Column } from '@/components/Common';
import * as api from '@/api';
import type { ProductAnalysis } from '../../../shared/types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import * as XLSX from 'xlsx';

const COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1'];

type TabType = 'hot' | 'slow' | 'analysis';
type DateRangeType = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

export default function ProductAnalysis() {
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('hot');
  const [dateRange, setDateRange] = useState<DateRangeType>('week');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [hotProducts, setHotProducts] = useState<ProductAnalysis[]>([]);
  const [slowProducts, setSlowProducts] = useState<ProductAnalysis[]>([]);
  const [analysisData, setAnalysisData] = useState<ProductAnalysis[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 15, total: 0 });

  const getDateParams = () => {
    const params: any = {};
    if (dateRange === 'custom' && startDate && endDate) {
      params.startDate = startDate;
      params.endDate = endDate;
    } else {
      const now = new Date();
      let start = new Date();
      switch (dateRange) {
        case 'today':
          start = now;
          break;
        case 'yesterday':
          start.setDate(start.getDate() - 1);
          break;
        case 'week':
          start.setDate(start.getDate() - 7);
          break;
        case 'month':
          start.setMonth(start.getMonth() - 1);
          break;
      }
      params.startDate = start.toISOString().split('T')[0];
      params.endDate = now.toISOString().split('T')[0];
    }
    return params;
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const params = getDateParams();

      if (activeTab === 'hot') {
        const data = await api.reports.getHotProducts(params);
        if (data && Array.isArray(data)) {
          const sorted = data.sort((a, b) => b.totalQuantity - a.totalQuantity);
          setHotProducts(sorted);
          setPagination(prev => ({ ...prev, total: sorted.length }));
        }
      } else if (activeTab === 'slow') {
        const data = await api.reports.getSlowProducts(params);
        if (data && Array.isArray(data)) {
          const filtered = data.filter(item => item.inventoryQuantity && item.inventoryQuantity > 0);
          const sorted = filtered.sort((a, b) => a.totalQuantity - b.totalQuantity);
          setSlowProducts(sorted);
          setPagination(prev => ({ ...prev, total: sorted.length }));
        }
      } else {
        const data = await api.reports.getProductAnalysis(params);
        if (data && Array.isArray(data)) {
          const withTurnover = data.map(item => ({
            ...item,
            turnoverRate: item.inventoryQuantity && item.inventoryQuantity > 0
              ? (item.totalQuantity / item.inventoryQuantity) * 100
              : 0,
          }));
          setAnalysisData(withTurnover);
          setPagination(prev => ({ ...prev, total: withTurnover.length }));
        }
      }
    } catch (error) {
      console.error('加载商品分析数据失败', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab, dateRange, startDate, endDate]);

  const handleExport = () => {
    let exportData: any[] = [];
    let fileName = '';

    if (activeTab === 'hot') {
      exportData = hotProducts.map((d, index) => ({
        排名: index + 1,
        商品名称: d.productName,
        分类: d.categoryName || '-',
        销量: d.totalQuantity,
        销售额: d.totalAmount.toFixed(2),
        利润: d.totalProfit.toFixed(2),
        均价: d.avgPrice.toFixed(2),
      }));
      fileName = '热销商品排行';
    } else if (activeTab === 'slow') {
      exportData = slowProducts.map((d, index) => ({
        排名: index + 1,
        商品名称: d.productName,
        分类: d.categoryName || '-',
        销量: d.totalQuantity,
        库存: d.inventoryQuantity || 0,
        销售额: d.totalAmount.toFixed(2),
        利润: d.totalProfit.toFixed(2),
      }));
      fileName = '滞销商品排行';
    } else {
      exportData = analysisData.map(d => ({
        商品名称: d.productName,
        分类: d.categoryName || '-',
        销量: d.totalQuantity,
        库存: d.inventoryQuantity || 0,
        周转率: `${d.turnoverRate?.toFixed(2) || 0}%`,
        销售额: d.totalAmount.toFixed(2),
        利润: d.totalProfit.toFixed(2),
        均价: d.avgPrice.toFixed(2),
      }));
      fileName = '商品综合分析';
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(exportData);
    XLSX.utils.book_append_sheet(wb, ws, fileName);
    XLSX.writeFile(wb, `${fileName}_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const getCurrentData = () => {
    if (activeTab === 'hot') return hotProducts;
    if (activeTab === 'slow') return slowProducts;
    return analysisData;
  };

  const getChartData = () => {
    const data = activeTab === 'hot' ? hotProducts : analysisData;
    return data.slice(0, 10).map(item => ({
      name: item.productName.length > 8 ? item.productName.slice(0, 8) + '...' : item.productName,
      fullName: item.productName,
      销量: item.totalQuantity,
      销售额: item.totalAmount,
    }));
  };

  const getSummary = () => {
    const data = getCurrentData();
    const totalQuantity = data.reduce((sum, d) => sum + d.totalQuantity, 0);
    const totalAmount = data.reduce((sum, d) => sum + d.totalAmount, 0);
    const totalProfit = data.reduce((sum, d) => sum + d.totalProfit, 0);
    const totalInventory = data.reduce((sum, d) => sum + (d.inventoryQuantity || 0), 0);
    return { totalQuantity, totalAmount, totalProfit, totalInventory };
  };

  const hotColumns: Column<ProductAnalysis>[] = [
    {
      key: 'rank',
      title: '排名',
      width: 80,
      align: 'center',
      render: (_, __, index) => {
        const rank = index + 1;
        if (rank <= 3) {
          const colors = ['bg-yellow-500', 'bg-gray-400', 'bg-orange-500'];
          return (
            <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-white text-xs font-bold ${colors[rank - 1]}`}>
              {rank}
            </span>
          );
        }
        return <span className="text-gray-500">{rank}</span>;
      },
    },
    {
      key: 'productName',
      title: '商品名称',
      dataIndex: 'productName',
    },
    {
      key: 'categoryName',
      title: '分类',
      dataIndex: 'categoryName',
      render: (value) => value || '-',
    },
    {
      key: 'totalQuantity',
      title: '销量',
      dataIndex: 'totalQuantity',
      align: 'right',
      render: (value) => <span className="font-semibold text-blue-600">{value}</span>,
    },
    {
      key: 'totalAmount',
      title: '销售额',
      dataIndex: 'totalAmount',
      align: 'right',
      render: (value) => <span className="text-green-600 font-semibold">¥{value.toFixed(2)}</span>,
    },
    {
      key: 'totalProfit',
      title: '利润',
      dataIndex: 'totalProfit',
      align: 'right',
      render: (value) => (
        <span className={`font-semibold ${value >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          ¥{value.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'avgPrice',
      title: '均价',
      dataIndex: 'avgPrice',
      align: 'right',
      render: (value) => <span>¥{value.toFixed(2)}</span>,
    },
  ];

  const slowColumns: Column<ProductAnalysis>[] = [
    {
      key: 'rank',
      title: '排名',
      width: 80,
      align: 'center',
      render: (_, __, index) => {
        const rank = index + 1;
        if (rank <= 3) {
          return (
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-500 text-white text-xs font-bold">
              {rank}
            </span>
          );
        }
        return <span className="text-gray-500">{rank}</span>;
      },
    },
    {
      key: 'productName',
      title: '商品名称',
      dataIndex: 'productName',
    },
    {
      key: 'categoryName',
      title: '分类',
      dataIndex: 'categoryName',
      render: (value) => value || '-',
    },
    {
      key: 'totalQuantity',
      title: '销量',
      dataIndex: 'totalQuantity',
      align: 'right',
      render: (value) => (
        <span className={`font-semibold ${value === 0 ? 'text-red-600' : 'text-orange-500'}`}>
          {value}
        </span>
      ),
    },
    {
      key: 'inventoryQuantity',
      title: '库存',
      dataIndex: 'inventoryQuantity',
      align: 'right',
      render: (value) => <span className="text-purple-600 font-semibold">{value || 0}</span>,
    },
    {
      key: 'totalAmount',
      title: '销售额',
      dataIndex: 'totalAmount',
      align: 'right',
      render: (value) => <span>¥{value.toFixed(2)}</span>,
    },
    {
      key: 'totalProfit',
      title: '利润',
      dataIndex: 'totalProfit',
      align: 'right',
      render: (value) => (
        <span className={`${value >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          ¥{value.toFixed(2)}
        </span>
      ),
    },
  ];

  const analysisColumns: Column<ProductAnalysis>[] = [
    {
      key: 'productName',
      title: '商品名称',
      dataIndex: 'productName',
    },
    {
      key: 'categoryName',
      title: '分类',
      dataIndex: 'categoryName',
      render: (value) => value || '-',
    },
    {
      key: 'totalQuantity',
      title: '销量',
      dataIndex: 'totalQuantity',
      align: 'right',
      render: (value) => <span className="font-semibold text-blue-600">{value}</span>,
    },
    {
      key: 'inventoryQuantity',
      title: '库存',
      dataIndex: 'inventoryQuantity',
      align: 'right',
      render: (value) => <span className="text-purple-600">{value || 0}</span>,
    },
    {
      key: 'turnoverRate',
      title: '周转率',
      dataIndex: 'turnoverRate',
      align: 'right',
      render: (value) => {
        const rate = value || 0;
        let colorClass = 'text-gray-600';
        if (rate >= 100) colorClass = 'text-green-600 font-semibold';
        else if (rate >= 50) colorClass = 'text-blue-600';
        else if (rate < 20) colorClass = 'text-red-600';
        return <span className={colorClass}>{rate.toFixed(2)}%</span>;
      },
    },
    {
      key: 'totalAmount',
      title: '销售额',
      dataIndex: 'totalAmount',
      align: 'right',
      render: (value) => <span className="text-green-600 font-semibold">¥{value.toFixed(2)}</span>,
    },
    {
      key: 'totalProfit',
      title: '利润',
      dataIndex: 'totalProfit',
      align: 'right',
      render: (value) => (
        <span className={`font-semibold ${value >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          ¥{value.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'avgPrice',
      title: '均价',
      dataIndex: 'avgPrice',
      align: 'right',
      render: (value) => <span>¥{value.toFixed(2)}</span>,
    },
  ];

  const getCurrentColumns = () => {
    if (activeTab === 'hot') return hotColumns;
    if (activeTab === 'slow') return slowColumns;
    return analysisColumns;
  };

  const getCurrentRowKey = (row: ProductAnalysis) => String(row.id || row.productId);

  const summary = getSummary();
  const chartData = getChartData();
  const currentData = getCurrentData();
  const pagedData = currentData.slice(
    (pagination.current - 1) * pagination.pageSize,
    pagination.current * pagination.pageSize
  );

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg p-6 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <BarChart3 className="w-6 h-6 text-green-600" />
            <h2 className="text-xl font-semibold">商品分析</h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-400" />
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as DateRangeType)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
              >
                <option value="today">今日</option>
                <option value="yesterday">昨日</option>
                <option value="week">近7天</option>
                <option value="month">近30天</option>
                <option value="custom">自定义</option>
              </select>
            </div>
            {dateRange === 'custom' && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                />
                <span className="text-gray-400">至</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                />
              </div>
            )}
            <button
              type="button"
              onClick={handleExport}
              className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              导出Excel
            </button>
          </div>
        </div>

        <div className="flex gap-2 mb-6 border-b border-gray-200">
          <button
            type="button"
            onClick={() => {
              setActiveTab('hot');
              setPagination(prev => ({ ...prev, current: 1 }));
            }}
            className={`px-6 py-3 font-medium transition-colors flex items-center gap-2 border-b-2 -mb-px ${
              activeTab === 'hot'
                ? 'text-green-600 border-green-600'
                : 'text-gray-500 border-transparent hover:text-gray-700'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            热销排行
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('slow');
              setPagination(prev => ({ ...prev, current: 1 }));
            }}
            className={`px-6 py-3 font-medium transition-colors flex items-center gap-2 border-b-2 -mb-px ${
              activeTab === 'slow'
                ? 'text-red-600 border-red-600'
                : 'text-gray-500 border-transparent hover:text-gray-700'
            }`}
          >
            <TrendingDown className="w-4 h-4" />
            滞销排行
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('analysis');
              setPagination(prev => ({ ...prev, current: 1 }));
            }}
            className={`px-6 py-3 font-medium transition-colors flex items-center gap-2 border-b-2 -mb-px ${
              activeTab === 'analysis'
                ? 'text-blue-600 border-blue-600'
                : 'text-gray-500 border-transparent hover:text-gray-700'
            }`}
          >
            <Activity className="w-4 h-4" />
            综合分析
          </button>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-500 mb-1">
                  {activeTab === 'hot' ? '热销商品数' : activeTab === 'slow' ? '滞销商品数' : '商品总数'}
                </div>
                <div className="text-2xl font-bold text-blue-600">{currentData.length}</div>
              </div>
              <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center">
                <Package className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
          <div className="p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-500 mb-1">总销量</div>
                <div className="text-2xl font-bold text-green-600">{summary.totalQuantity}</div>
              </div>
              <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
          <div className="p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-500 mb-1">总销售额</div>
                <div className="text-2xl font-bold text-purple-600">¥{summary.totalAmount.toFixed(2)}</div>
              </div>
              <div className="w-12 h-12 bg-purple-500 rounded-full flex items-center justify-center">
                <BarChart3 className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
          <div className="p-4 bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-500 mb-1">
                  {activeTab === 'analysis' ? '总库存' : '总利润'}
                </div>
                <div className="text-2xl font-bold text-orange-600">
                  {activeTab === 'analysis' ? summary.totalInventory : `¥${summary.totalProfit.toFixed(2)}`}
                </div>
              </div>
              <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center">
                {activeTab === 'analysis' ? (
                  <AlertTriangle className="w-6 h-6 text-white" />
                ) : (
                  <TrendingUp className="w-6 h-6 text-white" />
                )}
              </div>
            </div>
          </div>
        </div>

        {loading ? (
          <Loading />
        ) : (
          <>
            {activeTab !== 'slow' && chartData.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <h4 className="font-medium mb-4 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  销量 Top10
                </h4>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis
                        dataKey="name"
                        fontSize={12}
                        angle={-45}
                        textAnchor="end"
                        height={80}
                        tick={{ fill: '#6b7280' }}
                      />
                      <YAxis fontSize={12} tick={{ fill: '#6b7280' }} />
                      <Tooltip
                        formatter={(value: number, name: string) => {
                          if (name === '销售额') return [`¥${value.toFixed(2)}`, name];
                          return [value, name];
                        }}
                        labelFormatter={(label: string, payload: any) => {
                          return payload?.[0]?.payload?.fullName || label;
                        }}
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
                      />
                      <Legend />
                      <Bar dataKey="销量" name="销量" fill="#22c55e" radius={[4, 4, 0, 0]}>
                        {chartData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                      <Bar dataKey="销售额" name="销售额" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <DataTable
              columns={getCurrentColumns()}
              data={pagedData}
              rowKey={getCurrentRowKey}
              pagination={{
                current: pagination.current,
                pageSize: pagination.pageSize,
                total: pagination.total,
                onChange: (page, pageSize) => {
                  setPagination(prev => ({ ...prev, current: page, pageSize }));
                },
              }}
              emptyText={
                activeTab === 'slow'
                  ? '暂无滞销商品数据'
                  : activeTab === 'hot'
                  ? '暂无热销商品数据'
                  : '暂无分析数据'
              }
            />
          </>
        )}
      </div>
    </div>
  );
}
