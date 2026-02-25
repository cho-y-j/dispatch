import { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  Users,
  Building2,
  Truck,
  CheckCircle,
  XCircle,
  Clock,
  Star,
  AlertTriangle,
  Calendar,
  Download,
  CalendarDays,
  Filter,
  Search,
  X,
  Eye,
  Loader2,
  MapPin,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
} from 'recharts';
import {
  DashboardStatistics,
  DriverStatistics,
  CompanyStatistics,
  DriverGrade,
  DriverGradeLabels,
  EquipmentTypeLabels,
  UserRole,
} from '../types';
import { useAuthStore } from '../store/authStore';
import {
  getDashboardStatistics,
  getDriverStatistics,
  getCompanyStatistics,
  getDriverDispatches,
  getCompanyDispatches,
  type DispatchHistoryItem,
} from '../api/admin';
import {
  exportDriversToCSV,
  exportCompaniesToCSV,
  exportDashboardToCSV,
} from '../features/statistics/utils/exportUtils';

type TabType = 'overview' | 'drivers' | 'companies';
type DateRangeType = 'today' | '7days' | '30days' | '90days' | 'custom';
type DriverSortOption = 'name' | 'ratingHigh' | 'ratingLow' | 'dispatchHigh' | 'gradeHigh' | 'cancelHigh' | 'completionHigh' | 'completionLow';
type CompanySortOption = 'name' | 'dispatchHigh' | 'amountHigh' | 'completionHigh' | 'cancelHigh' | 'employeeHigh';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
const STATUS_COLORS: Record<string, string> = {
  OPEN: '#10B981',
  MATCHED: '#3B82F6',
  DEPARTED: '#8B5CF6',
  IN_PROGRESS: '#F59E0B',
  COMPLETED: '#6B7280',
  CANCELLED: '#EF4444',
};
const STATUS_LABELS: Record<string, string> = {
  OPEN: '배차 대기',
  MATCHED: '매칭 완료',
  DEPARTED: '출발함',
  IN_PROGRESS: '작업 중',
  COMPLETED: '완료',
  CANCELLED: '취소',
};
const MATCH_STATUS_LABELS: Record<string, string> = {
  ACCEPTED: '수락됨',
  EN_ROUTE: '이동 중',
  ARRIVED: '도착',
  WORKING: '작업 중',
  COMPLETED: '완료',
  SIGNED: '서명 완료',
  CANCELLED: '취소',
};

const DATE_RANGE_OPTIONS: { value: DateRangeType; label: string }[] = [
  { value: 'today', label: '오늘' },
  { value: '7days', label: '최근 7일' },
  { value: '30days', label: '최근 30일' },
  { value: '90days', label: '최근 90일' },
  { value: 'custom', label: '직접 설정' },
];

function getDateRange(type: DateRangeType): { startDate: string; endDate: string } {
  const today = new Date();
  const endDate = today.toISOString().split('T')[0];
  let startDate: string;

  switch (type) {
    case 'today':
      startDate = endDate;
      break;
    case '7days':
      startDate = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      break;
    case '30days':
      startDate = new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      break;
    case '90days':
      startDate = new Date(today.getTime() - 89 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      break;
    default:
      startDate = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  }

  return { startDate, endDate };
}

export default function StatisticsPage() {
  const { user } = useAuthStore();
  const isHeadOffice = user?.role === UserRole.HEAD_OFFICE;
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [dashboardStats, setDashboardStats] = useState<DashboardStatistics | null>(null);
  const [driverStats, setDriverStats] = useState<DriverStatistics[]>([]);
  const [companyStats, setCompanyStats] = useState<CompanyStatistics[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRangeType>('7days');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [showDateFilter, setShowDateFilter] = useState(false);

  useEffect(() => {
    loadData();
  }, [activeTab, dateRange]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'overview') {
        const response = await getDashboardStatistics();
        if (response.success && response.data) {
          setDashboardStats(response.data);
        }
      } else if (activeTab === 'drivers') {
        const { startDate, endDate } = dateRange === 'custom'
          ? { startDate: customStartDate, endDate: customEndDate }
          : getDateRange(dateRange);
        const response = await getDriverStatistics(startDate, endDate);
        if (response.success && response.data) {
          setDriverStats(response.data);
        }
      } else if (activeTab === 'companies') {
        const response = await getCompanyStatistics();
        if (response.success && response.data) {
          setCompanyStats(response.data);
        }
      }
    } catch (error) {
      console.error('Failed to load statistics:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDateRangeChange = (type: DateRangeType) => {
    setDateRange(type);
    if (type !== 'custom') {
      setShowDateFilter(false);
    }
  };

  const handleApplyCustomDate = () => {
    if (customStartDate && customEndDate) {
      setDateRange('custom');
      setShowDateFilter(false);
      loadData();
    }
  };

  const getCurrentDateRangeLabel = () => {
    if (dateRange === 'custom' && customStartDate && customEndDate) {
      return `${customStartDate} ~ ${customEndDate}`;
    }
    return DATE_RANGE_OPTIONS.find((opt) => opt.value === dateRange)?.label || '최근 7일';
  };

  return (
    <div className="p-6">
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">통계</h1>
          <p className="text-gray-600">시스템 전반의 통계 및 현황</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Date Range Filter */}
          <div className="relative">
            <button
              onClick={() => setShowDateFilter(!showDateFilter)}
              className="flex items-center gap-2 px-4 py-2 bg-white border rounded-lg hover:bg-gray-50 text-gray-700"
            >
              <CalendarDays className="w-4 h-4" />
              <span>{getCurrentDateRangeLabel()}</span>
              <Filter className="w-4 h-4" />
            </button>

            {showDateFilter && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-lg border z-10">
                <div className="p-4">
                  <h4 className="font-medium text-gray-900 mb-3">기간 선택</h4>
                  <div className="space-y-2">
                    {DATE_RANGE_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        onClick={() => handleDateRangeChange(option.value)}
                        className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                          dateRange === option.value
                            ? 'bg-blue-100 text-blue-700'
                            : 'hover:bg-gray-100 text-gray-700'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>

                  {dateRange === 'custom' && (
                    <div className="mt-4 pt-4 border-t">
                      <div className="space-y-3">
                        <div>
                          <label className="block text-sm text-gray-600 mb-1">시작일</label>
                          <input
                            type="date"
                            value={customStartDate}
                            onChange={(e) => setCustomStartDate(e.target.value)}
                            className="w-full px-3 py-2 border rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-sm text-gray-600 mb-1">종료일</label>
                          <input
                            type="date"
                            value={customEndDate}
                            onChange={(e) => setCustomEndDate(e.target.value)}
                            className="w-full px-3 py-2 border rounded-lg"
                          />
                        </div>
                        <button
                          onClick={handleApplyCustomDate}
                          className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                          적용
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => {
              if (activeTab === 'overview' && dashboardStats) {
                exportDashboardToCSV(dashboardStats);
              } else if (activeTab === 'drivers' && driverStats.length > 0) {
                exportDriversToCSV(driverStats.map(d => ({
                  ...d,
                  completionRate: d.totalDispatches > 0 ? (d.completedDispatches / d.totalDispatches) * 100 : 0,
                })));
              } else if (activeTab === 'companies' && companyStats.length > 0) {
                exportCompaniesToCSV(companyStats.map(c => ({
                  ...c,
                  completionRate: c.totalDispatches > 0 ? (c.completedDispatches / c.totalDispatches) * 100 : 0,
                })));
              }
            }}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
          >
            <Download className="w-4 h-4" />
            <span>CSV 다운로드</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 mb-6 border-b">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-3 font-medium border-b-2 transition-colors ${
            activeTab === 'overview'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            전체 현황
          </div>
        </button>
        {!isHeadOffice && (
          <button
            onClick={() => setActiveTab('drivers')}
            className={`px-4 py-3 font-medium border-b-2 transition-colors ${
              activeTab === 'drivers'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              장비 공급사별 통계
            </div>
          </button>
        )}
        <button
          onClick={() => setActiveTab('companies')}
          className={`px-4 py-3 font-medium border-b-2 transition-colors ${
            activeTab === 'companies'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4" />
            설치 협력사별 통계
          </div>
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : (
        <>
          {activeTab === 'overview' && dashboardStats && (
            <OverviewTab stats={dashboardStats} />
          )}
          {activeTab === 'drivers' && (
            <DriversTab
              stats={driverStats}
              dateRange={dateRange}
              dateRangeLabel={getCurrentDateRangeLabel()}
            />
          )}
          {activeTab === 'companies' && (
            <CompaniesTab stats={companyStats} />
          )}
        </>
      )}
    </div>
  );
}

/* ============================================================
   Overview Tab (변경 없음)
   ============================================================ */

function OverviewTab({ stats }: { stats: DashboardStatistics }) {
  const pieData = Object.entries(stats.dispatchesByStatus).map(([status, count]) => ({
    name: STATUS_LABELS[status] || status,
    value: count,
    color: STATUS_COLORS[status] || '#6B7280',
  }));

  const dailyChartData = stats.dailyStats.map((day) => ({
    date: day.date.substring(5),
    배차: day.dispatches,
    완료: day.completed,
    취소: day.cancelled,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Truck className="w-6 h-6 text-blue-600" />}
          title="총 배차"
          value={stats.totalDispatches}
          bgColor="bg-gradient-to-br from-blue-50 to-blue-100"
          trend="+12%"
          trendUp={true}
        />
        <StatCard
          icon={<Users className="w-6 h-6 text-green-600" />}
          title="총 장비 공급사"
          value={stats.totalDrivers}
          bgColor="bg-gradient-to-br from-green-50 to-green-100"
        />
        <StatCard
          icon={<Building2 className="w-6 h-6 text-purple-600" />}
          title="총 설치 협력사"
          value={stats.totalCompanies}
          bgColor="bg-gradient-to-br from-purple-50 to-purple-100"
        />
        <StatCard
          icon={<TrendingUp className="w-6 h-6 text-orange-600" />}
          title="완료율"
          value={`${stats.completionRate}%`}
          bgColor="bg-gradient-to-br from-orange-50 to-orange-100"
          trend={stats.completionRate >= 80 ? '양호' : '개선필요'}
          trendUp={stats.completionRate >= 80}
        />
      </div>

      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="w-5 h-5 text-gray-600" />
          <h3 className="text-lg font-semibold">오늘의 현황</h3>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center p-6 bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl">
            <p className="text-4xl font-bold text-gray-900">{stats.todayDispatches}</p>
            <p className="text-sm text-gray-600 mt-1">오늘 배차</p>
          </div>
          <div className="text-center p-6 bg-gradient-to-br from-green-50 to-green-100 rounded-xl">
            <p className="text-4xl font-bold text-green-600">{stats.todayCompleted}</p>
            <p className="text-sm text-gray-600 mt-1">완료</p>
          </div>
          <div className="text-center p-6 bg-gradient-to-br from-red-50 to-red-100 rounded-xl">
            <p className="text-4xl font-bold text-red-600">{stats.todayCancelled}</p>
            <p className="text-sm text-gray-600 mt-1">취소</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-lg font-semibold mb-4">최근 7일 배차 추이</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyChartData}>
                <defs>
                  <linearGradient id="colorDispatches" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                <YAxis tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E5E7EB',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                />
                <Legend />
                <Area type="monotone" dataKey="배차" stroke="#3B82F6" strokeWidth={2} fillOpacity={1} fill="url(#colorDispatches)" />
                <Area type="monotone" dataKey="완료" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#colorCompleted)" />
                <Line type="monotone" dataKey="취소" stroke="#EF4444" strokeWidth={2} dot={{ fill: '#EF4444' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-lg font-semibold mb-4">상태별 배차 분포</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value}건`, '']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 mt-4">
            {pieData.map((entry, index) => (
              <div key={index} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.color }} />
                <span className="text-sm text-gray-600">{entry.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-6 border border-amber-200">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-amber-200 rounded-full">
              <Clock className="w-6 h-6 text-amber-700" />
            </div>
            <div>
              <p className="text-3xl font-bold text-amber-800">{stats.pendingDrivers}</p>
              <p className="text-sm text-amber-700">장비 공급사 승인 대기</p>
            </div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-6 border border-amber-200">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-amber-200 rounded-full">
              <Clock className="w-6 h-6 text-amber-700" />
            </div>
            <div>
              <p className="text-3xl font-bold text-amber-800">{stats.pendingCompanies}</p>
              <p className="text-sm text-amber-700">설치 협력사 승인 대기</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   Drivers Tab (검색 + 정렬 + 클릭 상세)
   ============================================================ */

const DRIVER_SORT_OPTIONS: { value: DriverSortOption; label: string }[] = [
  { value: 'dispatchHigh', label: '총배차 많은순' },
  { value: 'ratingHigh', label: '평점 높은순' },
  { value: 'ratingLow', label: '평점 낮은순' },
  { value: 'name', label: '이름순' },
  { value: 'gradeHigh', label: '등급순' },
  { value: 'completionHigh', label: '완료율 높은순' },
  { value: 'completionLow', label: '완료율 낮은순' },
  { value: 'cancelHigh', label: '취소 많은순' },
];

function DriversTab({ stats, dateRangeLabel }: { stats: DriverStatistics[]; dateRange: DateRangeType; dateRangeLabel: string }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<DriverSortOption>('dispatchHigh');
  const [selectedDriver, setSelectedDriver] = useState<DriverStatistics | null>(null);
  const [driverDispatches, setDriverDispatches] = useState<DispatchHistoryItem[] | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const getGradeBadgeColor = (grade: DriverGrade) => {
    switch (grade) {
      case DriverGrade.GRADE_1:
        return 'bg-green-100 text-green-800 border-green-200';
      case DriverGrade.GRADE_2:
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case DriverGrade.GRADE_3:
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const gradeOrder = (grade: DriverGrade) => {
    switch (grade) {
      case DriverGrade.GRADE_1: return 1;
      case DriverGrade.GRADE_2: return 2;
      case DriverGrade.GRADE_3: return 3;
      default: return 4;
    }
  };

  // 검색 필터
  const filtered = stats.filter((d) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      d.driverName.toLowerCase().includes(q) ||
      (d.phone || '').toLowerCase().includes(q)
    );
  });

  // 정렬
  const sorted = [...filtered].sort((a, b) => {
    const crA = a.totalDispatches > 0 ? a.completedDispatches / a.totalDispatches : 0;
    const crB = b.totalDispatches > 0 ? b.completedDispatches / b.totalDispatches : 0;
    switch (sortOption) {
      case 'name': return a.driverName.localeCompare(b.driverName);
      case 'ratingHigh': return b.averageRating - a.averageRating;
      case 'ratingLow': return a.averageRating - b.averageRating;
      case 'dispatchHigh': return b.totalDispatches - a.totalDispatches;
      case 'gradeHigh': return gradeOrder(a.grade) - gradeOrder(b.grade);
      case 'cancelHigh': return b.cancelledDispatches - a.cancelledDispatches;
      case 'completionHigh': return crB - crA;
      case 'completionLow': return crA - crB;
      default: return 0;
    }
  });

  // 상세 보기
  const handleDriverClick = async (driver: DriverStatistics) => {
    setSelectedDriver(driver);
    setDriverDispatches(null);
    setDetailLoading(true);
    try {
      const res = await getDriverDispatches(driver.driverId);
      if (res.success && res.data) {
        setDriverDispatches(res.data);
      }
    } catch (err) {
      console.error('Failed to load driver dispatches:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  // Charts
  const topDrivers = [...stats]
    .sort((a, b) => b.completedDispatches - a.completedDispatches)
    .slice(0, 5)
    .map((d) => ({ name: d.driverName, 완료: d.completedDispatches, 취소: d.cancelledDispatches }));

  const gradeDistribution = stats.reduce((acc, driver) => {
    const grade = driver.grade || 'GRADE_3';
    acc[grade] = (acc[grade] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const gradeData = Object.entries(gradeDistribution).map(([grade, count]) => ({
    name: DriverGradeLabels[grade as DriverGrade] || grade,
    value: count,
  }));

  return (
    <div className="space-y-6">
      {/* Date Range Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex items-center gap-2">
        <CalendarDays className="w-4 h-4 text-blue-600" />
        <span className="text-sm text-blue-800">
          조회 기간: <span className="font-semibold">{dateRangeLabel}</span>
        </span>
        <span className="text-xs text-blue-600 ml-2">(상단 기간 필터로 변경 가능)</span>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">총 장비 공급사 수</p>
          <p className="text-2xl font-bold">{stats.length}명</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">평균 별점</p>
          <p className="text-2xl font-bold flex items-center gap-1">
            <Star className="w-5 h-5 text-yellow-400" />
            {(stats.reduce((sum, d) => sum + d.averageRating, 0) / stats.length || 0).toFixed(1)}
          </p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">총 완료 건수</p>
          <p className="text-2xl font-bold text-green-600">
            {stats.reduce((sum, d) => sum + d.completedDispatches, 0)}건
          </p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">활동 중</p>
          <p className="text-2xl font-bold text-blue-600">
            {stats.filter((d) => d.isActive).length}명
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-lg font-semibold mb-4">상위 장비 공급사 실적</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topDrivers} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis type="number" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 12 }} stroke="#9CA3AF" width={80} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB' }} />
                <Legend />
                <Bar dataKey="완료" fill="#10B981" radius={[0, 4, 4, 0]} />
                <Bar dataKey="취소" fill="#EF4444" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-lg font-semibold mb-4">등급별 분포</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={gradeData} cx="50%" cy="50%" outerRadius={100} dataKey="value" label={({ name, value }) => `${name}: ${value}명`}>
                  {gradeData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Search + Sort */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="p-4 border-b space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">장비 공급사 상세 목록</h3>
            <span className="text-sm text-gray-500">{sorted.length}명</span>
          </div>

          {/* Search */}
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="이름, 전화번호 검색..."
              className="w-full pl-9 pr-8 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            )}
          </div>

          {/* Sort Chips */}
          <div className="flex flex-wrap gap-1.5">
            {DRIVER_SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setSortOption(opt.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  sortOption === opt.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">장비 공급사</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">등급</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">별점</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">총 배차</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">완료</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">취소</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">완료율</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">경고</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">상태</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {sorted.map((driver) => {
                const completionRate = driver.totalDispatches > 0
                  ? Math.round((driver.completedDispatches / driver.totalDispatches) * 100)
                  : 0;
                return (
                  <tr
                    key={driver.driverId}
                    className="hover:bg-blue-50 cursor-pointer transition-colors"
                    onClick={() => handleDriverClick(driver)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{driver.driverName}</div>
                        <div className="text-sm text-gray-500">{driver.phone}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${getGradeBadgeColor(driver.grade)}`}>
                        {DriverGradeLabels[driver.grade]}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                        <span className="text-sm font-medium">{driver.averageRating.toFixed(1)}</span>
                        <span className="text-xs text-gray-500">({driver.totalRatings})</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                      {driver.totalDispatches}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="flex items-center text-green-600 font-medium">
                        <CheckCircle className="w-4 h-4 mr-1" />
                        {driver.completedDispatches}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="flex items-center text-red-600 font-medium">
                        <XCircle className="w-4 h-4 mr-1" />
                        {driver.cancelledDispatches}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${completionRate >= 80 ? 'bg-green-500' : completionRate >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                            style={{ width: `${completionRate}%` }}
                          />
                        </div>
                        <span className="text-sm text-gray-600">{completionRate}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {driver.warningCount > 0 ? (
                        <span className="flex items-center text-orange-600 font-medium">
                          <AlertTriangle className="w-4 h-4 mr-1" />
                          {driver.warningCount}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-3 py-1 text-xs font-semibold rounded-full ${
                        driver.isActive
                          ? 'bg-green-100 text-green-800 border border-green-200'
                          : 'bg-gray-100 text-gray-800 border border-gray-200'
                      }`}>
                        {driver.isActive ? '활동 중' : '비활동'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Driver Detail Modal */}
      {selectedDriver && (
        <DriverDetailModal
          driver={selectedDriver}
          dispatches={driverDispatches}
          loading={detailLoading}
          onClose={() => { setSelectedDriver(null); setDriverDispatches(null); }}
        />
      )}
    </div>
  );
}

/* ============================================================
   Driver Detail Modal
   ============================================================ */

function DriverDetailModal({
  driver,
  dispatches,
  loading,
  onClose,
}: {
  driver: DriverStatistics;
  dispatches: DispatchHistoryItem[] | null;
  loading: boolean;
  onClose: () => void;
}) {
  const [showDispatches, setShowDispatches] = useState(false);
  const [dispatchFilter, setDispatchFilter] = useState<'all' | 'completed' | 'cancelled' | 'inProgress'>('all');

  const completionRate = driver.totalDispatches > 0
    ? Math.round((driver.completedDispatches / driver.totalDispatches) * 100)
    : 0;

  // 상태 필터 적용
  const filterDispatch = (item: DispatchHistoryItem) => {
    const status = item.matchStatus || item.dispatchStatus;
    switch (dispatchFilter) {
      case 'completed': return status === 'COMPLETED' || status === 'SIGNED';
      case 'cancelled': return status === 'CANCELLED';
      case 'inProgress': return !['COMPLETED', 'SIGNED', 'CANCELLED'].includes(status);
      default: return true;
    }
  };
  const filteredDispatches = dispatches?.filter(filterDispatch) ?? [];

  // 설치 협력사별 실적 계산 (dispatches에서)
  const companyBreakdown = dispatches
    ? Object.values(
        dispatches.reduce((acc, d) => {
          const name = d.companyName || '알 수 없음';
          if (!acc[name]) {
            acc[name] = { companyName: name, dispatchCount: 0, completedCount: 0, totalPrice: 0 };
          }
          acc[name].dispatchCount++;
          if (d.matchStatus === 'COMPLETED' || d.matchStatus === 'SIGNED') {
            acc[name].completedCount++;
          }
          acc[name].totalPrice += d.price || 0;
          return acc;
        }, {} as Record<string, { companyName: string; dispatchCount: number; completedCount: number; totalPrice: number }>)
      )
    : [];

  const getItemStatusLabel = (item: DispatchHistoryItem) => {
    const status = item.matchStatus || item.dispatchStatus;
    return MATCH_STATUS_LABELS[status] || STATUS_LABELS[status] || status;
  };

  const getItemStatusColor = (item: DispatchHistoryItem) => {
    const status = item.matchStatus || item.dispatchStatus;
    if (status === 'COMPLETED' || status === 'SIGNED') return 'bg-green-100 text-green-700';
    if (status === 'CANCELLED') return 'bg-red-100 text-red-700';
    if (status === 'OPEN') return 'bg-gray-100 text-gray-600';
    return 'bg-blue-100 text-blue-700';
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-6 flex items-center justify-between z-10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">{driver.driverName}</h2>
              <p className="text-sm text-gray-500">{driver.phone}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-blue-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-blue-700">{driver.totalDispatches}</p>
              <p className="text-xs text-blue-600">총 배차</p>
            </div>
            <div className="bg-green-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-green-700">{driver.completedDispatches}</p>
              <p className="text-xs text-green-600">완료</p>
            </div>
            <div className="bg-red-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-red-700">{driver.cancelledDispatches}</p>
              <p className="text-xs text-red-600">취소</p>
            </div>
            <div className="bg-orange-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-orange-700">{completionRate}%</p>
              <p className="text-xs text-orange-600">완료율</p>
            </div>
          </div>

          {/* Detail Info */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-gray-50 rounded-lg p-4">
            <div>
              <p className="text-xs text-gray-500">등급</p>
              <p className="font-semibold">{DriverGradeLabels[driver.grade] || '미설정'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">평점</p>
              <p className="font-semibold flex items-center gap-1">
                <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                {driver.averageRating.toFixed(1)}
                <span className="text-xs text-gray-400 font-normal">({driver.totalRatings}건)</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">경고</p>
              <p className="font-semibold">{driver.warningCount}회</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">상태</p>
              <p className={`font-semibold ${driver.isActive ? 'text-green-600' : 'text-gray-500'}`}>
                {driver.isActive ? '활동 중' : '비활동'}
              </p>
            </div>
          </div>

          {/* 설치 협력사별 실적 */}
          {companyBreakdown.length > 0 && (
            <div>
              <h3 className="font-semibold text-gray-900 mb-3">설치 협력사별 실적</h3>
              <div className="bg-gray-50 rounded-lg overflow-hidden">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="px-4 py-2 text-left text-xs text-gray-500">설치 협력사</th>
                      <th className="px-4 py-2 text-right text-xs text-gray-500">배차</th>
                      <th className="px-4 py-2 text-right text-xs text-gray-500">완료</th>
                      <th className="px-4 py-2 text-right text-xs text-gray-500">금액</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {companyBreakdown.map((cb) => (
                      <tr key={cb.companyName}>
                        <td className="px-4 py-2 font-medium">{cb.companyName}</td>
                        <td className="px-4 py-2 text-right">{cb.dispatchCount}</td>
                        <td className="px-4 py-2 text-right text-green-600">{cb.completedCount}</td>
                        <td className="px-4 py-2 text-right">{cb.totalPrice.toLocaleString()}원</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 배차 내역 토글 */}
          <div>
            <button
              onClick={() => setShowDispatches(!showDispatches)}
              className="w-full flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                배차 내역
                {dispatches && (
                  <span className="text-sm font-normal text-gray-500">({dispatches.length}건)</span>
                )}
              </h3>
              {showDispatches ? <ChevronUp size={20} className="text-gray-500" /> : <ChevronDown size={20} className="text-gray-500" />}
            </button>

            {showDispatches && (
              <div className="mt-2">
                {/* 상태 필터 칩 */}
                {dispatches && dispatches.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {([
                      { key: 'all', label: '전체', count: dispatches.length },
                      { key: 'completed', label: '완료', count: dispatches.filter(d => { const s = d.matchStatus || d.dispatchStatus; return s === 'COMPLETED' || s === 'SIGNED'; }).length },
                      { key: 'cancelled', label: '취소', count: dispatches.filter(d => (d.matchStatus || d.dispatchStatus) === 'CANCELLED').length },
                      { key: 'inProgress', label: '진행중', count: dispatches.filter(d => { const s = d.matchStatus || d.dispatchStatus; return !['COMPLETED', 'SIGNED', 'CANCELLED'].includes(s); }).length },
                    ] as const).map((opt) => (
                      <button
                        key={opt.key}
                        onClick={() => setDispatchFilter(opt.key)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                          dispatchFilter === opt.key
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {opt.label} ({opt.count})
                      </button>
                    ))}
                  </div>
                )}

                {loading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  </div>
                ) : filteredDispatches.length > 0 ? (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {filteredDispatches.map((d) => (
                      <div key={`${d.dispatchId}-${d.matchId}`} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`px-2 py-0.5 text-xs rounded font-medium ${getItemStatusColor(d)}`}>
                              {getItemStatusLabel(d)}
                            </span>
                            <span className="text-xs text-gray-500">{d.workDate}</span>
                            {d.equipmentType && (
                              <span className="text-xs px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded">
                                {EquipmentTypeLabels[d.equipmentType as keyof typeof EquipmentTypeLabels] || d.equipmentType}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-sm text-gray-700">
                            <MapPin size={13} className="text-gray-400 flex-shrink-0" />
                            <span className="truncate">{d.siteAddress}</span>
                          </div>
                          {d.companyName && (
                            <div className="text-xs text-gray-500 mt-0.5">{d.companyName}</div>
                          )}
                        </div>
                        <div className="text-right ml-3 flex-shrink-0">
                          <p className="text-sm font-semibold text-gray-900">
                            {d.price ? `${d.price.toLocaleString()}원` : '-'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500 text-center py-6">
                    {dispatches && dispatches.length > 0 ? '해당 상태의 배차가 없습니다' : '배차 내역이 없습니다'}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   Companies Tab (검색 + 정렬 + 클릭 상세)
   ============================================================ */

const COMPANY_SORT_OPTIONS: { value: CompanySortOption; label: string }[] = [
  { value: 'dispatchHigh', label: '총배차 많은순' },
  { value: 'amountHigh', label: '금액 높은순' },
  { value: 'completionHigh', label: '완료율 높은순' },
  { value: 'cancelHigh', label: '취소 많은순' },
  { value: 'employeeHigh', label: '직원수 많은순' },
  { value: 'name', label: '이름순' },
];

function CompaniesTab({ stats }: { stats: CompanyStatistics[] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<CompanySortOption>('dispatchHigh');
  const [selectedCompany, setSelectedCompany] = useState<CompanyStatistics | null>(null);

  // 검색 필터
  const filtered = stats.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.companyName.toLowerCase().includes(q) ||
      (c.businessNumber || '').toLowerCase().includes(q)
    );
  });

  // 정렬
  const sorted = [...filtered].sort((a, b) => {
    const crA = a.totalDispatches > 0 ? a.completedDispatches / a.totalDispatches : 0;
    const crB = b.totalDispatches > 0 ? b.completedDispatches / b.totalDispatches : 0;
    switch (sortOption) {
      case 'name': return a.companyName.localeCompare(b.companyName);
      case 'dispatchHigh': return b.totalDispatches - a.totalDispatches;
      case 'amountHigh': return b.totalAmount - a.totalAmount;
      case 'completionHigh': return crB - crA;
      case 'cancelHigh': return b.cancelledDispatches - a.cancelledDispatches;
      case 'employeeHigh': return b.employeeCount - a.employeeCount;
      default: return 0;
    }
  });

  // Charts
  const topCompanies = [...stats]
    .sort((a, b) => b.totalDispatches - a.totalDispatches)
    .slice(0, 5)
    .map((c) => ({
      name: c.companyName.length > 8 ? c.companyName.substring(0, 8) + '...' : c.companyName,
      총배차: c.totalDispatches,
      완료: c.completedDispatches,
    }));

  const topByAmount = [...stats]
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 5)
    .map((c) => ({
      name: c.companyName.length > 8 ? c.companyName.substring(0, 8) + '...' : c.companyName,
      금액: Math.round(c.totalAmount / 10000),
    }));

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">총 설치 협력사</p>
          <p className="text-2xl font-bold">{stats.length}개</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">총 배차 건수</p>
          <p className="text-2xl font-bold text-blue-600">
            {stats.reduce((sum, c) => sum + c.totalDispatches, 0)}건
          </p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">총 이용 금액</p>
          <p className="text-2xl font-bold text-green-600">
            {(stats.reduce((sum, c) => sum + c.totalAmount, 0) / 10000).toFixed(0)}만원
          </p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <p className="text-sm text-gray-500">총 직원 수</p>
          <p className="text-2xl font-bold text-purple-600">
            {stats.reduce((sum, c) => sum + c.employeeCount, 0)}명
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-lg font-semibold mb-4">배차 건수 상위 설치 협력사</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topCompanies}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#9CA3AF" />
                <YAxis tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB' }} />
                <Legend />
                <Bar dataKey="총배차" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="완료" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-lg font-semibold mb-4">이용 금액 상위 설치 협력사 (만원)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topByAmount} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis type="number" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} stroke="#9CA3AF" width={80} />
                <Tooltip
                  formatter={(value) => [`${value}만원`, '이용금액']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB' }}
                />
                <Bar dataKey="금액" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Search + Sort + Table */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="p-4 border-b space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">설치 협력사 상세 목록</h3>
            <span className="text-sm text-gray-500">{sorted.length}개</span>
          </div>

          {/* Search */}
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="설치 협력사명, 사업자번호 검색..."
              className="w-full pl-9 pr-8 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            )}
          </div>

          {/* Sort Chips */}
          <div className="flex flex-wrap gap-1.5">
            {COMPANY_SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setSortOption(opt.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  sortOption === opt.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">설치 협력사</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">상태</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">총 배차</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">완료</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">취소</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">완료율</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">이용 금액</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">경고</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">직원 수</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {sorted.map((company) => {
                const completionRate = company.totalDispatches > 0
                  ? Math.round((company.completedDispatches / company.totalDispatches) * 100)
                  : 0;
                return (
                  <tr
                    key={company.companyId}
                    className="hover:bg-blue-50 cursor-pointer transition-colors"
                    onClick={() => setSelectedCompany(company)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{company.companyName}</div>
                        <div className="text-sm text-gray-500">{company.businessNumber}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-3 py-1 text-xs font-semibold rounded-full ${
                        company.status === 'APPROVED'
                          ? 'bg-green-100 text-green-800'
                          : company.status === 'PENDING'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {company.status === 'APPROVED' ? '승인됨' : company.status === 'PENDING' ? '대기중' : company.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                      {company.totalDispatches}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="flex items-center text-green-600 font-medium">
                        <CheckCircle className="w-4 h-4 mr-1" />
                        {company.completedDispatches}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="flex items-center text-red-600 font-medium">
                        <XCircle className="w-4 h-4 mr-1" />
                        {company.cancelledDispatches}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${completionRate >= 80 ? 'bg-green-500' : completionRate >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                            style={{ width: `${completionRate}%` }}
                          />
                        </div>
                        <span className="text-sm text-gray-600">{completionRate}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                      {company.totalAmount.toLocaleString()}원
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {company.warningCount > 0 ? (
                        <span className="flex items-center text-orange-600 font-medium">
                          <AlertTriangle className="w-4 h-4 mr-1" />
                          {company.warningCount}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {company.employeeCount}명
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Company Detail Modal */}
      {selectedCompany && (
        <CompanyDetailModal
          company={selectedCompany}
          allCompanies={stats}
          onClose={() => setSelectedCompany(null)}
        />
      )}
    </div>
  );
}

/* ============================================================
   Company Detail Modal
   ============================================================ */

function CompanyDetailModal({
  company,
  allCompanies,
  onClose,
}: {
  company: CompanyStatistics;
  allCompanies: CompanyStatistics[];
  onClose: () => void;
}) {
  const [showDispatches, setShowDispatches] = useState(false);
  const [dispatches, setDispatches] = useState<DispatchHistoryItem[] | null>(null);
  const [dispatchesLoading, setDispatchesLoading] = useState(false);
  const [dispatchFilter, setDispatchFilter] = useState<'all' | 'completed' | 'cancelled' | 'inProgress' | 'open'>('all');

  const completionRate = company.totalDispatches > 0
    ? Math.round((company.completedDispatches / company.totalDispatches) * 100)
    : 0;

  // 상태 필터 적용
  const filterDispatch = (item: DispatchHistoryItem) => {
    const status = item.matchStatus || item.dispatchStatus;
    switch (dispatchFilter) {
      case 'completed': return status === 'COMPLETED' || status === 'SIGNED';
      case 'cancelled': return status === 'CANCELLED';
      case 'inProgress': return !['COMPLETED', 'SIGNED', 'CANCELLED', 'OPEN'].includes(status);
      case 'open': return status === 'OPEN';
      default: return true;
    }
  };
  const filteredDispatches = dispatches?.filter(filterDispatch) ?? [];

  // 순위 계산
  const dispatchRank = [...allCompanies].sort((a, b) => b.totalDispatches - a.totalDispatches).findIndex((c) => c.companyId === company.companyId) + 1;
  const amountRank = [...allCompanies].sort((a, b) => b.totalAmount - a.totalAmount).findIndex((c) => c.companyId === company.companyId) + 1;

  const handleToggleDispatches = async () => {
    if (!showDispatches && dispatches === null) {
      setDispatchesLoading(true);
      try {
        const res = await getCompanyDispatches(company.companyId);
        if (res.success && res.data) {
          setDispatches(res.data);
        }
      } catch (err) {
        console.error('Failed to load company dispatches:', err);
      } finally {
        setDispatchesLoading(false);
      }
    }
    setShowDispatches(!showDispatches);
  };

  const getItemStatusLabel = (item: DispatchHistoryItem) => {
    const status = item.matchStatus || item.dispatchStatus;
    return MATCH_STATUS_LABELS[status] || STATUS_LABELS[status] || status;
  };

  const getItemStatusColor = (item: DispatchHistoryItem) => {
    const status = item.matchStatus || item.dispatchStatus;
    if (status === 'COMPLETED' || status === 'SIGNED') return 'bg-green-100 text-green-700';
    if (status === 'CANCELLED') return 'bg-red-100 text-red-700';
    if (status === 'OPEN') return 'bg-gray-100 text-gray-600';
    return 'bg-blue-100 text-blue-700';
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-6 flex items-center justify-between z-10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
              <Building2 className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">{company.companyName}</h2>
              <p className="text-sm text-gray-500">{company.businessNumber}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-blue-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-blue-700">{company.totalDispatches}</p>
              <p className="text-xs text-blue-600">총 배차</p>
            </div>
            <div className="bg-green-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-green-700">{company.completedDispatches}</p>
              <p className="text-xs text-green-600">완료</p>
            </div>
            <div className="bg-red-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-red-700">{company.cancelledDispatches}</p>
              <p className="text-xs text-red-600">취소</p>
            </div>
            <div className="bg-orange-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-orange-700">{completionRate}%</p>
              <p className="text-xs text-orange-600">완료율</p>
            </div>
          </div>

          {/* Detail Info */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-gray-50 rounded-lg p-4">
            <div>
              <p className="text-xs text-gray-500">상태</p>
              <p className={`font-semibold ${company.status === 'APPROVED' ? 'text-green-600' : 'text-yellow-600'}`}>
                {company.status === 'APPROVED' ? '승인됨' : company.status === 'PENDING' ? '대기중' : company.status}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">이용 금액</p>
              <p className="font-semibold">{company.totalAmount.toLocaleString()}원</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">직원 수</p>
              <p className="font-semibold">{company.employeeCount}명</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">경고</p>
              <p className={`font-semibold ${company.warningCount > 0 ? 'text-orange-600' : ''}`}>
                {company.warningCount}회
              </p>
            </div>
          </div>

          {/* 순위 */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">전체 순위</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                <div className="w-10 h-10 bg-blue-200 rounded-full flex items-center justify-center">
                  <span className="text-blue-800 font-bold">{dispatchRank}</span>
                </div>
                <div>
                  <p className="text-xs text-blue-600">배차 건수</p>
                  <p className="font-semibold text-blue-800">{allCompanies.length}개 중 {dispatchRank}위</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-lg">
                <div className="w-10 h-10 bg-purple-200 rounded-full flex items-center justify-center">
                  <span className="text-purple-800 font-bold">{amountRank}</span>
                </div>
                <div>
                  <p className="text-xs text-purple-600">이용 금액</p>
                  <p className="font-semibold text-purple-800">{allCompanies.length}개 중 {amountRank}위</p>
                </div>
              </div>
            </div>
          </div>

          {/* 요약 분석 */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">요약 분석</h3>
            <div className="bg-gray-50 rounded-lg p-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">건당 평균 금액</span>
                <span className="font-semibold">
                  {company.totalDispatches > 0
                    ? Math.round(company.totalAmount / company.totalDispatches).toLocaleString()
                    : 0}원
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">직원당 평균 배차</span>
                <span className="font-semibold">
                  {company.employeeCount > 0
                    ? (company.totalDispatches / company.employeeCount).toFixed(1)
                    : 0}건
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">완료율 상태</span>
                <span className={`font-semibold ${completionRate >= 80 ? 'text-green-600' : completionRate >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                  {completionRate >= 80 ? '양호' : completionRate >= 50 ? '보통' : '개선 필요'}
                </span>
              </div>
            </div>
          </div>

          {/* 배차 내역 토글 */}
          <div>
            <button
              onClick={handleToggleDispatches}
              className="w-full flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                배차 내역
                {dispatches && (
                  <span className="text-sm font-normal text-gray-500">({dispatches.length}건)</span>
                )}
              </h3>
              {showDispatches ? <ChevronUp size={20} className="text-gray-500" /> : <ChevronDown size={20} className="text-gray-500" />}
            </button>

            {showDispatches && (
              <div className="mt-2">
                {/* 상태 필터 칩 */}
                {dispatches && dispatches.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {([
                      { key: 'all', label: '전체', count: dispatches.length },
                      { key: 'completed', label: '완료', count: dispatches.filter(d => { const s = d.matchStatus || d.dispatchStatus; return s === 'COMPLETED' || s === 'SIGNED'; }).length },
                      { key: 'cancelled', label: '취소', count: dispatches.filter(d => (d.matchStatus || d.dispatchStatus) === 'CANCELLED').length },
                      { key: 'inProgress', label: '진행중', count: dispatches.filter(d => { const s = d.matchStatus || d.dispatchStatus; return !['COMPLETED', 'SIGNED', 'CANCELLED', 'OPEN'].includes(s); }).length },
                      { key: 'open', label: '대기', count: dispatches.filter(d => (d.matchStatus || d.dispatchStatus) === 'OPEN').length },
                    ] as const).map((opt) => (
                      <button
                        key={opt.key}
                        onClick={() => setDispatchFilter(opt.key)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                          dispatchFilter === opt.key
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {opt.label} ({opt.count})
                      </button>
                    ))}
                  </div>
                )}

                {dispatchesLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  </div>
                ) : filteredDispatches.length > 0 ? (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {filteredDispatches.map((d) => (
                      <div key={d.dispatchId} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`px-2 py-0.5 text-xs rounded font-medium ${getItemStatusColor(d)}`}>
                              {getItemStatusLabel(d)}
                            </span>
                            <span className="text-xs text-gray-500">{d.workDate}</span>
                            {d.equipmentType && (
                              <span className="text-xs px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded">
                                {EquipmentTypeLabels[d.equipmentType as keyof typeof EquipmentTypeLabels] || d.equipmentType}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-sm text-gray-700">
                            <MapPin size={13} className="text-gray-400 flex-shrink-0" />
                            <span className="truncate">{d.siteAddress}</span>
                          </div>
                          {d.driverName && (
                            <div className="text-xs text-gray-500 mt-0.5">
                              <Users size={11} className="inline mr-1" />
                              {d.driverName}
                            </div>
                          )}
                        </div>
                        <div className="text-right ml-3 flex-shrink-0">
                          <p className="text-sm font-semibold text-gray-900">
                            {d.price ? `${d.price.toLocaleString()}원` : '-'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500 text-center py-6">
                    {dispatches && dispatches.length > 0 ? '해당 상태의 배차가 없습니다' : '배차 내역이 없습니다'}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   Stat Card (변경 없음)
   ============================================================ */

function StatCard({
  icon,
  title,
  value,
  bgColor,
  trend,
  trendUp,
}: {
  icon: React.ReactNode;
  title: string;
  value: number | string;
  bgColor: string;
  trend?: string;
  trendUp?: boolean;
}) {
  return (
    <div className={`${bgColor} rounded-xl p-6 border`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white rounded-lg shadow-sm">
            {icon}
          </div>
          <div>
            <p className="text-sm text-gray-600">{title}</p>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
          </div>
        </div>
        {trend && (
          <span className={`text-sm font-medium ${trendUp ? 'text-green-600' : 'text-orange-600'}`}>
            {trend}
          </span>
        )}
      </div>
    </div>
  );
}
