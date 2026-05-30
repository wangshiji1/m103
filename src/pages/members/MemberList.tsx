import React, { useState, useEffect } from 'react';
import { Search, Plus, Eye, Coins } from 'lucide-react';
import { DataTable, Column, Modal } from '@/components/Common';
import { members } from '@/api';
import type { Member, MemberCoupon, Order } from '../../../shared/types';

const levelColors: Record<number, { label: string; color: string }> = {
  1: { label: '普通会员', color: 'bg-gray-100 text-gray-600' },
  2: { label: '银卡会员', color: 'bg-slate-100 text-slate-600' },
  3: { label: '金卡会员', color: 'bg-amber-100 text-amber-700' },
  4: { label: '钻石会员', color: 'bg-blue-100 text-blue-700' },
  5: { label: '至尊会员', color: 'bg-purple-100 text-purple-700' },
};

const MemberList: React.FC = () => {
  const [data, setData] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [detailOpen, setDetailOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<Member | null>(null);
  const [coupons, setCoupons] = useState<MemberCoupon[]>([]);
  const [adjustPoints, setAdjustPoints] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    memberNo: '',
  });

  useEffect(() => {
    loadData();
  }, [page, pageSize, keyword]);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await members.getList({
        page,
        pageSize,
        keyword: keyword || undefined,
      });
      setData(res.list);
      setTotal(res.total);
    } catch (error) {
      console.error('加载会员列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadData();
  };

  const handleAdd = () => {
    setFormData({ name: '', phone: '', memberNo: '' });
    setModalOpen(true);
  };

  const handleView = async (item: Member) => {
    setViewingItem(item);
    try {
      const memberCoupons = await members.getCoupons(item.id);
      setCoupons(memberCoupons);
    } catch (error) {
      console.error('加载会员优惠券失败:', error);
      setCoupons([]);
    }
    setDetailOpen(true);
  };

  const handleAdjust = (item: Member) => {
    setViewingItem(item);
    setAdjustPoints('');
    setAdjustReason('');
    setAdjustOpen(true);
  };

  const confirmAdjust = () => {
    console.log('积分调整:', viewingItem, adjustPoints, adjustReason);
    setAdjustOpen(false);
    loadData();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await members.create({
        ...formData,
        level: 1,
        points: 0,
        totalConsumption: 0,
      });
      setModalOpen(false);
      loadData();
    } catch (error) {
      console.error('创建会员失败:', error);
    }
  };

  const columns: Column<Member>[] = [
    { key: 'memberNo', title: '会员号', dataIndex: 'memberNo' },
    { key: 'name', title: '姓名', dataIndex: 'name' },
    { key: 'phone', title: '手机号', dataIndex: 'phone' },
    {
      key: 'level',
      title: '等级',
      align: 'center',
      render: (r) => {
        const l = levelColors[r.level] || levelColors[1];
        return (
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${l.color}`}>
            {l.label}
          </span>
        );
      },
    },
    {
      key: 'points',
      title: '积分',
      align: 'right',
      render: (r) => r.points.toLocaleString(),
    },
    {
      key: 'totalConsumption',
      title: '累计消费',
      align: 'right',
      render: (r) => `¥${Number(r.totalConsumption).toFixed(2)}`,
    },
    {
      key: 'createdAt',
      title: '注册时间',
      render: (r) => new Date(r.createdAt).toLocaleDateString('zh-CN'),
    },
    {
      key: 'action',
      title: '操作',
      width: 180,
      align: 'center',
      render: (record) => (
        <div className="flex items-center justify-center gap-1">
          <button
            onClick={() => handleView(record)}
            className="px-2 py-1 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors text-sm flex items-center gap-1"
          >
            <Eye className="w-3.5 h-3.5" />
            详情
          </button>
          <button
            onClick={() => handleAdjust(record)}
            className="px-2 py-1 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors text-sm flex items-center gap-1"
          >
            <Coins className="w-3.5 h-3.5" />
            积分
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">会员管理</h1>
        <div className="flex flex-wrap items-center gap-4">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="搜索姓名、手机号、会员号"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
              />
            </div>
          </form>
          <div className="flex-1" />
          <button
            onClick={handleAdd}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            新增会员
          </button>
        </div>
      </div>

      <DataTable<Member>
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
        title="新增会员"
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
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              保存
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              姓名 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              手机号 <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              required
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              会员号
            </label>
            <input
              type="text"
              value={formData.memberNo}
              onChange={(e) => setFormData({ ...formData, memberNo: e.target.value })}
              placeholder="不填则自动生成"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="会员详情"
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
            <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    {viewingItem.name}
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {viewingItem.memberNo} | {viewingItem.phone}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-sm font-medium ${
                    levelColors[viewingItem.level]?.color
                  }`}
                >
                  {levelColors[viewingItem.level]?.label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-blue-100">
                <div className="text-center">
                  <p className="text-2xl font-bold text-blue-600">
                    {viewingItem.points.toLocaleString()}
                  </p>
                  <p className="text-sm text-gray-500">积分</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">
                    ¥{Number(viewingItem.totalConsumption).toFixed(2)}
                  </p>
                  <p className="text-sm text-gray-500">累计消费</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-gray-600">
                    {new Date(viewingItem.createdAt).toLocaleDateString('zh-CN')}
                  </p>
                  <p className="text-sm text-gray-500">注册日期</p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-medium text-gray-900 mb-2">优惠券</h4>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">
                        优惠券
                      </th>
                      <th className="px-3 py-2 text-center font-medium text-gray-700">
                        面值
                      </th>
                      <th className="px-3 py-2 text-center font-medium text-gray-700">
                        有效期
                      </th>
                      <th className="px-3 py-2 text-center font-medium text-gray-700">
                        状态
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {coupons.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-8 text-center text-gray-400"
                        >
                          暂无优惠券
                        </td>
                      </tr>
                    ) : (
                      coupons.map((coupon) => (
                        <tr key={coupon.id}>
                          <td className="px-3 py-2">{coupon.coupon?.name}</td>
                          <td className="px-3 py-2 text-center">
                            {coupon.coupon?.type === 'fixed'
                              ? `¥${coupon.coupon?.value}`
                              : `${coupon.coupon?.value}折`}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {coupon.coupon?.endTime
                              ? new Date(coupon.coupon.endTime).toLocaleDateString(
                                  'zh-CN'
                                )
                              : '-'}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                coupon.status === 'unused'
                                  ? 'bg-green-100 text-green-700'
                                  : coupon.status === 'used'
                                  ? 'bg-gray-100 text-gray-600'
                                  : 'bg-red-100 text-red-600'
                              }`}
                            >
                              {coupon.status === 'unused'
                                ? '未使用'
                                : coupon.status === 'used'
                                ? '已使用'
                                : '已过期'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="积分调整"
        footer={
          <>
            <button
              onClick={() => setAdjustOpen(false)}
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
        {viewingItem && (
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 rounded-lg">
              <div>
                <span className="text-sm text-gray-500">会员：</span>
                <span className="font-medium">{viewingItem.name}</span>
              </div>
              <div className="mt-1">
                <span className="text-sm text-gray-500">当前积分：</span>
                <span className="font-medium text-blue-600">
                  {viewingItem.points.toLocaleString()}
                </span>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                调整积分 <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={adjustPoints}
                onChange={(e) => setAdjustPoints(e.target.value)}
                placeholder="正数增加，负数减少"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                调整原因 <span className="text-red-500">*</span>
              </label>
              <textarea
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="请输入调整原因"
                rows={3}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                required
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default MemberList;
