import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { getMyDispatches, getAllDispatches, createDispatch, searchDrivers } from '../api/dispatch';
import { createRating, updateRating, deleteRating, RatingRequest } from '../api/rating';
import { lookupPrice, PriceLookupParams } from '../api/price';
import {
  Dispatch,
  CreateDispatchRequest,
  UserRole,
  DispatchStatus,
  DispatchStatusLabels,
  EquipmentType,
  EquipmentTypeLabels,
  SenderType,
  DurationType,
  DriverSearchResult,
} from '../types';
import { Plus, X, MapPin, Clock, Loader2, Search, Star, AlertCircle, MessageCircle, Trash2 } from 'lucide-react';
import dayjs from 'dayjs';
import { useKakaoAddress, AddressResult } from '../hooks/useKakaoAddress';
import ChatPanel from '../components/ChatPanel';

export default function DispatchesPage() {
  const { user } = useAuthStore();
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [showChatModal, setShowChatModal] = useState(false);
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);
  const [chatDispatch, setChatDispatch] = useState<Dispatch | null>(null);
  const [filter, setFilter] = useState<DispatchStatus | 'ALL'>('ALL');

  const isAdmin = user?.role === UserRole.ADMIN;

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

  const filteredDispatches =
    filter === 'ALL'
      ? dispatches
      : dispatches.filter((d) => d.status === filter);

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

  const handleSubmitRating = async (rating: number, comment?: string, isEdit?: boolean) => {
    if (!selectedDispatch) return;

    try {
      const response = isEdit
        ? await updateRating(selectedDispatch.id, { rating, comment })
        : await createRating(selectedDispatch.id, { rating, comment });
      if (response.success) {
        setShowRatingModal(false);
        setSelectedDispatch(null);
        fetchDispatches();
        alert(isEdit ? '평가가 수정되었습니다.' : '평가가 등록되었습니다.');
      }
    } catch (error: any) {
      console.error('Failed to submit rating:', error);
      if (error.response?.status === 409) {
        alert('이미 평가한 배차입니다.');
      } else {
        alert('평가 등록에 실패했습니다.');
      }
    }
  };

  const handleDeleteRating = async () => {
    if (!selectedDispatch) return;

    if (!window.confirm('평가를 삭제하시겠습니까?')) return;

    try {
      const response = await deleteRating(selectedDispatch.id);
      if (response.success) {
        setShowRatingModal(false);
        setSelectedDispatch(null);
        fetchDispatches();
        alert('평가가 삭제되었습니다.');
      }
    } catch (error) {
      console.error('Failed to delete rating:', error);
      alert('평가 삭제에 실패했습니다.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">배차 관리</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus size={20} />
          배차 등록
        </button>
      </div>

      {/* Filter */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        <FilterButton
          active={filter === 'ALL'}
          onClick={() => setFilter('ALL')}
          label="전체"
          count={dispatches.length}
        />
        {Object.values(DispatchStatus).map((status) => (
          <FilterButton
            key={status}
            active={filter === status}
            onClick={() => setFilter(status)}
            label={DispatchStatusLabels[status]}
            count={dispatches.filter((d) => d.status === status).length}
          />
        ))}
      </div>

      {/* Dispatch List */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : filteredDispatches.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          등록된 배차가 없습니다.
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredDispatches.map((dispatch) => (
            <DispatchCard
              key={dispatch.id}
              dispatch={dispatch}
              onRate={() => handleRateDriver(dispatch)}
              onChat={() => handleOpenChat(dispatch)}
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
          existingRating={selectedDispatch.rating}
          onClose={() => {
            setShowRatingModal(false);
            setSelectedDispatch(null);
          }}
          onSubmit={handleSubmitRating}
          onDelete={handleDeleteRating}
        />
      )}

      {/* Chat Modal */}
      {showChatModal && chatDispatch && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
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
      className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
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
  onChat
}: {
  dispatch: Dispatch;
  onRate: () => void;
  onChat: () => void;
}) {
  const isCompleted = dispatch.status === DispatchStatus.COMPLETED && dispatch.match;
  const hasRating = !!dispatch.rating;
  const canRate = isCompleted && !hasRating;
  const canViewRating = isCompleted && hasRating;
  const canChat = dispatch.match !== null && dispatch.match !== undefined && dispatch.status !== 'COMPLETED';

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            {dispatch.isUrgent && (
              <span className="px-2 py-1 bg-red-100 text-red-800 text-xs font-medium rounded flex items-center gap-1">
                <AlertCircle size={12} />
                긴급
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
          </div>

          <div className="flex items-start gap-2 text-gray-700 mb-2">
            <MapPin size={16} className="mt-0.5 flex-shrink-0" />
            <span>{dispatch.siteAddress}</span>
          </div>

          <div className="flex items-center gap-4 text-sm text-gray-500">
            <div className="flex items-center gap-1">
              <Clock size={14} />
              {dayjs(dispatch.workDate).format('MM/DD')} {dispatch.workTime.slice(0, 5)}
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
              <div>
                <span className="text-gray-500">배정 기사:</span>{' '}
                <span className="font-medium">{(dispatch.match as any).driverName || dispatch.match.driver?.user?.name || '기사'}</span>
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

        <div className="flex flex-col gap-2 ml-4">
          {canChat && (
            <button
              onClick={onChat}
              className="px-3 py-2 bg-blue-100 text-blue-800 rounded-lg text-sm font-medium hover:bg-blue-200 transition-colors flex items-center gap-1"
            >
              <MessageCircle size={16} />
              채팅
            </button>
          )}
          {canRate && (
            <button
              onClick={onRate}
              className="px-3 py-2 bg-yellow-100 text-yellow-800 rounded-lg text-sm font-medium hover:bg-yellow-200 transition-colors flex items-center gap-1"
            >
              <Star size={16} />
              평가하기
            </button>
          )}
          {canViewRating && (
            <button
              onClick={onRate}
              className="px-3 py-2 bg-green-100 text-green-700 rounded-lg text-sm font-medium hover:bg-green-200 transition-colors flex items-center gap-1"
            >
              <Star size={16} fill="currentColor" />
              평가완료
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function RatingModal({
  dispatch,
  existingRating,
  onClose,
  onSubmit,
  onDelete,
}: {
  dispatch: Dispatch;
  existingRating?: { rating: number; comment?: string } | null;
  onClose: () => void;
  onSubmit: (rating: number, comment?: string, isEdit?: boolean) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const isEdit = !!existingRating;
  const [rating, setRating] = useState(existingRating?.rating || 5);
  const [comment, setComment] = useState(existingRating?.comment || '');
  const [loading, setLoading] = useState(false);
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await onSubmit(rating, comment || undefined, isEdit);
    setLoading(false);
  };

  const handleDelete = async () => {
    setLoading(true);
    await onDelete();
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="p-6 border-b flex items-center justify-between">
          <h2 className="text-xl font-semibold">{isEdit ? '평가 수정' : '기사 평가'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="text-center">
            <p className="text-sm text-gray-600 mb-2">
              기사: <span className="font-medium text-gray-900">{(dispatch.match as any)?.driverName || dispatch.match?.driver?.user?.name || '기사'}</span>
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
                  className="p-1 transition-transform hover:scale-110"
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
            {isEdit && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={loading}
                className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Trash2 size={16} />
                삭제
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg text-gray-700 hover:bg-gray-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  {isEdit ? '수정 중...' : '등록 중...'}
                </>
              ) : (
                <>
                  <Star size={16} />
                  {isEdit ? '평가 수정' : '평가 등록'}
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

  // 지정 기사 검색 관련 상태
  const [driverSearchKeyword, setDriverSearchKeyword] = useState('');
  const [driverSearchResults, setDriverSearchResults] = useState<DriverSearchResult[]>([]);
  const [selectedDriver, setSelectedDriver] = useState<DriverSearchResult | null>(null);
  const [driversLoading, setDriversLoading] = useState(false);
  const [showDriverResults, setShowDriverResults] = useState(false);

  // 장비 타입 변경 시 하위 옵션 초기화
  useEffect(() => {
    setSelectedMeter(null);
    setSelectedTonnage(null);
    setSelectedHours(null);
    setFormData(prev => ({ ...prev, price: undefined }));
  }, [formData.equipmentType]);

  // 기사 검색 (debounce)
  useEffect(() => {
    if (!driverSearchKeyword.trim()) {
      setDriverSearchResults([]);
      setShowDriverResults(false);
      return;
    }

    const timer = setTimeout(async () => {
      setDriversLoading(true);
      try {
        const response = await searchDrivers(driverSearchKeyword);
        if (response.success && response.data) {
          setDriverSearchResults(response.data);
          setShowDriverResults(true);
        }
      } catch (error) {
        console.error('Failed to search drivers:', error);
      } finally {
        setDriversLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [driverSearchKeyword]);

  // 단가 조회 및 자동 입력
  const fetchPrice = useCallback(async () => {
    // 고소작업대: 미터 선택 시 (일수는 항상 1로 고정)
    if (formData.equipmentType === EquipmentType.AERIAL_PLATFORM && selectedMeter) {
      setPriceLoading(true);
      try {
        const params: PriceLookupParams = {
          equipmentType: EquipmentType.AERIAL_PLATFORM,
          meter: selectedMeter,
          durationType: DurationType.DAY,
          durationValue: 1, // 항상 1일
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
    // 고소작업차: 톤수 + 시간 모두 선택 시
    else if (formData.equipmentType === EquipmentType.HIGH_LIFT_TRUCK && selectedTonnage && selectedHours) {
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

  // 하위 옵션 변경 시 단가 조회
  useEffect(() => {
    fetchPrice();
  }, [fetchPrice]);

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
    await onSubmit(formData);
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b flex items-center justify-between">
          <h2 className="text-xl font-semibold">배차 등록</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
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
                  className="w-full pl-10 pr-3 py-2 border rounded-lg bg-gray-50 cursor-pointer focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="주소를 검색하세요"
                  onClick={handleAddressSearch}
                  required
                />
              </div>
              <button
                type="button"
                onClick={handleAddressSearch}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center gap-2"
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
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="시간"
                min="1"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              요금 {priceLoading && <span className="text-blue-500 text-xs ml-2">조회 중...</span>}
            </label>
            <div className="relative">
              <input
                type="number"
                value={formData.price || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    price: Number(e.target.value) || undefined,
                  })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="금액 (원)"
                min="0"
              />
              {formData.price && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                  {Number(formData.price).toLocaleString()}원
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              하위 옵션 선택 시 기본 단가가 자동 입력됩니다. 직접 수정 가능합니다.
            </p>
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
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="010-1234-5678"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              작업 내용
            </label>
            <textarea
              value={formData.workDescription || ''}
              onChange={(e) => setFormData({ ...formData, workDescription: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              rows={3}
              placeholder="작업 내용을 입력해주세요"
            />
          </div>

          {/* 기사 필터 조건 */}
          <div className="border-t pt-4">
            <p className="text-sm font-medium text-gray-700 mb-3">기사 조건 (선택)</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  최소 평점
                </label>
                <select
                  value={formData.minDriverRating || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      minDriverRating: Number(e.target.value) || undefined,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="">제한 없음</option>
                  <option value="3">3점 이상</option>
                  <option value="4">4점 이상</option>
                  <option value="5">5점 (최고)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  최소 차량 연식
                </label>
                <select
                  value={formData.minVehicleYear || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      minVehicleYear: Number(e.target.value) || undefined,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="">제한 없음</option>
                  <option value="2020">2020년식 이상</option>
                  <option value="2021">2021년식 이상</option>
                  <option value="2022">2022년식 이상</option>
                  <option value="2023">2023년식 이상</option>
                  <option value="2024">2024년식 이상</option>
                  <option value="2025">2025년식 이상</option>
                </select>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              조건을 설정하면 해당 조건을 충족하지 않는 기사에게는 배차가 노출되지 않습니다.
            </p>
          </div>

          {/* 지정 기사 선택 */}
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Star size={16} className="text-orange-500" />
              지정 배차 (선택)
            </h4>
            <div className="relative">
              <label className="block text-sm text-gray-600 mb-1">
                기사 검색 (사업자명, 이름, 이메일, 전화번호)
              </label>
              {selectedDriver ? (
                <div className="flex items-center justify-between p-3 bg-white border border-orange-300 rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{selectedDriver.name}</span>
                      {selectedDriver.businessName && (
                        <span className="text-sm text-gray-500">({selectedDriver.businessName})</span>
                      )}
                    </div>
                    <div className="text-sm text-gray-500 flex items-center gap-3 mt-1">
                      {selectedDriver.email && <span>{selectedDriver.email}</span>}
                      {selectedDriver.maskedPhone && <span>{selectedDriver.maskedPhone}</span>}
                    </div>
                    <div className="text-xs text-orange-600 mt-1">
                      평점: {selectedDriver.averageRating?.toFixed(1) || '0.0'} ({selectedDriver.totalRatings || 0}건)
                      {selectedDriver.workCountWithCompany ? ` · 함께 작업: ${selectedDriver.workCountWithCompany}회` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDriver(null);
                      setFormData({ ...formData, preferredDriverId: undefined });
                      setDriverSearchKeyword('');
                    }}
                    className="p-1 hover:bg-orange-100 rounded"
                  >
                    <X size={18} className="text-gray-500" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={driverSearchKeyword}
                      onChange={(e) => setDriverSearchKeyword(e.target.value)}
                      placeholder="기사 이름, 사업자명, 이메일 또는 전화번호 검색..."
                      className="w-full pl-9 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                    />
                    {driversLoading && (
                      <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 animate-spin" />
                    )}
                  </div>
                  {showDriverResults && driverSearchResults.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {driverSearchResults.map((driver) => (
                        <button
                          key={driver.id}
                          type="button"
                          onClick={() => {
                            setSelectedDriver(driver);
                            setFormData({ ...formData, preferredDriverId: driver.id });
                            setShowDriverResults(false);
                            setDriverSearchKeyword('');
                          }}
                          className="w-full p-3 text-left hover:bg-orange-50 border-b last:border-b-0"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{driver.name}</span>
                            {driver.businessName && (
                              <span className="text-sm text-gray-500">({driver.businessName})</span>
                            )}
                          </div>
                          <div className="text-sm text-gray-500 flex items-center gap-3 mt-1">
                            {driver.email && <span>{driver.email}</span>}
                            {driver.maskedPhone && <span>{driver.maskedPhone}</span>}
                          </div>
                          <div className="text-xs text-orange-600 mt-1">
                            평점: {driver.averageRating?.toFixed(1) || '0.0'} ({driver.totalRatings || 0}건)
                            {driver.workCountWithCompany ? ` · 함께 작업: ${driver.workCountWithCompany}회` : ''}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  {showDriverResults && driverSearchResults.length === 0 && driverSearchKeyword && !driversLoading && (
                    <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg p-4 text-center text-gray-500">
                      검색 결과가 없습니다
                    </div>
                  )}
                </>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              지정 기사를 선택하면 해당 기사에게 먼저 배차 요청이 전달됩니다.
              30분 내 응답이 없거나 거절하면 자동으로 모든 기사에게 공개됩니다.
            </p>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg text-gray-700 hover:bg-gray-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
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
