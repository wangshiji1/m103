import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, GripVertical, Package } from 'lucide-react';
import { DataTable, Column, Modal, ConfirmDialog } from '@/components/Common';
import { categories } from '@/api';
import type { Category } from '../../../shared/types';

const CategoryList: React.FC = () => {
  const [data, setData] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Category | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ name: '', sort: 0 });
  const [draggedItem, setDraggedItem] = useState<Category | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await categories.getList();
      setData(res.sort((a, b) => a.sort - b.sort));
    } catch (error) {
      console.error('加载分类列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingItem(null);
    setFormData({ name: '', sort: data.length + 1 });
    setModalOpen(true);
  };

  const handleEdit = (item: Category) => {
    setEditingItem(item);
    setFormData({ name: item.name, sort: item.sort });
    setModalOpen(true);
  };

  const handleDelete = (id: number) => {
    setDeleteId(id);
    setConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (deleteId) {
      try {
        await categories.remove(deleteId);
        loadData();
      } catch (error) {
        console.error('删除分类失败:', error);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await categories.update(editingItem.id, formData);
      } else {
        await categories.create(formData);
      }
      setModalOpen(false);
      loadData();
    } catch (error) {
      console.error('保存分类失败:', error);
    }
  };

  const handleDragStart = (item: Category) => {
    setDraggedItem(item);
  };

  const handleDragOver = (e: React.DragEvent, targetItem: Category) => {
    e.preventDefault();
    if (!draggedItem || draggedItem.id === targetItem.id) return;

    const newData = [...data];
    const draggedIndex = newData.findIndex((d) => d.id === draggedItem.id);
    const targetIndex = newData.findIndex((d) => d.id === targetItem.id);

    const [removed] = newData.splice(draggedIndex, 1);
    newData.splice(targetIndex, 0, removed);

    const updatedData = newData.map((item, index) => ({
      ...item,
      sort: index + 1,
    }));

    setData(updatedData);
  };

  const handleDragEnd = async () => {
    if (draggedItem) {
      try {
        for (const item of data) {
          await categories.update(item.id, { sort: item.sort });
        }
      } catch (error) {
        console.error('更新排序失败:', error);
        loadData();
      }
    }
    setDraggedItem(null);
  };

  const columns: Column<Category>[] = [
    {
      key: 'sort',
      title: '排序',
      width: 60,
      align: 'center',
      render: (record) => (
        <div
          draggable
          onDragStart={() => handleDragStart(record)}
          onDragOver={(e) => handleDragOver(e, record)}
          onDragEnd={handleDragEnd}
          className="cursor-move text-gray-400 hover:text-gray-600 transition-colors"
        >
          <GripVertical className="w-4 h-4" />
        </div>
      ),
    },
    { key: 'name', title: '分类名称', dataIndex: 'name' },
    {
      key: 'productCount',
      title: '商品数量',
      align: 'center',
      render: () => (
        <div className="flex items-center justify-center gap-1 text-gray-600">
          <Package className="w-4 h-4" />
          <span>-</span>
        </div>
      ),
    },
    {
      key: 'action',
      title: '操作',
      width: 120,
      align: 'center',
      render: (record) => (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => handleEdit(record)}
            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="编辑"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete(record.id)}
            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="删除"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">商品分类</h1>
        <div className="flex items-center gap-4">
          <p className="text-sm text-gray-500">提示：拖拽左侧图标可调整排序</p>
          <div className="flex-1" />
          <button
            onClick={handleAdd}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            新增分类
          </button>
        </div>
      </div>

      <DataTable<Category>
        columns={columns}
        data={data}
        loading={loading}
        rowKey="id"
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? '编辑分类' : '新增分类'}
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
              分类名称 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="请输入分类名称"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              排序
            </label>
            <input
              type="number"
              min="1"
              value={formData.sort}
              onChange={(e) =>
                setFormData({ ...formData, sort: Number(e.target.value) })
              }
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={confirmDelete}
        title="确认删除"
        message="确定要删除这个分类吗？如果分类下有商品，将无法删除。"
        type="danger"
        confirmText="删除"
      />
    </div>
  );
};

export default CategoryList;
