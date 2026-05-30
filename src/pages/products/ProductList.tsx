import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Trash2, Filter } from 'lucide-react';
import { DataTable, Column, Modal, ConfirmDialog } from '@/components/Common';
import { products, categories } from '@/api';
import type { Product, Category } from '../../../shared/types';

const ProductList: React.FC = () => {
  const [data, setData] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [categoryList, setCategoryList] = useState<Category[]>([]);
  const [keyword, setKeyword] = useState('');
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Product | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    barcode: '',
    name: '',
    categoryId: 0,
    price: '',
    cost: '',
    unit: '',
    isWeighed: false,
    shelfLife: '',
  });

  useEffect(() => {
    loadData();
    loadCategories();
  }, [page, pageSize, keyword, categoryId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await products.getList({
        page,
        pageSize,
        keyword: keyword || undefined,
        categoryId,
      });
      setData(res.list);
      setTotal(res.total);
    } catch (error) {
      console.error('加载商品列表失败:', error);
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

  const handleAdd = () => {
    setEditingItem(null);
    setFormData({
      barcode: '',
      name: '',
      categoryId: categoryList[0]?.id || 0,
      price: '',
      cost: '',
      unit: '',
      isWeighed: false,
      shelfLife: '',
    });
    setModalOpen(true);
  };

  const handleEdit = (item: Product) => {
    setEditingItem(item);
    setFormData({
      barcode: item.barcode,
      name: item.name,
      categoryId: item.categoryId,
      price: item.price.toString(),
      cost: item.cost.toString(),
      unit: item.unit,
      isWeighed: item.isWeighed,
      shelfLife: item.shelfLife.toString(),
    });
    setModalOpen(true);
  };

  const handleDelete = (id: number) => {
    setDeleteId(id);
    setConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (deleteId) {
      try {
        await products.remove(deleteId);
        loadData();
      } catch (error) {
        console.error('删除商品失败:', error);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const submitData = {
        barcode: formData.barcode,
        name: formData.name,
        categoryId: formData.categoryId,
        price: Number(formData.price),
        cost: Number(formData.cost),
        unit: formData.unit,
        isWeighed: formData.isWeighed,
        shelfLife: Number(formData.shelfLife),
      };
      if (editingItem) {
        await products.update(editingItem.id, submitData);
      } else {
        await products.create(submitData);
      }
      setModalOpen(false);
      loadData();
    } catch (error) {
      console.error('保存商品失败:', error);
    }
  };

  const columns: Column<Product>[] = [
    { key: 'barcode', title: '条码', dataIndex: 'barcode' },
    { key: 'name', title: '商品名称', dataIndex: 'name' },
    {
      key: 'categoryName',
      title: '分类',
      render: (record) => {
        const cat = categoryList.find((c) => c.id === record.categoryId);
        return cat?.name || record.categoryName || '-';
      },
    },
    {
      key: 'price',
      title: '售价',
      dataIndex: 'price',
      align: 'right',
      render: (r) => `¥${Number(r.price).toFixed(2)}`,
    },
    {
      key: 'cost',
      title: '成本',
      dataIndex: 'cost',
      align: 'right',
      render: (r) => `¥${Number(r.cost).toFixed(2)}`,
    },
    { key: 'unit', title: '单位', dataIndex: 'unit' },
    {
      key: 'isWeighed',
      title: '是否称重',
      align: 'center',
      render: (r) => (
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${
            r.isWeighed
              ? 'bg-green-100 text-green-700'
              : 'bg-gray-100 text-gray-600'
          }`}
        >
          {r.isWeighed ? '是' : '否'}
        </span>
      ),
    },
    {
      key: 'shelfLife',
      title: '保质期',
      align: 'center',
      render: (r) => `${r.shelfLife}天`,
    },
    {
      key: 'createdAt',
      title: '创建时间',
      dataIndex: 'createdAt',
      render: (r) => new Date(r.createdAt).toLocaleString('zh-CN'),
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
        <h1 className="text-2xl font-bold text-gray-900 mb-4">商品管理</h1>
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
          <button
            onClick={handleAdd}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            新增商品
          </button>
        </div>
      </div>

      <DataTable<Product>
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
        title={editingItem ? '编辑商品' : '新增商品'}
        width={800}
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
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                条码 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.barcode}
                onChange={(e) =>
                  setFormData({ ...formData, barcode: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                商品名称 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                分类 <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.categoryId}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    categoryId: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {categoryList.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                售价 <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={formData.price}
                onChange={(e) =>
                  setFormData({ ...formData, price: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                成本 <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={formData.cost}
                onChange={(e) =>
                  setFormData({ ...formData, cost: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                单位 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="如：个、斤、瓶"
                value={formData.unit}
                onChange={(e) =>
                  setFormData({ ...formData, unit: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                保质期（天） <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                required
                value={formData.shelfLife}
                onChange={(e) =>
                  setFormData({ ...formData, shelfLife: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isWeighed}
                  onChange={(e) =>
                    setFormData({ ...formData, isWeighed: e.target.checked })
                  }
                  className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm font-medium text-gray-700">
                  是否称重商品
                </span>
              </label>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={confirmDelete}
        title="确认删除"
        message="确定要删除这个商品吗？此操作不可恢复。"
        type="danger"
        confirmText="删除"
      />
    </div>
  );
};

export default ProductList;
