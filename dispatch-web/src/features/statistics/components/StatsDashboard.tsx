import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Users,
  Building2,
  Truck,
  TrendingUp,
  Download,
  CheckCircle,
  XCircle,
  Star,
  AlertTriangle,
  DollarSign,
} from 'lucide-react';

import {
  StatsDashboardProps,
  StatsFilterState,
  ExtendedDriverStatistics,
  ExtendedCompanyStatistics,
  DRIVER_SORT_OPTIONS,
  COMPANY_SORT_OPTIONS,
  TableColumn,
  SortField,
} from '../types/statistics.types';
import {
  extendDriverStatistics,
  extendCompanyStatistics,
  calculateDriversSummary,
  calculateCompaniesSummary,
  prepareStatusDistributionData,
  prepareDailyChartData,
  getTopDriversByField,
  getTopCompaniesByField,
  calculateGradeDistribution,
  formatAmount,
  truncateName,
} from '../utils/statsCalculations';
import {
  exportDriversToCSV,
  exportCompaniesToCSV,
  exportScopedDriversToCSV,
  exportDashboardToCSV,
  exportCompanyOverviewToCSV,
  exportCompanySettlementToCSV,
} from '../utils/exportUtils';
import { useStatsFilter, useFilteredData } from '../hooks/useStatsFilter';

import { StatsCard, TodayStatsCard, PendingAlertCard, CompletionRateBar } from './StatsCard';
import { StatsFilterBar, TabNavigation, PageSizeSelector } from './StatsFilterBar';
import {
  StatsTable,
  StatusBadge,
  WarningBadge,
  RatingDisplay,
  CountDisplay,
  ActiveStatus,
} from './StatsTable';
import {
  DailyTrendChart,
  StatusPieChart,
  HorizontalBarChart,
  VerticalBarChart,
  SimplePieChart,
  ChartCard,
  EmptyChartState,
} from './StatsChart';
import { SettlementTab } from './SettlementTab';
import { DriverFinancialStatsTab } from './DriverFinancialStatsTab';

import { useWorkConfirmationStore } from '../../../store/workConfirmationStore';
import {
  DashboardStatistics,
  DriverStatistics,
  DriverGradeLabels,
} from '../../../types';
import {
  getDashboardStatistics,
  getDriverStatistics,
  getCompanyStatistics,
} from '../../../api/admin';
import {
  getMyCompanyStatistics,
  getMyScopedDriverStatistics,
  getMyDriverSettlementStats,
  CompanyStatistics as ApiCompanyStatistics,
  ScopedDriverStatistics,
} from '../../../api/statistics';

type TabType = 'overview' | 'drivers' | 'companies' | 'settlement';

const ADMIN_TABS = [
  { key: 'overview', label: '전체 현황', icon: <BarChart3 className="w-4 h-4" /> },
  { key: 'settlement', label: '정산 통계', icon: <DollarSign className="w-4 h-4" /> },
  { key: 'drivers', label: '장비 공급사별 통계', icon: <Users className="w-4 h-4" /> },
  { key: 'companies', label: '설치 협력사별 통계', icon: <Building2 className="w-4 h-4" /> },
];

const COMPANY_TABS = [
  { key: 'overview', label: '내 통계', icon: <BarChart3 className="w-4 h-4" /> },
  { key: 'settlement', label: '정산 통계', icon: <DollarSign className="w-4 h-4" /> },
];

export function StatsDashboard({ userType, companyId, driverId }: StatsDashboardProps) {
  const navigate = useNavigate();
  const isAdmin = userType === 'ADMIN';

  // 탭 상태
  const [activeTab, setActiveTab] = useState<TabType>('overview');

  // 데이터 상태
  const [dashboardStats, setDashboardStats] = useState<DashboardStatistics | null>(null);
  const [driverStats, setDriverStats] = useState<ExtendedDriverStatistics[]>([]);
  const [companyStats, setCompanyStats] = useState<ExtendedCompanyStatistics[]>([]);
  const [companyOwnStats, setCompanyOwnStats] = useState<ApiCompanyStatistics | null>(null);
  const [scopedDriverStats, setScopedDriverStats] = useState<ScopedDriverStatistics[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 필터 훅
  const {
    filters,
    setFilters,
    setDatePreset,
    setSort,
    setSearch,
    setPage,
    setPageSize,
    resetFilters,
    dateRangeLabel,
  } = useStatsFilter({ syncWithUrl: true });

  // 작업확인서 모달
  const { openModal: openWorkConfirmation } = useWorkConfirmationStore();

  // 리포트 다운로드 핸들러
  const [exporting, setExporting] = useState(false);
  const handleExport = async () => {
    if (isAdmin) {
      if (activeTab === 'overview' && dashboardStats) {
        exportDashboardToCSV(dashboardStats);
      } else if (activeTab === 'companies' && companyStats.length > 0) {
        exportCompaniesToCSV(companyStats);
      } else {
        alert('내보낼 데이터가 없습니다.');
      }
    } else {
      // Company 사용자
      if (activeTab === 'overview' && companyOwnStats) {
        // overview: 회사 기본 통계 + 정산 데이터 함께 내보내기
        setExporting(true);
        try {
          const now = new Date();
          const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
          const startDate = firstDay.toISOString().split('T')[0];
          const endDate = now.toISOString().split('T')[0];
          const drivers = await getMyDriverSettlementStats({ startDate, endDate });
          exportCompanySettlementToCSV(companyOwnStats, drivers, startDate, endDate);
        } catch {
          // 정산 데이터 없으면 기본 통계만
          exportCompanyOverviewToCSV(companyOwnStats);
        } finally {
          setExporting(false);
        }
      } else {
        alert('내보낼 데이터가 없습니다.');
      }
    }
  };

  // 데이터 로드
  useEffect(() => {
    loadData();
  }, [activeTab, userType]);

  const loadData = async () => {
    setLoading(true);
    setError(null);

    try {
      if (isAdmin) {
        // Admin: 전체 데이터 접근
        if (activeTab === 'overview') {
          const response = await getDashboardStatistics();
          if (response.success && response.data) {
            setDashboardStats(response.data);
          }
        } else if (activeTab === 'drivers') {
          const response = await getDriverStatistics();
          if (response.success && response.data) {
            setDriverStats(extendDriverStatistics(response.data));
          }
        } else if (activeTab === 'companies') {
          const response = await getCompanyStatistics();
          if (response.success && response.data) {
            setCompanyStats(extendCompanyStatistics(response.data));
          }
        }
      } else {
        // Company: 자사 데이터만
        if (activeTab === 'overview') {
          const data = await getMyCompanyStatistics();
          setCompanyOwnStats(data);
        } else if (activeTab === 'drivers') {
          // Company용 스코핑된 장비 공급사 통계
          const data = await getMyScopedDriverStatistics();
          setScopedDriverStats(data);
        }
      }
    } catch (err) {
      console.error('Failed to load statistics:', err);
      setError('통계를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 장비 공급사 필터링/정렬
  const filteredDrivers = useFilteredData({
    data: driverStats,
    filters,
    searchFields: ['driverName', 'phone'],
    getCompletionRate: (d) => d.completionRate,
  });

  // 설치 협력사 필터링/정렬
  const filteredCompanies = useFilteredData({
    data: companyStats,
    filters,
    searchFields: ['companyName', 'businessNumber'],
    getCompletionRate: (c) => c.completionRate,
  });

  // 장비 공급사 테이블 컬럼 정의
  const driverColumns: TableColumn<ExtendedDriverStatistics>[] = useMemo(
    () => [
      {
        key: 'driverName',
        label: '장비 공급사',
        render: (_, row) => (
          <div>
            <div className="text-sm font-medium text-gray-900">{row.driverName}</div>
            <div className="text-sm text-gray-500">{row.phone}</div>
          </div>
        ),
      },
      {
        key: 'grade',
        label: '등급',
        sortable: true,
        render: (value) => <StatusBadge status={value} />,
      },
      {
        key: 'averageRating',
        label: '평점',
        sortable: true,
        sortField: 'averageRating',
        render: (value, row) => (
          <RatingDisplay rating={value} totalRatings={row.totalRatings} />
        ),
      },
      {
        key: 'totalDispatches',
        label: '총 배차',
        sortable: true,
        sortField: 'totalDispatches',
        render: (value) => <span className="font-medium">{value}</span>,
      },
      {
        key: 'completedDispatches',
        label: '완료',
        sortable: true,
        sortField: 'completedCount',
        render: (value) => (
          <CountDisplay count={value} icon={<CheckCircle className="w-4 h-4" />} color="green" />
        ),
      },
      {
        key: 'cancelledDispatches',
        label: '취소',
        sortable: true,
        sortField: 'cancelledCount',
        render: (value) => (
          <CountDisplay count={value} icon={<XCircle className="w-4 h-4" />} color="red" />
        ),
      },
      {
        key: 'completionRate',
        label: '완료율',
        sortable: true,
        sortField: 'completionRate',
        render: (value) => <CompletionRateBar rate={value} />,
      },
      {
        key: 'warningCount',
        label: '경고',
        sortable: true,
        sortField: 'warningCount',
        render: (value) => <WarningBadge count={value} />,
      },
      {
        key: 'isActive',
        label: '상태',
        render: (value) => <ActiveStatus isActive={value} />,
      },
    ],
    []
  );

  // 설치 협력사 테이블 컬럼 정의
  const companyColumns: TableColumn<ExtendedCompanyStatistics>[] = useMemo(
    () => [
      {
        key: 'companyName',
        label: '설치 협력사',
        render: (_, row) => (
          <div>
            <div className="text-sm font-medium text-gray-900">{row.companyName}</div>
            <div className="text-sm text-gray-500">{row.businessNumber}</div>
          </div>
        ),
      },
      {
        key: 'status',
        label: '상태',
        render: (value) => <StatusBadge status={value} />,
      },
      {
        key: 'totalDispatches',
        label: '총 배차',
        sortable: true,
        sortField: 'totalDispatches',
        render: (value) => <span className="font-medium">{value}</span>,
      },
      {
        key: 'completedDispatches',
        label: '완료',
        sortable: true,
        sortField: 'completedCount',
        render: (value) => (
          <CountDisplay count={value} icon={<CheckCircle className="w-4 h-4" />} color="green" />
        ),
      },
      {
        key: 'cancelledDispatches',
        label: '취소',
        sortable: true,
        sortField: 'cancelledCount',
        render: (value) => (
          <CountDisplay count={value} icon={<XCircle className="w-4 h-4" />} color="red" />
        ),
      },
      {
        key: 'completionRate',
        label: '완료율',
        sortable: true,
        sortField: 'completionRate',
        render: (value) => <CompletionRateBar rate={value} />,
      },
      {
        key: 'totalAmount',
        label: '이용 금액',
        sortable: true,
        sortField: 'totalAmount',
        render: (value) => <span className="font-medium">{value.toLocaleString()}원</span>,
      },
      {
        key: 'warningCount',
        label: '경고',
        sortable: true,
        sortField: 'warningCount',
        render: (value) => <WarningBadge count={value} />,
      },
      {
        key: 'employeeCount',
        label: '직원 수',
        sortable: true,
        sortField: 'employeeCount',
        render: (value) => <span>{value}명</span>,
      },
    ],
    []
  );

  // 행 클릭 핸들러
  const handleDriverRowClick = (driver: ExtendedDriverStatistics) => {
    if (isAdmin) {
      // 장비 공급사 검증 상세 페이지로 이동 (새 창)
      window.open(`/drivers/${driver.driverId}/verification`, '_blank', 'width=800,height=900');
    }
  };

  const handleCompanyRowClick = (company: ExtendedCompanyStatistics) => {
    if (isAdmin) {
      window.open(`/companies/${company.companyId}/statistics`, '_blank', 'width=900,height=900');
    }
  };

  // 로딩/에러 상태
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
    <div className="p-6">
      {/* 헤더 */}
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">통계</h1>
          <p className="text-gray-600">
            {isAdmin ? '시스템 전반의 통계 및 현황' : '배차 현황 및 통계'}
          </p>
        </div>
        {/* settlement 탭, admin drivers 탭은 자체 CSV 버튼 있으므로 상단 버튼 숨김 */}
        {activeTab !== 'settlement' && !(activeTab === 'drivers' && isAdmin) && (
          <div className="flex items-center gap-3">
            <button
              onClick={handleExport}
              disabled={exporting}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50"
            >
              {exporting ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{exporting ? '내보내는 중...' : 'CSV 다운로드'}</span>
            </button>
          </div>
        )}
      </div>

      {/* 탭 네비게이션 */}
      <TabNavigation
        tabs={isAdmin ? ADMIN_TABS : COMPANY_TABS}
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab as TabType)}
      />

      {/* 탭 콘텐츠 */}
      <div className="mt-6">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <>
            {isAdmin && dashboardStats && (
              <OverviewSection stats={dashboardStats} />
            )}
            {!isAdmin && companyOwnStats && (
              <CompanyOverviewSection stats={companyOwnStats} />
            )}
          </>
        )}

        {/* Settlement Tab */}
        {activeTab === 'settlement' && (
          <SettlementTab userType={userType} />
        )}

        {/* Drivers Tab - 장비 공급사별 금융 통계 (리팩토링됨) */}
        {activeTab === 'drivers' && (
          isAdmin ? (
            // Admin: 장비 공급사별 매출/정산 분석
            <DriverFinancialStatsTab userType="ADMIN" />
          ) : (
            // Company: 스코핑된 장비 공급사 통계 (기존 유지)
            <ScopedDriversSection
              stats={scopedDriverStats}
              onDispatchClick={(dispatchId) => openWorkConfirmation(dispatchId)}
            />
          )
        )}

        {/* Companies Tab (Admin Only) */}
        {activeTab === 'companies' && isAdmin && (
          <div className="space-y-6">
            {/* 필터 바 */}
            <StatsFilterBar
              filters={filters}
              onFilterChange={setFilters}
              sortOptions={COMPANY_SORT_OPTIONS}
              showSearch
              searchPlaceholder="설치 협력사명, 사업자번호 검색..."
            />

            {/* 요약 카드 */}
            {companyStats.length > 0 && (
              <CompaniesSummarySection stats={companyStats} />
            )}

            {/* 차트 */}
            {companyStats.length > 0 && (
              <CompaniesChartSection stats={companyStats} />
            )}

            {/* 테이블 */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">설치 협력사 상세 목록</h3>
                <PageSizeSelector value={filters.pageSize} onChange={setPageSize} />
              </div>
              <StatsTable
                data={filteredCompanies.data}
                columns={companyColumns}
                sortField={filters.sortField}
                sortOrder={filters.sortOrder}
                onSort={setSort}
                onRowClick={handleCompanyRowClick}
                pagination={filteredCompanies.pagination}
                onPageChange={setPage}
                emptyMessage="등록된 설치 협력사가 없습니다."
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ========================================
// Admin Overview Section
// ========================================
function OverviewSection({ stats }: { stats: DashboardStatistics }) {
  const pieData = prepareStatusDistributionData(stats.dispatchesByStatus);
  const dailyChartData = prepareDailyChartData(stats.dailyStats);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          icon={<Truck className="w-6 h-6 text-blue-600" />}
          title="총 배차"
          value={stats.totalDispatches}
          bgColor="bg-gradient-to-br from-blue-50 to-blue-100"
        />
        <StatsCard
          icon={<Users className="w-6 h-6 text-green-600" />}
          title="총 장비 공급사"
          value={stats.totalDrivers}
          bgColor="bg-gradient-to-br from-green-50 to-green-100"
        />
        <StatsCard
          icon={<Building2 className="w-6 h-6 text-purple-600" />}
          title="총 설치 협력사"
          value={stats.totalCompanies}
          bgColor="bg-gradient-to-br from-purple-50 to-purple-100"
        />
        <StatsCard
          icon={<TrendingUp className="w-6 h-6 text-orange-600" />}
          title="완료율"
          value={`${stats.completionRate}%`}
          bgColor="bg-gradient-to-br from-orange-50 to-orange-100"
          trend={stats.completionRate >= 80 ? '양호' : '개선필요'}
          trendUp={stats.completionRate >= 80}
        />
      </div>

      {/* Today's Stats */}
      <TodayStatsCard
        todayDispatches={stats.todayDispatches}
        todayCompleted={stats.todayCompleted}
        todayCancelled={stats.todayCancelled}
      />

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="최근 7일 배차 추이">
          {dailyChartData.length > 0 ? (
            <DailyTrendChart data={dailyChartData} />
          ) : (
            <EmptyChartState />
          )}
        </ChartCard>

        <ChartCard title="상태별 배차 분포">
          {pieData.length > 0 ? (
            <StatusPieChart data={pieData} />
          ) : (
            <EmptyChartState />
          )}
        </ChartCard>
      </div>

      {/* Pending Approvals */}
      <PendingAlertCard
        pendingDrivers={stats.pendingDrivers}
        pendingCompanies={stats.pendingCompanies}
      />
    </div>
  );
}

// ========================================
// Company Overview Section
// ========================================
function CompanyOverviewSection({ stats }: { stats: ApiCompanyStatistics }) {
  const completionRate =
    stats.totalDispatches > 0
      ? Math.round((stats.completedDispatches / stats.totalDispatches) * 100)
      : 0;

  const pieData = [
    { name: '완료', value: stats.completedDispatches, color: '#10B981' },
    { name: '취소', value: stats.cancelledDispatches, color: '#EF4444' },
    {
      name: '진행중',
      value: stats.totalDispatches - stats.completedDispatches - stats.cancelledDispatches,
      color: '#3B82F6',
    },
  ].filter((item) => item.value > 0);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          icon={<Truck className="w-6 h-6 text-blue-600" />}
          title="총 배차"
          value={`${stats.totalDispatches}건`}
          bgColor="bg-gradient-to-br from-blue-50 to-blue-100"
        />
        <StatsCard
          icon={<CheckCircle className="w-6 h-6 text-green-600" />}
          title="완료"
          value={`${stats.completedDispatches}건`}
          bgColor="bg-gradient-to-br from-green-50 to-green-100"
          subValue={`완료율 ${completionRate}%`}
        />
        <StatsCard
          icon={<TrendingUp className="w-6 h-6 text-purple-600" />}
          title="총 이용 금액"
          value={formatAmount(stats.totalAmount)}
          bgColor="bg-gradient-to-br from-purple-50 to-purple-100"
        />
        <StatsCard
          icon={<Users className="w-6 h-6 text-orange-600" />}
          title="등록 직원"
          value={`${stats.employeeCount}명`}
          bgColor="bg-gradient-to-br from-orange-50 to-orange-100"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="배차 상태 분포">
          {pieData.length > 0 ? (
            <StatusPieChart data={pieData} />
          ) : (
            <EmptyChartState />
          )}
        </ChartCard>

        <ChartCard title="배차 요약">
          <div className="space-y-4">
            <SummaryRow label="총 배차 건수" value={`${stats.totalDispatches}건`} color="gray" />
            <SummaryRow label="완료 건수" value={`${stats.completedDispatches}건`} color="green" />
            <SummaryRow label="취소 건수" value={`${stats.cancelledDispatches}건`} color="red" />
            <SummaryRow
              label="완료율"
              value={`${completionRate}%`}
              color="blue"
              showBar
              barValue={completionRate}
            />
            <SummaryRow
              label="평균 배차 금액"
              value={
                stats.totalDispatches > 0
                  ? `${Math.round(stats.totalAmount / stats.totalDispatches).toLocaleString()}원`
                  : '-'
              }
              color="purple"
            />
          </div>
        </ChartCard>
      </div>
    </div>
  );
}

// ========================================
// Drivers Summary Section
// ========================================
function DriversSummarySection({ stats }: { stats: ExtendedDriverStatistics[] }) {
  const summary = calculateDriversSummary(stats);

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <div className="bg-white rounded-xl shadow-sm border p-4">
        <p className="text-sm text-gray-500">총 장비 공급사 수</p>
        <p className="text-2xl font-bold">{summary.totalCount}명</p>
      </div>
      <div className="bg-white rounded-xl shadow-sm border p-4">
        <p className="text-sm text-gray-500">평균 별점</p>
        <p className="text-2xl font-bold flex items-center gap-1">
          <Star className="w-5 h-5 text-yellow-400" />
          {summary.averageRating.toFixed(1)}
        </p>
      </div>
      <div className="bg-white rounded-xl shadow-sm border p-4">
        <p className="text-sm text-gray-500">총 완료 건수</p>
        <p className="text-2xl font-bold text-green-600">{summary.totalCompleted}건</p>
      </div>
      <div className="bg-white rounded-xl shadow-sm border p-4">
        <p className="text-sm text-gray-500">활동 중</p>
        <p className="text-2xl font-bold text-blue-600">{summary.activeCount}명</p>
      </div>
    </div>
  );
}

// ========================================
// Drivers Chart Section
// ========================================
function DriversChartSection({ stats }: { stats: ExtendedDriverStatistics[] }) {
  const topDrivers = getTopDriversByField(stats, 'completedDispatches', 5).map((d) => ({
    name: truncateName(d.driverName),
    value: d.completedDispatches,
    subValue: d.cancelledDispatches,
  }));

  const gradeDistribution = calculateGradeDistribution(stats);
  const gradeData = Object.entries(gradeDistribution).map(([grade, count]) => ({
    name: DriverGradeLabels[grade as keyof typeof DriverGradeLabels] || grade,
    value: count,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <ChartCard title="상위 장비 공급사 실적">
        {topDrivers.length > 0 ? (
          <HorizontalBarChart
            data={topDrivers}
            primaryKey="완료"
            secondaryKey="취소"
          />
        ) : (
          <EmptyChartState />
        )}
      </ChartCard>

      <ChartCard title="등급별 분포">
        {gradeData.length > 0 ? (
          <SimplePieChart data={gradeData} />
        ) : (
          <EmptyChartState />
        )}
      </ChartCard>
    </div>
  );
}

// ========================================
// Companies Summary Section
// ========================================
function CompaniesSummarySection({ stats }: { stats: ExtendedCompanyStatistics[] }) {
  const summary = calculateCompaniesSummary(stats);

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <div className="bg-white rounded-xl shadow-sm border p-4">
        <p className="text-sm text-gray-500">총 설치 협력사</p>
        <p className="text-2xl font-bold">{summary.totalCount}개</p>
      </div>
      <div className="bg-white rounded-xl shadow-sm border p-4">
        <p className="text-sm text-gray-500">총 배차 건수</p>
        <p className="text-2xl font-bold text-blue-600">{summary.totalDispatches}건</p>
      </div>
      <div className="bg-white rounded-xl shadow-sm border p-4">
        <p className="text-sm text-gray-500">총 이용 금액</p>
        <p className="text-2xl font-bold text-green-600">{formatAmount(summary.totalAmount)}</p>
      </div>
      <div className="bg-white rounded-xl shadow-sm border p-4">
        <p className="text-sm text-gray-500">평균 완료율</p>
        <p className="text-2xl font-bold text-purple-600">{summary.averageCompletionRate}%</p>
      </div>
    </div>
  );
}

// ========================================
// Companies Chart Section
// ========================================
function CompaniesChartSection({ stats }: { stats: ExtendedCompanyStatistics[] }) {
  const topByDispatch = getTopCompaniesByField(stats, 'totalDispatches', 5).map((c) => ({
    name: truncateName(c.companyName),
    value: c.totalDispatches,
    subValue: c.completedDispatches,
  }));

  const topByAmount = getTopCompaniesByField(stats, 'totalAmount', 5).map((c) => ({
    name: truncateName(c.companyName),
    value: Math.round(c.totalAmount / 10000),
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <ChartCard title="배차 건수 상위 설치 협력사">
        {topByDispatch.length > 0 ? (
          <VerticalBarChart
            data={topByDispatch}
            primaryKey="총배차"
            secondaryKey="완료"
          />
        ) : (
          <EmptyChartState />
        )}
      </ChartCard>

      <ChartCard title="이용 금액 상위 설치 협력사 (만원)">
        {topByAmount.length > 0 ? (
          <HorizontalBarChart
            data={topByAmount}
            primaryKey="금액"
            primaryColor="#8B5CF6"
            valueFormatter={(v) => `${v}만원`}
          />
        ) : (
          <EmptyChartState />
        )}
      </ChartCard>
    </div>
  );
}

// ========================================
// Helper: Summary Row
// ========================================
interface SummaryRowProps {
  label: string;
  value: string;
  color: 'gray' | 'green' | 'red' | 'blue' | 'purple';
  showBar?: boolean;
  barValue?: number;
}

const bgColorMap = {
  gray: 'bg-gray-50',
  green: 'bg-green-50',
  red: 'bg-red-50',
  blue: 'bg-blue-50',
  purple: 'bg-purple-50',
};

const textColorMap = {
  gray: 'text-gray-900',
  green: 'text-green-600',
  red: 'text-red-600',
  blue: 'text-blue-600',
  purple: 'text-purple-600',
};

function SummaryRow({ label, value, color, showBar, barValue }: SummaryRowProps) {
  return (
    <div className={`flex justify-between items-center p-4 ${bgColorMap[color]} rounded-lg`}>
      <span className="text-gray-600">{label}</span>
      <div className="flex items-center gap-3">
        {showBar && barValue !== undefined && (
          <div className="w-32 bg-gray-200 rounded-full h-3">
            <div
              className={`h-3 rounded-full ${
                barValue >= 80
                  ? 'bg-green-500'
                  : barValue >= 50
                  ? 'bg-yellow-500'
                  : 'bg-red-500'
              }`}
              style={{ width: `${barValue}%` }}
            />
          </div>
        )}
        <span className={`text-xl font-bold ${textColorMap[color]}`}>{value}</span>
      </div>
    </div>
  );
}

// ========================================
// Scoped Drivers Section (Company용)
// ========================================
interface ScopedDriversSectionProps {
  stats: ScopedDriverStatistics[];
  onDispatchClick: (dispatchId: number) => void;
}

function ScopedDriversSection({ stats, onDispatchClick }: ScopedDriversSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedDriver, setExpandedDriver] = useState<number | null>(null);

  // 검색 필터링
  const filteredStats = useMemo(() => {
    if (!searchQuery) return stats;
    const query = searchQuery.toLowerCase();
    return stats.filter(
      (d) =>
        d.driverName.toLowerCase().includes(query) ||
        d.phone.includes(query)
    );
  }, [stats, searchQuery]);

  // 요약 통계
  const summary = useMemo(() => {
    const totalDrivers = stats.length;
    const totalDispatches = stats.reduce((sum, d) => sum + d.scopedTotalDispatches, 0);
    const totalCompleted = stats.reduce((sum, d) => sum + d.scopedCompletedDispatches, 0);
    const totalAmount = stats.reduce((sum, d) => sum + d.scopedTotalAmount, 0);
    return { totalDrivers, totalDispatches, totalCompleted, totalAmount };
  }, [stats]);

  if (stats.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-xl border">
        <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <p className="text-gray-500">아직 이용한 장비 공급사가 없습니다.</p>
        <p className="text-sm text-gray-400 mt-1">배차를 생성하면 장비 공급사 통계가 여기에 표시됩니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 요약 카드 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">이용 장비 공급사 수</p>
          <p className="text-2xl font-bold">{summary.totalDrivers}명</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">총 배차 건수</p>
          <p className="text-2xl font-bold text-blue-600">{summary.totalDispatches}건</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">완료 건수</p>
          <p className="text-2xl font-bold text-green-600">{summary.totalCompleted}건</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">총 이용 금액</p>
          <p className="text-2xl font-bold text-purple-600">{formatAmount(summary.totalAmount)}</p>
        </div>
      </div>

      {/* 검색 */}
      <div className="relative max-w-md">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="장비 공급사명, 연락처 검색..."
          className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
        />
        <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
      </div>

      {/* 장비 공급사 카드 목록 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredStats.map((driver) => (
          <div
            key={driver.driverId}
            className="bg-white rounded-xl shadow-sm border overflow-hidden"
          >
            {/* 장비 공급사 헤더 */}
            <div
              className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() =>
                setExpandedDriver(expandedDriver === driver.driverId ? null : driver.driverId)
              }
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="text-blue-600 font-semibold">
                      {driver.driverName.charAt(0)}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">{driver.driverName}</p>
                    <p className="text-sm text-gray-500">{driver.phone}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-blue-600">{driver.scopedTotalDispatches}건</p>
                  <p className="text-xs text-gray-500">이용 배차</p>
                </div>
              </div>

              {/* 요약 통계 바 */}
              <div className="mt-4 grid grid-cols-4 gap-2 text-center text-sm">
                <div>
                  <p className="text-gray-500">완료</p>
                  <p className="font-semibold text-green-600">{driver.scopedCompletedDispatches}</p>
                </div>
                <div>
                  <p className="text-gray-500">취소</p>
                  <p className="font-semibold text-red-600">{driver.scopedCancelledDispatches}</p>
                </div>
                <div>
                  <p className="text-gray-500">완료율</p>
                  <p className="font-semibold">{driver.scopedCompletionRate}%</p>
                </div>
                <div>
                  <p className="text-gray-500">전체 평점</p>
                  <div className="flex items-center justify-center gap-1">
                    <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                    <span className="font-semibold">{driver.globalAverageRating?.toFixed(1) || '-'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 확장된 상세 정보 */}
            {expandedDriver === driver.driverId && (
              <div className="border-t bg-gray-50 p-4">
                {/* 전체 통계 (신뢰도 표시) */}
                <div className="mb-4">
                  <p className="text-xs font-medium text-gray-500 mb-2">전체 활동 (신뢰도 참고)</p>
                  <div className="flex flex-wrap gap-4 text-sm">
                    <span>전체 배차: <strong>{driver.globalTotalDispatches}</strong>건</span>
                    <span>전체 완료: <strong>{driver.globalCompletedDispatches}</strong>건</span>
                    <span>전체 완료율: <strong>{driver.globalCompletionRate}%</strong></span>
                    <span>평가: <strong>{driver.globalTotalRatings}</strong>회</span>
                    {driver.globalWarningCount > 0 && (
                      <span className="text-orange-600">
                        경고: <strong>{driver.globalWarningCount}</strong>회
                      </span>
                    )}
                  </div>
                </div>

                {/* 최근 배차 목록 */}
                {driver.recentDispatches && driver.recentDispatches.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-2">최근 배차 (클릭하여 상세 보기)</p>
                    <div className="space-y-2">
                      {driver.recentDispatches.map((dispatch) => (
                        <button
                          key={dispatch.dispatchId}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDispatchClick(dispatch.dispatchId);
                          }}
                          className="w-full text-left p-2 bg-white rounded-lg border hover:border-blue-300 hover:shadow-sm transition-all"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {dispatch.siteAddress}
                              </p>
                              <p className="text-xs text-gray-500">
                                {dispatch.workDate} · {dispatch.equipmentType}
                              </p>
                            </div>
                            <div className="ml-2 text-right">
                              <span
                                className={`text-xs px-2 py-0.5 rounded-full ${
                                  dispatch.status === 'COMPLETED'
                                    ? 'bg-green-100 text-green-700'
                                    : dispatch.status === 'CANCELLED'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-blue-100 text-blue-700'
                                }`}
                              >
                                {dispatch.status === 'COMPLETED' ? '완료' :
                                 dispatch.status === 'CANCELLED' ? '취소' : dispatch.status}
                              </span>
                              {dispatch.price && (
                                <p className="text-xs text-gray-500 mt-0.5">
                                  {dispatch.price.toLocaleString()}원
                                </p>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default StatsDashboard;
