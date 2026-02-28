import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DollarSign,
  Users,
  TrendingUp,
  TrendingDown,
  CheckCircle,
  XCircle,
  Clock,
  Star,
  AlertTriangle,
  ChevronRight,
  Search,
  ArrowUpDown,
  Download,
} from 'lucide-react';

import { DateRangePicker } from './DateRangePicker';
import { useSettlementFilter } from '../hooks/useSettlementFilter';
import {
  IDriverSettlementStats,
  ISettlementSummary,
  SettlementSortField,
  formatCurrency,
  formatCompactCurrency,
} from '../types/settlement.types';
import {
  getSettlementSummary,
  getDriverSettlementStats,
  getMySettlementSummary,
  getMyDriverSettlementStats,
  SettlementSummary,
  DriverSettlementStats,
} from '../../../api/statistics';
import { CompletionRateBar } from './StatsCard';
import { WarningBadge } from './StatsTable';
import { DriverGradeLabels } from '../../../types';

interface SettlementTabProps {
  userType: 'ADMIN' | 'COMPANY';
}

export function SettlementTab({ userType }: SettlementTabProps) {
  const navigate = useNavigate();
  const isAdmin = userType === 'ADMIN';

  // 필터 상태 관리
  const {
    filters,
    dateRange,
    preset,
    setPreset,
    setCustomDateRange,
    setKeyword,
    setSort,
    setPage,
    setPageSize,
    resetFilters,
    dateRangeLabel,
    isCustomRange,
  } = useSettlementFilter({ syncWithUrl: true });

  // 데이터 상태
  const [summary, setSummary] = useState<SettlementSummary | null>(null);
  const [driverStats, setDriverStats] = useState<DriverSettlementStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 검색어 상태 (디바운싱)
  const [searchInput, setSearchInput] = useState('');

  // 데이터 로드
  useEffect(() => {
    loadData();
  }, [filters.startDate, filters.endDate, userType]);

  const loadData = async () => {
    setLoading(true);
    setError(null);

    try {
      const params = {
        startDate: filters.startDate,
        endDate: filters.endDate,
      };

      if (isAdmin) {
        const [summaryRes, driversRes] = await Promise.all([
          getSettlementSummary(params),
          getDriverSettlementStats(params),
        ]);
        setSummary(summaryRes);
        setDriverStats(driversRes);
      } else {
        const [summaryRes, driversRes] = await Promise.all([
          getMySettlementSummary(params),
          getMyDriverSettlementStats(params),
        ]);
        setSummary(summaryRes);
        setDriverStats(driversRes);
      }
    } catch (err) {
      console.error('Failed to load settlement data:', err);
      setError('정산 데이터를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 검색 디바운싱
  useEffect(() => {
    const timer = setTimeout(() => {
      setKeyword(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, setKeyword]);

  // 필터링 및 정렬
  const filteredAndSortedDrivers = useMemo(() => {
    let result = [...driverStats];

    // 검색 필터
    if (filters.keyword) {
      const query = filters.keyword.toLowerCase();
      result = result.filter(
        (d) =>
          d.driverName.toLowerCase().includes(query) ||
          d.phone?.includes(query)
      );
    }

    // 정렬
    const { sortField, sortOrder } = filters;
    if (sortField) {
      result.sort((a, b) => {
        let aVal: any = a[sortField as keyof DriverSettlementStats];
        let bVal: any = b[sortField as keyof DriverSettlementStats];

        if (typeof aVal === 'string') {
          aVal = aVal.toLowerCase();
          bVal = bVal?.toLowerCase() || '';
        }

        if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [driverStats, filters.keyword, filters.sortField, filters.sortOrder]);

  // 페이지네이션
  const paginatedDrivers = useMemo(() => {
    const start = ((filters.page || 1) - 1) * (filters.pageSize || 20);
    return filteredAndSortedDrivers.slice(start, start + (filters.pageSize || 20));
  }, [filteredAndSortedDrivers, filters.page, filters.pageSize]);

  const totalPages = Math.ceil(filteredAndSortedDrivers.length / (filters.pageSize || 20));

  // 장비 공급사 상세 페이지로 이동
  const handleDriverClick = (driverId: number) => {
    const params = new URLSearchParams({
      startDate: filters.startDate,
      endDate: filters.endDate,
    });
    window.open(
      `/settlement/drivers/${driverId}?${params.toString()}`,
      '_blank',
      'width=900,height=800'
    );
  };

  // CSV 내보내기
  const handleExport = () => {
    if (filteredAndSortedDrivers.length === 0 && !summary) {
      alert('내보낼 데이터가 없습니다.');
      return;
    }

    // Section 1: 정산 요약
    let csvContent = `=== 정산 요약 (${filters.startDate} ~ ${filters.endDate}) ===\n`;
    if (summary) {
      csvContent += [
        '항목,값',
        `총 배차,${summary.totalDispatches}`,
        `완료,${summary.completedDispatches}`,
        `취소,${summary.cancelledDispatches}`,
        `진행중,${summary.inProgressDispatches}`,
        `완료율(%),${summary.completionRate}`,
        `총 정산금액,${summary.totalAmount}`,
        `활동 장비 공급사,${summary.uniqueDriverCount}`,
        isAdmin ? `이용 설치 협력사,${summary.uniqueCompanyCount}` : null,
      ].filter(Boolean).join('\n');
    }

    // Section 2: 장비 공급사별 상세
    if (filteredAndSortedDrivers.length > 0) {
      csvContent += '\n\n=== 장비 공급사별 정산 상세 ===\n';
      const headers = isAdmin
        ? '장비 공급사명,연락처,등급,배차건수,완료,취소,완료율(%),정산금액,평점,평가수,경고'
        : '장비 공급사명,연락처,등급,배차건수,완료,취소,완료율(%),정산금액,평점,평가수';

      csvContent += headers + '\n';
      filteredAndSortedDrivers.forEach((d) => {
        const phone = d.phone ? `="${d.phone}"` : '';
        const grade = DriverGradeLabels[d.grade as keyof typeof DriverGradeLabels] || d.grade;
        const row = [
          d.driverName, phone, grade, d.dispatchCount, d.completedCount,
          d.cancelledCount, d.completionRate, d.totalPayout,
          d.globalAverageRating?.toFixed(1) || '-',
          d.globalTotalRatings || 0,
        ];
        if (isAdmin) {
          row.push(d.globalWarningCount || 0);
        }
        csvContent += row.join(',') + '\n';
      });

      // 합계 행
      const totalDispatches = filteredAndSortedDrivers.reduce((s, d) => s + d.dispatchCount, 0);
      const totalCompleted = filteredAndSortedDrivers.reduce((s, d) => s + d.completedCount, 0);
      const totalCancelled = filteredAndSortedDrivers.reduce((s, d) => s + d.cancelledCount, 0);
      const totalPayout = filteredAndSortedDrivers.reduce((s, d) => s + d.totalPayout, 0);
      const totalRate = totalDispatches > 0 ? ((totalCompleted / totalDispatches) * 100).toFixed(1) : '0';
      const sumRow = [`합계 (${filteredAndSortedDrivers.length}명)`, '', '', totalDispatches, totalCompleted, totalCancelled, totalRate, totalPayout, '', ''];
      if (isAdmin) sumRow.push('');
      csvContent += sumRow.join(',') + '\n';
    }

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `정산통계_${filters.startDate}_${filters.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 정렬 토글
  const handleSortToggle = (field: SettlementSortField) => {
    const newOrder =
      filters.sortField === field && filters.sortOrder === 'desc' ? 'asc' : 'desc';
    setSort(field, newOrder);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-500">{error}</p>
        <button
          onClick={loadData}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          다시 시도
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 날짜 선택 & 액션 */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <DateRangePicker
          startDate={dateRange.startDate}
          endDate={dateRange.endDate}
          preset={preset}
          onPresetChange={setPreset}
          onDateChange={setCustomDateRange}
        />

        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">CSV 다운로드</span>
          </button>
        </div>
      </div>

      {/* 요약 카드 */}
      {summary && <SettlementSummaryCards summary={summary} isAdmin={isAdmin} />}

      {/* 검색 & 필터 */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="장비 공급사명, 연락처 검색..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <select
          value={filters.pageSize}
          onChange={(e) => setPageSize(Number(e.target.value))}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        >
          <option value={10}>10개씩</option>
          <option value={20}>20개씩</option>
          <option value={50}>50개씩</option>
        </select>
      </div>

      {/* 장비 공급사별 정산 목록 */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  장비 공급사
                </th>
                <SortableHeader
                  label="배차"
                  field="dispatchCount"
                  currentField={filters.sortField}
                  currentOrder={filters.sortOrder}
                  onSort={handleSortToggle}
                />
                <SortableHeader
                  label="완료"
                  field="completedCount"
                  currentField={filters.sortField}
                  currentOrder={filters.sortOrder}
                  onSort={handleSortToggle}
                />
                <SortableHeader
                  label="완료율"
                  field="completionRate"
                  currentField={filters.sortField}
                  currentOrder={filters.sortOrder}
                  onSort={handleSortToggle}
                />
                <SortableHeader
                  label="정산금액"
                  field="totalPayout"
                  currentField={filters.sortField}
                  currentOrder={filters.sortOrder}
                  onSort={handleSortToggle}
                />
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  평점
                </th>
                {isAdmin && (
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    경고
                  </th>
                )}
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {paginatedDrivers.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} className="px-4 py-12 text-center text-gray-500">
                    {filters.keyword
                      ? '검색 결과가 없습니다.'
                      : '선택한 기간에 배차 내역이 없습니다.'}
                  </td>
                </tr>
              ) : (
                paginatedDrivers.map((driver) => (
                  <tr
                    key={driver.driverId}
                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => handleDriverClick(driver.driverId)}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="text-blue-600 font-semibold">
                            {driver.driverName?.charAt(0) || '?'}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{driver.driverName}</p>
                          <p className="text-sm text-gray-500">{driver.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="font-medium">{driver.dispatchCount}건</span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        <span className="text-green-600 font-medium">{driver.completedCount}</span>
                        {driver.cancelledCount > 0 && (
                          <span className="text-red-500 text-sm ml-2">
                            (<XCircle className="w-3 h-3 inline" /> {driver.cancelledCount})
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <CompletionRateBar rate={driver.completionRate} />
                    </td>
                    <td className="px-4 py-4">
                      <span className="font-bold text-blue-600">
                        {formatCompactCurrency(driver.totalPayout)}원
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                        <span>{driver.globalAverageRating?.toFixed(1) || '-'}</span>
                        <span className="text-xs text-gray-400">
                          ({driver.globalTotalRatings || 0})
                        </span>
                      </div>
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-4">
                        <WarningBadge count={driver.globalWarningCount || 0} />
                      </td>
                    )}
                    <td className="px-4 py-4">
                      <ChevronRight className="w-5 h-5 text-gray-400" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t bg-gray-50 flex items-center justify-between">
            <p className="text-sm text-gray-500">
              총 {filteredAndSortedDrivers.length}명 중 {(filters.page! - 1) * filters.pageSize! + 1}
              -{Math.min(filters.page! * filters.pageSize!, filteredAndSortedDrivers.length)}
            </p>
            <div className="flex gap-1">
              <button
                onClick={() => setPage((filters.page || 1) - 1)}
                disabled={filters.page === 1}
                className="px-3 py-1 text-sm border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                이전
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const pageNum = Math.max(1, Math.min(filters.page! - 2, totalPages - 4)) + i;
                if (pageNum > totalPages) return null;
                return (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={`px-3 py-1 text-sm border rounded ${
                      filters.page === pageNum
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'hover:bg-gray-100'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <button
                onClick={() => setPage((filters.page || 1) + 1)}
                disabled={filters.page === totalPages}
                className="px-3 py-1 text-sm border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                다음
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ========================================
// Settlement Summary Cards
// ========================================
interface SettlementSummaryCardsProps {
  summary: SettlementSummary;
  isAdmin: boolean;
}

function SettlementSummaryCards({ summary, isAdmin }: SettlementSummaryCardsProps) {
  const amountChange = summary.amountChangeRate || 0;
  const isPositiveChange = amountChange >= 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 총 정산금액 */}
      <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-blue-600 font-medium">
              {isAdmin ? '총 정산금액' : '총 지출금액'}
            </p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {formatCompactCurrency(summary.totalAmount)}원
            </p>
            {summary.previousPeriodAmount !== undefined && (
              <p className={`text-sm mt-1 flex items-center gap-1 ${
                isPositiveChange ? 'text-green-600' : 'text-red-600'
              }`}>
                {isPositiveChange ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <TrendingDown className="w-4 h-4" />
                )}
                전월 대비 {Math.abs(amountChange).toFixed(1)}%
              </p>
            )}
          </div>
          <div className="p-3 bg-blue-200 rounded-xl">
            <DollarSign className="w-6 h-6 text-blue-600" />
          </div>
        </div>
      </div>

      {/* 총 배차 */}
      <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-green-600 font-medium">총 배차</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{summary.totalDispatches}건</p>
            <p className="text-sm text-gray-500 mt-1">
              완료 {summary.completedDispatches} / 취소 {summary.cancelledDispatches}
            </p>
          </div>
          <div className="p-3 bg-green-200 rounded-xl">
            <CheckCircle className="w-6 h-6 text-green-600" />
          </div>
        </div>
      </div>

      {/* 완료율 */}
      <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-purple-600 font-medium">완료율</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{summary.completionRate}%</p>
            <div className="mt-2 w-32">
              <CompletionRateBar rate={summary.completionRate} />
            </div>
          </div>
          <div className="p-3 bg-purple-200 rounded-xl">
            <TrendingUp className="w-6 h-6 text-purple-600" />
          </div>
        </div>
      </div>

      {/* 장비 공급사/설치 협력사 수 */}
      <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-orange-600 font-medium">
              {isAdmin ? '활동 장비 공급사' : '이용 장비 공급사'}
            </p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {summary.uniqueDriverCount}명
            </p>
            {isAdmin && summary.uniqueCompanyCount !== undefined && (
              <p className="text-sm text-gray-500 mt-1">
                설치 협력사 {summary.uniqueCompanyCount}개
              </p>
            )}
          </div>
          <div className="p-3 bg-orange-200 rounded-xl">
            <Users className="w-6 h-6 text-orange-600" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ========================================
// Sortable Table Header
// ========================================
interface SortableHeaderProps {
  label: string;
  field: SettlementSortField;
  currentField?: SettlementSortField;
  currentOrder?: 'asc' | 'desc';
  onSort: (field: SettlementSortField) => void;
}

function SortableHeader({
  label,
  field,
  currentField,
  currentOrder,
  onSort,
}: SortableHeaderProps) {
  const isActive = currentField === field;

  return (
    <th
      className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100 transition-colors"
      onClick={() => onSort(field)}
    >
      <div className="flex items-center gap-1">
        {label}
        <ArrowUpDown
          className={`w-3 h-3 ${isActive ? 'text-blue-600' : 'text-gray-400'}`}
        />
        {isActive && (
          <span className="text-blue-600 text-[10px]">
            {currentOrder === 'asc' ? '↑' : '↓'}
          </span>
        )}
      </div>
    </th>
  );
}

export default SettlementTab;
