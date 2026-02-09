import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { getMyDispatches, getAllDispatches, createDispatch, getApprovedDriversForDispatch } from '../api/dispatch';
import { searchCompanies } from '../api/admin';
import { createRating } from '../api/rating';
import { lookupPrice, PriceLookupParams } from '../api/price';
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
} from '../types';
import { Plus, X, MapPin, Clock, Loader2, Search, Star, AlertCircle, MessageCircle, Phone, FileText, Building2, Truck, User, ChevronDown, ChevronUp, Filter, SlidersHorizontal, History, CalendarX } from 'lucide-react';
import dayjs from 'dayjs';
import { useKakaoAddress, AddressResult } from '../hooks/useKakaoAddress';
import ChatPanel from '../components/ChatPanel';
import DispatchDetailModal from '../components/DispatchDetailModal';
import MobileFilterModal, { FilterState } from '../components/MobileFilterModal';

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
  const { user } = useAuthStore();
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [showChatModal, setShowChatModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);
  const [chatDispatch, setChatDispatch] = useState<Dispatch | null>(null);
  // Main tab: 'active' (현재~미래) vs 'past' (완료/지난)
  type MainTab = 'active' | 'past';
  const [mainTab, setMainTab] = useState<MainTab>('active');
  const [filter, setFilter] = useState<DispatchStatus | 'ALL'>('ALL');

  // Mobile filter
  const [showMobileFilter, setShowMobileFilter] = useState(false);
  const [mobileFilter, setMobileFilter] = useState<FilterState | null>(null);

  const isAdmin = user?.role === UserRole.ADMIN;
  const today = dayjs().format('YYYY-MM-DD');

  const fetchDispatches = async () => {
    setLoading(true);
    try {
      const response = isAdmin ? await getAllDispatches() : await getMyDispatches();
      if (response.success && response.data) {
        setDispatches(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch dispatches:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDispatches();
  }, [isAdmin]);

  // Split dispatches: active (현재~미래, 진행중) vs past (완료/취소/기간 경과)
  const activeDispatches = dispatches.filter(
    (d) =>
      d.workDate >= today &&
      d.status !== DispatchStatus.COMPLETED &&
      d.status !== DispatchStatus.CANCELLED
  );
  const pastDispatches = dispatches.filter(
    (d) =>
      d.status === DispatchStatus.COMPLETED ||
      d.status === DispatchStatus.CANCELLED ||
      d.workDate < today
  );

  const baseDispatches = mainTab === 'active' ? activeDispatches : pastDispatches;

  // Apply status filter + mobile filter (region / location)
  const filteredDispatches = baseDispatches.filter((d) => {
    // status filter (only in active tab)
    if (mainTab === 'active' && filter !== 'ALL' && d.status !== filter) return false;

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

    return true;
  });

  // Sort: active by workDate asc, past by workDate desc
  const sortedDispatches = [...filteredDispatches].sort((a, b) => {
    if (mainTab === 'past') return b.workDate.localeCompare(a.workDate);
    const dateCompare = a.workDate.localeCompare(b.workDate);
    if (dateCompare !== 0) return dateCompare;
    return (a.workTime || '').localeCompare(b.workTime || '');
  });

  const handleCreateDispatch = async (data: CreateDispatchRequest) => {
    try {
      const response = await createDispatch(data);
      if (response.success) {
        setShowModal(false);
        fetchDispatches();
      }
    } catch (error) {
      console.error('Failed to create dispatch:', error);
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
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">배차 관리</h1>
        <div className="flex items-center gap-2">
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
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors min-h-[44px]"
          >
            <Plus size={20} />
            배차 등록
          </button>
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
              isPastTab={mainTab === 'past'}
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
          onClose={() => {
            setShowDetailModal(false);
            setSelectedDispatch(null);
          }}
        />
      )}

      {/* Chat Modal */}
      {showChatModal && chatDispatch && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-lg h-[600px]">
            <ChatPanel
              dispatchId={chatDispatch.id}
              currentUserType={isAdmin ? SenderType.COMPANY : SenderType.COMPANY}
              onClose={() => {
                setShowChatModal(false);
                setChatDispatch(null);
              }}
            />
          </div>
        </div>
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
  isPastTab,
}: {
  dispatch: Dispatch;
  onRate: () => void;
  onChat: () => void;
  onClick: () => void;
  isPastTab?: boolean;
}) {
  const canRate = dispatch.status === DispatchStatus.COMPLETED &&
                  dispatch.match &&
                  !dispatch.rating;
  const canChat = dispatch.match !== null && dispatch.match !== undefined;
  const driverName = (dispatch.match as any)?.driverName || dispatch.match?.driver?.name;
  const driverId = (dispatch.match as any)?.driverId || dispatch.match?.driver?.id;
  const driverPhone = (dispatch.match as any)?.driverPhone || dispatch.match?.driver?.phone;
  const today = dayjs().format('YYYY-MM-DD');
  const isExpired = dispatch.workDate < today && dispatch.status !== DispatchStatus.COMPLETED && dispatch.status !== DispatchStatus.CANCELLED;

  return (
    <div className="bg-white rounded-lg shadow p-4 cursor-pointer hover:shadow-md transition-shadow" onClick={onClick}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            {dispatch.isUrgent && (
              <span className="px-2 py-1 bg-red-100 text-red-800 text-xs font-medium rounded flex items-center gap-1">
                <AlertCircle size={12} />
                긴급
              </span>
            )}
            {dispatch.codeNumber && (
              <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs font-medium rounded">
                #{dispatch.codeNumber}
              </span>
            )}
            <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded">
              {EquipmentTypeLabels[dispatch.equipmentType]}
            </span>
            <span
              className={`px-2 py-1 text-xs font-medium rounded ${getStatusStyle(
                dispatch.status
              )}`}
            >
              {DispatchStatusLabels[dispatch.status]}
            </span>
            {dispatch.companyName && (
              <span className="px-2 py-1 bg-purple-50 text-purple-700 text-xs font-medium rounded">
                {dispatch.companyName}
              </span>
            )}
            {isExpired && (
              <span className="px-2 py-1 bg-amber-100 text-amber-800 text-xs font-medium rounded flex items-center gap-1">
                <CalendarX size={12} />
                기간 경과
              </span>
            )}
          </div>

          <div className="flex items-start gap-2 text-gray-700 mb-2">
            <MapPin size={16} className="mt-0.5 flex-shrink-0" />
            <span>{dispatch.siteAddress}</span>
          </div>

          <div className="flex items-center gap-4 text-sm text-gray-500">
            <div className="flex items-center gap-1">
              <Clock size={14} />
              {dayjs(dispatch.workDate).format('MM/DD')} {dispatch.workTime?.slice(0, 5)}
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

          {dispatch.match && (
            <div className="mt-3 pt-3 border-t text-sm flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <User size={14} className="text-blue-600" />
                </div>
                <div>
                  <span className="text-gray-500">배정 기사:</span>{' '}
                  <span className="font-medium">{driverName || '기사'}</span>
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
        </div>

        <div className="flex flex-col gap-2 ml-4" onClick={(e) => e.stopPropagation()}>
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
          <h2 className="text-xl font-semibold">기사 평가</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="text-center">
            <p className="text-sm text-gray-600 mb-2">
              기사: <span className="font-medium text-gray-900">{(dispatch.match as any)?.driverName || dispatch.match?.driver?.name || '기사'}</span>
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

// 허용된 장비 타입 (고소작업대, 고소작업차만)
const ALLOWED_EQUIPMENT_TYPES = [
  EquipmentType.AERIAL_PLATFORM,
  EquipmentType.HIGH_LIFT_TRUCK,
];

// 고소작업대 미터 옵션
const AERIAL_PLATFORM_METERS = [7, 10, 12, 15];

// 고소작업차 톤수 옵션
const HIGH_LIFT_TRUCK_TONNAGES = ['1~3.5톤', '5톤', '16톤이상'];

// 고소작업차 시간 옵션
const HIGH_LIFT_TRUCK_HOURS = [1, 2, 3, 4, 5, 6, 7, 8];

function CreateDispatchModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (data: CreateDispatchRequest) => Promise<void>;
}) {
  const { user } = useAuthStore();
  const isAdmin = user?.role === UserRole.ADMIN;
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<CreateDispatchRequest>({
    siteAddress: '',
    workDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
    workTime: '09:00',
    equipmentType: EquipmentType.AERIAL_PLATFORM,
    contactName: user?.name || '',
    contactPhone: user?.phone || '',
  });
  const { openAddressSearch } = useKakaoAddress();

  // 하위 옵션 상태
  const [selectedMeter, setSelectedMeter] = useState<number | null>(null);
  const [selectedTonnage, setSelectedTonnage] = useState<string | null>(null);
  const [selectedHours, setSelectedHours] = useState<number | null>(null);
  const [priceLoading, setPriceLoading] = useState(false);

  // Admin: 발주처 선택
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companySearch, setCompanySearch] = useState('');
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

  // 지정배차: 기사 직접 선택
  const [showDesignatedDriver, setShowDesignatedDriver] = useState(false);
  const [driverList, setDriverList] = useState<Driver[]>([]);
  const [driverSearch, setDriverSearch] = useState('');
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);
  const [driverLoading, setDriverLoading] = useState(false);

  // 고급필터
  const [showAdvancedFilter, setShowAdvancedFilter] = useState(false);
  const [minRating, setMinRating] = useState<number | undefined>(undefined);
  const [maxEquipmentAge, setMaxEquipmentAge] = useState<number | undefined>(undefined);

  // 장비 타입 변경 시 하위 옵션 초기화
  useEffect(() => {
    setSelectedMeter(null);
    setSelectedTonnage(null);
    setSelectedHours(null);
    setFormData(prev => ({ ...prev, price: undefined }));
  }, [formData.equipmentType]);

  // 단가 조회 및 자동 입력
  const fetchPrice = useCallback(async () => {
    if (formData.equipmentType === EquipmentType.AERIAL_PLATFORM && selectedMeter) {
      setPriceLoading(true);
      try {
        const params: PriceLookupParams = {
          equipmentType: EquipmentType.AERIAL_PLATFORM,
          meter: selectedMeter,
          durationType: DurationType.DAY,
          durationValue: 1,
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
  }, [formData.equipmentType, selectedMeter, selectedTonnage, selectedHours]);

  useEffect(() => {
    fetchPrice();
  }, [fetchPrice]);

  const handleCompanySearch = async (keyword: string) => {
    setCompanySearch(keyword);
    if (keyword.length < 1) {
      setCompanies([]);
      return;
    }
    try {
      const response = await searchCompanies(keyword);
      if (response.success && response.data) {
        setCompanies(response.data);
        setShowCompanyDropdown(true);
      }
    } catch (error) {
      console.error('Failed to search companies:', error);
    }
  };

  const handleSelectCompany = (company: Company) => {
    setSelectedCompany(company);
    setCompanySearch(company.name);
    setFormData({ ...formData, companyId: company.id });
    setShowCompanyDropdown(false);
  };

  // 기사 목록 로드
  const loadDrivers = async () => {
    if (driverList.length > 0) return;
    setDriverLoading(true);
    try {
      const response = await getApprovedDriversForDispatch();
      if (response.success && response.data) {
        setDriverList(response.data);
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
    const submitData = { ...formData };
    if (selectedDriver) {
      (submitData as any).designatedDriverId = selectedDriver.id;
    }
    if (minRating) {
      (submitData as any).minDriverRating = minRating;
    }
    await onSubmit(submitData);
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
          {/* 코드 번호 (최상단) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              코드 번호
            </label>
            <input
              type="text"
              value={formData.codeNumber || ''}
              onChange={(e) => setFormData({ ...formData, codeNumber: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
              placeholder="코드 번호 입력"
            />
          </div>

          {/* Admin: 발주처 선택 */}
          {isAdmin && (
            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                발주처 선택
              </label>
              <div className="relative">
                <Building2 size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={companySearch}
                  onChange={(e) => handleCompanySearch(e.target.value)}
                  onFocus={() => companies.length > 0 && setShowCompanyDropdown(true)}
                  className="w-full pl-10 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                  placeholder="발주처명으로 검색..."
                />
                {selectedCompany && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCompany(null);
                      setCompanySearch('');
                      setFormData({ ...formData, companyId: undefined });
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
            <select
              value={formData.equipmentType}
              onChange={(e) =>
                setFormData({ ...formData, equipmentType: e.target.value as EquipmentType })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
            >
              {ALLOWED_EQUIPMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {EquipmentTypeLabels[type]}
                </option>
              ))}
            </select>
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
                    {m}m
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

          {/* 고소작업대만: 예상 작업 시간 */}
          {formData.equipmentType === EquipmentType.AERIAL_PLATFORM && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                예상 작업 시간
              </label>
              <input
                type="number"
                value={formData.estimatedHours || ''}
                onChange={(e) =>
                  setFormData({ ...formData, estimatedHours: Number(e.target.value) || undefined })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                placeholder="시간"
                min="1"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              요금 {priceLoading && <span className="text-blue-500 text-xs ml-2">조회 중...</span>}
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

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              작업 내용 (선택)
            </label>
            <textarea
              value={formData.workDescription || ''}
              onChange={(e) => setFormData({ ...formData, workDescription: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              rows={3}
              placeholder="작업 내용을 입력해주세요"
            />
          </div>

          {/* 고급 필터 토글 */}
          {(isAdmin || user?.role === UserRole.COMPANY || user?.role === UserRole.STAFF) && (
            <div className="border rounded-lg">
              <button
                type="button"
                onClick={() => setShowAdvancedFilter(!showAdvancedFilter)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 min-h-[44px]"
              >
                <span className="flex items-center gap-2">
                  <SlidersHorizontal size={16} />
                  고급 필터 (별점/장비)
                </span>
                {showAdvancedFilter ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {showAdvancedFilter && (
                <div className="px-4 pb-4 space-y-4 border-t pt-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      최소 기사 별점
                    </label>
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
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      장비 연식 제한 (년 이내)
                    </label>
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
                </div>
              )}
            </div>
          )}

          {/* 지정배차 토글 */}
          {(isAdmin || user?.role === UserRole.COMPANY || user?.role === UserRole.STAFF) && (
            <div className="border rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setShowDesignatedDriver(!showDesignatedDriver);
                  if (!showDesignatedDriver) loadDrivers();
                }}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 min-h-[44px]"
              >
                <span className="flex items-center gap-2">
                  <User size={16} />
                  지정배차 (기사 직접 선택)
                  {selectedDriver && (
                    <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs">
                      {selectedDriver.name}
                    </span>
                  )}
                </span>
                {showDesignatedDriver ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {showDesignatedDriver && (
                <div className="px-4 pb-4 border-t pt-4 space-y-3">
                  <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={driverSearch}
                      onChange={(e) => setDriverSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
                      placeholder="기사명, 전화번호, ID로 검색..."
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
                          {driverSearch ? '검색 결과가 없습니다' : '승인된 기사가 없습니다'}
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
                                <div className="font-medium">{driver.name}</div>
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
                      <span className="text-green-600">#{selectedDriver.id}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedDriver(null)}
                        className="ml-auto text-green-600 hover:text-green-800"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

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
