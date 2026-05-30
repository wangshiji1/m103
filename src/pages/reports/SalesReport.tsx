import React, { useState, useEffect, useMemo } from 'react';
import { Calendar, TrendingUp, ShoppingCart, DollarSign, Tag, Download, BarChart2 } from 'lucide-react';
import { DataTable, Column } from '@/components/Common';
import { reports, products } from '@/api';
import type { SalesReport, Product } from '../../../shared/types';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
  Line,
} from 'recharts';

const dateRanges = [
  { value: 'today', label: '今日' },
  { value: 'yesterday', label: '昨日' },
  { value: 'week', label: '本周' },
  { value: 'month', label: '本月' },
  { value: 'custom', label: '自定义' },
];

const groupOptions = [
  { value: 'day', label: '按日' },
  { value: 'month', label: '按月' },
];

const getDateRange = (type: string): { startDate: string; endDate: string } => {
  const now = new Date();
  const start = new Date();
  const end = new Date();

  switch (type) {
    case 'today':
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      break;
    case 'yesterday':
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end.setDate(end.getDate() - 1);
      end.setHours(23, 59, 59, 999);
      break;
    case 'week':
      start.setDate(now.getDate() - now.getDay());
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      break;
    case 'month':
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      break;
    default:
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
  }

  return {
    startDate: start.toISOString().split('T')[0],
    endDate: end.toISOString().split('T')[0],
  };
};

const SalesReportPage: React.FC = () => {
  const [data, setData] = useState<SalesReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState('week');
  const [groupBy, setGroupBy] = useState<'day' | 'month'>('day');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [productList, setProductList] = useState<Product[]>([]);

  useEffect(() => {
    loadData();
    loadProducts();
  }, [dateRange, groupBy, startDate, endDate]);

  const loadData = async () => {
    setLoading(true);
    try {
      let range;
      if (dateRange === 'custom' && startDate && endDate) {
        range = { startDate, endDate };
      } else {
        range = getDateRange(dateRange);
      }
      const res = await reports.getSales({
        ...range,
        groupBy,
      });
      setData(res);
    } catch (error) {
      console.error('加载销售报表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async () => {
    try {
      const res = await products.getList({ pageSize: 100 });
      setProductList(res.list);
    } catch (error) {
      console.error('加载商品列表失败:', error);
    }
  };

  const handleExport = async () => {
    try {
      let range;
      if (dateRange === 'custom' && startDate && endDate) {
        range = { startDate, endDate };
      } else {
        range = getDateRange(dateRange);
      }
      const blob = await reports.exportReport('sales', range);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `销售报表_${new Date().toLocaleDateString('zh-CN')}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('导出失败:', error);
    }
  };

  const stats = useMemo(() => {
    const totalSales = data.reduce((sum, d) => sum + (d.totalAmount || 0), 0);
    const totalOrders = data.reduce((sum, d) => sum + (d.orderCount || 0), 0);
    const totalDiscount = data.reduce((sum, d) => sum + (d.discountAmount || 0), 0);
    const avgOrder = totalOrders > 0 ? totalSales / totalOrders : 0;

    return { totalSales, totalOrders, totalDiscount, avgOrder };
  }, [data]);

  const chartData = useMemo(() => {
    return data.map((d) => ({
      ...d,
      date: groupBy === 'day' ? d.date.slice(5) : d.date,
      客单价: d.orderCount > 0 ? d.totalAmount / d.orderCount : 0,
    }));
  }, [data, groupBy]);

  const productRank = useMemo(() => {
    const rank: Record<string, { name: string; quantity: number; amount: number }> = {};
    productList.forEach((p) => {
      rank[p.id] = { name: p.name, quantity: 0, amount: 0 };
    });
    return Object.values(rank)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10);
  }, [productList]);

  interface RankItem { name: string; quantity: number; amount: number }
  const rankColumns: Column<RankItem>[] = [
    { key: 'rank', title: '排名', width: 60, align: 'center', render: (_v: any, _r: RankItem, i: number) => i + 1 },
    { key: 'name', title: '商品名称', dataIndex: 'name' },
    { key: 'quantity', title: '销售数量', align: 'right', dataIndex: 'quantity' },
    {
      key: 'amount',
      title: '销售金额',
      align: 'right',
      render: (r) => `¥${Number(r.amount).toFixed(2)}`,
    },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">销售报表</h1>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {dateRanges.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          {dateRange === 'custom' && (
            <div className="flex items-center gap-2">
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
          )}
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-gray-400" />
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as 'day' | 'month')}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {groupOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <DollarSign className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">总销售额</p>
              <p className="text-2xl font-bold text-blue-600">
                ¥{stats.totalSales.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <ShoppingCart className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">订单数</p>
              <p className="text-2xl font-bold text-green-600">{stats.totalOrders}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg">
              <TrendingUp className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">客单价</p>
              <p className="text-2xl font-bold text-amber-600">
                ¥{stats.avgOrder.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg">
              <Tag className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">优惠金额</p>
              <p className="text-2xl font-bold text-red-600">
                ¥{stats.totalDiscount.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">销售趋势</h3>
        <div className="h-80">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="date" stroke="#6b7280" />
                <YAxis yAxisId="left" stroke="#6b7280" />
                <YAxis yAxisId="right" orientation="right" stroke="#6b7280" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                  }}
                />
                <Legend />
                <Bar
                  yAxisId="left"
                  dataKey="totalAmount"
                  name="销售额"
                  fill="#3b82f6"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="left"
                  dataKey="discountAmount"
                  name="优惠金额"
                  fill="#ef4444"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="客单价"
                  name="客单价"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">商品销售排行榜</h3>
        <DataTable
          columns={rankColumns}
          data={productRank}
          rowKey="name"
          emptyText="暂无销售数据"
        />
      </div>
    </div>
  );
};

export default SalesReportPage;
