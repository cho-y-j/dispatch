import { useState, useEffect, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  DollarSign,
  CheckCircle,
  XCircle,
  Star,
  AlertTriangle,
  Calendar,
  MapPin,
  Truck,
  Building2,
  Clock,
  Download,
  X,
} from 'lucide-react';

import {
  IDriverSettlementDetail,
  ISettlementDispatchItem,
  ICompanyBreakdownItem,
  formatCurrency,
  formatCompactCurrency,
  getDateRangeLabel,
} from '../types/settlement.types';
import {
  getDriverSettlementDetail,
  getMyDriverSettlementDetail,
  DriverSettlementStats,
} from '../../../api/statistics';
import { CompletionRateBar } from './StatsCard';
import { useWorkConfirmationStore } from '../../../store/workConfirmationStore';

interface DriverSettlementDetailProps {
  userType?: 'ADMIN' | 'COMPANY';
  onClose?: () => void;
}

export function DriverSettlementDetail({ userType = 'ADMIN', onClose }: DriverSettlementDetailProps) {
  const { driverId } = useParams<{ driverId: string }>();
  const [searchParams] = useSearchParams();
  const isAdmin = userType === 'ADMIN';

  const startDate = searchParams.get('startDate') || '';
  const endDate = searchParams.get('endDate') || '';

  // 상태
  const [stats, setStats] = useState<DriverSettlementStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'dispatches' | 'breakdown'>('dispatches');

  // 작업확인서 모달
  const { openModal: openWorkConfirmation } = useWorkConfirmationStore();

  // 데이터 로드
  useEffect(() => {
    if (driverId && startDate && endDate) {
      loadData();
    }
  }, [driverId, startDate, endDate, userType]);

  const loadData = async () => {
    if (!driverId) return;

    setLoading(true);
    setError(null);

    try {
      const params = { startDate, endDate };
      const data = isAdmin
        ? await getDriverSettlementDetail(Number(driverId), params)
        : await getMyDriverSettlementDetail(Number(driverId), params);
      setStats(data);
    } catch (err) {
      console.error('Failed to load driver settlement detail:', err);
      setError('장비 공급사 정산 상세를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 배차 목록을 날짜별로 그룹화
  const dispatchesByDate = useMemo(() => {
    if (!stats?.dispatches) return {};

    const grouped: Record<string, typeof stats.dispatches> = {};
    stats.dispatches.forEach((dispatch) => {
      const date = dispatch.workDate;
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(dispatch);
    });

    return grouped;
  }, [stats?.dispatches]);

  // CSV 내보내기
  const handleExport = () => {
    if (!stats?.dispatches || stats.dispatches.length === 0) {
      alert('내보낼 데이터가 없습니다.');
      return;
    }

    const headers = ['작업일', '설치 협력사', '현장주소', '장비유형', '상태', '금액', '완료시간'];
    const rows = stats.dispatches.map((d) => [
      d.workDate,
      d.companyName,
      d.siteAddress,
      d.equipmentType,
      d.status === 'COMPLETED' ? '완료' : d.status === 'CANCELLED' ? '취소' : d.status,
      d.price,
      d.completedAt || '-',
    ]);

    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${stats.driverName}_정산상세_${startDate}_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 작업확인서 보기
  const handleDispatchClick = (dispatchId: number) => {
    openWorkConfirmation(dispatchId);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-500 mb-4">{error || '데이터를 찾을 수 없습니다.'}</p>
          <button
            onClick={loadData}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            다시 시도
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {onClose ? (
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              ) : (
                <button
                  onClick={() => window.close()}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <div>
                <h1 className="text-xl font-bold text-gray-900">장비 공급사 정산 상세</h1>
                <p className="text-sm text-gray-500">
                  {startDate && endDate
                    ? `${startDate} ~ ${endDate}`
                    : '기간 미지정'}
                </p>
              </div>
            </div>
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">내보내기</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* 장비 공급사 정보 카드 */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-2xl text-blue-600 font-bold">
                {stats.driverName?.charAt(0) || '?'}
              </span>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-bold text-gray-900">{stats.driverName}</h2>
                <span className={`px-2 py-0.5 text-xs rounded-full ${
                  stats.isActive
                    ? 'bg-green-100 text-green-700'
                    : 'bg-gray-100 text-gray-600'
                }`}>
                  {stats.isActive ? '활동중' : '비활성'}
                </span>
              </div>
              <p className="text-gray-500">{stats.phone}</p>
              <div className="flex items-center gap-4 mt-2 text-sm">
                <span className="flex items-center gap-1">
                  <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                  {stats.globalAverageRating?.toFixed(1) || '-'}
                  <span className="text-gray-400">({stats.globalTotalRatings || 0})</span>
                </span>
                {(stats.globalWarningCount ?? 0) > 0 && (
                  <span className="flex items-center gap-1 text-orange-600">
                    <AlertTriangle className="w-4 h-4" />
                    경고 {stats.globalWarningCount}회
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 기간 요약 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <SummaryCard
            icon={<Truck className="w-5 h-5 text-blue-600" />}
            label="배차"
            value={`${stats.dispatchCount}건`}
            bgColor="bg-blue-50"
          />
          <SummaryCard
            icon={<CheckCircle className="w-5 h-5 text-green-600" />}
            label="완료"
            value={`${stats.completedCount}건`}
            subValue={stats.cancelledCount > 0 ? `취소 ${stats.cancelledCount}` : undefined}
            bgColor="bg-green-50"
          />
          <SummaryCard
            icon={<DollarSign className="w-5 h-5 text-purple-600" />}
            label="정산금액"
            value={`${formatCompactCurrency(stats.totalPayout)}원`}
            bgColor="bg-purple-50"
          />
          <div className="bg-orange-50 rounded-xl p-4">
            <p className="text-sm text-orange-600 font-medium">완료율</p>
            <p className="text-xl font-bold text-gray-900 mt-1">{stats.completionRate}%</p>
            <div className="mt-2">
              <CompletionRateBar rate={stats.completionRate} />
            </div>
          </div>
        </div>

        {/* 탭 (Admin: 설치 협력사별 / 배차 목록) */}
        {isAdmin && stats.companyBreakdown && stats.companyBreakdown.length > 0 && (
          <div className="flex border-b">
            <button
              onClick={() => setActiveTab('dispatches')}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'dispatches'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              배차 목록 ({stats.dispatches?.length || 0})
            </button>
            <button
              onClick={() => setActiveTab('breakdown')}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'breakdown'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              설치 협력사별 ({stats.companyBreakdown.length})
            </button>
          </div>
        )}

        {/* 설치 협력사별 Breakdown (Admin Only) */}
        {isAdmin && activeTab === 'breakdown' && stats.companyBreakdown && (
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    설치 협력사
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                    배차
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                    완료
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                    정산금액
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {stats.companyBreakdown.map((company) => (
                  <tr key={company.companyId} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-gray-400" />
                        <span className="font-medium">{company.companyName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">{company.dispatchCount}건</td>
                    <td className="px-4 py-3 text-center text-green-600">
                      {company.completedCount}건
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-blue-600">
                      {formatCompactCurrency(company.payout)}원
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 border-t">
                <tr>
                  <td className="px-4 py-3 font-semibold">합계</td>
                  <td className="px-4 py-3 text-center font-semibold">
                    {stats.companyBreakdown.reduce((sum, c) => sum + c.dispatchCount, 0)}건
                  </td>
                  <td className="px-4 py-3 text-center font-semibold text-green-600">
                    {stats.companyBreakdown.reduce((sum, c) => sum + c.completedCount, 0)}건
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-blue-600">
                    {formatCompactCurrency(
                      stats.companyBreakdown.reduce((sum, c) => sum + c.payout, 0)
                    )}원
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* 배차 목록 (날짜별 그룹) */}
        {activeTab === 'dispatches' && (
          <div className="space-y-4">
            {Object.keys(dispatchesByDate).length === 0 ? (
              <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
                선택한 기간에 배차 내역이 없습니다.
              </div>
            ) : (
              Object.entries(dispatchesByDate)
                .sort(([a], [b]) => b.localeCompare(a))
                .map(([date, dispatches]) => (
                  <div key={date} className="bg-white rounded-xl shadow-sm border overflow-hidden">
                    <div className="px-4 py-3 bg-gray-50 border-b flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-gray-500" />
                        <span className="font-medium">{formatDateKorean(date)}</span>
                      </div>
                      <div className="text-sm text-gray-500">
                        {dispatches.length}건 ·{' '}
                        <span className="text-blue-600 font-medium">
                          {formatCompactCurrency(
                            dispatches.reduce((sum, d) => sum + (d.price || 0), 0)
                          )}원
                        </span>
                      </div>
                    </div>
                    <div className="divide-y divide-gray-100">
                      {dispatches.map((dispatch) => (
                        <button
                          key={dispatch.dispatchId}
                          onClick={() => handleDispatchClick(dispatch.dispatchId)}
                          className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                    dispatch.status === 'COMPLETED'
                                      ? 'bg-green-500'
                                      : dispatch.status === 'CANCELLED'
                                      ? 'bg-red-500'
                                      : 'bg-blue-500'
                                  }`}
                                />
                                <span className="font-medium text-gray-900 truncate">
                                  {dispatch.companyName}
                                </span>
                                <span
                                  className={`text-xs px-1.5 py-0.5 rounded ${
                                    dispatch.status === 'COMPLETED'
                                      ? 'bg-green-100 text-green-700'
                                      : dispatch.status === 'CANCELLED'
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-blue-100 text-blue-700'
                                  }`}
                                >
                                  {dispatch.status === 'COMPLETED'
                                    ? '완료'
                                    : dispatch.status === 'CANCELLED'
                                    ? '취소'
                                    : dispatch.status}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                                <span className="flex items-center gap-1 truncate">
                                  <MapPin className="w-3 h-3 flex-shrink-0" />
                                  {dispatch.siteAddress}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                                <span className="flex items-center gap-1">
                                  <Truck className="w-3 h-3" />
                                  {dispatch.equipmentType}
                                </span>
                                {dispatch.completedAt && (
                                  <span className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {formatTime(dispatch.completedAt)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-right flex-shrink-0">
                              <p className="font-bold text-blue-600">
                                {formatCompactCurrency(dispatch.price || 0)}원
                              </p>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ========================================
// Summary Card Component
// ========================================
interface SummaryCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  subValue?: string;
  bgColor: string;
}

function SummaryCard({ icon, label, value, subValue, bgColor }: SummaryCardProps) {
  return (
    <div className={`${bgColor} rounded-xl p-4`}>
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-sm font-medium text-gray-600">{label}</span>
      </div>
      <p className="text-xl font-bold text-gray-900">{value}</p>
      {subValue && <p className="text-xs text-gray-500 mt-0.5">{subValue}</p>}
    </div>
  );
}

// ========================================
// Helper Functions
// ========================================
function formatDateKorean(dateStr: string): string {
  const date = new Date(dateStr);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const dayOfWeek = days[date.getDay()];
  return `${month}월 ${day}일 (${dayOfWeek})`;
}

function formatTime(dateTimeStr: string): string {
  if (!dateTimeStr) return '';
  const date = new Date(dateTimeStr);
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
}

export default DriverSettlementDetail;
