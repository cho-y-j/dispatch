import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { getMyDispatches, getAllDispatches, createDispatch } from '../api/dispatch';
import { searchCompanies } from '../api/admin';
import { createRating } from '../api/rating';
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
  Company,
} from '../types';
import { Plus, X, MapPin, Clock, Loader2, Search, Star, AlertCircle, MessageCircle, Phone, FileText, Building2, Truck, User, ChevronDown, ChevronUp } from 'lucide-react';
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
  const [showDetailModal, setShowDetailModal] = useState(false);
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
              onClick={() => handleViewDetail(dispatch)}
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
        <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50 p-4">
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
  onChat,
  onClick,
}: {
  dispatch: Dispatch;
  onRate: () => void;
  onChat: () => void;
  onClick: () => void;
}) {
  const canRate = dispatch.status === DispatchStatus.COMPLETED &&
                  dispatch.match &&
                  !dispatch.rating;
  const canChat = dispatch.match !== null && dispatch.match !== undefined;
  const driverPhone = (dispatch.match as any)?.driverPhone || dispatch.match?.driver?.phone;

  return (
    <div className="bg-white rounded-lg shadow p-4 cursor-pointer hover:shadow-md transition-shadow" onClick={onClick}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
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
              <div>
                <span className="text-gray-500">배정 기사:</span>{' '}
                <span className="font-medium">{(dispatch.match as any).driverName || dispatch.match.driver?.name || '기사'}</span>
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
              className="px-3 py-2 bg-green-100 text-green-800 rounded-lg text-sm font-medium hover:bg-green-200 transition-colors flex items-center gap-1"
            >
              <Phone size={16} />
              전화
            </a>
          )}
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
        </div>
      </div>
    </div>
  );
}

function DispatchDetailModal({
  dispatch,
  onClose,
}: {
  dispatch: Dispatch;
  onClose: () => void;
}) {
  const matchStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      ACCEPTED: '수락됨',
      EN_ROUTE: '이동 중',
      ARRIVED: '도착',
      WORKING: '작업 중',
      COMPLETED: '작업 완료',
      SIGNED: '서명 완료',
      CANCELLED: '취소됨',
    };
    return labels[status] || status;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-gray-900">배차 상세</h2>
            <span className={`px-2 py-1 text-xs font-medium rounded ${getStatusStyle(dispatch.status)}`}>
              {DispatchStatusLabels[dispatch.status]}
            </span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* 배차 정보 */}
          <div>
            <h3 className="text-lg font-semibold mb-3 pb-2 border-b flex items-center gap-2">
              <FileText size={18} /> 배차 정보
            </h3>
            <div className="grid grid-cols-2 gap-4">
              {dispatch.codeNumber && (
                <div>
                  <label className="text-sm text-gray-500">코드 번호</label>
                  <p className="font-medium">#{dispatch.codeNumber}</p>
                </div>
              )}
              <div>
                <label className="text-sm text-gray-500">장비 종류</label>
                <p className="font-medium">{EquipmentTypeLabels[dispatch.equipmentType]}</p>
              </div>
              <div className="col-span-2">
                <label className="text-sm text-gray-500">현장 주소</label>
                <p className="font-medium">{dispatch.siteAddress}</p>
                {dispatch.siteDetail && <p className="text-sm text-gray-600">{dispatch.siteDetail}</p>}
              </div>
              <div>
                <label className="text-sm text-gray-500">작업 날짜</label>
                <p className="font-medium">{dayjs(dispatch.workDate).format('YYYY-MM-DD')}</p>
              </div>
              <div>
                <label className="text-sm text-gray-500">작업 시간</label>
                <p className="font-medium">{dispatch.workTime?.slice(0, 5)}</p>
              </div>
              {dispatch.estimatedHours && (
                <div>
                  <label className="text-sm text-gray-500">예상 시간</label>
                  <p className="font-medium">{dispatch.estimatedHours}시간</p>
                </div>
              )}
              {dispatch.price && (
                <div>
                  <label className="text-sm text-gray-500">요금</label>
                  <p className="font-medium text-green-600">{dispatch.price.toLocaleString()}원</p>
                </div>
              )}
              {dispatch.workDescription && (
                <div className="col-span-2">
                  <label className="text-sm text-gray-500">작업 내용</label>
                  <p className="font-medium">{dispatch.workDescription}</p>
                </div>
              )}
            </div>
          </div>

          {/* 요청자 & 발주처 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <User className="text-blue-600" size={18} />
                <h3 className="font-semibold text-blue-900">요청자 정보</h3>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-blue-700">이름</span>
                  <span className="font-medium text-blue-900">{dispatch.staff?.name || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-700">연락처</span>
                  <span className="font-medium text-blue-900">{dispatch.staff?.phone || '-'}</span>
                </div>
              </div>
            </div>

            {(dispatch.contactName || dispatch.companyName) && (
              <div className="bg-purple-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Building2 className="text-purple-600" size={18} />
                  <h3 className="font-semibold text-purple-900">현장/발주처</h3>
                </div>
                <div className="space-y-2 text-sm">
                  {dispatch.companyName && (
                    <div className="flex justify-between">
                      <span className="text-purple-700">발주처</span>
                      <span className="font-medium text-purple-900">{dispatch.companyName}</span>
                    </div>
                  )}
                  {dispatch.contactName && (
                    <div className="flex justify-between">
                      <span className="text-purple-700">담당자</span>
                      <span className="font-medium text-purple-900">{dispatch.contactName}</span>
                    </div>
                  )}
                  {dispatch.contactPhone && (
                    <div className="flex justify-between">
                      <span className="text-purple-700">연락처</span>
                      <a href={`tel:${dispatch.contactPhone}`} className="font-medium text-purple-900 underline">
                        {dispatch.contactPhone}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 매칭 정보 */}
          {dispatch.match && (
            <div>
              <h3 className="text-lg font-semibold mb-3 pb-2 border-b flex items-center gap-2">
                <Truck size={18} /> 배정 기사 정보
              </h3>
              <div className="bg-green-50 rounded-lg p-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-green-700">기사명</span>
                    <p className="font-medium text-green-900">{(dispatch.match as any).driverName || dispatch.match.driver?.name || '-'}</p>
                  </div>
                  <div>
                    <span className="text-green-700">연락처</span>
                    <p className="font-medium text-green-900">
                      {(dispatch.match as any).driverPhone || dispatch.match.driver?.phone ? (
                        <a href={`tel:${(dispatch.match as any).driverPhone || dispatch.match.driver?.phone}`} className="underline">
                          {(dispatch.match as any).driverPhone || dispatch.match.driver?.phone}
                        </a>
                      ) : '-'}
                    </p>
                  </div>
                  <div>
                    <span className="text-green-700">매칭 상태</span>
                    <p className="font-medium text-green-900">{matchStatusLabel(dispatch.match.status)}</p>
                  </div>
                  <div>
                    <span className="text-green-700">매칭 시간</span>
                    <p className="font-medium text-green-900">{dayjs(dispatch.match.matchedAt).format('MM/DD HH:mm')}</p>
                  </div>
                  {dispatch.match.arrivedAt && (
                    <div>
                      <span className="text-green-700">도착 시간</span>
                      <p className="font-medium text-green-900">{dayjs(dispatch.match.arrivedAt).format('MM/DD HH:mm')}</p>
                    </div>
                  )}
                  {dispatch.match.completedAt && (
                    <div>
                      <span className="text-green-700">완료 시간</span>
                      <p className="font-medium text-green-900">{dayjs(dispatch.match.completedAt).format('MM/DD HH:mm')}</p>
                    </div>
                  )}
                  {(dispatch.match as any).finalPrice && (
                    <div>
                      <span className="text-green-700">최종 금액</span>
                      <p className="font-medium text-green-900">{((dispatch.match as any).finalPrice as number).toLocaleString()}원</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 등록 정보 */}
          <div className="text-sm text-gray-500">
            등록일: {dayjs(dispatch.createdAt).format('YYYY-MM-DD HH:mm')}
          </div>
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
    <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="p-6 border-b flex items-center justify-between">
          <h2 className="text-xl font-semibold">기사 평가</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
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
    equipmentType: EquipmentType.HIGH_LIFT_TRUCK,
    priceNegotiable: true,
  });
  const { openAddressSearch } = useKakaoAddress();

  // Admin: 발주처 선택
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companySearch, setCompanySearch] = useState('');
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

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
    <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b flex items-center justify-between">
          <h2 className="text-xl font-semibold">배차 등록</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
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
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
                  className="w-full pl-10 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
                      className="w-full text-left px-4 py-2 hover:bg-gray-50 text-sm"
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
              {Object.values(EquipmentType).map((type) => (
                <option key={type} value={type}>
                  {EquipmentTypeLabels[type]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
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
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                최소 작업 높이 (m)
              </label>
              <input
                type="number"
                value={formData.minHeight || ''}
                onChange={(e) =>
                  setFormData({ ...formData, minHeight: Number(e.target.value) || undefined })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="미터"
                min="1"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              요금
            </label>
            <div className="flex gap-4">
              <input
                type="number"
                value={formData.price || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    price: Number(e.target.value) || undefined,
                    priceNegotiable: !e.target.value,
                  })
                }
                className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="금액 (원)"
                min="0"
              />
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.priceNegotiable}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      priceNegotiable: e.target.checked,
                      price: e.target.checked ? undefined : formData.price,
                    })
                  }
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <span className="text-sm text-gray-600">협의</span>
              </label>
            </div>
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
