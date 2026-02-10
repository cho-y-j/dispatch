import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMyDispatches, getAllDispatches, cancelDispatch } from '../api/dispatch';
import { getPendingDrivers } from '../api/admin';
import { Dispatch, Driver, UserRole, DispatchStatus, DispatchStatusLabels, EquipmentType, EquipmentTypeLabels } from '../types';
import DispatchDetailModal from '../components/DispatchDetailModal';
import {
  FileText,
  Users,
  Clock,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  CalendarDays,
  MapPin,
  Truck,
  User,
  Search,
  Filter,
  X,
  ChevronDown,
  ChevronUp,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import dayjs from 'dayjs';

type DateFilter = 'today' | 'tomorrow' | 'week' | 'range' | 'all';
type StatusTab = 'all' | 'open' | 'matched' | 'departed' | 'inProgress' | 'completed';
type SortOption = 'regNewest' | 'regOldest' | 'workSoonest' | 'workLatest' | 'priceHigh' | 'priceLow';
type PriceRange = 'all' | 'under10' | '10to30' | '30to50' | 'over50';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [pendingDrivers, setPendingDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);
  const [cancelling, setCancelling] = useState<number | null>(null);

  // Date filter
  const [dateFilter, setDateFilter] = useState<DateFilter>('today');
  const [dateFrom, setDateFrom] = useState(dayjs().format('YYYY-MM-DD'));
  const [dateTo, setDateTo] = useState(dayjs().format('YYYY-MM-DD'));

  // Status tab
  const [statusTab, setStatusTab] = useState<StatusTab>('all');

  // Filters
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('regNewest');
  const [regionFilter, setRegionFilter] = useState('all');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [driverFilter, setDriverFilter] = useState('all');
  const [equipmentFilter, setEquipmentFilter] = useState('all');
  const [priceFilter, setPriceFilter] = useState<PriceRange>('all');

  const isAdmin = user?.role === UserRole.ADMIN;

  const fetchData = async () => {
    try {
      const dispatchResponse = isAdmin
        ? await getAllDispatches()
        : await getMyDispatches();

      if (dispatchResponse.success && dispatchResponse.data) {
        setDispatches(dispatchResponse.data);
      }

      if (isAdmin) {
        const driversResponse = await getPendingDrivers();
        if (driversResponse.success && driversResponse.data) {
          setPendingDrivers(driversResponse.data);
        }
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [isAdmin]);

  // 고정 지역 목록 (시/도)
  const REGIONS = [
    '서울', '경기', '인천', '강원', '충북', '충남', '세종', '대전',
    '광주', '전북', '전남', '대구', '경북', '부산', '울산', '경남', '제주',
  ];

  // Extract unique values for filter dropdowns
  const filterOptions = useMemo(() => {
    const companies = new Set<string>();
    const drivers = new Set<string>();

    dispatches.forEach((d) => {
      if (d.companyName) companies.add(d.companyName);
      const driverName = (d.match as any)?.driverName || d.match?.driver?.name;
      if (driverName) drivers.add(driverName);
    });

    return {
      companies: Array.from(companies).sort(),
      drivers: Array.from(drivers).sort(),
    };
  }, [dispatches]);

  // Date range
  const today = dayjs().format('YYYY-MM-DD');
  const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD');
  const weekStart = dayjs().startOf('week').add(1, 'day').format('YYYY-MM-DD');
  const weekEnd = dayjs().startOf('week').add(7, 'day').format('YYYY-MM-DD');

  const getDateRange = (): { start: string; end: string } => {
    switch (dateFilter) {
      case 'today': return { start: today, end: today };
      case 'tomorrow': return { start: tomorrow, end: tomorrow };
      case 'week': return { start: weekStart, end: weekEnd };
      case 'range': return { start: dateFrom, end: dateTo };
      case 'all': return { start: '2000-01-01', end: '2099-12-31' };
    }
  };

  const dateRange = getDateRange();

  // Apply all filters
  const filteredDispatches = useMemo(() => {
    let result = dispatches;

    // Date filter
    result = result.filter(
      (d) => d.workDate >= dateRange.start && d.workDate <= dateRange.end
    );

    // Status tab (exclude CANCELLED in 'all')
    result = result.filter((d) => {
      switch (statusTab) {
        case 'open': return d.status === DispatchStatus.OPEN;
        case 'matched': return d.status === DispatchStatus.MATCHED;
        case 'departed': return d.status === DispatchStatus.DEPARTED;
        case 'inProgress': return d.status === DispatchStatus.IN_PROGRESS;
        case 'completed': return d.status === DispatchStatus.COMPLETED;
        default: return d.status !== DispatchStatus.CANCELLED;
      }
    });

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((d) =>
        d.siteAddress?.toLowerCase().includes(q) ||
        d.codeNumber?.toLowerCase().includes(q) ||
        d.workDescription?.toLowerCase().includes(q) ||
        d.companyName?.toLowerCase().includes(q) ||
        ((d.match as any)?.driverName || d.match?.driver?.name || '').toLowerCase().includes(q)
      );
    }

    // Region
    if (regionFilter !== 'all') {
      result = result.filter((d) => d.siteAddress?.startsWith(regionFilter));
    }

    // Company
    if (companyFilter !== 'all') {
      result = result.filter((d) => d.companyName === companyFilter);
    }

    // Driver
    if (driverFilter !== 'all') {
      result = result.filter((d) => {
        const name = (d.match as any)?.driverName || d.match?.driver?.name;
        return name === driverFilter;
      });
    }

    // Equipment
    if (equipmentFilter !== 'all') {
      result = result.filter((d) => d.equipmentType === equipmentFilter);
    }

    // Price
    if (priceFilter !== 'all') {
      result = result.filter((d) => {
        const price = d.price || 0;
        switch (priceFilter) {
          case 'under10': return price < 100000;
          case '10to30': return price >= 100000 && price < 300000;
          case '30to50': return price >= 300000 && price < 500000;
          case 'over50': return price >= 500000;
          default: return true;
        }
      });
    }

    // Sort
    result = [...result].sort((a, b) => {
      switch (sortOption) {
        case 'regNewest':
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        case 'regOldest':
          return (a.createdAt || '').localeCompare(b.createdAt || '');
        case 'workSoonest':
          return a.workDate.localeCompare(b.workDate) || (a.workTime || '').localeCompare(b.workTime || '');
        case 'workLatest':
          return b.workDate.localeCompare(a.workDate) || (b.workTime || '').localeCompare(a.workTime || '');
        case 'priceHigh':
          return (b.price || 0) - (a.price || 0);
        case 'priceLow':
          return (a.price || 0) - (b.price || 0);
        default:
          return 0;
      }
    });

    return result;
  }, [dispatches, dateRange.start, dateRange.end, statusTab, searchQuery, regionFilter, companyFilter, driverFilter, equipmentFilter, priceFilter, sortOption]);

  // Stats for tabs (date-filtered only, excluding CANCELLED)
  const tabStats = useMemo(() => {
    const dateFiltered = dispatches.filter(
      (d) => d.workDate >= dateRange.start && d.workDate <= dateRange.end
    );
    return {
      all: dateFiltered.filter((d) => d.status !== DispatchStatus.CANCELLED).length,
      open: dateFiltered.filter((d) => d.status === DispatchStatus.OPEN).length,
      matched: dateFiltered.filter((d) => d.status === DispatchStatus.MATCHED).length,
      departed: dateFiltered.filter((d) => d.status === DispatchStatus.DEPARTED).length,
      inProgress: dateFiltered.filter((d) => d.status === DispatchStatus.IN_PROGRESS).length,
      completed: dateFiltered.filter((d) => d.status === DispatchStatus.COMPLETED).length,
    };
  }, [dispatches, dateRange.start, dateRange.end]);

  const activeFilterCount = [
    searchQuery.trim() !== '',
    regionFilter !== 'all',
    companyFilter !== 'all',
    driverFilter !== 'all',
    equipmentFilter !== 'all',
    priceFilter !== 'all',
    sortOption !== 'regNewest',
  ].filter(Boolean).length;

  const resetFilters = () => {
    setSearchQuery('');
    setSortOption('regNewest');
    setRegionFilter('all');
    setCompanyFilter('all');
    setDriverFilter('all');
    setEquipmentFilter('all');
    setPriceFilter('all');
  };

  const handleCancel = async (dispatchId: number) => {
    if (!confirm('이 배차를 취소하시겠습니까?')) return;
    setCancelling(dispatchId);
    try {
      const res = await cancelDispatch(dispatchId);
      if (res.success) {
        setDispatches((prev) =>
          prev.map((d) =>
            d.id === dispatchId ? { ...d, status: DispatchStatus.CANCELLED } : d
          )
        );
        if (selectedDispatch?.id === dispatchId) {
          setSelectedDispatch(null);
        }
        fetchData();
      } else {
        alert(res.message || '취소에 실패했습니다.');
      }
    } catch (error: any) {
      const msg = error?.response?.data?.message || '취소에 실패했습니다.';
      alert(msg);
    } finally {
      setCancelling(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const statusTabs: { key: StatusTab; label: string; count: number; color: string; activeColor: string }[] = [
    { key: 'all', label: '전체', count: tabStats.all, color: 'text-blue-600 bg-blue-50', activeColor: 'bg-blue-600 text-white' },
    { key: 'open', label: '대기', count: tabStats.open, color: 'text-yellow-600 bg-yellow-50', activeColor: 'bg-yellow-500 text-white' },
    { key: 'matched', label: '매칭', count: tabStats.matched, color: 'text-green-600 bg-green-50', activeColor: 'bg-green-600 text-white' },
    { key: 'departed', label: '출발', count: tabStats.departed, color: 'text-purple-600 bg-purple-50', activeColor: 'bg-purple-600 text-white' },
    { key: 'inProgress', label: '작업중', count: tabStats.inProgress, color: 'text-orange-600 bg-orange-50', activeColor: 'bg-orange-500 text-white' },
    { key: 'completed', label: '완료', count: tabStats.completed, color: 'text-gray-600 bg-gray-50', activeColor: 'bg-gray-600 text-white' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">대시보드</h1>
        <Link
          to="/dispatches"
          className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1 min-h-[44px]"
        >
          배차 관리 <ArrowRight size={16} />
        </Link>
      </div>

      {/* Admin: Pending Drivers Alert */}
      {isAdmin && pendingDrivers.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Users className="text-yellow-600" size={24} />
              <div>
                <p className="font-medium text-yellow-800">
                  승인 대기 중인 기사가 {pendingDrivers.length}명 있습니다
                </p>
                <p className="text-sm text-yellow-600">
                  기사 승인 페이지에서 확인해주세요.
                </p>
              </div>
            </div>
            <Link
              to="/drivers"
              className="flex items-center gap-1 text-yellow-700 hover:text-yellow-900 font-medium min-h-[44px]"
            >
              확인하기 <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      )}

      {/* Date Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <DateFilterButton active={dateFilter === 'all'} onClick={() => setDateFilter('all')} label="전체" sub="기간" />
        <DateFilterButton active={dateFilter === 'today'} onClick={() => setDateFilter('today')} label="오늘" sub={dayjs().format('MM/DD')} />
        <DateFilterButton active={dateFilter === 'tomorrow'} onClick={() => setDateFilter('tomorrow')} label="내일" sub={dayjs().add(1, 'day').format('MM/DD')} />
        <DateFilterButton active={dateFilter === 'week'} onClick={() => setDateFilter('week')} label="이번 주" sub={`${dayjs().startOf('week').add(1, 'day').format('MM/DD')}~${dayjs().startOf('week').add(7, 'day').format('MM/DD')}`} />
        <button
          onClick={() => setDateFilter('range')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors min-h-[44px] ${
            dateFilter === 'range'
              ? 'bg-blue-600 text-white'
              : 'bg-white text-gray-600 hover:bg-gray-50 border'
          }`}
        >
          <CalendarDays size={16} />
          기간 선택
        </button>
        {dateFilter === 'range' && (
          <div className="flex items-center gap-1">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2 py-2 border rounded-lg text-sm min-h-[44px] focus:ring-2 focus:ring-blue-500 outline-none"
            />
            <span className="text-gray-400">~</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2 py-2 border rounded-lg text-sm min-h-[44px] focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
        )}
      </div>

      {/* Status Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {statusTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setStatusTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all min-h-[44px] ${
              statusTab === tab.key ? tab.activeColor : `bg-white border hover:shadow ${tab.color.split(' ')[0]}`
            }`}
          >
            {tab.label}
            <span
              className={`px-1.5 py-0.5 rounded-full text-xs font-bold min-w-[22px] text-center ${
                statusTab === tab.key ? 'bg-white/25 text-white' : tab.color
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search + Filter Toggle */}
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="주소, 코드번호, 기사명, 발주처 검색..."
            className="w-full pl-9 pr-8 py-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X size={16} />
            </button>
          )}
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium border transition-colors min-h-[44px] ${
            showFilters || activeFilterCount > 0 ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white text-gray-600 hover:bg-gray-50'
          }`}
        >
          <Filter size={16} />
          필터
          {activeFilterCount > 0 && (
            <span className="bg-blue-600 text-white text-xs px-1.5 py-0.5 rounded-full">{activeFilterCount}</span>
          )}
          {showFilters ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="bg-gray-50 border rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">상세 필터</span>
            {activeFilterCount > 0 && (
              <button onClick={resetFilters} className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-500">
                <RotateCcw size={12} /> 초기화
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <FilterSelect label="정렬" value={sortOption} onChange={(v) => setSortOption(v as SortOption)} options={[
              { value: 'regNewest', label: '등록 최신순' },
              { value: 'regOldest', label: '등록 오래된순' },
              { value: 'workSoonest', label: '작업일 빠른순' },
              { value: 'workLatest', label: '작업일 늦은순' },
              { value: 'priceHigh', label: '가격 높은순' },
              { value: 'priceLow', label: '가격 낮은순' },
            ]} />
            <FilterSelect label="지역" value={regionFilter} onChange={setRegionFilter} options={[
              { value: 'all', label: '전체 지역' },
              ...REGIONS.map((r) => ({ value: r, label: r })),
            ]} />
            <FilterSelect label="발주처" value={companyFilter} onChange={setCompanyFilter} options={[
              { value: 'all', label: '전체 발주처' },
              ...filterOptions.companies.map((c) => ({ value: c, label: c })),
            ]} />
            <FilterSelect label="기사" value={driverFilter} onChange={setDriverFilter} options={[
              { value: 'all', label: '전체 기사' },
              ...filterOptions.drivers.map((d) => ({ value: d, label: d })),
            ]} />
            <FilterSelect label="장비" value={equipmentFilter} onChange={setEquipmentFilter} options={[
              { value: 'all', label: '전체 장비' },
              { value: EquipmentType.AERIAL_PLATFORM, label: '고소작업대' },
              { value: EquipmentType.HIGH_LIFT_TRUCK, label: '고소작업차' },
            ]} />
            <FilterSelect label="가격" value={priceFilter} onChange={(v) => setPriceFilter(v as PriceRange)} options={[
              { value: 'all', label: '전체 가격' },
              { value: 'under10', label: '10만 미만' },
              { value: '10to30', label: '10~30만' },
              { value: '30to50', label: '30~50만' },
              { value: 'over50', label: '50만 이상' },
            ]} />
          </div>
        </div>
      )}

      {/* Dispatch List */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-4 border-b flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">
            배차 목록
            <span className="ml-2 text-sm font-normal text-gray-500">
              {filteredDispatches.length}건
            </span>
          </h2>
        </div>
        <div className="divide-y">
          {filteredDispatches.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              조건에 해당하는 배차가 없습니다.
            </div>
          ) : (
            filteredDispatches.map((dispatch) => (
              <DispatchRow
                key={dispatch.id}
                dispatch={dispatch}
                showDate={dateFilter !== 'today' && dateFilter !== 'tomorrow'}
                onClick={() => setSelectedDispatch(dispatch)}
                onCancel={handleCancel}
                cancelling={cancelling === dispatch.id}
              />
            ))
          )}
        </div>
      </div>

      {/* Dispatch Detail Modal */}
      {selectedDispatch && (
        <DispatchDetailModal
          dispatch={selectedDispatch}
          onClose={() => setSelectedDispatch(null)}
          onCancel={
            (selectedDispatch.status === DispatchStatus.OPEN || selectedDispatch.status === DispatchStatus.MATCHED)
              ? () => handleCancel(selectedDispatch.id)
              : undefined
          }
        />
      )}
    </div>
  );
}

function DateFilterButton({
  active,
  onClick,
  label,
  sub,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  sub: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors min-h-[44px] ${
        active
          ? 'bg-blue-600 text-white'
          : 'bg-white text-gray-600 hover:bg-gray-50 border'
      }`}
    >
      <div>{label}</div>
      <div className={`text-xs ${active ? 'text-blue-200' : 'text-gray-400'}`}>{sub}</div>
    </button>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <label className="text-xs text-gray-500 mb-1 block">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2.5 py-2 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none min-h-[38px]"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  );
}

function DispatchRow({
  dispatch,
  showDate,
  onClick,
  onCancel,
  cancelling,
}: {
  dispatch: Dispatch;
  showDate: boolean;
  onClick: () => void;
  onCancel: (id: number) => void;
  cancelling: boolean;
}) {
  const driverName = (dispatch.match as any)?.driverName || dispatch.match?.driver?.name;
  const canCancel = dispatch.status === DispatchStatus.OPEN || dispatch.status === DispatchStatus.MATCHED;

  return (
    <div className="flex items-center gap-2 hover:bg-gray-50 transition-colors">
      <button
        onClick={onClick}
        className="flex-1 text-left p-4 cursor-pointer min-h-[44px]"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              {dispatch.codeNumber && (
                <span className="text-xs text-gray-500 font-mono">#{dispatch.codeNumber}</span>
              )}
              <span className="text-xs px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded font-medium">
                {EquipmentTypeLabels[dispatch.equipmentType]}
              </span>
              {dispatch.isUrgent && (
                <span className="text-xs px-1.5 py-0.5 bg-red-100 text-red-700 rounded font-medium flex items-center gap-0.5">
                  <AlertCircle size={10} />긴급
                </span>
              )}
            </div>
            <div className="flex items-start gap-1.5 mb-1">
              <MapPin size={14} className="mt-0.5 text-gray-400 flex-shrink-0" />
              <p className="font-medium text-gray-900 truncate">{dispatch.siteAddress}</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-500 flex-wrap">
              <span className="flex items-center gap-1">
                <Clock size={12} />
                {showDate && dayjs(dispatch.workDate).format('MM/DD ')}{dispatch.workTime?.slice(0, 5)}
              </span>
              {dispatch.price != null && (
                <span className="text-green-600 font-medium">{dispatch.price.toLocaleString()}원</span>
              )}
              {driverName && (
                <span className="flex items-center gap-1">
                  <User size={12} />
                  {driverName}
                </span>
              )}
              {dispatch.companyName && (
                <span className="text-purple-600">{dispatch.companyName}</span>
              )}
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0 ${getStatusStyle(dispatch.status)}`}
          >
            {DispatchStatusLabels[dispatch.status]}
          </span>
        </div>
      </button>
      {canCancel && (
        <button
          onClick={(e) => { e.stopPropagation(); onCancel(dispatch.id); }}
          disabled={cancelling}
          className="mr-3 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-lg border border-red-200 transition-colors min-h-[36px] flex-shrink-0 disabled:opacity-50"
        >
          {cancelling ? '...' : '취소'}
        </button>
      )}
    </div>
  );
}

function getStatusStyle(status: DispatchStatus) {
  switch (status) {
    case DispatchStatus.OPEN:
      return 'bg-green-100 text-green-800';
    case DispatchStatus.MATCHED:
      return 'bg-blue-100 text-blue-800';
    case DispatchStatus.DEPARTED:
      return 'bg-purple-100 text-purple-800';
    case DispatchStatus.IN_PROGRESS:
      return 'bg-orange-100 text-orange-800';
    case DispatchStatus.COMPLETED:
      return 'bg-gray-100 text-gray-800';
    case DispatchStatus.CANCELLED:
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}
