import { useState, useEffect, useCallback } from 'react';
import { BarChart3, TrendingUp, Clock, CheckCircle, XCircle, Star, DollarSign, Calendar } from 'lucide-react';
import { getDriverStatistics, getDriverHistory, getDriverRatingSummary } from '../../api/driver';
import { Dispatch } from '../../types';

const EQUIPMENT_LABELS: Record<string, string> = {
  AERIAL_PLATFORM: '고소작업대', HIGH_LIFT_TRUCK: '고소작업차', SCISSOR_LIFT: '시저리프트',
  BOOM_LIFT: '붐리프트', LADDER_TRUCK: '사다리차', CRANE: '크레인', FORKLIFT: '지게차', OTHER: '기타',
};

interface Statistics {
  totalDispatches: number;
  completedDispatches: number;
  cancelledDispatches: number;
  averageRating: number;
  totalRatings: number;
  totalEarnings?: number;
  monthlyEarnings?: number;
  warningCount: number;
  grade?: string;
}

interface MonthlyData {
  month: string;
  count: number;
  earnings: number;
}

export default function DriverStatisticsPage() {
  const [stats, setStats] = useState<Statistics | null>(null);
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('month');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, historyRes] = await Promise.all([
        getDriverStatistics().catch(() => ({ success: false })),
        getDriverHistory().catch(() => ({ success: false, data: [] })),
      ]);
      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (historyRes.success && historyRes.data) setDispatches(historyRes.data);
    } catch (error) {
      console.error('Failed to fetch statistics:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Compute local stats from dispatches
  const now = new Date();
  const getFilteredDispatches = () => {
    const cutoff = new Date();
    if (period === 'week') cutoff.setDate(cutoff.getDate() - 7);
    else if (period === 'month') cutoff.setMonth(cutoff.getMonth() - 1);
    else cutoff.setFullYear(cutoff.getFullYear() - 1);
    return dispatches.filter(d => new Date(d.workDate) >= cutoff);
  };

  const filteredDispatches = getFilteredDispatches();
  const completedFiltered = filteredDispatches.filter(d => d.match?.status === 'SIGNED' || d.status === 'COMPLETED');
  const cancelledFiltered = filteredDispatches.filter(d => d.match?.status === 'CANCELLED' || d.status === 'CANCELLED');
  const periodEarnings = completedFiltered.reduce((sum, d) => sum + (d.match?.finalPrice || d.price || 0), 0);

  // Monthly breakdown for chart
  const getMonthlyData = (): MonthlyData[] => {
    const months: MonthlyData[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = `${d.getMonth() + 1}월`;
      const monthDispatches = dispatches.filter(dp => {
        const wd = new Date(dp.workDate);
        return wd.getFullYear() === d.getFullYear() && wd.getMonth() === d.getMonth()
          && (dp.match?.status === 'SIGNED' || dp.status === 'COMPLETED');
      });
      months.push({
        month: label,
        count: monthDispatches.length,
        earnings: monthDispatches.reduce((sum, dp) => sum + (dp.match?.finalPrice || dp.price || 0), 0),
      });
    }
    return months;
  };

  const monthlyData = getMonthlyData();
  const maxCount = Math.max(...monthlyData.map(m => m.count), 1);

  // Equipment distribution
  const equipmentCounts: Record<string, number> = {};
  completedFiltered.forEach(d => {
    const key = d.equipmentType || 'OTHER';
    equipmentCounts[key] = (equipmentCounts[key] || 0) + 1;
  });
  const equipmentEntries = Object.entries(equipmentCounts).sort((a, b) => b[1] - a[1]);

  const PERIOD_LABELS: Record<string, string> = { week: '최근 1주', month: '최근 1개월', year: '최근 1년' };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const totalDispatches = stats?.totalDispatches ?? dispatches.length;
  const completedDispatches = stats?.completedDispatches ?? dispatches.filter(d => d.match?.status === 'SIGNED' || d.status === 'COMPLETED').length;
  const cancelledDispatches = stats?.cancelledDispatches ?? dispatches.filter(d => d.match?.status === 'CANCELLED' || d.status === 'CANCELLED').length;
  const completionRate = totalDispatches > 0 ? Math.round((completedDispatches / totalDispatches) * 100) : 0;

  return (
    <div>
      <h1 className="text-xl font-bold text-gray-900 mb-4">통계</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
              <BarChart3 size={16} className="text-blue-600" />
            </div>
            <span className="text-xs text-gray-500">전체 배차</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">{totalDispatches}</p>
        </div>
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-green-50 flex items-center justify-center">
              <CheckCircle size={16} className="text-green-600" />
            </div>
            <span className="text-xs text-gray-500">완료</span>
          </div>
          <p className="text-2xl font-bold text-green-600">{completedDispatches}</p>
        </div>
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-yellow-50 flex items-center justify-center">
              <Star size={16} className="text-yellow-500" />
            </div>
            <span className="text-xs text-gray-500">평균 평점</span>
          </div>
          <p className="text-2xl font-bold text-yellow-500">{(stats?.averageRating ?? 0).toFixed(1)}</p>
        </div>
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-purple-50 flex items-center justify-center">
              <TrendingUp size={16} className="text-purple-600" />
            </div>
            <span className="text-xs text-gray-500">완료율</span>
          </div>
          <p className="text-2xl font-bold text-purple-600">{completionRate}%</p>
        </div>
      </div>

      {/* Period selector */}
      <div className="flex gap-2 mb-4">
        {(['week', 'month', 'year'] as const).map(p => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${
              period === p ? 'bg-blue-600 text-white' : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {PERIOD_LABELS[p]}
          </button>
        ))}
      </div>

      {/* Period Stats */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">{PERIOD_LABELS[period]} 실적</h3>
        <div className="grid grid-cols-3 gap-3">
          <div className="text-center p-3 bg-blue-50 rounded-lg">
            <p className="text-lg font-bold text-blue-600">{filteredDispatches.length}</p>
            <p className="text-xs text-blue-600/70">전체</p>
          </div>
          <div className="text-center p-3 bg-green-50 rounded-lg">
            <p className="text-lg font-bold text-green-600">{completedFiltered.length}</p>
            <p className="text-xs text-green-600/70">완료</p>
          </div>
          <div className="text-center p-3 bg-red-50 rounded-lg">
            <p className="text-lg font-bold text-red-600">{cancelledFiltered.length}</p>
            <p className="text-xs text-red-600/70">취소</p>
          </div>
        </div>
        {periodEarnings > 0 && (
          <div className="mt-3 p-3 bg-gray-50 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DollarSign size={16} className="text-gray-500" />
              <span className="text-sm text-gray-600">기간 매출</span>
            </div>
            <span className="text-sm font-bold text-gray-900">{periodEarnings.toLocaleString()}원</span>
          </div>
        )}
      </div>

      {/* Monthly Chart */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">월별 완료 배차</h3>
        <div className="flex items-end gap-2 h-32">
          {monthlyData.map((m, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-xs text-gray-500 font-medium">{m.count}</span>
              <div className="w-full bg-blue-100 rounded-t-sm overflow-hidden" style={{ height: `${Math.max((m.count / maxCount) * 100, 4)}%` }}>
                <div className="w-full h-full bg-blue-500 rounded-t-sm" />
              </div>
              <span className="text-[10px] text-gray-400">{m.month}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Monthly Earnings */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">월별 매출</h3>
        <div className="space-y-2">
          {monthlyData.slice().reverse().map((m, i) => (
            <div key={i} className="flex items-center justify-between py-1.5">
              <span className="text-sm text-gray-600">{m.month}</span>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-400">{m.count}건</span>
                <span className="text-sm font-medium text-gray-900">{m.earnings.toLocaleString()}원</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Equipment Distribution */}
      {equipmentEntries.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">장비별 배차</h3>
          <div className="space-y-2">
            {equipmentEntries.map(([type, count]) => {
              const total = completedFiltered.length || 1;
              const pct = Math.round((count / total) * 100);
              return (
                <div key={type}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-gray-700">{EQUIPMENT_LABELS[type] || type}</span>
                    <span className="text-gray-500">{count}건 ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Extra stats */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">기타</h3>
        <div className="space-y-2">
          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500">취소 배차</span>
            <span className="text-sm font-medium text-red-600">{cancelledDispatches}건</span>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500">경고 횟수</span>
            <span className="text-sm font-medium text-gray-900">{stats?.warningCount ?? 0}회</span>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500">평가 수</span>
            <span className="text-sm font-medium text-gray-900">{stats?.totalRatings ?? 0}건</span>
          </div>
        </div>
      </div>
    </div>
  );
}
