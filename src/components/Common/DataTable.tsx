import { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Column<T> {
  key: string;
  title: string;
  dataIndex?: keyof T;
  width?: number | string;
  align?: 'left' | 'center' | 'right';
  render?: (value: any, record: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  rowKey?: keyof T | ((record: T) => string);
  pagination?: {
    current: number;
    pageSize: number;
    total: number;
    onChange: (page: number, pageSize: number) => void;
  };
  rowSelection?: {
    selectedRowKeys: string[];
    onChange: (selectedRowKeys: string[], selectedRows: T[]) => void;
  };
  showHeader?: boolean;
  bordered?: boolean;
  className?: string;
  emptyText?: string;
}

export default function DataTable<T extends Record<string, any>>({
  columns,
  data,
  loading = false,
  rowKey = 'id',
  pagination,
  rowSelection,
  showHeader = true,
  bordered = false,
  className,
  emptyText = '暂无数据',
}: DataTableProps<T>) {
  const [selectAll, setSelectAll] = useState(false);

  const getRowKey = (record: T, index: number): string => {
    if (typeof rowKey === 'function') {
      return rowKey(record);
    }
    return String(record[rowKey] ?? index);
  };

  const handleSelectAll = () => {
    if (!rowSelection) return;
    const allKeys = data.map((record, index) => getRowKey(record, index));
    if (selectAll) {
      rowSelection.onChange([], []);
      setSelectAll(false);
    } else {
      rowSelection.onChange(allKeys, data);
      setSelectAll(true);
    }
  };

  const handleSelectRow = (record: T, index: number, checked: boolean) => {
    if (!rowSelection) return;
    const key = getRowKey(record, index);
    let newKeys: string[];
    let newRows: T[];
    if (checked) {
      newKeys = [...rowSelection.selectedRowKeys, key];
      newRows = [...data.filter((r, i) => rowSelection.selectedRowKeys.includes(getRowKey(r, i))), record];
    } else {
      newKeys = rowSelection.selectedRowKeys.filter((k) => k !== key);
      newRows = data.filter((r, i) => {
        const k = getRowKey(r, i);
        return k !== key && rowSelection.selectedRowKeys.includes(k);
      });
    }
    rowSelection.onChange(newKeys, newRows);
    const allKeys = data.map((r, i) => getRowKey(r, i));
    setSelectAll(newKeys.length === allKeys.length && allKeys.length > 0);
  };

  const totalPages = useMemo(() => {
    if (!pagination) return 0;
    return Math.ceil(pagination.total / pagination.pageSize);
  }, [pagination]);

  const renderCell = (column: Column<T>, record: T, index: number) => {
    if (column.render) {
      const value = column.dataIndex ? record[column.dataIndex] : undefined;
      return column.render(value, record, index);
    }
    if (column.dataIndex) {
      return record[column.dataIndex];
    }
    return null;
  };

  const pageNumbers = useMemo(() => {
    if (!pagination || totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const current = pagination.current;
    const pages: (number | string)[] = [1];
    if (current > 3) {
      pages.push('...');
    }
    for (let i = Math.max(2, current - 1); i <= Math.min(totalPages - 1, current + 1); i++) {
      pages.push(i);
    }
    if (current < totalPages - 2) {
      pages.push('...');
    }
    pages.push(totalPages);
    return pages;
  }, [pagination, totalPages]);

  return (
    <div className={cn('bg-white rounded-lg shadow-sm overflow-hidden', className)}>
      <div className="overflow-x-auto">
        <table className={cn('w-full', bordered && 'border-collapse')}>
          {showHeader && (
            <thead className="bg-gray-50">
              <tr>
                {rowSelection && (
                  <th className="px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={selectAll}
                      onChange={handleSelectAll}
                      className="w-4 h-4 text-green-600 rounded border-gray-300 focus:ring-green-500"
                    />
                  </th>
                )}
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className={cn(
                      'px-4 py-3 text-sm font-medium text-gray-600',
                      bordered && 'border border-gray-200',
                      column.align === 'center' && 'text-center',
                      column.align === 'right' && 'text-right'
                    )}
                    style={{ width: column.width }}
                  >
                    {column.title}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td
                  colSpan={columns.length + (rowSelection ? 1 : 0)}
                  className="px-4 py-12 text-center"
                >
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-8 h-8 border-3 border-green-500 border-t-transparent rounded-full animate-spin" />
                    <span className="text-sm text-gray-500">加载中...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (rowSelection ? 1 : 0)}
                  className="px-4 py-12 text-center"
                >
                  <div className="text-gray-400">
                    <svg className="w-12 h-12 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                    <p className="text-sm">{emptyText}</p>
                  </div>
                </td>
              </tr>
            ) : (
              data.map((record, index) => {
                const key = getRowKey(record, index);
                const isSelected = rowSelection?.selectedRowKeys.includes(key);
                return (
                  <tr
                    key={key}
                    className={cn(
                      'transition-colors hover:bg-gray-50',
                      isSelected && 'bg-green-50 hover:bg-green-50'
                    )}
                  >
                    {rowSelection && (
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected || false}
                          onChange={(e) => handleSelectRow(record, index, e.target.checked)}
                          className="w-4 h-4 text-green-600 rounded border-gray-300 focus:ring-green-500"
                        />
                      </td>
                    )}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={cn(
                          'px-4 py-3 text-sm text-gray-700',
                          bordered && 'border border-gray-200',
                          column.align === 'center' && 'text-center',
                          column.align === 'right' && 'text-right'
                        )}
                        style={{ width: column.width }}
                      >
                        {renderCell(column, record, index)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pagination && pagination.total > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-4 py-3 border-t border-gray-100">
          <div className="text-sm text-gray-500">
            共 <span className="font-medium text-gray-700">{pagination.total}</span> 条，
            第 <span className="font-medium text-gray-700">{pagination.current}</span> /{' '}
            <span className="font-medium text-gray-700">{totalPages}</span> 页
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => pagination.onChange(1, pagination.pageSize)}
              disabled={pagination.current === 1}
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => pagination.onChange(pagination.current - 1, pagination.pageSize)}
              disabled={pagination.current === 1}
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1">
              {pageNumbers.map((page, index) => (
                typeof page === 'number' ? (
                  <button
                    key={index}
                    type="button"
                    onClick={() => pagination.onChange(page, pagination.pageSize)}
                    className={cn(
                      'min-w-8 h-8 px-2 text-sm font-medium rounded transition-colors',
                      page === pagination.current
                        ? 'bg-green-500 text-white'
                        : 'text-gray-700 hover:bg-gray-100'
                    )}
                  >
                    {page}
                  </button>
                ) : (
                  <span key={index} className="px-1 text-gray-400">
                    {page}
                  </span>
                )
              ))}
            </div>
            <button
              type="button"
              onClick={() => pagination.onChange(pagination.current + 1, pagination.pageSize)}
              disabled={pagination.current === totalPages}
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => pagination.onChange(totalPages, pagination.pageSize)}
              disabled={pagination.current === totalPages}
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
