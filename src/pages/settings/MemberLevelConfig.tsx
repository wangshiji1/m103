import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Edit2, Trash2, ArrowUpDown, History, Palette } from 'lucide-react';
import { DataTable, Column, Modal, ConfirmDialog } from '@/components/Common';
import { members } from '@/api';
import type { MemberLevel, MemberUpgradeLog } from '../../../shared/types';

const presetColors = [
  '#6B7280',
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#84CC16',
  '#10B981',
  '#06B6D4',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#F43F5E',
];

const MemberLevelConfig: React.FC = () => {
  const [levels, setLevels] = useState<MemberLevel[]>([]);
  const [levelsLoading, setLevelsLoading] = useState(false);
  const [logs, setLogs] = useState<MemberUpgradeLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logPage, setLogPage] = useState(1);
  const [logPageSize] = useState(10);
  const [logTotal, setLogTotal] = useState(0);
  const [activeTab, setActiveTab] = useState<'config' | 'log'>('config');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLevel, setEditingLevel] = useState<MemberLevel | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmType, setConfirmType] = useState<'delete' | 'autoUpgrade'>('delete');
  const [targetLevel, setTargetLevel] = useState<MemberLevel | null>(null);
  const [upgradeResult, setUpgradeResult] = useState<{ upgradeCount: number; downgradeCount: number; totalProcessed: number } | null>(null);

  const [form, setForm] = useState({
    level: 1,
    name: '',
    minPoints: 0,
    maxPoints: 0,
    discountRate: 1,
    color: '#6B7280',
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const loadLevels = useCallback(async () => {
    setLevelsLoading(true);
    try {
      const res = await members.getLevels();
      setLevels(res.sort((a, b) => a.level - b.level));
    } catch (error: unknown) {
      console.error('加载等级配置失败:', error);
    } finally {
      setLevelsLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await members.getUpgradeLog({
        page: logPage,
        pageSize: logPageSize,
      });
      setLogs(res.list);
      setLogTotal(res.total);
    } catch (error: unknown) {
      console.error('加载升级日志失败:', error);
    } finally {
      setLogsLoading(false);
    }
  }, [logPage, logPageSize]);

  useEffect(() => {
    loadLevels();
  }, [loadLevels]);

  useEffect(() => {
    if (activeTab === 'log') {
      loadLogs();
    }
  }, [activeTab, loadLogs]);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (form.level < 0) {
      errors.level = '等级值不能为负数';
    }

    if (!form.name.trim()) {
      errors.name = '请输入等级名称';
    }

    if (form.minPoints < 0) {
      errors.minPoints = '最低消费额不能为负数';
    }

    if (form.maxPoints < 0) {
      errors.maxPoints = '最高消费额不能为负数';
    }

    if (form.maxPoints > 0 && form.minPoints >= form.maxPoints) {
      errors.maxPoints = '最高消费额必须大于最低消费额';
    }

    if (form.discountRate <= 0 || form.discountRate > 1) {
      errors.discountRate = '折扣率必须在 0-1 之间';
    }

    const levelConflict = levels.find(
      (l) => l.level === form.level && l.id !== editingLevel?.id
    );
    if (levelConflict) {
      errors.level = '该等级值已存在，请使用其他等级值';
    }

    const overlap = levels.find((l) => {
      if (l.id === editingLevel?.id) return false;
      const currentMin = form.minPoints;
      const currentMax = form.maxPoints === 0 ? Infinity : form.maxPoints;
      const existingMin = l.minPoints;
      const existingMax = l.maxPoints === 0 ? Infinity : l.maxPoints;
      return !(currentMax <= existingMin || currentMin >= existingMax);
    });
    if (overlap) {
      errors.minPoints = '消费区间与其他等级重叠';
      errors.maxPoints = '消费区间与其他等级重叠';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAdd = () => {
    const maxLevel = levels.length > 0 ? Math.max(...levels.map((l) => l.level)) : 0;
    const maxPoints = levels.length > 0 ? Math.max(...levels.map((l) => l.maxPoints)) : 0;
    setEditingLevel(null);
    setForm({
      level: maxLevel + 1,
      name: '',
      minPoints: maxPoints,
      maxPoints: maxPoints + 1000,
      discountRate: 1,
      color: presetColors[levels.length % presetColors.length],
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const handleEdit = (level: MemberLevel) => {
    setEditingLevel(level);
    setForm({
      level: level.level,
      name: level.name,
      minPoints: level.minPoints,
      maxPoints: level.maxPoints,
      discountRate: level.discountRate,
      color: level.color,
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const handleDelete = (level: MemberLevel) => {
    setTargetLevel(level);
    setConfirmType('delete');
    setConfirmOpen(true);
  };

  const handleAutoUpgrade = () => {
    setConfirmType('autoUpgrade');
    setConfirmOpen(true);
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      if (editingLevel) {
        await members.saveLevel({
          id: editingLevel.id,
          ...form,
        });
      } else {
        await members.saveLevel(form);
      }
      setModalOpen(false);
      loadLevels();
    } catch (error: unknown) {
      console.error('保存失败:', error);
    }
  };

  const handleConfirm = async () => {
    try {
      if (confirmType === 'delete' && targetLevel) {
        await members.deleteLevel(targetLevel.id);
        loadLevels();
      } else if (confirmType === 'autoUpgrade') {
        const result = await members.autoUpgrade();
        setUpgradeResult(result);
        loadLevels();
        if (activeTab === 'log') {
          loadLogs();
        }
      }
    } catch (error: unknown) {
      console.error('操作失败:', error);
    } finally {
      setConfirmOpen(false);
      setTargetLevel(null);
    }
  };

  const levelColumns: Column<MemberLevel>[] = [
    {
      key: 'level',
      title: '等级',
      align: 'center',
      width: 80,
      render: (_, r) => (
        <span className="inline-flex items-center justify-center w-8 h-8 rounded-full text-white text-sm font-bold" style={{ backgroundColor: r.color }}>
          {r.level}
        </span>
      ),
    },
    {
      key: 'name',
      title: '名称',
      dataIndex: 'name',
      render: (v, r) => (
        <div className="flex items-center gap-2">
          <span
            className="inline-block w-3 h-3 rounded-full"
            style={{ backgroundColor: r.color }}
          />
          <span className="font-medium">{v}</span>
        </div>
      ),
    },
    {
      key: 'range',
      title: '消费区间',
      align: 'center',
      render: (_, r) => {
        const min = r.minPoints.toLocaleString();
        const max = r.maxPoints === 0 ? '∞' : r.maxPoints.toLocaleString();
        return <span className="text-gray-700">¥{min} - ¥{max}</span>;
      },
    },
    {
      key: 'discountRate',
      title: '折扣率',
      align: 'center',
      render: (_, r) => (
        <span className="text-blue-600 font-medium">
          {(r.discountRate * 10).toFixed(1)}折
        </span>
      ),
    },
    {
      key: 'color',
      title: '颜色标签',
      align: 'center',
      render: (_, r) => (
        <div className="flex items-center justify-center gap-2">
          <span
            className="inline-block w-6 h-6 rounded-full border-2 border-white shadow"
            style={{ backgroundColor: r.color }}
          />
          <span className="text-xs text-gray-500 font-mono">{r.color}</span>
        </div>
      ),
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (v) => new Date(v as string).toLocaleString('zh-CN'),
    },
    {
      key: 'actions',
      title: '操作',
      align: 'center',
      width: 140,
      render: (_, r) => (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => handleEdit(r)}
            className="flex items-center gap-1 px-2 py-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
          >
            <Edit2 className="w-4 h-4" />
            编辑
          </button>
          <button
            onClick={() => handleDelete(r)}
            className="flex items-center gap-1 px-2 py-1 text-red-600 hover:bg-red-50 rounded transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            删除
          </button>
        </div>
      ),
    },
  ];

  const logColumns: Column<MemberUpgradeLog>[] = [
    {
      key: 'memberName',
      title: '会员姓名',
      dataIndex: 'memberName',
      render: (v, r) => (
        <div>
          <div className="font-medium text-gray-900">{v}</div>
          <div className="text-xs text-gray-500">{r.memberNo}</div>
        </div>
      ),
    },
    {
      key: 'oldLevel',
      title: '原等级',
      align: 'center',
      render: (_, r) => (
        <span className="text-gray-600">{r.oldLevelName || `Lv.${r.oldLevel}`}</span>
      ),
    },
    {
      key: 'arrow',
      title: '',
      align: 'center',
      width: 40,
      render: () => <ArrowUpDown className="w-4 h-4 text-gray-400 mx-auto" />,
    },
    {
      key: 'newLevel',
      title: '新等级',
      align: 'center',
      render: (_, r) => (
        <span className="text-gray-900 font-medium">{r.newLevelName || `Lv.${r.newLevel}`}</span>
      ),
    },
    {
      key: 'upgradeType',
      title: '变更类型',
      align: 'center',
      render: (_, r) => (
        <span
          className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
            r.upgradeType === 'upgrade'
              ? 'bg-green-100 text-green-700'
              : 'bg-orange-100 text-orange-700'
          }`}
        >
          {r.upgradeType === 'upgrade' ? '升级' : '降级'}
        </span>
      ),
    },
    {
      key: 'totalConsumption',
      title: '消费额',
      align: 'right',
      render: (_, r) => (
        <span className="font-medium text-gray-900">
          ¥{r.totalConsumption.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'operatorName',
      title: '操作人',
      align: 'center',
      render: (v) => v || '系统自动',
    },
    {
      key: 'createdAt',
      title: '操作时间',
      render: (v) => new Date(v as string).toLocaleString('zh-CN'),
    },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">会员等级配置</h1>
        <div className="flex items-center gap-2 mb-4">
          <button
            onClick={() => setActiveTab('config')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              activeTab === 'config'
                ? 'bg-green-500 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            等级配置
          </button>
          <button
            onClick={() => setActiveTab('log')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
              activeTab === 'log'
                ? 'bg-green-500 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <History className="w-4 h-4" />
            升级日志
          </button>
        </div>
        {activeTab === 'config' && (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1" />
            <button
              onClick={handleAutoUpgrade}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors"
            >
              <ArrowUpDown className="w-4 h-4" />
              自动升级
            </button>
            <button
              onClick={handleAdd}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              新增等级
            </button>
          </div>
        )}
      </div>

      {upgradeResult && (
        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div>
                <span className="text-gray-600">处理会员：</span>
                <span className="font-bold text-gray-900">{upgradeResult.totalProcessed} 人</span>
              </div>
              <div>
                <span className="text-gray-600">升级：</span>
                <span className="font-bold text-green-600">{upgradeResult.upgradeCount} 人</span>
              </div>
              <div>
                <span className="text-gray-600">降级：</span>
                <span className="font-bold text-orange-600">{upgradeResult.downgradeCount} 人</span>
              </div>
            </div>
            <button
              onClick={() => setUpgradeResult(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {activeTab === 'config' ? (
        <div className="bg-white rounded-lg border border-gray-200">
          <DataTable<MemberLevel>
            columns={levelColumns}
            data={levels}
            loading={levelsLoading}
            rowKey="id"
            emptyText="暂无等级配置，请点击'新增等级'添加"
          />
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200">
          <DataTable<MemberUpgradeLog>
            columns={logColumns}
            data={logs}
            loading={logsLoading}
            rowKey="id"
            emptyText="暂无升级日志"
            pagination={{
              current: logPage,
              pageSize: logPageSize,
              total: logTotal,
              onChange: (p) => setLogPage(p),
            }}
          />
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingLevel ? '编辑等级' : '新增等级'}
        width={560}
        footer={
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              取消
            </button>
            <button
              onClick={handleSubmit}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              确定
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                等级值 <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                value={form.level}
                onChange={(e) => setForm({ ...form, level: parseInt(e.target.value) || 0 })}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  formErrors.level ? 'border-red-500' : 'border-gray-200'
                }`}
                placeholder="请输入等级值"
              />
              {formErrors.level && (
                <p className="mt-1 text-xs text-red-500">{formErrors.level}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                等级名称 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  formErrors.name ? 'border-red-500' : 'border-gray-200'
                }`}
                placeholder="如：普通会员、银卡、金卡"
              />
              {formErrors.name && (
                <p className="mt-1 text-xs text-red-500">{formErrors.name}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                最低消费额 <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">¥</span>
                <input
                  type="number"
                  min="0"
                  value={form.minPoints}
                  onChange={(e) => setForm({ ...form, minPoints: parseFloat(e.target.value) || 0 })}
                  className={`w-full pl-8 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    formErrors.minPoints ? 'border-red-500' : 'border-gray-200'
                  }`}
                  placeholder="0"
                />
              </div>
              {formErrors.minPoints && (
                <p className="mt-1 text-xs text-red-500">{formErrors.minPoints}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                最高消费额 <span className="text-red-500">*</span>
                <span className="text-gray-400 text-xs ml-1">（0表示不限制）</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">¥</span>
                <input
                  type="number"
                  min="0"
                  value={form.maxPoints}
                  onChange={(e) => setForm({ ...form, maxPoints: parseFloat(e.target.value) || 0 })}
                  className={`w-full pl-8 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    formErrors.maxPoints ? 'border-red-500' : 'border-gray-200'
                  }`}
                  placeholder="0表示不限制"
                />
              </div>
              {formErrors.maxPoints && (
                <p className="mt-1 text-xs text-red-500">{formErrors.maxPoints}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                折扣率 <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="1"
                  value={form.discountRate}
                  onChange={(e) => setForm({ ...form, discountRate: parseFloat(e.target.value) || 0 })}
                  className={`w-full px-3 py-2 pr-12 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    formErrors.discountRate ? 'border-red-500' : 'border-gray-200'
                  }`}
                  placeholder="0.95"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                  ({(form.discountRate * 10).toFixed(1)}折)
                </span>
              </div>
              {formErrors.discountRate && (
                <p className="mt-1 text-xs text-red-500">{formErrors.discountRate}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                颜色 <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <input
                    type="color"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    className="w-10 h-10 rounded-lg cursor-pointer border-0 p-0"
                  />
                </div>
                <input
                  type="text"
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="flex-1 px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                  placeholder="#6B7280"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
              <Palette className="w-4 h-4" />
              预设颜色
            </label>
            <div className="flex flex-wrap gap-2">
              {presetColors.map((color) => (
                <button
                  key={color}
                  onClick={() => setForm({ ...form, color })}
                  className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${
                    form.color === color ? 'border-blue-500 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <div className="p-3 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-700">
              <strong>预览：</strong>
              <span
                className="inline-flex items-center ml-2 px-2 py-0.5 rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: form.color }}
              >
                Lv.{form.level} {form.name || '等级名称'}
              </span>
              <span className="ml-2 text-blue-600">
                折扣 {(form.discountRate * 10).toFixed(1)}折
              </span>
            </p>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title={
          confirmType === 'delete'
            ? '删除等级'
            : '执行自动升级'
        }
        message={
          confirmType === 'delete'
            ? `确定要删除等级「${targetLevel?.name}」吗？删除后该等级的会员将被调整到其他等级。`
            : '确定要执行会员等级自动升降级吗？系统将根据所有会员的累计消费额自动调整其等级。'
        }
        confirmText="确定"
        cancelText="取消"
        type={confirmType === 'delete' ? 'danger' : 'warning'}
      />
    </div>
  );
};

export default MemberLevelConfig;
