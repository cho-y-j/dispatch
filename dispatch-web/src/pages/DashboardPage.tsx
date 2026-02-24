import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMyDispatches, getAllDispatches, cancelDispatch } from '../api/dispatch';
import { getPendingDrivers } from '../api/admin';
import { Dispatch, Driver, UserRole, DispatchStatus, DispatchStatusLabels, EquipmentType, EquipmentTypeLabels, SenderType } from '../types';
import DispatchDetailModal from '../components/DispatchDetailModal';
import ChatPanel from '../components/ChatPanel';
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
  Check,
  Phone,
  MessageCircle,
  Building2,
} from 'lucide-react';
import dayjs from 'dayjs';

type DateFilter = 'today' | 'tomorrow' | 'week' | 'range' | 'all';
type StatusTab = 'all' | 'open' | 'matched' | 'departed' | 'inProgress' | 'completed';
type SortOption = 'regNewest' | 'regOldest' | 'workSoonest' | 'workLatest' | 'priceHigh' | 'priceLow';
type PriceRange = 'under10' | '10to30' | '30to50' | 'over50';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [pendingDrivers, setPendingDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);
  const [cancelling, setCancelling] = useState<number | null>(null);
  const [chatDispatch, setChatDispatch] = useState<Dispatch | null>(null);

  // Date filter
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [dateFrom, setDateFrom] = useState(dayjs().format('YYYY-MM-DD'));
  const [dateTo, setDateTo] = useState(dayjs().format('YYYY-MM-DD'));

  // Status tab
  const [statusTab, setStatusTab] = useState<StatusTab>('all');

  // Filters
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('regNewest');
  const [regionFilters, setRegionFilters] = useState<string[]>([]);
  const [companyFilters, setCompanyFilters] = useState<string[]>([]);
  const [driverFilters, setDriverFilters] = useState<string[]>([]);
  const [equipmentFilters, setEquipmentFilters] = useState<string[]>([]);
  const [priceFilters, setPriceFilters] = useState<PriceRange[]>([]);

  const isAdmin = user?.role === UserRole.ADMIN;
  const isAdminLike = isAdmin || user?.role === UserRole.HEAD_OFFICE;

  const fetchData = async () => {
    try {
      const dispatchResponse = isAdminLike
        ? await getAllDispatches()
        : await getMyDispatches();

      if (dispatchResponse.success && dispatchResponse.data) {
        setDispatches(dispatchResponse.data);
      }

      if (isAdminLike) {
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
  }, [isAdminLike]);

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
      const driverName = d.match?.driverName || d.match?.driver?.name;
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
        (d.match?.driverName || d.match?.driver?.name || '').toLowerCase().includes(q)
      );
    }

    // Region (multi)
    if (regionFilters.length > 0) {
      result = result.filter((d) => regionFilters.some((r) => d.siteAddress?.startsWith(r)));
    }

    // Company (multi)
    if (companyFilters.length > 0) {
      result = result.filter((d) => d.companyName && companyFilters.includes(d.companyName));
    }

    // Driver (multi)
    if (driverFilters.length > 0) {
      result = result.filter((d) => {
        const name = d.match?.driverName || d.match?.driver?.name;
        return name && driverFilters.includes(name);
      });
    }

    // Equipment (multi)
    if (equipmentFilters.length > 0) {
      result = result.filter((d) => equipmentFilters.includes(d.equipmentType));
    }

    // Price (multi)
    if (priceFilters.length > 0) {
      result = result.filter((d) => {
        const price = d.price || 0;
        return priceFilters.some((pf) => {
          switch (pf) {
            case 'under10': return price < 100000;
            case '10to30': return price >= 100000 && price < 300000;
            case '30to50': return price >= 300000 && price < 500000;
            case 'over50': return price >= 500000;
            default: return false;
          }
        });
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
  }, [dispatches, dateRange.start, dateRange.end, statusTab, searchQuery, regionFilters, companyFilters, driverFilters, equipmentFilters, priceFilters, sortOption]);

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
    regionFilters.length > 0,
    companyFilters.length > 0,
    driverFilters.length > 0,
    equipmentFilters.length > 0,
    priceFilters.length > 0,
    sortOption !== 'regNewest',
  ].filter(Boolean).length;

  const resetFilters = () => {
    setSearchQuery('');
    setSortOption('regNewest');
    setRegionFilters([]);
    setCompanyFilters([]);
    setDriverFilters([]);
    setEquipmentFilters([]);
    setPriceFilters([]);
  };

  const handleCancel = async (dispatchId: number, skipConfirm = false) => {
    if (!skipConfirm && !confirm('이 배차를 취소하시겠습니까?')) return;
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
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message || '취소에 실패했습니다.';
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
                  승인 대기 중인 장비 공급사가 {pendingDrivers.length}명 있습니다
                </p>
                <p className="text-sm text-yellow-600">
                  장비 공급사 승인 페이지에서 확인해주세요.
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
            placeholder="주소, 코드번호, 장비 공급사명, 설치 협력사 검색..."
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
        <div className="bg-gray-50 border rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">상세 필터</span>
            {activeFilterCount > 0 && (
              <button onClick={resetFilters} className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-500">
                <RotateCcw size={12} /> 초기화
              </button>
            )}
          </div>

          {/* Sort - always expanded as radio buttons */}
          <div>
            <label className="text-xs text-gray-500 mb-1.5 block font-medium">정렬</label>
            <div className="flex flex-wrap gap-1.5">
              {([
                { value: 'regNewest', label: '등록 최신순' },
                { value: 'regOldest', label: '등록 오래된순' },
                { value: 'workSoonest', label: '작업일 빠른순' },
                { value: 'workLatest', label: '작업일 늦은순' },
                { value: 'priceHigh', label: '가격 높은순' },
                { value: 'priceLow', label: '가격 낮은순' },
              ] as { value: SortOption; label: string }[]).map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setSortOption(opt.value)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    sortOption === opt.value
                      ? 'bg-blue-600 text-white'
                      : 'bg-white border text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Multi-check filters */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            <MultiCheckFilter
              label="지역"
              selected={regionFilters}
              onChange={setRegionFilters}
              options={REGIONS.map((r) => ({ value: r, label: r }))}
            />
            <MultiCheckFilter
              label="설치 협력사"
              selected={companyFilters}
              onChange={setCompanyFilters}
              options={filterOptions.companies.map((c) => ({ value: c, label: c }))}
            />
            <MultiCheckFilter
              label="장비 공급사"
              selected={driverFilters}
              onChange={setDriverFilters}
              options={filterOptions.drivers.map((d) => ({ value: d, label: d }))}
            />
            <MultiCheckFilter
              label="장비"
              selected={equipmentFilters}
              onChange={setEquipmentFilters}
              options={[
                { value: EquipmentType.AERIAL_PLATFORM, label: '고소작업대' },
                { value: EquipmentType.HIGH_LIFT_TRUCK, label: '고소작업차' },
              ]}
            />
            <MultiCheckFilter
              label="가격"
              selected={priceFilters}
              onChange={(v) => setPriceFilters(v as PriceRange[])}
              options={[
                { value: 'under10', label: '10만 미만' },
                { value: '10to30', label: '10~30만' },
                { value: '30to50', label: '30~50만' },
                { value: 'over50', label: '50만 이상' },
              ]}
            />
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
                onChat={() => setChatDispatch(dispatch)}
                onMap={() => navigate(`/dispatch-map?lat=${dispatch.latitude}&lng=${dispatch.longitude}&id=${dispatch.id}`)}
                cancelling={cancelling === dispatch.id}
                isAdmin={isAdmin}
              />
            ))
          )}
        </div>
      </div>

      {/* Dispatch Detail Modal */}
      {selectedDispatch && (
        <DispatchDetailModal
          dispatch={selectedDispatch}
          isAdmin={isAdminLike}
          onClose={() => setSelectedDispatch(null)}
          onCancel={
            (selectedDispatch.status === DispatchStatus.OPEN || selectedDispatch.status === DispatchStatus.MATCHED)
              ? () => handleCancel(selectedDispatch.id, true)
              : undefined
          }
          onStatusChange={() => {
            setSelectedDispatch(null);
            fetchData();
          }}
        />
      )}

      {/* Chat Modal */}
      {chatDispatch && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-lg h-[600px]">
            <ChatPanel
              dispatchId={chatDispatch.id}
              currentUserType={SenderType.COMPANY}
              onClose={() => setChatDispatch(null)}
            />
          </div>
        </div>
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

function MultiCheckFilter({
  label,
  selected,
  onChange,
  options,
}: {
  label: string;
  selected: string[];
  onChange: (values: string[]) => void;
  options: { value: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const filtered = search.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(search.toLowerCase()))
    : options;

  const toggle = (value: string) => {
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value]
    );
  };

  const selectAll = () => {
    const allValues = filtered.map((o) => o.value);
    const allSelected = allValues.every((v) => selected.includes(v));
    if (allSelected) {
      onChange(selected.filter((v) => !allValues.includes(v)));
    } else {
      onChange([...new Set([...selected, ...allValues])]);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <label className="text-xs text-gray-500 mb-1 block font-medium">{label}</label>
      <button
        onClick={() => { setOpen(!open); setSearch(''); }}
        className={`w-full flex items-center justify-between px-2.5 py-2 border rounded-lg text-sm bg-white hover:bg-gray-50 min-h-[38px] transition-colors ${
          selected.length > 0 ? 'border-blue-400 bg-blue-50' : ''
        }`}
      >
        <span className={`truncate ${selected.length > 0 ? 'text-blue-700 font-medium' : 'text-gray-500'}`}>
          {selected.length === 0 ? `전체 ${label}` : `${selected.length}개 선택`}
        </span>
        <ChevronDown size={14} className={`flex-shrink-0 ml-1 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 w-full min-w-[180px] bg-white border rounded-lg shadow-lg max-h-[280px] flex flex-col">
          {/* Search input */}
          {options.length > 5 && (
            <div className="p-2 border-b">
              <div className="relative">
                <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="검색..."
                  className="w-full pl-7 pr-2 py-1.5 text-xs border rounded focus:ring-1 focus:ring-blue-500 outline-none"
                  autoFocus
                />
              </div>
            </div>
          )}

          {/* Select all / Clear */}
          <div className="px-2 py-1.5 border-b flex items-center justify-between">
            <button onClick={selectAll} className="text-xs text-blue-600 hover:text-blue-800 font-medium">
              {filtered.length > 0 && filtered.every((o) => selected.includes(o.value)) ? '전체 해제' : '전체 선택'}
            </button>
            {selected.length > 0 && (
              <button onClick={() => onChange([])} className="text-xs text-gray-400 hover:text-red-500">
                초기화
              </button>
            )}
          </div>

          {/* Options list */}
          <div className="overflow-y-auto flex-1">
            {filtered.length === 0 ? (
              <div className="p-3 text-xs text-gray-400 text-center">결과 없음</div>
            ) : (
              filtered.map((opt) => {
                const checked = selected.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    onClick={() => toggle(opt.value)}
                    className={`flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50 ${
                      checked ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                        checked ? 'bg-blue-600 border-blue-600' : 'border-gray-300'
                      }`}
                    >
                      {checked && <Check size={12} className="text-white" />}
                    </div>
                    <span className={`truncate ${checked ? 'text-blue-700 font-medium' : 'text-gray-700'}`}>
                      {opt.label}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function formatPhone(phone: string | undefined | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11) return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  return phone;
}

function DispatchRow({
  dispatch,
  showDate,
  onClick,
  onCancel,
  onChat,
  onMap,
  cancelling,
  isAdmin,
}: {
  dispatch: Dispatch;
  showDate: boolean;
  onClick: () => void;
  onCancel: (id: number) => void;
  onChat: () => void;
  onMap: () => void;
  cancelling: boolean;
  isAdmin: boolean;
}) {
  const driverName = dispatch.match?.driverName || dispatch.match?.driver?.name;
  const driverPhone = dispatch.match?.driverPhone || dispatch.match?.driver?.phone;
  const canCancel = dispatch.status === DispatchStatus.OPEN || dispatch.status === DispatchStatus.MATCHED;
  const canChat = dispatch.match !== null && dispatch.match !== undefined && dispatch.status !== DispatchStatus.COMPLETED;
  const isCompleted = dispatch.status === DispatchStatus.COMPLETED;

  return (
    <div
      className="flex items-stretch hover:bg-gray-50 transition-colors cursor-pointer"
      onClick={onClick}
    >
      {/* 콘텐츠 영역 */}
      <div className="flex-1 min-w-0 p-4">
        {/* 1줄: 코드, 장비, 긴급, 주소 */}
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
          <span className="flex items-center gap-1 min-w-0">
            <MapPin size={13} className="text-gray-400 flex-shrink-0" />
            <span className="font-medium text-gray-900 truncate">{dispatch.siteAddress}</span>
          </span>
        </div>
        {/* 2줄: 장비 공급사, 설치 협력사 배지 */}
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          {driverName && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-100 text-blue-800 rounded-lg text-sm font-semibold">
              <Truck size={14} className="text-blue-600" />
              {driverName}
              {driverPhone && (
                <a
                  href={`tel:${driverPhone}`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-blue-600 hover:text-blue-900 underline ml-0.5"
                >
                  {formatPhone(driverPhone)}
                </a>
              )}
            </span>
          )}
          {dispatch.companyName && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-purple-100 text-purple-800 rounded-lg text-sm font-semibold">
              <Building2 size={14} className="text-purple-600" />
              {dispatch.companyName}
            </span>
          )}
          {dispatch.contactName && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-orange-50 text-orange-700 rounded text-xs font-medium">
              <User size={12} />
              {dispatch.contactName}
              {dispatch.contactPhone && (
                <a
                  href={`tel:${dispatch.contactPhone}`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-orange-600 hover:text-orange-800 underline ml-0.5"
                >
                  {formatPhone(dispatch.contactPhone)}
                </a>
              )}
            </span>
          )}
        </div>
        {/* 3줄: 시간, 가격 */}
        <div className="flex items-center gap-3 text-xs text-gray-500 flex-wrap">
          <span className="flex items-center gap-1">
            <Clock size={12} />
            {showDate && dayjs(dispatch.workDate).format('MM/DD ')}{dispatch.workTime?.slice(0, 5)}
          </span>
          {dispatch.price != null && (
            <span className="text-green-600 font-medium">{dispatch.price.toLocaleString()}원</span>
          )}
        </div>
      </div>

      {/* 오른쪽: 상태 배지 + 액션 버튼 */}
      <div className="flex flex-col items-end justify-center gap-1.5 pr-4 py-3 flex-shrink-0">
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${getStatusStyle(dispatch.status)}`}
        >
          {DispatchStatusLabels[dispatch.status]}
        </span>
        <div className="flex flex-wrap justify-end gap-1.5">
          {dispatch.latitude && dispatch.longitude && (
            <button
              onClick={(e) => { e.stopPropagation(); onMap(); }}
              className="px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded-lg border border-gray-200 transition-colors flex items-center gap-1"
            >
              <MapPin size={12} />
              지도
            </button>
          )}
          {canChat && (
            <button
              onClick={(e) => { e.stopPropagation(); onChat(); }}
              className="px-2.5 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200 transition-colors flex items-center gap-1"
            >
              <MessageCircle size={12} />
              채팅
            </button>
          )}
          {isCompleted && (
            <a
              href={`/api/reports/dispatches/${dispatch.id}/view`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="px-2.5 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200 transition-colors flex items-center gap-1"
            >
              <FileText size={12} />
              확인서
            </a>
          )}
          {canCancel && (
            <button
              onClick={(e) => { e.stopPropagation(); onCancel(dispatch.id); }}
              disabled={cancelling}
              className="px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 rounded-lg border border-red-200 transition-colors disabled:opacity-50"
            >
              {cancelling ? '...' : '취소'}
            </button>
          )}
        </div>
      </div>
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
