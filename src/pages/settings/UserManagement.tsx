import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Key, Ban, CheckCircle, UserCog } from 'lucide-react';
import { DataTable, Column, Modal, ConfirmDialog } from '@/components/Common';
import { users } from '@/api';
import type { User } from '../../../shared/types';

const roleMap: Record<string, { label: string; color: string }> = {
  admin: { label: '管理员', color: 'bg-purple-100 text-purple-700' },
  cashier: { label: '收银员', color: 'bg-blue-100 text-blue-700' },
  warehouse: { label: '仓管员', color: 'bg-green-100 text-green-700' },
};

const statusMap: Record<string, { label: string; color: string }> = {
  active: { label: '正常', color: 'bg-green-100 text-green-700' },
  disabled: { label: '禁用', color: 'bg-gray-100 text-gray-700' },
};

const UserManagement: React.FC = () => {
  const [data, setData] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmType, setConfirmType] = useState<'delete' | 'reset' | 'toggle'>('delete');
  const [targetUser, setTargetUser] = useState<User | null>(null);

  const [form, setForm] = useState({
    username: '',
    name: '',
    role: 'cashier' as User['role'],
    password: '',
  });

  useEffect(() => {
    loadData();
  }, [page, pageSize, keyword]);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await users.getList({
        page,
        pageSize,
        keyword: keyword || undefined,
      });
      setData(res.list);
      setTotal(res.total);
    } catch (error) {
      console.error('加载用户列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingUser(null);
    setForm({ username: '', name: '', role: 'cashier', password: '' });
    setModalOpen(true);
  };

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setForm({
      username: user.username,
      name: user.name,
      role: user.role,
      password: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      if (editingUser) {
        await users.update(editingUser.id, {
          name: form.name,
          role: form.role,
          ...(form.password ? { password: form.password } : {}),
        });
      } else {
        await users.create({
          username: form.username,
          name: form.name,
          role: form.role,
          status: 'active',
          password: form.password,
        });
      }
      setModalOpen(false);
      loadData();
    } catch (error) {
      console.error('保存失败:', error);
    }
  };

  const handleResetPassword = (user: User) => {
    setTargetUser(user);
    setConfirmType('reset');
    setConfirmOpen(true);
  };

  const handleToggleStatus = (user: User) => {
    setTargetUser(user);
    setConfirmType('toggle');
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    if (!targetUser) return;
    try {
      if (confirmType === 'reset') {
        await users.resetPassword(targetUser.id, '123456');
      } else if (confirmType === 'toggle') {
        if (targetUser.status === 'active') {
          await users.disable(targetUser.id);
        } else {
          await users.enable(targetUser.id);
        }
      }
      loadData();
    } catch (error) {
      console.error('操作失败:', error);
    } finally {
      setConfirmOpen(false);
      setTargetUser(null);
    }
  };

  const columns: Column<User>[] = [
    { key: 'username', title: '用户名', dataIndex: 'username' },
    { key: 'name', title: '姓名', dataIndex: 'name' },
    {
      key: 'role',
      title: '角色',
      align: 'center',
      render: (r) => {
        const role = roleMap[r.role] || roleMap.cashier;
        return (
          <span
            className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${role.color}`}
          >
            {role.label}
          </span>
        );
      },
    },
    {
      key: 'status',
      title: '状态',
      align: 'center',
      render: (r) => {
        const status = statusMap[r.status] || statusMap.disabled;
        return (
          <span
            className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${status.color}`}
          >
            {status.label}
          </span>
        );
      },
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (r) => new Date(r.createdAt).toLocaleString('zh-CN'),
    },
    {
      key: 'actions',
      title: '操作',
      align: 'center',
      width: 200,
      render: (r) => (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => handleEdit(r)}
            className="flex items-center gap-1 px-2 py-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
          >
            <Edit2 className="w-4 h-4" />
            编辑
          </button>
          <button
            onClick={() => handleResetPassword(r)}
            className="flex items-center gap-1 px-2 py-1 text-amber-600 hover:bg-amber-50 rounded transition-colors"
          >
            <Key className="w-4 h-4" />
            重置密码
          </button>
          {r.status === 'active' ? (
            <button
              onClick={() => handleToggleStatus(r)}
              className="flex items-center gap-1 px-2 py-1 text-red-600 hover:bg-red-50 rounded transition-colors"
            >
              <Ban className="w-4 h-4" />
              禁用
            </button>
          ) : (
            <button
              onClick={() => handleToggleStatus(r)}
              className="flex items-center gap-1 px-2 py-1 text-green-600 hover:bg-green-50 rounded transition-colors"
            >
              <CheckCircle className="w-4 h-4" />
              启用
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">用户管理</h1>
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="搜索用户名、姓名..."
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex-1" />
          <button
            onClick={handleAdd}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            新增用户
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <DataTable<User>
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
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? '编辑用户' : '新增用户'}
        width={600}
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
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              用户名
            </label>
            <input
              type="text"
              value={form.username}
              onChange={(e) =>
                setForm({ ...form, username: e.target.value })
              }
              disabled={!!editingUser}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                editingUser ? 'bg-gray-100' : 'border-gray-200'
              }`}
              placeholder="请输入用户名"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              姓名
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="请输入姓名"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              角色
            </label>
            <select
              value={form.role}
              onChange={(e) =>
                setForm({ ...form, role: e.target.value as User['role'] })
              }
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="admin">管理员</option>
              <option value="cashier">收银员</option>
              <option value="warehouse">仓管员</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              密码 {editingUser && <span className="text-gray-400 text-xs">（不修改请留空）</span>}
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) =>
                setForm({ ...form, password: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder={editingUser ? '请输入新密码' : '请输入密码'}
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title={
          confirmType === 'reset'
            ? '重置密码'
            : confirmType === 'toggle' && targetUser?.status === 'active'
            ? '禁用用户'
            : '启用用户'
        }
        message={
          confirmType === 'reset'
            ? `确定要重置用户「${targetUser?.name}」的密码吗？重置后密码为 123456。`
            : confirmType === 'toggle' && targetUser?.status === 'active'
            ? `确定要禁用用户「${targetUser?.name}」吗？禁用后该用户将无法登录。`
            : `确定要启用用户「${targetUser?.name}」吗？`
        }
        confirmText="确定"
        cancelText="取消"
        type={
          confirmType === 'toggle' && targetUser?.status === 'active'
            ? 'danger'
            : 'warning'
        }
      />
    </div>
  );
};

export default UserManagement;
