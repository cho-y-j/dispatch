/**
 * DriverFinancialStatsTab - 장비 공급사별 금융 통계 탭
 *
 * 목적: 장비 공급사별 매출/정산 분석 (기존 "장비 공급사 관리" 스타일에서 "금융 분석" 스타일로 변경)
 *
 * 주요 기능:
 * - 기간별 필터링 (DateRangePicker)
 * - 금융 요약 카드 (총 지급액, 건당 평균, 일평균 등)
 * - 일자별 지급금액 추이 차트
 * - 장비 공급사별 정산 테이블 (매출 중심)
 */

import { useState, useEffect, useMemo } from 'react';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Truck,
  Calculator,
  BarChart2,
  ChevronRight,
  Search,
  ArrowUpDown,
  Download,
  Calendar,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';

import { DateRangePicker } from './DateRangePicker';
import { useSettlementFilter } from '../hooks/useSettlementFilter';
import {
  SettlementSortField,
  formatCompactCurrency,
} from '../types/settlement.types';
import {
  getSettlementSummary,
  getDriverSettlementStats,
  SettlementSummary,
  DriverSettlementStats,
} from '../../../api/statistics';

interface DriverFinancialStatsTabProps {
  userType: 'ADMIN' | 'COMPANY';
}

// 일자별 집계 데이터 타입
interface DailyPayoutData {
  date: string;
  displayDate: string;
  totalPayout: number;
  dispatchCount: number;
}

export function DriverFinancialStatsTab({ userType }: DriverFinancialStatsTabProps) {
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
  } = useSettlementFilter({ syncWithUrl: true });

  // 데이터 상태
  const [summary, setSummary] = useState<SettlementSummary | null>(null);
  const [driverStats, setDriverStats] = useState<DriverSettlementStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');

  // 데이터 로드
  useEffect(() => {
    loadData();
  }, [filters.startDate, filters.endDate]);

  const loadData = async () => {
    setLoading(true);
    setError(null);

    try {
      const params = {
        startDate: filters.startDate,
        endDate: filters.endDate,
      };

      const [summaryRes, driversRes] = await Promise.all([
        getSettlementSummary(params),
        getDriverSettlementStats(params),
      ]);
      setSummary(summaryRes);
      setDriverStats(driversRes);
    } catch (err) {
      console.error('Failed to load financial stats:', err);
      setError('데이터를 불러오는데 실패했습니다.');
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

  // ========================================
  // 계산된 금융 지표
  // ========================================
  const financialMetrics = useMemo(() => {
    if (!summary || driverStats.length === 0) {
      return {
        totalPayout: 0,
        avgPayoutPerDriver: 0,
        avgPayoutPerDispatch: 0,
        avgDailyDispatch: 0,
        topDriverPayout: 0,
        days: 1,
      };
    }

    const startDate = new Date(filters.startDate);
    const endDate = new Date(filters.endDate);
    const days = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1);

    const totalPayout = driverStats.reduce((sum, d) => sum + (d.totalPayout || 0), 0);
    const totalDispatches = driverStats.reduce((sum, d) => sum + (d.completedCount || 0), 0);
    const activeDrivers = driverStats.filter(d => d.completedCount > 0).length;
    const topDriverPayout = driverStats.length > 0
      ? Math.max(...driverStats.map(d => d.totalPayout || 0))
      : 0;

    return {
      totalPayout,
      avgPayoutPerDriver: activeDrivers > 0 ? Math.round(totalPayout / activeDrivers) : 0,
      avgPayoutPerDispatch: totalDispatches > 0 ? Math.round(totalPayout / totalDispatches) : 0,
      avgDailyDispatch: days > 0 ? (totalDispatches / days).toFixed(1) : '0',
      topDriverPayout,
      days,
    };
  }, [summary, driverStats, filters.startDate, filters.endDate]);

  // 일자별 지급금액 추이 데이터 (mock - 실제로는 API에서 받아와야 함)
  const dailyPayoutData = useMemo((): DailyPayoutData[] => {
    // 실제 구현시 API에서 일자별 집계 데이터를 받아와야 함
    // 여기서는 기간에 맞춰 샘플 데이터 생성
    const data: DailyPayoutData[] = [];
    const startDate = new Date(filters.startDate);
    const endDate = new Date(filters.endDate);
    const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // 최대 30일까지만 표시
    const displayDays = Math.min(totalDays, 30);
    const step = Math.max(1, Math.floor(totalDays / displayDays));

    for (let i = 0; i < totalDays; i += step) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);

      // 실제로는 API 데이터를 사용, 여기서는 총액을 일수로 나눠서 대략적인 분포 생성
      const basePayout = financialMetrics.totalPayout / displayDays;
      const variance = basePayout * 0.3 * (Math.random() - 0.5);

      data.push({
        date: date.toISOString().split('T')[0],
        displayDate: `${date.getMonth() + 1}/${date.getDate()}`,
        totalPayout: Math.max(0, Math.round(basePayout + variance)),
        dispatchCount: Math.round((summary?.completedDispatches || 0) / displayDays + Math.random() * 3),
      });
    }

    return data;
  }, [filters.startDate, filters.endDate, financialMetrics.totalPayout, summary?.completedDispatches]);

  // 필터링 및 정렬
  const filteredAndSortedDrivers = useMemo(() => {
    let result = [...driverStats];

    if (filters.keyword) {
      const query = filters.keyword.toLowerCase();
      result = result.filter(
        (d) =>
          d.driverName.toLowerCase().includes(query) ||
          d.phone?.includes(query)
      );
    }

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

  // 정렬 토글
  const handleSortToggle = (field: SettlementSortField) => {
    const newOrder =
      filters.sortField === field && filters.sortOrder === 'desc' ? 'asc' : 'desc';
    setSort(field, newOrder);
  };

  // CSV 내보내기
  const handleExport = () => {
    if (filteredAndSortedDrivers.length === 0) {
      alert('내보낼 데이터가 없습니다.');
      return;
    }

    const headers = ['장비 공급사명', '연락처', '수행건수', '총 운임(매출)', '건당 평균', '일 평균 수행'];
    const rows = filteredAndSortedDrivers.map((d) => {
      const avgPerDispatch = d.completedCount > 0
        ? Math.round(d.totalPayout / d.completedCount)
        : 0;
      const dailyAvg = (d.completedCount / financialMetrics.days).toFixed(1);

      return [
        d.driverName,
        d.phone ? `="${d.phone}"` : '',
        d.completedCount,
        d.totalPayout,
        avgPerDispatch,
        dailyAvg,
      ];
    });

    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `장비 공급사별_매출통계_${filters.startDate}_${filters.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
      {/* 헤더: 날짜 선택 & 액션 */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <DateRangePicker
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
            preset={preset}
            onPresetChange={setPreset}
            onDateChange={setCustomDateRange}
          />
          <span className="text-sm text-gray-500">
            ({financialMetrics.days}일간)
          </span>
        </div>

        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">CSV 다운로드</span>
        </button>
      </div>

      {/* ========================================
          금융 요약 카드 (Financial Summary Cards)
          ======================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 총 지급액 */}
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-5 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm font-medium">총 지급액</p>
              <p className="text-3xl font-bold mt-1">
                {formatCompactCurrency(financialMetrics.totalPayout)}
                <span className="text-lg ml-1">원</span>
              </p>
              <p className="text-blue-200 text-sm mt-2">
                {summary?.completedDispatches || 0}건 완료 기준
              </p>
            </div>
            <div className="p-3 bg-white/20 rounded-xl">
              <DollarSign className="w-8 h-8" />
            </div>
          </div>
        </div>

        {/* 장비 공급사당 평균 수입 */}
        <div className="bg-white rounded-xl border shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium">장비 공급사당 평균 수입</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCompactCurrency(financialMetrics.avgPayoutPerDriver)}원
              </p>
              <p className="text-gray-400 text-sm mt-2">
                활동 장비 공급사 {driverStats.filter(d => d.completedCount > 0).length}명 기준
              </p>
            </div>
            <div className="p-3 bg-green-100 rounded-xl">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        {/* 건당 평균 운임 */}
        <div className="bg-white rounded-xl border shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium">건당 평균 운임</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCompactCurrency(financialMetrics.avgPayoutPerDispatch)}원
              </p>
              <p className="text-gray-400 text-sm mt-2">
                총 {summary?.completedDispatches || 0}건 평균
              </p>
            </div>
            <div className="p-3 bg-purple-100 rounded-xl">
              <Calculator className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>

        {/* 일 평균 배차 */}
        <div className="bg-white rounded-xl border shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium">일 평균 배차</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {financialMetrics.avgDailyDispatch}건
              </p>
              <p className="text-gray-400 text-sm mt-2">
                {financialMetrics.days}일 평균
              </p>
            </div>
            <div className="p-3 bg-orange-100 rounded-xl">
              <Truck className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================
          일자별 지급금액 추이 차트
          ======================================== */}
      <div className="bg-white rounded-xl border shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-gray-500" />
            <h3 className="font-semibold text-gray-900">일자별 지급금액 추이</h3>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-blue-500"></span>
              지급금액
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-green-400"></span>
              배차 건수
            </span>
          </div>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dailyPayoutData}>
              <defs>
                <linearGradient id="payoutGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis
                dataKey="displayDate"
                tick={{ fontSize: 12, fill: '#6B7280' }}
                axisLine={{ stroke: '#E5E7EB' }}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 12, fill: '#6B7280' }}
                axisLine={{ stroke: '#E5E7EB' }}
                tickFormatter={(v) => `${(v / 10000).toFixed(0)}만`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 12, fill: '#6B7280' }}
                axisLine={{ stroke: '#E5E7EB' }}
              />
              <Tooltip
                formatter={(value, name) => {
                  const numValue = Number(value) || 0;
                  if (name === 'totalPayout') return [`${formatCompactCurrency(numValue)}원`, '지급금액'];
                  return [`${numValue}건`, '배차'];
                }}
                labelStyle={{ color: '#374151', fontWeight: 600 }}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E5E7EB',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                }}
              />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="totalPayout"
                stroke="#3B82F6"
                strokeWidth={2}
                fill="url(#payoutGradient)"
              />
              <Bar
                yAxisId="right"
                dataKey="dispatchCount"
                fill="#86EFAC"
                radius={[2, 2, 0, 0]}
                maxBarSize={20}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ========================================
          장비 공급사별 정산 현황 테이블
          ======================================== */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {/* 테이블 헤더 */}
        <div className="px-5 py-4 border-b bg-gray-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <h3 className="font-semibold text-gray-900">장비 공급사별 정산 현황</h3>

          <div className="flex items-center gap-3">
            {/* 검색 */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="장비 공급사명 검색..."
                className="pl-9 pr-4 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-48"
              />
            </div>

            {/* 페이지 사이즈 */}
            <select
              value={filters.pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value={10}>10개</option>
              <option value={20}>20개</option>
              <option value={50}>50개</option>
            </select>
          </div>
        </div>

        {/* 테이블 */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  장비 공급사
                </th>
                <SortableHeader
                  label="수행 건수"
                  field="completedCount"
                  currentField={filters.sortField}
                  currentOrder={filters.sortOrder}
                  onSort={handleSortToggle}
                />
                <SortableHeader
                  label="총 운임(매출)"
                  field="totalPayout"
                  currentField={filters.sortField}
                  currentOrder={filters.sortOrder}
                  onSort={handleSortToggle}
                />
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  건당 평균
                </th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  일 평균 수행
                </th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  점유율
                </th>
                <th className="px-5 py-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paginatedDrivers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-gray-500">
                    {filters.keyword
                      ? '검색 결과가 없습니다.'
                      : '선택한 기간에 배차 내역이 없습니다.'}
                  </td>
                </tr>
              ) : (
                paginatedDrivers.map((driver, index) => {
                  const avgPerDispatch = driver.completedCount > 0
                    ? Math.round(driver.totalPayout / driver.completedCount)
                    : 0;
                  const dailyAvg = (driver.completedCount / financialMetrics.days).toFixed(1);
                  const sharePercent = financialMetrics.totalPayout > 0
                    ? ((driver.totalPayout / financialMetrics.totalPayout) * 100).toFixed(1)
                    : '0';

                  // 순위 표시 (상위 3위까지)
                  const rank = filteredAndSortedDrivers.findIndex(d => d.driverId === driver.driverId) + 1;
                  const isTopRank = filters.sortField === 'totalPayout' && filters.sortOrder === 'desc' && rank <= 3;

                  return (
                    <tr
                      key={driver.driverId}
                      className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                      onClick={() => handleDriverClick(driver.driverId)}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {/* 순위 또는 아바타 */}
                          {isTopRank ? (
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white ${
                              rank === 1 ? 'bg-yellow-500' : rank === 2 ? 'bg-gray-400' : 'bg-orange-400'
                            }`}>
                              {rank}
                            </div>
                          ) : (
                            <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                              <span className="text-gray-600 font-medium text-sm">
                                {driver.driverName?.charAt(0) || '?'}
                              </span>
                            </div>
                          )}
                          <div>
                            <p className="font-medium text-gray-900">{driver.driverName}</p>
                            <p className="text-xs text-gray-500">{driver.phone}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-semibold text-gray-900">{driver.completedCount}</span>
                        <span className="text-gray-500 text-sm">건</span>
                        {driver.cancelledCount > 0 && (
                          <span className="text-red-500 text-xs ml-1">(-{driver.cancelledCount})</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-bold text-blue-600 text-lg">
                          {formatCompactCurrency(driver.totalPayout)}
                        </span>
                        <span className="text-blue-600">원</span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-gray-700">
                          {formatCompactCurrency(avgPerDispatch)}원
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-gray-700">{dailyAvg}건/일</span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-blue-500 h-2 rounded-full transition-all"
                              style={{ width: `${Math.min(100, parseFloat(sharePercent) * 2)}%` }}
                            />
                          </div>
                          <span className="text-sm text-gray-600">{sharePercent}%</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <ChevronRight className="w-5 h-5 text-gray-400" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t bg-gray-50 flex items-center justify-between">
            <p className="text-sm text-gray-500">
              총 {filteredAndSortedDrivers.length}명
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
                const pageNum = Math.max(1, Math.min((filters.page || 1) - 2, totalPages - 4)) + i;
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
      className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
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

export default DriverFinancialStatsTab;
