import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Clock, Phone, MessageCircle, Camera, X, ChevronRight, Building2, User } from 'lucide-react';
import {
  getDriverHistory, departForSite, arriveAtSite, startWork, completeWork,
  signByDriver, uploadWorkPhoto, deleteWorkPhoto, updateWorkDetails, retrieveEquipment,
} from '../../api/driver';
import { Dispatch, MatchStatus, SenderType } from '../../types';
import SignaturePad from '../../components/driver/SignaturePad';
import ChatPanel from '../../components/ChatPanel';

const MATCH_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  ACCEPTED: { label: '수락됨', color: 'bg-yellow-100 text-yellow-700' },
  EN_ROUTE: { label: '이동 중', color: 'bg-blue-100 text-blue-700' },
  ARRIVED: { label: '도착', color: 'bg-purple-100 text-purple-700' },
  WORKING: { label: '작업 중', color: 'bg-orange-100 text-orange-700' },
  COMPLETED: { label: '작업 완료', color: 'bg-green-100 text-green-700' },
  SIGNED: { label: '서명 완료', color: 'bg-gray-100 text-gray-700' },
  CANCELLED: { label: '취소', color: 'bg-red-100 text-red-700' },
};

const EQUIPMENT_LABELS: Record<string, string> = {
  AERIAL_PLATFORM: '고소작업대', HIGH_LIFT_TRUCK: '고소작업차', SCISSOR_LIFT: '시저리프트',
  BOOM_LIFT: '붐리프트', LADDER_TRUCK: '사다리차', CRANE: '크레인', FORKLIFT: '지게차', OTHER: '기타',
};

// 장비별 플로우 정의
const HIGH_LIFT_TRUCK_STEPS = [
  { status: 'ACCEPTED', label: '수락' },
  { status: 'EN_ROUTE', label: '이동' },
  { status: 'WORKING', label: '도착 및\n작업시작' },  // ARRIVED+WORKING 합침
  { status: 'COMPLETED', label: '완료' },
];

const AERIAL_PLATFORM_STEPS = [
  { status: 'ACCEPTED', label: '수락' },
  { status: 'EN_ROUTE', label: '출발' },
  { status: 'COMPLETED', label: '하차' },
  { status: 'SIGNED', label: '회수' },
];

const DEFAULT_STEPS = [
  { status: 'ACCEPTED', label: '수락' },
  { status: 'EN_ROUTE', label: '이동' },
  { status: 'ARRIVED', label: '도착' },
  { status: 'WORKING', label: '작업' },
  { status: 'COMPLETED', label: '완료' },
];

function getStepsForEquipment(equipmentType?: string) {
  switch (equipmentType) {
    case 'HIGH_LIFT_TRUCK': return HIGH_LIFT_TRUCK_STEPS;
    case 'AERIAL_PLATFORM': return AERIAL_PLATFORM_STEPS;
    default: return DEFAULT_STEPS;
  }
}

const formatPhone = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11) return `${digits.slice(0,3)}-${digits.slice(3,7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `${digits.slice(0,3)}-${digits.slice(3,6)}-${digits.slice(6)}`;
  return phone;
};

export default function DriverMyDispatchesPage() {
  const navigate = useNavigate();
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'active' | 'completed'>('active');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [signatureModal, setSignatureModal] = useState<Dispatch | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [chatDispatchId, setChatDispatchId] = useState<number | null>(null);

  const fetchDispatches = useCallback(async () => {
    setLoading(true);
    try {
      const response = await getDriverHistory();
      if (response.success && response.data) {
        setDispatches(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDispatches(); }, [fetchDispatches]);

  const activeDispatches = dispatches.filter(d => {
    const ms = d.match?.status;
    return ms && !['SIGNED', 'CANCELLED'].includes(ms);
  });

  const completedDispatches = dispatches.filter(d => {
    const ms = d.match?.status;
    return ms === 'SIGNED' || ms === 'CANCELLED' || d.status === 'COMPLETED' || d.status === 'CANCELLED';
  });

  const currentList = tab === 'active' ? activeDispatches : completedDispatches;

  const handleAction = async (dispatchId: number, action: string) => {
    const confirmMsg: Record<string, string> = {
      depart: '출발하시겠습니까?',
      arrive: '도착 확인하시겠습니까?',
      'start-work': '작업을 시작하시겠습니까?',
      complete: '작업을 완료하시겠습니까?',
      arriveAndStartWork: '도착 및 작업을 시작하시겠습니까?',
      arriveAndComplete: '하차 처리하시겠습니까?',
      retrieve: '장비를 회수하시겠습니까?',
    };
    if (!confirm(confirmMsg[action] || '진행하시겠습니까?')) return;

    setActionLoading(dispatchId);
    try {
      if (action === 'arriveAndStartWork') {
        const arriveRes = await arriveAtSite(dispatchId);
        if (!arriveRes.success) {
          alert(arriveRes.message || '도착 처리에 실패했습니다.');
          return;
        }
        const workRes = await startWork(dispatchId);
        if (workRes.success) {
          fetchDispatches();
        } else {
          alert(workRes.message || '작업시작 처리에 실패했습니다.');
        }
        return;
      }

      if (action === 'arriveAndComplete') {
        const arriveRes = await arriveAtSite(dispatchId);
        if (!arriveRes.success) {
          alert(arriveRes.message || '하차 처리에 실패했습니다.');
          return;
        }
        const completeRes = await completeWork(dispatchId);
        if (completeRes.success) {
          fetchDispatches();
        } else {
          alert(completeRes.message || '하차 완료 처리에 실패했습니다.');
        }
        return;
      }

      const actions: Record<string, (id: number) => Promise<any>> = {
        depart: departForSite,
        arrive: arriveAtSite,
        'start-work': startWork,
        complete: completeWork,
        retrieve: retrieveEquipment,
      };
      const fn = actions[action];
      if (fn) {
        const res = await fn(dispatchId);
        if (res.success) {
          fetchDispatches();
        } else {
          alert(res.message || '처리에 실패했습니다.');
        }
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || '처리에 실패했습니다.');
    } finally {
      setActionLoading(null);
    }
  };

  const getNextAction = (matchStatus?: string, equipmentType?: string, companyConfirmed?: boolean): { label: string; action: string } | null => {
    if (equipmentType === 'HIGH_LIFT_TRUCK') {
      switch (matchStatus) {
        case 'ACCEPTED': return { label: '이동', action: 'depart' };
        case 'EN_ROUTE': return { label: '도착 및 작업시작', action: 'arriveAndStartWork' };
        case 'WORKING': return { label: '완료', action: 'complete' };
        default: return null;
      }
    }
    if (equipmentType === 'AERIAL_PLATFORM') {
      switch (matchStatus) {
        case 'ACCEPTED': return { label: '출발', action: 'depart' };
        case 'EN_ROUTE': return { label: '하차', action: 'arriveAndComplete' };
        case 'ARRIVED': return { label: '하차 완료', action: 'complete' }; // fallback
        case 'COMPLETED': return companyConfirmed ? { label: '회수', action: 'retrieve' } : null;
        default: return null;
      }
    }
    switch (matchStatus) {
      case 'ACCEPTED': return { label: '출발', action: 'depart' };
      case 'EN_ROUTE': return { label: '도착 확인', action: 'arrive' };
      case 'ARRIVED': return { label: '작업 시작', action: 'start-work' };
      case 'WORKING': return { label: '작업 완료', action: 'complete' };
      default: return null;
    }
  };

  const handlePhotoUpload = async (dispatchId: number, file: File) => {
    setPhotoUploading(true);
    try {
      const res = await uploadWorkPhoto(dispatchId, file);
      if (res.success) fetchDispatches();
      else alert(res.message || '업로드 실패');
    } catch { alert('사진 업로드에 실패했습니다.'); }
    finally { setPhotoUploading(false); }
  };

  const handlePhotoDelete = async (dispatchId: number, url: string) => {
    if (!confirm('사진을 삭제하시겠습니까?')) return;
    try {
      await deleteWorkPhoto(dispatchId, url);
      fetchDispatches();
    } catch { alert('삭제 실패'); }
  };

  const handleDriverSign = async (base64: string) => {
    if (!signatureModal) return;
    try {
      const res = await signByDriver(signatureModal.id, { signature: base64 });
      if (res.success) {
        alert('서명이 완료되었습니다.');
        setSignatureModal(null);
        fetchDispatches();
      } else {
        alert(res.message || '서명 실패');
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || '서명에 실패했습니다.');
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()}(${['일','월','화','수','목','금','토'][d.getDay()]})`;
  };

  const getStepIndex = (status?: string, equipmentType?: string) => {
    const steps = getStepsForEquipment(equipmentType);
    if (equipmentType === 'HIGH_LIFT_TRUCK' && status === 'ARRIVED') {
      return steps.findIndex(s => s.status === 'WORKING');
    }
    if (equipmentType === 'AERIAL_PLATFORM') {
      // ARRIVED는 하차 중간 상태 → COMPLETED(하차) 스텝에 매핑
      if (status === 'ARRIVED' || status === 'WORKING') {
        return steps.findIndex(s => s.status === 'COMPLETED');
      }
    }
    return steps.findIndex(s => s.status === status);
  };

  return (
    <div>
      <h1 className="text-xl font-bold text-gray-900 mb-4">내 배차</h1>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-4">
        {[
          { key: 'active' as const, label: '진행중', count: activeDispatches.length },
          { key: 'completed' as const, label: '완료', count: completedDispatches.length },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : currentList.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p>{tab === 'active' ? '진행 중인 배차가 없습니다' : '완료된 배차가 없습니다'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {currentList.map(dispatch => {
            const ms = dispatch.match?.status;
            const statusInfo = MATCH_STATUS_LABELS[ms || ''] || { label: ms || '', color: 'bg-gray-100 text-gray-600' };
            const nextAction = getNextAction(ms, dispatch.equipmentType, dispatch.match?.companyConfirmed);
            const isExpanded = expandedId === dispatch.id;
            const steps = getStepsForEquipment(dispatch.equipmentType);
            const stepIdx = getStepIndex(ms, dispatch.equipmentType);

            return (
              <div key={dispatch.id} className="bg-white rounded-lg shadow-sm border border-gray-200">
                {/* Card Header - 항상 보이는 부분 (설치 협력사 대시보드 UI와 동일) */}
                <div className="p-4 cursor-pointer" onClick={() => setExpandedId(isExpanded ? null : dispatch.id)}>
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      {/* 상태 + 장비 배지 */}
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusInfo.color}`}>{statusInfo.label}</span>
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                          {EQUIPMENT_LABELS[dispatch.equipmentType] || dispatch.equipmentType}
                        </span>
                        {dispatch.codeNumber && (
                          <span className="text-xs text-gray-400">#{dispatch.codeNumber}</span>
                        )}
                      </div>

                      {/* 주소 */}
                      <div className="flex items-start gap-1.5 text-sm text-gray-700 mb-1.5">
                        <MapPin size={15} className="mt-0.5 shrink-0 text-gray-400" />
                        <span>{dispatch.siteAddress}</span>
                      </div>

                      {/* 설치 협력사 정보 */}
                      <div className="flex items-center gap-2 mb-1.5 text-sm text-gray-700 flex-wrap min-w-0">
                        {dispatch.companyName && (
                          <span className="inline-flex items-center gap-1 min-w-0 max-w-[45%]">
                            <Building2 size={14} className="text-gray-500 flex-shrink-0" />
                            <span className="truncate">{dispatch.companyName}</span>
                          </span>
                        )}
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

                      {/* 시간 */}
                      <div className="flex items-center gap-1.5 text-sm text-gray-500">
                        <Clock size={15} className="shrink-0 text-gray-400" />
                        <span>{formatDate(dispatch.workDate)} {dispatch.workTime}</span>
                        {dispatch.estimatedHours != null && (
                          <span className="text-gray-400">({dispatch.estimatedHours}시간)</span>
                        )}
                      </div>

                      {/* 작업내용 */}
                      {dispatch.workDescription && (
                        <div className="text-xs text-gray-500 mt-1 truncate">
                          {dispatch.workDescription}
                        </div>
                      )}

                      {/* 등록일시 */}
                      {dispatch.createdAt && (
                        <div className="text-[11px] text-gray-400 mt-1">
                          등록 {new Date(dispatch.createdAt).getMonth() + 1}/{new Date(dispatch.createdAt).getDate()} {new Date(dispatch.createdAt).getHours().toString().padStart(2,'0')}:{new Date(dispatch.createdAt).getMinutes().toString().padStart(2,'0')}
                        </div>
                      )}
                    </div>

                    {/* 오른쪽: 전화/채팅/지도 버튼 */}
                    <div className="flex flex-col gap-2 ml-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {dispatch.latitude && dispatch.longitude && (
                        <button
                          onClick={() => navigate(`/dispatch-map?lat=${dispatch.latitude}&lng=${dispatch.longitude}&id=${dispatch.id}`)}
                          className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 flex items-center gap-1 min-h-[36px] justify-center"
                        >
                          <MapPin size={14} />
                          지도
                        </button>
                      )}
                      {dispatch.contactPhone && (
                        <a
                          href={`tel:${dispatch.contactPhone}`}
                          className="px-3 py-2 bg-green-100 text-green-800 rounded-lg text-xs font-medium hover:bg-green-200 flex items-center gap-1 min-h-[36px] justify-center"
                        >
                          <Phone size={14} />
                          전화
                        </a>
                      )}
                      {dispatch.match && (
                        <button
                          onClick={() => setChatDispatchId(dispatch.id)}
                          className="px-3 py-2 bg-blue-100 text-blue-800 rounded-lg text-xs font-medium hover:bg-blue-200 flex items-center gap-1 min-h-[36px] justify-center"
                        >
                          <MessageCircle size={14} />
                          채팅
                        </button>
                      )}
                      <ChevronRight size={16} className={`text-gray-400 transition-transform mx-auto ${isExpanded ? 'rotate-90' : ''}`} />
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-4">
                    {/* Status Stepper */}
                    {tab === 'active' && (
                      <div className="flex items-center justify-between">
                        {steps.map((step, i) => (
                          <div key={step.status} className="flex items-center">
                            <div className="flex flex-col items-center">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                                i <= stepIdx ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-500'
                              }`}>{i + 1}</div>
                              <span className={`text-[10px] mt-1 text-center leading-tight whitespace-pre-line ${
                                i <= stepIdx ? 'text-blue-600 font-medium' : 'text-gray-400'
                              }`}>{step.label}</span>
                            </div>
                            {i < steps.length - 1 && (
                              <div className={`w-6 sm:w-10 h-0.5 mb-4 ${i < stepIdx ? 'bg-blue-600' : 'bg-gray-200'}`} />
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Work Photos */}
                    {ms && ['ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'WORKING', 'COMPLETED'].includes(ms) && (
                      <div>
                        <p className="text-xs text-gray-500 mb-2">작업 사진 (선택)</p>
                        <div className="flex flex-wrap gap-2">
                          {(dispatch.match as any)?.workPhotos?.map((url: string, i: number) => (
                            <div key={i} className="relative w-20 h-20">
                              <img src={url} alt="" className="w-full h-full object-cover rounded-lg" />
                              <button onClick={() => handlePhotoDelete(dispatch.id, url)}
                                className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center">
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                          <label className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-blue-400">
                            <Camera size={20} className="text-gray-400" />
                            <span className="text-[10px] text-gray-400 mt-0.5">추가</span>
                            <input type="file" accept="image/*" className="hidden"
                              onChange={(e) => e.target.files?.[0] && handlePhotoUpload(dispatch.id, e.target.files[0])} />
                          </label>
                        </div>
                        {photoUploading && <p className="text-xs text-blue-500 mt-1">업로드 중...</p>}
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex gap-2">
                      {nextAction && (
                        <button
                          onClick={() => handleAction(dispatch.id, nextAction.action)}
                          disabled={actionLoading === dispatch.id}
                          className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                        >
                          {actionLoading === dispatch.id ? '처리 중...' : nextAction.label}
                        </button>
                      )}
                      {ms === 'COMPLETED' && !dispatch.match?.companyConfirmed && (
                        <div className="flex-1 py-2.5 bg-orange-50 border border-orange-200 text-orange-700 rounded-lg text-sm font-medium text-center">
                          설치 협력사 서명 대기 중
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Signature Modal */}
      {signatureModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">장비 공급사 서명</h3>
              <button onClick={() => setSignatureModal(null)} className="p-1 text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            <SignaturePad onSave={handleDriverSign} />
          </div>
        </div>
      )}

      {/* Chat Panel */}
      {chatDispatchId && (
        <ChatPanel
          dispatchId={chatDispatchId}
          onClose={() => setChatDispatchId(null)}
          currentUserType={SenderType.DRIVER}
        />
      )}
    </div>
  );
}
