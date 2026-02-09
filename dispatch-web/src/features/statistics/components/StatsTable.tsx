import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { StatsTableProps, SortField, PaginationState } from '../types/statistics.types';

export function StatsTable<T extends Record<string, any>>({
  data,
  columns,
  loading = false,
  sortField,
  sortOrder,
  onSort,
  onRowClick,
  pagination,
  onPageChange,
  emptyMessage = '데이터가 없습니다.',
}: StatsTableProps<T>) {
  const renderSortIcon = (field?: SortField) => {
    if (!field || !onSort) return null;

    const isActive = sortField === field;

    return (
      <span className="ml-1 inline-flex flex-col">
        <ChevronUp
          className={`w-3 h-3 -mb-1 ${
            isActive && sortOrder === 'asc' ? 'text-blue-600' : 'text-gray-300'
          }`}
        />
        <ChevronDown
          className={`w-3 h-3 ${
            isActive && sortOrder === 'desc' ? 'text-blue-600' : 'text-gray-300'
          }`}
        />
      </span>
    );
  };

  const handleHeaderClick = (column: (typeof columns)[0]) => {
    if (column.sortable && column.sortField && onSort) {
      onSort(column.sortField);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="p-8 flex justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {columns.map((column) => (
                <th
                  key={String(column.key)}
                  className={`px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider ${
                    column.align === 'center'
                      ? 'text-center'
                      : column.align === 'right'
                      ? 'text-right'
                      : 'text-left'
                  } ${column.sortable ? 'cursor-pointer hover:bg-gray-100 select-none' : ''}`}
                  style={column.width ? { width: column.width } : undefined}
                  onClick={() => handleHeaderClick(column)}
                >
                  <div className="flex items-center gap-1">
                    <span>{column.label}</span>
                    {renderSortIcon(column.sortField)}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-12 text-center text-gray-500">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className={`hover:bg-gray-50 transition-colors ${
                    onRowClick ? 'cursor-pointer' : ''
                  }`}
                  onClick={() => onRowClick?.(row)}
                >
                  {columns.map((column) => {
                    const keyStr = String(column.key);
                    const value = keyStr.includes('.')
                      ? keyStr.split('.').reduce((obj: any, key: string) => obj?.[key], row)
                      : row[column.key as keyof T];

                    return (
                      <td
                        key={String(column.key)}
                        className={`px-6 py-4 whitespace-nowrap text-sm ${
                          column.align === 'center'
                            ? 'text-center'
                            : column.align === 'right'
                            ? 'text-right'
                            : 'text-left'
                        }`}
                      >
                        {column.render ? column.render(value, row) : value}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && onPageChange && (
        <TablePagination
          pagination={pagination}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}

// ========================================
// Table Pagination
// ========================================
interface TablePaginationProps {
  pagination: PaginationState;
  onPageChange: (page: number) => void;
}

export function TablePagination({ pagination, onPageChange }: TablePaginationProps) {
  const { currentPage, totalPages, totalItems, pageSize } = pagination;

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    pages.push(1);

    if (currentPage > 3) {
      pages.push('...');
    }

    for (
      let i = Math.max(2, currentPage - 1);
      i <= Math.min(totalPages - 1, currentPage + 1);
      i++
    ) {
      if (!pages.includes(i)) {
        pages.push(i);
      }
    }

    if (currentPage < totalPages - 2) {
      pages.push('...');
    }

    if (!pages.includes(totalPages)) {
      pages.push(totalPages);
    }

    return pages;
  };

  return (
    <div className="px-6 py-4 border-t flex items-center justify-between bg-gray-50">
      <div className="text-sm text-gray-600">
        {totalItems > 0 ? (
          <>
            <span className="font-medium">{startItem}</span>-
            <span className="font-medium">{endItem}</span> / 총{' '}
            <span className="font-medium">{totalItems}</span>개
          </>
        ) : (
          '결과 없음'
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="p-2 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {getPageNumbers().map((page, index) =>
          page === '...' ? (
            <span key={`ellipsis-${index}`} className="px-3 py-1 text-gray-400">
              ...
            </span>
          ) : (
            <button
              key={page}
              onClick={() => onPageChange(page as number)}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                currentPage === page
                  ? 'bg-blue-600 text-white'
                  : 'hover:bg-gray-200 text-gray-700'
              }`}
            >
              {page}
            </button>
          )
        )}

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="p-2 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ========================================
// Status Badge (상태 배지)
// ========================================
interface StatusBadgeProps {
  status: string;
  colorMap?: Record<string, string>;
  labelMap?: Record<string, string>;
}

const defaultColorMap: Record<string, string> = {
  APPROVED: 'bg-green-100 text-green-800 border-green-200',
  PENDING: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  SUSPENDED: 'bg-red-100 text-red-800 border-red-200',
  BANNED: 'bg-gray-100 text-gray-800 border-gray-200',
  GRADE_1: 'bg-green-100 text-green-800 border-green-200',
  GRADE_2: 'bg-blue-100 text-blue-800 border-blue-200',
  GRADE_3: 'bg-gray-100 text-gray-800 border-gray-200',
};

const defaultLabelMap: Record<string, string> = {
  APPROVED: '승인됨',
  PENDING: '대기중',
  SUSPENDED: '정지됨',
  BANNED: '퇴장',
  GRADE_1: '1등급',
  GRADE_2: '2등급',
  GRADE_3: '3등급',
};

export function StatusBadge({
  status,
  colorMap = defaultColorMap,
  labelMap = defaultLabelMap,
}: StatusBadgeProps) {
  const color = colorMap[status] || 'bg-gray-100 text-gray-800 border-gray-200';
  const label = labelMap[status] || status;

  return (
    <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${color}`}>
      {label}
    </span>
  );
}

// ========================================
// Warning Badge (경고 배지)
// ========================================
interface WarningBadgeProps {
  count: number;
}

export function WarningBadge({ count }: WarningBadgeProps) {
  if (count === 0) {
    return <span className="text-gray-400">-</span>;
  }

  return (
    <span className="flex items-center text-orange-600 font-medium">
      <span className="w-5 h-5 bg-orange-100 rounded-full flex items-center justify-center text-xs mr-1">
        !
      </span>
      {count}
    </span>
  );
}

// ========================================
// Rating Display (평점 표시)
// ========================================
interface RatingDisplayProps {
  rating: number;
  totalRatings?: number;
  showTotal?: boolean;
}

export function RatingDisplay({ rating, totalRatings, showTotal = true }: RatingDisplayProps) {
  return (
    <div className="flex items-center gap-1">
      <svg
        className="w-4 h-4 text-yellow-400 fill-yellow-400"
        viewBox="0 0 20 20"
      >
        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
      </svg>
      <span className="text-sm font-medium">{rating.toFixed(1)}</span>
      {showTotal && totalRatings !== undefined && (
        <span className="text-xs text-gray-500">({totalRatings})</span>
      )}
    </div>
  );
}

// ========================================
// Count Display with Icon (아이콘 카운트)
// ========================================
interface CountDisplayProps {
  count: number;
  icon: React.ReactNode;
  color?: 'green' | 'red' | 'blue' | 'gray';
}

const countColorMap = {
  green: 'text-green-600',
  red: 'text-red-600',
  blue: 'text-blue-600',
  gray: 'text-gray-600',
};

export function CountDisplay({ count, icon, color = 'gray' }: CountDisplayProps) {
  return (
    <span className={`flex items-center font-medium ${countColorMap[color]}`}>
      {icon}
      <span className="ml-1">{count}</span>
    </span>
  );
}

// ========================================
// Active Status Indicator (활동 상태)
// ========================================
interface ActiveStatusProps {
  isActive: boolean;
}

export function ActiveStatus({ isActive }: ActiveStatusProps) {
  return (
    <span
      className={`px-3 py-1 text-xs font-semibold rounded-full border ${
        isActive
          ? 'bg-green-100 text-green-800 border-green-200'
          : 'bg-gray-100 text-gray-800 border-gray-200'
      }`}
    >
      {isActive ? '활동 중' : '비활동'}
    </span>
  );
}
