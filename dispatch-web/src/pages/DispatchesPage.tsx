import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMyDispatches, getAllDispatches, createDispatch, cancelDispatch, getApprovedDriversForDispatch, getEta, EtaResponse, getAlertMinutes } from '../api/dispatch';
import { searchCompanies, getAllCompanies } from '../api/admin';
import { getCompanyMembers, getMyMembers } from '../api/team';
import { getMyCompany } from '../api/company';
import { createRating } from '../api/rating';
import { lookupPrice, PriceLookupParams } from '../api/price';
import { getSetting } from '../api/admin';
import { lookupWorkCode } from '../api/workCode';
import {
  Dispatch,
  CreateDispatchRequest,
  UserRole,
  DispatchStatus,
  DispatchStatusLabels,
  EquipmentType,
  EquipmentTypeLabels,
  MatchStatus,
  SenderType,
  DurationType,
  Company,
  Driver,
  TeamMember,
} from '../types';
import { Plus, X, MapPin, Clock, Loader2, Search, Star, AlertCircle, MessageCircle, Phone, FileText, Building2, Truck, User, ChevronDown, ChevronUp, Filter, SlidersHorizontal, History, CalendarX, RotateCcw, Check, Navigation, RefreshCw } from 'lucide-react';
import dayjs from 'dayjs';
import { useKakaoAddress, AddressResult } from '../hooks/useKakaoAddress';
import ChatPanel from '../components/ChatPanel';
import DispatchDetailModal from '../components/DispatchDetailModal';
import MobileFilterModal, { FilterState } from '../components/MobileFilterModal';
import { useDispatchPolling } from '../hooks/useDispatchPolling';

// haversine distance calculation (km)
function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function DispatchesPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [showChatModal, setShowChatModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);
  const [chatDispatch, setChatDispatch] = useState<Dispatch | null>(null);
  const [cancelling, setCancelling] = useState<number | null>(null);
  // Main tab: 'active' (현재~미래) vs 'past' (완료/지난)
  type MainTab = 'active' | 'past';
  const [mainTab, setMainTab] = useState<MainTab>('active');
  const [filter, setFilter] = useState<DispatchStatus | 'ALL' | 'SIGN_CONFIRM'>('ALL');

  // Mobile filter
  const [showMobileFilter, setShowMobileFilter] = useState(false);
  const [mobileFilter, setMobileFilter] = useState<FilterState | null>(null);

  // Multi-check filters
  type SortOption = 'regNewest' | 'regOldest' | 'workSoonest' | 'workLatest' | 'priceHigh' | 'priceLow';
  type PriceRange = 'under10' | '10to30' | '30to50' | 'over50';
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
  const isCompanyUser = !isAdminLike && (user?.role === UserRole.COMPANY || user?.role === UserRole.STAFF);
  type ScopeTab = 'mine' | 'company';
  const [scopeTab, setScopeTab] = useState<ScopeTab>('mine');
  const [alertMinutes, setAlertMinutes] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const today = dayjs().format('YYYY-MM-DD');

  const fetchDispatches = async () => {
    setLoading(true);
    try {
      const response = isAdminLike ? await getAllDispatches() : await getMyDispatches();
      if (response.success && response.data) {
        setDispatches(response.data);
      }
      try {
        const alertRes = await getAlertMinutes();
        if (alertRes.success && alertRes.data != null) {
          setAlertMinutes(alertRes.data);
        }
      } catch (_) {}
    } catch (error) {
      console.error('Failed to fetch dispatches:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDispatches();
  }, [isAdminLike]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDispatches();
    setRefreshing(false);
  }, [isAdminLike]);

  // 어드민 폴링 (30초)
  const { toast: pollingToast, overdueToast, dismissOverdue } = useDispatchPolling({
    enabled: isAdminLike,
    intervalMs: 30000,
    onUpdate: fetchDispatches,
  });

  // Scope filter: 내 배차 vs 회사 배차
  const scopedDispatches = isCompanyUser && scopeTab === 'mine'
    ? dispatches.filter(d => d.staff?.id === user?.id)
    : dispatches;

  // Split dispatches: active (현재~미래, 진행중, 서명확인, OPEN미처리) vs past (완료/취소/기간 경과)
  const isSignConfirm = (d: Dispatch) => d.match?.status === MatchStatus.COMPLETED && !d.match?.companyConfirmed;
  const activeDispatches = scopedDispatches.filter(
    (d) =>
      isSignConfirm(d) || (
        d.status !== DispatchStatus.COMPLETED &&
        d.status !== DispatchStatus.CANCELLED &&
        (d.workDate >= today || d.status === DispatchStatus.OPEN)
      )
  );
  const pastDispatches = scopedDispatches.filter(
    (d) =>
      !isSignConfirm(d) && (
        d.status === DispatchStatus.COMPLETED ||
        d.status === DispatchStatus.CANCELLED ||
        (d.workDate < today && d.status !== DispatchStatus.OPEN)
      )
  );

  const baseDispatches = mainTab === 'active' ? activeDispatches : pastDispatches;

  const REGIONS = [
    '서울', '경기', '인천', '강원', '충북', '충남', '세종', '대전',
    '광주', '전북', '전남', '대구', '경북', '부산', '울산', '경남', '제주',
  ];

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

  const activeFilterCount = [
    searchQuery.trim() !== '',
    regionFilters.length > 0,
    companyFilters.length > 0,
    driverFilters.length > 0,
    equipmentFilters.length > 0,
    priceFilters.length > 0,
    sortOption !== 'workSoonest',
  ].filter(Boolean).length;

  const resetAllFilters = () => {
    setSearchQuery('');
    setSortOption('workSoonest');
    setRegionFilters([]);
    setCompanyFilters([]);
    setDriverFilters([]);
    setEquipmentFilters([]);
    setPriceFilters([]);
  };

  // Apply status filter + mobile filter + multi-check filters
  const filteredDispatches = baseDispatches.filter((d) => {
    // status filter (only in active tab)
    if (mainTab === 'active' && filter !== 'ALL') {
      if (filter === 'SIGN_CONFIRM') {
        if (!(d.match?.status === MatchStatus.COMPLETED && !d.match?.companyConfirmed)) return false;
      } else if (d.status !== filter) return false;
    }

    // mobile filter: region
    if (mobileFilter) {
      if (mobileFilter.sido && !d.siteAddress.includes(mobileFilter.sido)) return false;
      if (mobileFilter.sigungu && !d.siteAddress.includes(mobileFilter.sigungu)) return false;

      // mobile filter: location
      if (
        mobileFilter.useMyLocation &&
        mobileFilter.myLatitude &&
        mobileFilter.myLongitude &&
        d.latitude &&
        d.longitude
      ) {
        const dist = haversineDistance(
          mobileFilter.myLatitude,
          mobileFilter.myLongitude,
          d.latitude,
          d.longitude
        );
        if (dist > mobileFilter.radiusKm) return false;
      }
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const driverName = (d.match?.driverName || d.match?.driver?.name || '').toLowerCase();
      if (
        !d.siteAddress?.toLowerCase().includes(q) &&
        !d.codeNumber?.toLowerCase().includes(q) &&
        !d.workDescription?.toLowerCase().includes(q) &&
        !d.companyName?.toLowerCase().includes(q) &&
        !driverName.includes(q) &&
        !d.contactName?.toLowerCase().includes(q) &&
        !d.contactPhone?.toLowerCase().includes(q)
      ) return false;
    }

    // Region
    if (regionFilters.length > 0) {
      if (!regionFilters.some((r) => d.siteAddress?.startsWith(r))) return false;
    }
    // Company
    if (companyFilters.length > 0) {
      if (!d.companyName || !companyFilters.includes(d.companyName)) return false;
    }
    // Driver
    if (driverFilters.length > 0) {
      const name = d.match?.driverName || d.match?.driver?.name;
      if (!name || !driverFilters.includes(name)) return false;
    }
    // Equipment
    if (equipmentFilters.length > 0) {
      if (!equipmentFilters.includes(d.equipmentType)) return false;
    }
    // Price
    if (priceFilters.length > 0) {
      const price = d.price || 0;
      if (!priceFilters.some((pf) => {
        switch (pf) {
          case 'under10': return price < 100000;
          case '10to30': return price >= 100000 && price < 300000;
          case '30to50': return price >= 300000 && price < 500000;
          case 'over50': return price >= 500000;
          default: return false;
        }
      })) return false;
    }

    return true;
  });

  // Sort
  const sortedDispatches = [...filteredDispatches].sort((a, b) => {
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

  const handleCreateDispatch = async (data: CreateDispatchRequest) => {
    try {
      const response = await createDispatch(data);
      if (response.success) {
        setShowModal(false);
        fetchDispatches();
      }
    } catch (error: any) {
      const msg = error?.response?.data?.message || '배차 등록에 실패했습니다.';
      alert(msg);
    }
  };

  const handleRateDriver = (dispatch: Dispatch) => {
    setSelectedDispatch(dispatch);
    setShowRatingModal(true);
  };

  const handleOpenChat = (dispatch: Dispatch) => {
    setChatDispatch(dispatch);
    setShowChatModal(true);
  };

  const handleViewDetail = (dispatch: Dispatch) => {
    setSelectedDispatch(dispatch);
    setShowDetailModal(true);
  };

  const handleCancel = async (dispatchId: number) => {
    if (!confirm('이 배차를 취소하시겠습니까?')) return;
    setCancelling(dispatchId);
    try {
      const res = await cancelDispatch(dispatchId);
      if (res.success) {
        fetchDispatches();
      } else {
        alert(res.message || '취소에 실패했습니다.');
      }
    } catch {
      alert('취소에 실패했습니다.');
    } finally {
      setCancelling(null);
    }
  };

  const handleSubmitRating = async (rating: number, comment?: string) => {
    if (!selectedDispatch) return;

    try {
      const response = await createRating(selectedDispatch.id, { rating, comment });
      if (response.success) {
        setShowRatingModal(false);
        setSelectedDispatch(null);
        fetchDispatches();
        alert('평가가 등록되었습니다.');
      }
    } catch (error) {
      console.error('Failed to submit rating:', error);
      alert('평가 등록에 실패했습니다.');
    }
  };

  const isFilterActive = mobileFilter && (mobileFilter.sido || mobileFilter.useMyLocation);

  return (
    <div className="space-y-6">
      {/* Polling toast */}
      {pollingToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg text-sm font-medium animate-bounce">
          {pollingToast}
        </div>
      )}
      {/* 미처리 경고 toast */}
      {overdueToast && (
        <div onClick={dismissOverdue} className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-red-600 text-white px-4 py-2 rounded-lg shadow-lg text-sm font-medium cursor-pointer flex items-center gap-2">
          {overdueToast}
          <X size={14} className="opacity-70" />
        </div>
      )}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">배차 관리</h1>
        <div className="flex items-center gap-2">
          <button onClick={handleRefresh} disabled={refreshing} className="flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50 min-h-[44px]">
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            새로고침
          </button>
          {/* Mobile filter button */}
          <button
            onClick={() => setShowMobileFilter(true)}
            className={`lg:hidden flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium min-h-[44px] transition-colors ${
              isFilterActive
                ? 'bg-blue-100 text-blue-700'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Filter size={18} />
            필터
            {isFilterActive && <span className="w-2 h-2 bg-blue-600 rounded-full" />}
          </button>
          {user?.role !== UserRole.HEAD_OFFICE && (
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors min-h-[44px]"
            >
              <Plus size={20} />
              배차 등록
            </button>
          )}
        </div>
      </div>

      {/* Active filter badge */}
      {isFilterActive && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-gray-500">필터:</span>
          {mobileFilter!.sido && (
            <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs font-medium">
              {mobileFilter!.sido} {mobileFilter!.sigungu}
            </span>
          )}
          {mobileFilter!.useMyLocation && (
            <span className="px-2 py-1 bg-green-50 text-green-700 rounded text-xs font-medium">
              내 위치 {mobileFilter!.radiusKm}km
            </span>
          )}
          <button
            onClick={() => setMobileFilter(null)}
            className="text-gray-400 hover:text-gray-600 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Scope Tabs (발주처 사용자만) */}
      {isCompanyUser && (
        <div className="flex gap-1 bg-blue-50 p-1 rounded-lg">
          <button
            onClick={() => setScopeTab('mine')}
            className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors min-h-[40px] ${
              scopeTab === 'mine' ? 'bg-white text-blue-600 shadow-sm' : 'text-blue-400 hover:text-blue-600'
            }`}
          >
            내 배차
            <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs ${scopeTab === 'mine' ? 'bg-blue-100 text-blue-700' : 'bg-blue-100/50 text-blue-400'}`}>
              {dispatches.filter(d => d.staff?.id === user?.id).length}
            </span>
          </button>
          <button
            onClick={() => setScopeTab('company')}
            className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors min-h-[40px] ${
              scopeTab === 'company' ? 'bg-white text-blue-600 shadow-sm' : 'text-blue-400 hover:text-blue-600'
            }`}
          >
            회사 배차
            <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs ${scopeTab === 'company' ? 'bg-blue-100 text-blue-700' : 'bg-blue-100/50 text-blue-400'}`}>
              {dispatches.length}
            </span>
          </button>
        </div>
      )}

      {/* Main Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
        <button
          onClick={() => { setMainTab('active'); setFilter('ALL'); }}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium transition-colors min-h-[44px] ${
            mainTab === 'active'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <Truck size={16} />
          진행중
          <span className={`px-1.5 py-0.5 rounded-full text-xs ${mainTab === 'active' ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-600'}`}>
            {activeDispatches.length}
          </span>
        </button>
        <button
          onClick={() => { setMainTab('past'); setFilter('ALL'); }}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium transition-colors min-h-[44px] ${
            mainTab === 'past'
              ? 'bg-white text-gray-700 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <History size={16} />
          완료/지난
          <span className={`px-1.5 py-0.5 rounded-full text-xs ${mainTab === 'past' ? 'bg-gray-200 text-gray-700' : 'bg-gray-200 text-gray-600'}`}>
            {pastDispatches.length}
          </span>
        </button>
      </div>

      {/* Sub-filters (active tab only) */}
      {mainTab === 'active' && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          <FilterButton
            active={filter === 'ALL'}
            onClick={() => setFilter('ALL')}
            label="전체"
            count={activeDispatches.length}
          />
          {[DispatchStatus.OPEN, DispatchStatus.MATCHED, DispatchStatus.DEPARTED, DispatchStatus.IN_PROGRESS].map((status) => (
            <FilterButton
              key={status}
              active={filter === status}
              onClick={() => setFilter(status)}
              label={DispatchStatusLabels[status]}
              count={activeDispatches.filter((d) => d.status === status).length}
            />
          ))}
          <FilterButton
            active={filter === 'SIGN_CONFIRM'}
            onClick={() => setFilter('SIGN_CONFIRM')}
            label="서명확인"
            count={activeDispatches.filter((d) => d.match?.status === MatchStatus.COMPLETED && !d.match?.companyConfirmed).length}
          />
        </div>
      )}

      {/* Search + Filter Toggle */}
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="주소, 코드번호, 장비 공급사명, 설치 협력사, 담당자, 전화번호 검색..."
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
              <button onClick={resetAllFilters} className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-500">
                <RotateCcw size={12} /> 초기화
              </button>
            )}
          </div>

          {/* Sort */}
          <div>
            <label className="text-xs text-gray-500 mb-1.5 block font-medium">정렬</label>
            <div className="flex flex-wrap gap-1.5">
              {([
                { value: 'workSoonest', label: '작업일 빠른순' },
                { value: 'workLatest', label: '작업일 늦은순' },
                { value: 'regNewest', label: '등록 최신순' },
                { value: 'regOldest', label: '등록 오래된순' },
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
            <MCFilter
              label="지역"
              selected={regionFilters}
              onChange={setRegionFilters}
              options={REGIONS.map((r) => ({ value: r, label: r }))}
            />
            <MCFilter
              label="설치 협력사"
              selected={companyFilters}
              onChange={setCompanyFilters}
              options={filterOptions.companies.map((c) => ({ value: c, label: c }))}
            />
            <MCFilter
              label="장비 공급사"
              selected={driverFilters}
              onChange={setDriverFilters}
              options={filterOptions.drivers.map((d) => ({ value: d, label: d }))}
            />
            <MCFilter
              label="장비"
              selected={equipmentFilters}
              onChange={setEquipmentFilters}
              options={[
                { value: EquipmentType.AERIAL_PLATFORM, label: '고소작업대' },
                { value: EquipmentType.HIGH_LIFT_TRUCK, label: '고소작업차' },
              ]}
            />
            <MCFilter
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
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : sortedDispatches.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          {mainTab === 'active' ? '진행중인 배차가 없습니다.' : '완료된 배차가 없습니다.'}
        </div>
      ) : (
        <div className="grid gap-4">
          {sortedDispatches.map((dispatch) => (
            <DispatchCard
              key={dispatch.id}
              dispatch={dispatch}
              onRate={() => handleRateDriver(dispatch)}
              onChat={() => handleOpenChat(dispatch)}
              onClick={() => handleViewDetail(dispatch)}
              onMap={() => navigate(`/dispatch-map?lat=${dispatch.latitude}&lng=${dispatch.longitude}&id=${dispatch.id}`)}
              onCancel={handleCancel}
              isPastTab={mainTab === 'past'}
              isMyDispatch={!isAdminLike}
              cancelling={cancelling === dispatch.id}
              alertMinutes={alertMinutes}
            />
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showModal && (
        <CreateDispatchModal
          onClose={() => setShowModal(false)}
          onSubmit={handleCreateDispatch}
        />
      )}

      {/* Rating Modal */}
      {showRatingModal && selectedDispatch && (
        <RatingModal
          dispatch={selectedDispatch}
          onClose={() => {
            setShowRatingModal(false);
            setSelectedDispatch(null);
          }}
          onSubmit={handleSubmitRating}
        />
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedDispatch && (
        <DispatchDetailModal
          dispatch={selectedDispatch}
          isAdmin={isAdminLike}
          userRole={user?.role}
          onClose={() => {
            setShowDetailModal(false);
            setSelectedDispatch(null);
          }}
          onCancel={async () => {
            try {
              const res = await cancelDispatch(selectedDispatch.id);
              if (res.success) {
                setShowDetailModal(false);
                setSelectedDispatch(null);
                fetchDispatches();
              } else {
                alert(res.message || '취소에 실패했습니다.');
              }
            } catch (err: unknown) {
              const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '취소에 실패했습니다.';
              alert(msg);
            }
          }}
          onStatusChange={() => {
            setShowDetailModal(false);
            setSelectedDispatch(null);
            fetchDispatches();
          }}
        />
      )}

      {/* Chat Modal */}
      {showChatModal && chatDispatch && (
        <ChatPanel
          dispatchId={chatDispatch.id}
          currentUserType={isAdmin ? SenderType.COMPANY : SenderType.COMPANY}
          onClose={() => {
            setShowChatModal(false);
            setChatDispatch(null);
          }}
        />
      )}

      {/* Mobile Filter Modal */}
      {showMobileFilter && (
        <MobileFilterModal
          onClose={() => setShowMobileFilter(false)}
          onApply={(f) => setMobileFilter(f)}
          initialFilter={mobileFilter || undefined}
        />
      )}
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors min-h-[44px] ${
        active
          ? 'bg-blue-600 text-white'
          : 'bg-white text-gray-600 hover:bg-gray-50'
      }`}
    >
      {label} ({count})
    </button>
  );
}

function DispatchCard({
  dispatch,
  onRate,
  onChat,
  onClick,
  onMap,
  onCancel,
  isPastTab,
  isMyDispatch,
  cancelling,
  alertMinutes = 0,
}: {
  dispatch: Dispatch;
  onRate: () => void;
  onChat: () => void;
  onClick: () => void;
  onMap: () => void;
  onCancel: (id: number) => void;
  isPastTab?: boolean;
  isMyDispatch?: boolean;
  cancelling?: boolean;
  alertMinutes?: number;
}) {
  const [eta, setEta] = useState<EtaResponse | null>(null);
  const showEta = isMyDispatch && dispatch.match?.status === MatchStatus.EN_ROUTE;

  useEffect(() => {
    if (!showEta) return;
    let cancelled = false;
    const fetchEta = async () => {
      try {
        const res = await getEta(dispatch.id);
        if (!cancelled && res.success && res.data) setEta(res.data);
      } catch { /* ignore */ }
    };
    fetchEta();
    const interval = setInterval(fetchEta, 30000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [showEta, dispatch.id]);

  const isCompleted = dispatch.status === DispatchStatus.COMPLETED;
  const canRate = isCompleted && dispatch.match && !dispatch.rating;
  const canCancel = dispatch.status === DispatchStatus.OPEN || dispatch.status === DispatchStatus.MATCHED;
  const canChat = dispatch.match !== null && dispatch.match !== undefined;
  const driverName = dispatch.match?.driverName || dispatch.match?.driver?.name;
  const driverId = dispatch.match?.driverId || dispatch.match?.driver?.id;
  const driverPhone = dispatch.match?.driverPhone || dispatch.match?.driver?.phone;
  const today = dayjs().format('YYYY-MM-DD');
  const isExpired = dispatch.workDate < today && dispatch.status !== DispatchStatus.COMPLETED && dispatch.status !== DispatchStatus.CANCELLED;
  const needsSignConfirm = dispatch.match?.status === MatchStatus.COMPLETED && !dispatch.match?.companyConfirmed;
  const isOverdue = alertMinutes > 0
    && dispatch.status === DispatchStatus.OPEN
    && dispatch.createdAt
    && dayjs().diff(dayjs(dispatch.createdAt), 'minute') >= alertMinutes;

  // 표시용 상태 라벨
  const displayStatus = needsSignConfirm ? '서명확인' : (DispatchStatusLabels[dispatch.status] || dispatch.status);
  const statusStyle = needsSignConfirm ? 'bg-purple-50 text-purple-700' :
    dispatch.status === DispatchStatus.OPEN ? 'bg-green-50 text-green-700' :
    dispatch.status === DispatchStatus.MATCHED ? 'bg-blue-50 text-blue-700' :
    dispatch.status === DispatchStatus.IN_PROGRESS ? 'bg-yellow-50 text-yellow-700' :
    dispatch.status === DispatchStatus.COMPLETED ? 'bg-gray-100 text-gray-600' :
    dispatch.status === DispatchStatus.CANCELLED ? 'bg-red-50 text-red-600' :
    'bg-gray-50 text-gray-600';

  const borderColor = isOverdue ? 'border-l-red-500'
    : dispatch.status === DispatchStatus.OPEN ? 'border-l-green-500'
    : dispatch.status === DispatchStatus.MATCHED ? 'border-l-blue-500'
    : dispatch.status === DispatchStatus.IN_PROGRESS ? 'border-l-yellow-500'
    : dispatch.status === DispatchStatus.COMPLETED ? 'border-l-gray-400'
    : dispatch.status === DispatchStatus.CANCELLED ? 'border-l-red-300'
    : 'border-l-gray-300';

  return (
    <div className={`bg-white rounded-lg shadow p-4 cursor-pointer hover:shadow-md transition-shadow border-l-4 ${borderColor}`} onClick={onClick}>
      {/* 상단: 뱃지 + 등록일 오른쪽 */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`px-2 py-1 text-xs font-medium rounded ${statusStyle}`}>
            {displayStatus}
          </span>
          {dispatch.isUrgent && (
            <span className="px-2 py-1 bg-red-100 text-red-800 text-xs font-medium rounded flex items-center gap-1">
              <AlertCircle size={12} />
              긴급
            </span>
          )}
          {dispatch.headOfficeName?.includes('SK') && (
            <span className="text-blue-600 text-xs font-bold">배차</span>
          )}
          {dispatch.companyName && (
            <span className="font-semibold text-sm text-gray-900">{dispatch.companyName}</span>
          )}
          {isExpired && (
            <span className="px-2 py-1 bg-amber-100 text-amber-800 text-xs font-medium rounded flex items-center gap-1">
              <CalendarX size={12} />
              기간 경과
            </span>
          )}
          {dispatch.equipmentType && (
            <span className="px-2 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded flex items-center gap-1">
              <Truck size={12} />
              {EquipmentTypeLabels[dispatch.equipmentType] || dispatch.equipmentType}
            </span>
          )}
          {dispatch.minHeight && (
            <span className="px-2 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded">{dispatch.minHeight}m</span>
          )}
          {dispatch.tonnage && (
            <span className="px-2 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded">{dispatch.tonnage}</span>
          )}
        </div>
        {dispatch.createdAt && (
          <span className="text-xs text-gray-400 flex-shrink-0 ml-2">
            {dayjs(dispatch.createdAt).format('MM/DD HH:mm')} 등록
          </span>
        )}
      </div>

      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">

          <div className="flex items-start gap-2 text-gray-700 mb-2">
            <MapPin size={16} className="mt-0.5 flex-shrink-0" />
            <span>{dispatch.siteAddress}</span>
          </div>

          {/* 담당자 + 전화번호 */}
          <div className="flex items-center gap-2 mb-2 text-sm text-gray-700 flex-wrap min-w-0">
            {dispatch.contactName && (
              <span className="inline-flex items-center gap-1 min-w-0 max-w-[40%]">
                <User size={14} className="text-gray-500 flex-shrink-0" />
                <span className="truncate">{dispatch.contactName}</span>
              </span>
            )}
            {dispatch.contactPhone && (
              <a
                href={`tel:${dispatch.contactPhone}`}
                onClick={(e) => e.stopPropagation()}
                className="text-sm text-gray-700 hover:underline whitespace-nowrap"
              >
                {formatPhone(dispatch.contactPhone)}
              </a>
            )}
          </div>

          <div className="flex items-center gap-4 text-sm text-gray-500">
            <div className="flex items-center gap-1">
              <Clock size={14} />
              {dayjs(dispatch.workDate).format('MM/DD')} {dispatch.workTime?.slice(0, 5)}
              {dispatch.estimatedHours != null && (
                <span className="text-gray-400">({dispatch.estimatedHours}시간)</span>
              )}
            </div>
            {dispatch.price && (
              <span className="font-medium text-green-600">
                {dispatch.price.toLocaleString()}원
              </span>
            )}
            {dispatch.priceNegotiable && (
              <span className="text-orange-600">협의</span>
            )}
          </div>
          {/* 작업내용 */}
          {dispatch.workDescription && (
            <div className="text-xs text-gray-500 mt-1 truncate">
              {dispatch.workDescription}
            </div>
          )}

          {dispatch.match && (
            <div className="mt-3 pt-3 border-t text-sm flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <User size={14} className="text-blue-600" />
                </div>
                <div>
                  <span className="text-gray-500">배정 장비 공급사:</span>{' '}
                  <span className="font-medium">{driverName || '장비 공급사'}</span>
                  {driverId && (
                    <span className="text-xs text-gray-400 ml-1">#{driverId}</span>
                  )}
                </div>
              </div>
              {dispatch.rating && (
                <div className="flex items-center gap-1 text-yellow-500">
                  <Star size={16} fill="currentColor" />
                  <span className="font-medium">{dispatch.rating.rating}</span>
                </div>
              )}
            </div>
          )}

          {showEta && eta && (
            <div className="mt-2 flex items-center gap-2 text-sm">
              <Navigation size={14} className="text-blue-600" />
              {eta.durationMinutes != null ? (
                <span className="text-blue-700 font-medium">약 {eta.durationMinutes}분 후 도착{eta.distanceKm != null ? ` (${eta.distanceKm.toFixed(1)}km)` : ''}</span>
              ) : eta.driverLatitude != null ? (
                <span className="text-blue-600">장비 공급사 위치 확인됨</span>
              ) : (
                <span className="text-gray-400">위치 정보 대기중</span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 ml-4" onClick={(e) => e.stopPropagation()}>
          {dispatch.latitude && dispatch.longitude && (
            <button
              onClick={onMap}
              className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors flex items-center gap-1 min-h-[44px] justify-center"
            >
              <MapPin size={16} />
              지도
            </button>
          )}
          {canChat && driverPhone && (
            <a
              href={`tel:${driverPhone}`}
              className="px-3 py-2 bg-green-100 text-green-800 rounded-lg text-sm font-medium hover:bg-green-200 transition-colors flex items-center gap-1 min-h-[44px] justify-center"
            >
              <Phone size={16} />
              전화
            </a>
          )}
          {canChat && (
            <button
              onClick={onChat}
              className="px-3 py-2 bg-blue-100 text-blue-800 rounded-lg text-sm font-medium hover:bg-blue-200 transition-colors flex items-center gap-1 min-h-[44px] justify-center"
            >
              <MessageCircle size={16} />
              채팅
            </button>
          )}
          {canRate && (
            <button
              onClick={onRate}
              className="px-3 py-2 bg-yellow-100 text-yellow-800 rounded-lg text-sm font-medium hover:bg-yellow-200 transition-colors flex items-center gap-1 min-h-[44px] justify-center"
            >
              <Star size={16} />
              평가하기
            </button>
          )}
          {isCompleted && (
            <a
              href={`/api/reports/dispatches/${dispatch.id}/view`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="px-3 py-2 bg-purple-100 text-purple-800 rounded-lg text-sm font-medium hover:bg-purple-200 transition-colors flex items-center gap-1 min-h-[44px] justify-center"
            >
              <FileText size={16} />
              확인서
            </a>
          )}
          {canCancel && (
            <button
              onClick={(e) => { e.stopPropagation(); onCancel(dispatch.id); }}
              disabled={cancelling}
              className="px-3 py-2 bg-red-100 text-red-800 rounded-lg text-sm font-medium hover:bg-red-200 transition-colors flex items-center gap-1 min-h-[44px] justify-center disabled:opacity-50"
            >
              {cancelling ? '...' : '취소'}
            </button>
          )}
        </div>
      </div>

    </div>
  );
}


function RatingModal({
  dispatch,
  onClose,
  onSubmit,
}: {
  dispatch: Dispatch;
  onClose: () => void;
  onSubmit: (rating: number, comment?: string) => Promise<void>;
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await onSubmit(rating, comment || undefined);
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="p-6 border-b flex items-center justify-between">
          <h2 className="text-xl font-semibold">장비 공급사 평가</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="text-center">
            <p className="text-sm text-gray-600 mb-2">
              장비 공급사: <span className="font-medium text-gray-900">{dispatch.match?.driverName || dispatch.match?.driver?.name || '장비 공급사'}</span>
            </p>
            <p className="text-sm text-gray-600">
              작업 장소: <span className="font-medium text-gray-900">{dispatch.siteAddress}</span>
            </p>
          </div>

          <div className="text-center">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              별점을 선택해주세요
            </label>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoveredStar(star)}
                  onMouseLeave={() => setHoveredStar(null)}
                  className="p-1 transition-transform hover:scale-110 min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <Star
                    size={36}
                    className={`transition-colors ${
                      (hoveredStar !== null ? star <= hoveredStar : star <= rating)
                        ? 'text-yellow-400 fill-yellow-400'
                        : 'text-gray-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <p className="text-lg font-medium text-gray-900 mt-2">
              {rating === 1 && '매우 불만족'}
              {rating === 2 && '불만족'}
              {rating === 3 && '보통'}
              {rating === 4 && '만족'}
              {rating === 5 && '매우 만족'}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              코멘트 (선택)
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              rows={3}
              placeholder="작업에 대한 평가를 남겨주세요"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg text-gray-700 hover:bg-gray-50 min-h-[44px]"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 disabled:opacity-50 flex items-center justify-center gap-2 min-h-[44px]"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  등록 중...
                </>
              ) : (
                <>
                  <Star size={16} />
                  평가 등록
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 주소를 짧게 변환 (예: "경상북도 문경시 ..." → "경북 문경")
const SHORT_PROVINCE: Record<string, string> = {
  '서울특별시': '서울', '부산광역시': '부산', '대구광역시': '대구', '인천광역시': '인천',
  '광주광역시': '광주', '대전광역시': '대전', '울산광역시': '울산', '세종특별자치시': '세종',
  '경기도': '경기', '강원특별자치도': '강원', '강원도': '강원',
  '충청북도': '충북', '충청남도': '충남', '전라북도': '전북', '전북특별자치도': '전북',
  '전라남도': '전남', '경상북도': '경북', '경상남도': '경남', '제주특별자치도': '제주',
};
function shortAddress(addr?: string | null): string {
  if (!addr) return '';
  const parts = addr.trim().split(/\s+/);
  if (parts.length < 2) return addr;
  const province = SHORT_PROVINCE[parts[0]] || parts[0];
  const city = parts[1].replace(/(시|군|구)$/, '');
  return `${province} ${city}`;
}

// 허용된 장비 타입 (고소작업차, 고소작업대)
const ALLOWED_EQUIPMENT_TYPES = [
  EquipmentType.HIGH_LIFT_TRUCK,
  EquipmentType.AERIAL_PLATFORM,
];

const EQUIPMENT_DISPLAY_LABELS: Record<string, string> = {
  [EquipmentType.HIGH_LIFT_TRUCK]: '고소작업차(스카이)',
  [EquipmentType.AERIAL_PLATFORM]: '고소작업대(렌탈)',
};

// 고소작업대 미터 옵션
const AERIAL_PLATFORM_METERS = [8, 10, 12, 14];

// 고소작업차 톤수 옵션
const HIGH_LIFT_TRUCK_TONNAGES = ['1톤 (12미터)', '2.5톤 (18미터)', '3.5톤 (23미터)', '5톤 (40미터)', '16톤이상'];

// 고소작업차 시간 옵션
const HIGH_LIFT_TRUCK_HOURS = [1, 2, 3, 4, 5, 6, 7, 8];

// 야간 할증 설정 기본값
const NIGHT_DEFAULTS: Record<string, number> = {
  night_surcharge_small_base: 195000,
  night_surcharge_small_per_hour: 60000,
  night_surcharge_medium_base: 290000,
  night_surcharge_medium_per_hour: 70000,
  night_surcharge_large_base: 700000,
  night_surcharge_large_per_hour: 150000,
};

function getNightSurchargePrice(tonnage: string, hours: number, settings: Record<string, number>): number {
  let base: number;
  let perHour: number;
  if (tonnage.includes('16') || tonnage.includes('이상')) {
    base = settings.night_surcharge_large_base || NIGHT_DEFAULTS.night_surcharge_large_base;
    perHour = settings.night_surcharge_large_per_hour || NIGHT_DEFAULTS.night_surcharge_large_per_hour;
  } else if (tonnage.includes('5톤')) {
    base = settings.night_surcharge_medium_base || NIGHT_DEFAULTS.night_surcharge_medium_base;
    perHour = settings.night_surcharge_medium_per_hour || NIGHT_DEFAULTS.night_surcharge_medium_per_hour;
  } else {
    base = settings.night_surcharge_small_base || NIGHT_DEFAULTS.night_surcharge_small_base;
    perHour = settings.night_surcharge_small_per_hour || NIGHT_DEFAULTS.night_surcharge_small_per_hour;
  }
  return base + Math.max(0, hours - 1) * perHour;
}

function isNightTime(workTime: string): boolean {
  if (!workTime) return false;
  const hour = parseInt(workTime.split(':')[0], 10);
  return hour >= 18;
}

function CreateDispatchModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (data: CreateDispatchRequest) => Promise<void>;
}) {
  const { user } = useAuthStore();
  const isAdmin = user?.role === UserRole.ADMIN;
  const isAdminLike = isAdmin || user?.role === UserRole.HEAD_OFFICE;
  const [loading, setLoading] = useState(false);
  const [nightSettings, setNightSettings] = useState<Record<string, number>>(NIGHT_DEFAULTS);
  const [formData, setFormData] = useState<CreateDispatchRequest>({
    siteAddress: '',
    workDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
    workTime: '09:00',
    equipmentType: EquipmentType.HIGH_LIFT_TRUCK,
    contactName: user?.name || '',
    contactPhone: user?.phone || '',
  });
  const { openAddressSearch } = useKakaoAddress();

  // 하위 옵션 상태
  const [selectedMeter, setSelectedMeter] = useState<number | null>(null);
  const [selectedDays, setSelectedDays] = useState<number | null>(null);
  const [selectedTonnage, setSelectedTonnage] = useState<string | null>(null);
  const [selectedHours, setSelectedHours] = useState<number | null>(null);
  const [priceLoading, setPriceLoading] = useState(false);

  // Admin: 설치 협력사 선택
  const [allCompanies, setAllCompanies] = useState<Company[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companySearch, setCompanySearch] = useState('');
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

  // 담당자 선택 (설치 협력사 팀원)
  const [companyMembers, setCompanyMembers] = useState<TeamMember[]>([]);

  // 지정배차: 장비 공급사 직접 선택
  const [showDesignatedDriver, setShowDesignatedDriver] = useState(false);
  const [driverList, setDriverList] = useState<Driver[]>([]);
  const [driverSearch, setDriverSearch] = useState('');
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);
  const [driverLoading, setDriverLoading] = useState(false);

  // 작업 코드 자동 채움
  const [codePrefix, setCodePrefix] = useState('');
  const [codeSuffix, setCodeSuffix] = useState('');
  const [workCodeLoading, setWorkCodeLoading] = useState(false);
  const [workCodeError, setWorkCodeError] = useState('');
  const [workCodeApplied, setWorkCodeApplied] = useState(false);
  const codeSuffixRef = useRef<HTMLInputElement>(null);

  const workCodeInput = codePrefix + codeSuffix;

  const handleWorkCodeLookup = async () => {
    const code = workCodeInput.trim().toUpperCase();
    if (!code) return;
    setWorkCodeLoading(true);
    setWorkCodeError('');
    try {
      const res = await lookupWorkCode(code);
      if (res.success && res.data) {
        const wc = res.data;
        if (wc.status !== 'AVAILABLE') {
          setWorkCodeError(wc.status === 'USED' ? '이미 사용된 코드입니다' : '만료된 코드입니다');
          return;
        }
        setFormData(prev => ({
          ...prev,
          workCode: wc.code,
          ...(wc.siteAddress ? { siteAddress: wc.siteAddress } : {}),
          ...(wc.siteDetail ? { siteDetail: wc.siteDetail } : {}),
          ...(wc.workDate ? { workDate: wc.workDate } : {}),
          ...(wc.workTime ? { workTime: wc.workTime.slice(0, 5) } : {}),
          ...(wc.equipmentType ? { equipmentType: wc.equipmentType as EquipmentType } : {}),
          ...(wc.equipmentHeight ? { minHeight: wc.equipmentHeight } : {}),
          ...(wc.price != null ? { price: Number(wc.price) } : {}),
          ...(wc.workDescription ? { workDescription: wc.workDescription } : {}),
        }));
        if (wc.equipmentType === 'AERIAL_PLATFORM' && wc.equipmentHeight) {
          setSelectedMeter(wc.equipmentHeight);
        }
        setWorkCodeApplied(true);
      } else {
        setWorkCodeError('유효하지 않은 작업 코드입니다');
      }
    } catch {
      setWorkCodeError('작업 코드 조회에 실패했습니다');
    } finally {
      setWorkCodeLoading(false);
    }
  };

  // 고급필터
  const [showAdvancedFilter, setShowAdvancedFilter] = useState(false);
  const [showOptionalFields, setShowOptionalFields] = useState(false);
  const [minRating, setMinRating] = useState<number | undefined>(undefined);
  const [maxEquipmentAge, setMaxEquipmentAge] = useState<number | undefined>(undefined);

  // 야간 할증 설정 로드
  useEffect(() => {
    const loadNightSettings = async () => {
      const result: Record<string, number> = { ...NIGHT_DEFAULTS };
      for (const key of Object.keys(NIGHT_DEFAULTS)) {
        try {
          const resp = await getSetting(key);
          if (resp.data?.settingValue) result[key] = Number(resp.data.settingValue);
        } catch { /* use default */ }
      }
      setNightSettings(result);
    };
    loadNightSettings();
  }, []);

  // 장비 타입 변경 시 하위 옵션 초기화
  useEffect(() => {
    setSelectedMeter(null);
    setSelectedDays(null);
    setSelectedTonnage(null);
    setSelectedHours(null);
    setFormData(prev => ({ ...prev, price: undefined }));
  }, [formData.equipmentType]);

  // 단가 조회 및 자동 입력
  const fetchPrice = useCallback(async () => {
    if (formData.equipmentType === EquipmentType.AERIAL_PLATFORM && selectedMeter && selectedDays) {
      setPriceLoading(true);
      try {
        const params: PriceLookupParams = {
          equipmentType: EquipmentType.AERIAL_PLATFORM,
          meter: selectedMeter,
          durationType: DurationType.DAY,
          durationValue: selectedDays,
        };
        const result = await lookupPrice(params);
        if (result.success && result.data) {
          setFormData(prev => ({ ...prev, price: result.data!.basePrice }));
        }
      } catch (error) {
        console.error('Failed to fetch price:', error);
      } finally {
        setPriceLoading(false);
      }
    } else if (formData.equipmentType === EquipmentType.HIGH_LIFT_TRUCK && selectedTonnage && selectedHours) {
      // 야간 할증 체크 (18시 이후)
      if (isNightTime(formData.workTime)) {
        const nightPrice = getNightSurchargePrice(selectedTonnage, selectedHours, nightSettings);
        setFormData(prev => ({ ...prev, price: nightPrice }));
      } else {
        setPriceLoading(true);
        try {
          const params: PriceLookupParams = {
            equipmentType: EquipmentType.HIGH_LIFT_TRUCK,
            tonnage: selectedTonnage,
            durationType: DurationType.HOUR,
            durationValue: selectedHours,
          };
          const result = await lookupPrice(params);
          if (result.success && result.data) {
            setFormData(prev => ({ ...prev, price: result.data!.basePrice }));
          }
        } catch (error) {
          console.error('Failed to fetch price:', error);
        } finally {
          setPriceLoading(false);
        }
      }
    }
  }, [formData.equipmentType, formData.workTime, selectedMeter, selectedDays, selectedTonnage, selectedHours, nightSettings]);

  useEffect(() => {
    fetchPrice();
  }, [fetchPrice]);

  // 어드민: 전체 설치 협력사 목록 로드 (가나다순)
  useEffect(() => {
    if (isAdminLike) {
      getAllCompanies().then(res => {
        if (res.success && res.data) {
          const sorted = [...res.data].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
          setAllCompanies(sorted);
          setCompanies(sorted);
        }
      }).catch(() => {});
    }
  }, [isAdminLike]);

  // 설치 협력사 사용자: 내 팀원 목록 로드 + 전담 장비 공급사 자동 선택
  useEffect(() => {
    if (!isAdminLike) {
      // 내 회사 팀원 로드 (설치 협력사 전용 API)
      getMyMembers().then(memberRes => {
        if (memberRes.success && memberRes.data) {
          setCompanyMembers(memberRes.data);
        }
      }).catch(() => {});
      getMyCompany().then(res => {
        if (res.success && res.data) {
          // 전담 장비 공급사가 있으면 자동 지정배차
          if (res.data.preferredDriverId) {
            setShowDesignatedDriver(true);
            getApprovedDriversForDispatch().then(driverRes => {
              if (driverRes.success && driverRes.data) {
                const sorted = [...driverRes.data].sort((a, b) => {
                  const countDiff = (b.workCountWithCompany ?? 0) - (a.workCountWithCompany ?? 0);
                  if (countDiff !== 0) return countDiff;
                  return a.name.localeCompare(b.name);
                });
                setDriverList(sorted);
                const preferred = sorted.find(d => d.id === res.data!.preferredDriverId);
                if (preferred) setSelectedDriver(preferred);
              }
            }).catch(() => {});
          }
        }
      }).catch(() => {});
    }
  }, [isAdminLike]);

  const handleCompanySearch = (keyword: string) => {
    setCompanySearch(keyword);
    if (keyword.length < 1) {
      setCompanies(allCompanies);
    } else {
      const filtered = allCompanies.filter(c =>
        c.name.includes(keyword) || c.representative?.includes(keyword)
      );
      setCompanies(filtered);
    }
    setShowCompanyDropdown(true);
  };

  const handleSelectCompany = async (company: Company) => {
    setSelectedCompany(company);
    setCompanySearch(company.name);
    setFormData(prev => ({ ...prev, companyId: company.id, contactName: '', contactPhone: '' }));
    setShowCompanyDropdown(false);
    setCompanyMembers([]);
    // 선택한 설치 협력사의 팀원 로드
    try {
      const res = await getCompanyMembers(company.id);
      if (res.success && res.data) {
        setCompanyMembers(res.data);
      }
    } catch {}
    // 전담 장비 공급사가 있으면 자동 지정배차
    if (company.preferredDriverId) {
      setShowDesignatedDriver(true);
      // 장비 공급사 목록 로드 후 전담 장비 공급사 자동 선택
      try {
        const driverRes = await getApprovedDriversForDispatch();
        if (driverRes.success && driverRes.data) {
          const sorted = [...driverRes.data].sort((a, b) => {
            const countDiff = (b.workCountWithCompany ?? 0) - (a.workCountWithCompany ?? 0);
            if (countDiff !== 0) return countDiff;
            return a.name.localeCompare(b.name);
          });
          setDriverList(sorted);
          const preferred = sorted.find(d => d.id === company.preferredDriverId);
          if (preferred) setSelectedDriver(preferred);
        }
      } catch {}
    } else {
      setShowDesignatedDriver(false);
      setSelectedDriver(null);
    }
  };

  const handleSelectMember = (member: TeamMember) => {
    setFormData(prev => ({ ...prev, contactName: member.name, contactPhone: member.phone || '' }));
  };

  // 장비 공급사 목록 로드 (자주 작업한 장비 공급사 우선)
  const loadDrivers = async () => {
    if (driverList.length > 0) return;
    setDriverLoading(true);
    try {
      const response = await getApprovedDriversForDispatch();
      if (response.success && response.data) {
        // API에서 이미 정렬되어 오지만, 프론트에서도 정렬 보장
        const sorted = [...response.data].sort((a, b) => {
          const countDiff = (b.workCountWithCompany ?? 0) - (a.workCountWithCompany ?? 0);
          if (countDiff !== 0) return countDiff;
          return a.name.localeCompare(b.name);
        });
        setDriverList(sorted);
      }
    } catch (error) {
      console.error('Failed to load drivers:', error);
    } finally {
      setDriverLoading(false);
    }
  };

  const filteredDrivers = driverList.filter((d) => {
    if (!driverSearch) return true;
    const keyword = driverSearch.toLowerCase();
    return (
      d.name.toLowerCase().includes(keyword) ||
      d.phone.includes(keyword) ||
      d.email.toLowerCase().includes(keyword) ||
      String(d.id).includes(keyword)
    );
  });

  const handleAddressSearch = () => {
    openAddressSearch((result: AddressResult) => {
      setFormData((prev) => ({
        ...prev,
        siteAddress: result.address,
        latitude: result.latitude,
        longitude: result.longitude,
      }));
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const submitData: Record<string, unknown> = { ...formData };
    // 공사 관리 번호: 입력값이 있으면 전달
    if (workCodeInput.trim()) {
      submitData.workCode = workCodeInput.trim();
    }
    if (selectedDriver) {
      submitData.designatedDriverId = selectedDriver.id;
    }
    if (minRating) {
      submitData.minDriverRating = minRating;
    }
    if (selectedTonnage) {
      submitData.tonnage = selectedTonnage;
    }
    if (selectedMeter) {
      submitData.minHeight = selectedMeter;
    }
    await onSubmit(submitData as unknown as CreateDispatchRequest);
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b flex items-center justify-between">
          <h2 className="text-xl font-semibold">배차 등록</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* 공사 관리 번호 (선택) - 영문2자리 + 숫자7자리 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              공사 관리 번호 <span className="text-gray-400 font-normal">(선택)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={codePrefix}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 2);
                  setCodePrefix(v);
                  if (v.length === 2) codeSuffixRef.current?.focus();
                }}
                maxLength={2}
                className="w-20 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px] text-center font-mono text-lg uppercase tracking-widest"
                placeholder="AB"
              />
              <span className="text-gray-400 font-bold text-lg">-</span>
              <input
                ref={codeSuffixRef}
                type="text"
                inputMode="numeric"
                value={codeSuffix}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^0-9]/g, '').slice(0, 7);
                  setCodeSuffix(v);
                }}
                maxLength={7}
                className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px] font-mono text-lg tracking-widest"
                placeholder="0000000"
              />
            </div>
            {(codePrefix || codeSuffix) && codePrefix.length < 2 && (
              <p className="text-xs text-orange-500 mt-1">영문 2자리를 입력해주세요</p>
            )}
            {(codePrefix || codeSuffix) && codeSuffix.length > 0 && codeSuffix.length < 7 && (
              <p className="text-xs text-orange-500 mt-1">숫자 7자리를 입력해주세요</p>
            )}
          </div>

          {/* Admin/HeadOffice: 설치 협력사 선택 */}
          {isAdminLike && (
            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                설치 협력사 선택
              </label>
              <div className="relative">
                <Building2 size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={companySearch}
                  onChange={(e) => handleCompanySearch(e.target.value)}
                  onFocus={() => { setCompanies(companySearch ? allCompanies.filter(c => c.name.includes(companySearch)) : allCompanies); setShowCompanyDropdown(true); }}
                  className="w-full pl-10 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                  placeholder="설치 협력사 선택 (가나다순)"
                />
                {selectedCompany && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCompany(null);
                      setCompanySearch('');
                      setFormData({ ...formData, companyId: undefined, contactName: '', contactPhone: '' });
                      setCompanyMembers([]);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              {showCompanyDropdown && companies.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                  {companies.map((company) => (
                    <button
                      key={company.id}
                      type="button"
                      onClick={() => handleSelectCompany(company)}
                      className="w-full text-left px-4 py-2 hover:bg-gray-50 text-sm min-h-[44px]"
                    >
                      <span className="font-medium">{company.name}</span>
                      <span className="text-gray-500 ml-2">{company.representative}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 현장 주소 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              현장 주소 *
            </label>
            <div className="flex gap-2">
              <div className="flex-1 relative">
                <MapPin size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={formData.siteAddress}
                  readOnly
                  className="w-full pl-10 pr-3 py-2 border rounded-lg bg-gray-50 cursor-pointer focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                  placeholder="주소를 검색하세요"
                  onClick={handleAddressSearch}
                  required
                />
              </div>
              <button
                type="button"
                onClick={handleAddressSearch}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center gap-2 min-h-[44px]"
              >
                <Search size={18} />
                검색
              </button>
            </div>
            {formData.latitude && formData.longitude && (
              <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                <span className="inline-block w-2 h-2 bg-green-500 rounded-full"></span>
                좌표 확인됨: {formData.latitude.toFixed(6)}, {formData.longitude.toFixed(6)}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              상세 주소
            </label>
            <input
              type="text"
              value={formData.siteDetail || ''}
              onChange={(e) => setFormData({ ...formData, siteDetail: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
              placeholder="OO빌딩 앞"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                작업 날짜 *
              </label>
              <input
                type="date"
                value={formData.workDate}
                onChange={(e) => setFormData({ ...formData, workDate: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                작업 시간 *
              </label>
              <input
                type="time"
                value={formData.workTime}
                onChange={(e) => setFormData({ ...formData, workTime: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              필요 장비 *
            </label>
            <div className="grid grid-cols-2 gap-3">
              {ALLOWED_EQUIPMENT_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFormData({ ...formData, equipmentType: type })}
                  className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-colors min-h-[44px] ${
                    formData.equipmentType === type
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                  }`}
                >
                  {EQUIPMENT_DISPLAY_LABELS[type]}
                </button>
              ))}
            </div>
          </div>

          {/* 고소작업대 하위 옵션: 미터 */}
          {formData.equipmentType === EquipmentType.AERIAL_PLATFORM && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                작업 높이 (m) *
              </label>
              <select
                value={selectedMeter || ''}
                onChange={(e) => setSelectedMeter(Number(e.target.value) || null)}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
              >
                <option value="">선택하세요</option>
                {AERIAL_PLATFORM_METERS.map((m) => (
                  <option key={m} value={m}>
                    수직형 {m}m
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 고소작업차 하위 옵션: 톤수 + 시간 */}
          {formData.equipmentType === EquipmentType.HIGH_LIFT_TRUCK && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  톤수 *
                </label>
                <select
                  value={selectedTonnage || ''}
                  onChange={(e) => setSelectedTonnage(e.target.value || null)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                >
                  <option value="">선택하세요</option>
                  {HIGH_LIFT_TRUCK_TONNAGES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  작업 시간 *
                </label>
                <select
                  value={selectedHours || ''}
                  onChange={(e) => setSelectedHours(Number(e.target.value) || null)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                >
                  <option value="">선택하세요</option>
                  {HIGH_LIFT_TRUCK_HOURS.map((h) => (
                    <option key={h} value={h}>
                      {h}시간
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* 고소작업대만: 작업 일수 */}
          {formData.equipmentType === EquipmentType.AERIAL_PLATFORM && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                작업 일수 *
              </label>
              <select
                value={selectedDays || ''}
                onChange={(e) => setSelectedDays(Number(e.target.value) || null)}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
              >
                <option value="">선택하세요</option>
                {[1, 2, 3, 4].map((d) => (
                  <option key={d} value={d}>
                    {d}일
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              요금 {priceLoading && <span className="text-blue-500 text-xs ml-2">조회 중...</span>}
              {isNightTime(formData.workTime) && formData.equipmentType === EquipmentType.HIGH_LIFT_TRUCK && (
                <span className="ml-2 px-2 py-0.5 bg-orange-100 text-orange-700 text-xs font-semibold rounded">야간 할증</span>
              )}
            </label>
            <input
              type="number"
              value={formData.price || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  price: Number(e.target.value) || undefined,
                })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
              placeholder="금액 (원) - 옵션 선택 시 자동 입력"
              min="0"
            />
          </div>

          {/* 담당자 이름 & 연락처 (항상 표시) */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                담당자 이름
              </label>
              <input
                type="text"
                value={formData.contactName || ''}
                onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                placeholder="홍길동"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                담당자 연락처
              </label>
              <input
                type="tel"
                value={formData.contactPhone || ''}
                onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                placeholder="010-1234-5678"
              />
            </div>
          </div>

          {/* 선택 옵션 토글 */}
          <div className="border rounded-lg">
            <button
              type="button"
              onClick={() => setShowOptionalFields(!showOptionalFields)}
              className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 min-h-[44px]"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal size={16} />
                선택 옵션
              </span>
              {showOptionalFields ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {showOptionalFields && (
              <div className="px-4 pb-4 space-y-4 border-t pt-4">

          {/* 담당자 선택 */}
          {companyMembers.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                담당자 선택
              </label>
              <select
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (id === 0) {
                    setFormData(prev => ({ ...prev, contactName: '', contactPhone: '' }));
                  } else {
                    const m = companyMembers.find(m => m.id === id);
                    if (m) handleSelectMember(m);
                  }
                }}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
              >
                <option value="0">직접 입력</option>
                {companyMembers.map(m => (
                  <option key={m.id} value={m.id}>{m.name}{m.teamName ? ` (${m.teamName})` : ''}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              작업 내용(안전 옵션 및 서류 요청사항)
            </label>
            <textarea
              value={formData.workDescription || ''}
              onChange={(e) => setFormData({ ...formData, workDescription: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              rows={3}
              placeholder="작업 내용을 입력해주세요"
            />
          </div>

          {/* 고급 필터 */}
          {(isAdmin || user?.role === UserRole.COMPANY || user?.role === UserRole.STAFF) && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">최소 장비 공급사 별점</label>
                <div className="flex gap-2">
                  {[0, 3, 3.5, 4, 4.5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setMinRating(r === 0 ? undefined : r)}
                      className={`flex-1 py-2 rounded-lg text-sm font-medium min-h-[44px] transition-colors ${
                        (r === 0 && !minRating) || minRating === r
                          ? 'bg-yellow-500 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {r === 0 ? '무관' : (
                        <span className="flex items-center justify-center gap-1">
                          <Star size={12} fill="currentColor" />
                          {r}+
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">장비 연식 제한 (년 이내)</label>
                <div className="flex gap-2">
                  {[0, 3, 5, 10].map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setMaxEquipmentAge(y === 0 ? undefined : y)}
                      className={`flex-1 py-2 rounded-lg text-sm font-medium min-h-[44px] transition-colors ${
                        (y === 0 && !maxEquipmentAge) || maxEquipmentAge === y
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {y === 0 ? '무관' : `${y}년`}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* 지정배차 */}
          {(isAdmin || user?.role === UserRole.COMPANY || user?.role === UserRole.STAFF) && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-gray-700">지정배차 (장비 공급사 직접 선택)</label>
                <button
                  type="button"
                  onClick={() => {
                    setShowDesignatedDriver(!showDesignatedDriver);
                    if (!showDesignatedDriver) loadDrivers();
                  }}
                  className="text-sm text-blue-600 hover:text-blue-800"
                >
                  {showDesignatedDriver ? '닫기' : '선택'}
                </button>
              </div>
              {selectedDriver && !showDesignatedDriver && (
                <div className="flex items-center gap-2 p-2 bg-green-50 rounded-lg text-sm">
                  <User size={14} className="text-green-600" />
                  <span className="text-green-800 font-medium">{selectedDriver.name}</span>
                  <span className="text-green-600">#{selectedDriver.id}</span>
                  <button type="button" onClick={() => setSelectedDriver(null)} className="ml-auto text-green-600 hover:text-green-800"><X size={14} /></button>
                </div>
              )}
              {showDesignatedDriver && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={driverSearch}
                      onChange={(e) => setDriverSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                      placeholder="장비 공급사명, 전화번호, ID로 검색..."
                    />
                  </div>
                  {driverLoading ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 size={20} className="animate-spin text-blue-600" />
                    </div>
                  ) : (
                    <div className="max-h-48 overflow-y-auto border rounded-lg divide-y">
                      {filteredDrivers.length === 0 ? (
                        <div className="p-3 text-center text-sm text-gray-500">
                          {driverSearch ? '검색 결과가 없습니다' : '승인된 장비 공급사가 없습니다'}
                        </div>
                      ) : (
                        filteredDrivers.slice(0, 20).map((driver) => (
                          <button
                            key={driver.id}
                            type="button"
                            onClick={() => setSelectedDriver(selectedDriver?.id === driver.id ? null : driver)}
                            className={`w-full text-left px-3 py-2.5 text-sm hover:bg-gray-50 flex items-center justify-between min-h-[44px] ${
                              selectedDriver?.id === driver.id ? 'bg-blue-50' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                                <User size={14} className="text-blue-600" />
                              </div>
                              <div>
                                <div className="font-medium flex items-center gap-1.5">
                                  {driver.name}
                                  {driver.driverGroupAddress && (
                                    <span className="text-xs text-gray-400 font-normal">({shortAddress(driver.driverGroupAddress)})</span>
                                  )}
                                  {(driver.workCountWithCompany ?? 0) > 0 && (
                                    <span className="px-1.5 py-0.5 bg-orange-50 text-orange-600 rounded text-[10px] font-semibold">
                                      {driver.workCountWithCompany}회
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-gray-500">
                                  #{driver.id} · {driver.phone}
                                  {driver.averageRating ? (
                                    <span className="ml-1 text-yellow-600">
                                      <Star size={10} className="inline fill-yellow-500" /> {driver.averageRating.toFixed(1)}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                            {selectedDriver?.id === driver.id && (
                              <span className="text-blue-600 text-xs font-medium">선택됨</span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                  {selectedDriver && (
                    <div className="flex items-center gap-2 p-2 bg-green-50 rounded-lg text-sm">
                      <User size={14} className="text-green-600" />
                      <span className="text-green-800 font-medium">{selectedDriver.name}</span>
                      {selectedDriver.driverGroupAddress && (
                        <span className="text-green-600 text-xs">({shortAddress(selectedDriver.driverGroupAddress)})</span>
                      )}
                      <span className="text-green-600">#{selectedDriver.id}</span>
                      <button type="button" onClick={() => setSelectedDriver(null)} className="ml-auto text-green-600 hover:text-green-800">
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

              </div>
            )}
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg text-gray-700 hover:bg-gray-50 min-h-[44px]"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2 min-h-[44px]"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  등록 중...
                </>
              ) : (
                '등록'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function MCFilter({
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
