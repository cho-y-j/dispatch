import { useState, useEffect, useRef, useCallback } from 'react';
import { Dispatch, DispatchStatusLabels, EquipmentTypeLabels, MatchStatus, DispatchStatus, UserRole } from '../types';
import { X, FileText, Building2, Truck, User, ChevronRight, Search, UserPlus, Camera, Pen, ExternalLink, Trash2, Navigation, RefreshCw, AlertTriangle, Phone, Edit3, Check, Plus } from 'lucide-react';
import { adminDepartForSite, adminArriveAtSite, adminStartWork, adminCompleteWork, adminAssignDriver, adminForceSign, adminCancelDispatch } from '../api/admin';
import { getApprovedDriversForDispatch, getEta, requestEta, EtaResponse, updateCodeNumber } from '../api/dispatch';
import { uploadWorkPhoto, deleteWorkPhoto, signByCompany } from '../api/workReport';
import dayjs from 'dayjs';

interface DriverOption {
  id: number;
  name: string;
  phone?: string;
  averageRating?: number;
  equipmentTypes?: string[];
}

function getStatusStyle(status: string) {
  switch (status) {
    case 'OPEN':
      return 'bg-green-100 text-green-800';
    case 'MATCHED':
      return 'bg-blue-100 text-blue-800';
    case 'DEPARTED':
      return 'bg-purple-100 text-purple-800';
    case 'IN_PROGRESS':
      return 'bg-orange-100 text-orange-800';
    case 'COMPLETED':
      return 'bg-gray-100 text-gray-800';
    case 'CANCELLED':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

// ========== 서명 패드 컴포넌트 ==========
function SignaturePad({ onSign, onSkip }: { onSign: (dataUrl: string) => void; onSkip?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    // CSS 크기와 캔버스 내부 크기 비율 보정 (모바일 대응)
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDrawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    setHasDrawn(true);
  };

  const endDraw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDrawing(false);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const submit = () => {
    if (!hasDrawn || !canvasRef.current) return;
    onSign(canvasRef.current.toDataURL('image/png'));
  };

  return (
    <div className="space-y-2">
      <div className="border-2 border-dashed border-gray-300 rounded-lg overflow-hidden bg-white">
        <canvas
          ref={canvasRef}
          width={400}
          height={160}
          className="w-full touch-none cursor-crosshair"
          style={{ height: '160px' }}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={endDraw}
        />
      </div>
      <div className="flex gap-2">
        <button
          onClick={clear}
          className="flex-1 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          지우기
        </button>
        {onSkip && (
          <button
            onClick={onSkip}
            className="flex-1 py-2 text-sm border border-orange-300 bg-orange-50 text-orange-600 rounded-lg hover:bg-orange-100"
          >
            서명 생략
          </button>
        )}
        <button
          onClick={submit}
          disabled={!hasDrawn}
          className="flex-1 py-2 text-sm text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-40 font-medium"
        >
          서명 완료
        </button>
      </div>
    </div>
  );
}

// ========== 메인 컴포넌트 ==========
export default function DispatchDetailModal({
  dispatch,
  onClose,
  onCancel,
  isAdmin = false,
  userRole,
  onStatusChange,
}: {
  dispatch: Dispatch;
  onClose: () => void;
  onCancel?: () => void;
  isAdmin?: boolean;
  userRole?: string;
  onStatusChange?: () => void;
}) {
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showDriverSearch, setShowDriverSearch] = useState(false);
  const [driverSearch, setDriverSearch] = useState('');
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [driversLoading, setDriversLoading] = useState(false);
  const [assignLoading, setAssignLoading] = useState(false);

  // 사진 업로드
  const [photos, setPhotos] = useState<string[]>(dispatch.match?.workPhotos || []);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 서명
  const [showSignPad, setShowSignPad] = useState(false);
  const [signerName, setSignerName] = useState(dispatch.contactName || '');
  const [signLoading, setSignLoading] = useState(false);
  const [signFinalPrice, setSignFinalPrice] = useState<string>(dispatch.match?.finalPrice?.toString() || dispatch.price?.toString() || '');
  const [signWorkNotes, setSignWorkNotes] = useState<string>(dispatch.match?.workNotes || '');
  const [signActualStart, setSignActualStart] = useState<string>(dispatch.match?.workStartedAt ? dayjs(dispatch.match.workStartedAt).format('HH:mm') : dispatch.workTime?.slice(0, 5) || '');
  const [signActualEnd, setSignActualEnd] = useState<string>(dispatch.match?.completedAt ? dayjs(dispatch.match.completedAt).format('HH:mm') : '');

  // 공사 관리 번호 수정
  const [editingCode, setEditingCode] = useState(false);
  const [editCodePrefix, setEditCodePrefix] = useState(() => (dispatch.codeNumber || '').slice(0, 2));
  const [editCodeSuffix, setEditCodeSuffix] = useState(() => (dispatch.codeNumber || '').slice(2));
  const [codeLoading, setCodeLoading] = useState(false);
  const editCodeSuffixRef = useRef<HTMLInputElement>(null);

  const handleSaveCodeNumber = async () => {
    const code = editCodePrefix + editCodeSuffix;
    if (code && (editCodePrefix.length < 2 || editCodeSuffix.length < 7)) {
      alert('영문 2자리 + 숫자 7자리를 입력해주세요.');
      return;
    }
    setCodeLoading(true);
    try {
      const res = await updateCodeNumber(dispatch.id, code);
      if (res.success) {
        setEditingCode(false);
        onStatusChange?.();
      } else {
        alert(res.message || '수정에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '수정에 실패했습니다.';
      alert(msg);
    } finally {
      setCodeLoading(false);
    }
  };

  // 취소 확인
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  // ETA
  const [eta, setEta] = useState<EtaResponse | null>(null);
  const [etaLoading, setEtaLoading] = useState(false);
  const [etaRequesting, setEtaRequesting] = useState(false);
  const isAdminDispatch = dispatch.staff?.role === UserRole.ADMIN;
  const showEta = dispatch.match?.status === MatchStatus.EN_ROUTE && !isAdminDispatch;

  const fetchEta = useCallback(async (fresh = false) => {
    setEtaLoading(true);
    try {
      if (fresh) {
        setEtaRequesting(true);
        await requestEta(dispatch.id);
        setEtaRequesting(false);
        await new Promise(r => setTimeout(r, 5000));
      }
      const res = await getEta(dispatch.id);
      if (res.success && res.data) setEta(res.data);
    } catch { /* ignore */ }
    setEtaLoading(false);
    setEtaRequesting(false);
  }, [dispatch.id]);

  useEffect(() => {
    if (showEta) fetchEta();
  }, [showEta, fetchEta]);

  const getTimeSinceUpdate = (updatedAt: string | null) => {
    if (!updatedAt) return '';
    const diff = Math.floor((Date.now() - new Date(updatedAt).getTime()) / 1000);
    if (diff < 60) return '방금 갱신됨';
    if (diff < 3600) return `${Math.floor(diff / 60)}분 전 갱신`;
    return `${Math.floor(diff / 3600)}시간 전 갱신`;
  };

  // 장비 공급사 목록 로드
  useEffect(() => {
    if (showDriverSearch && drivers.length === 0) {
      setDriversLoading(true);
      getApprovedDriversForDispatch()
        .then(res => {
          if (res.success && res.data) {
            setDrivers(res.data);
          }
        })
        .catch(() => {})
        .finally(() => setDriversLoading(false));
    }
  }, [showDriverSearch, drivers.length]);

  const filteredDrivers = drivers.filter(d => {
    if (!driverSearch) return true;
    const q = driverSearch.toLowerCase();
    return d.name?.toLowerCase().includes(q) || d.phone?.includes(q) || String(d.id).includes(q);
  });

  const handleAssignDriver = async (driverId: number) => {
    if (!confirm('이 장비 공급사를 배정하시겠습니까?')) return;
    setAssignLoading(true);
    try {
      const res = await adminAssignDriver(dispatch.id, driverId);
      if (res.success) {
        onStatusChange?.();
      } else {
        alert(res.message || '장비 공급사 배정에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '장비 공급사 배정에 실패했습니다.';
      alert(msg);
    } finally {
      setAssignLoading(false);
    }
  };

  const handleAdminStatusChange = async (action: string) => {
    const labels: Record<string, string> = {
      depart: '출발 처리',
      arrive: '도착 처리',
      'start-work': '작업 시작 처리',
      complete: '작업 완료 처리',
      'force-sign': '전체 서명 완료 처리',
    };
    if (!confirm(`${labels[action]}하시겠습니까?`)) return;

    setActionLoading(action);
    try {
      const apiFns: Record<string, (id: number) => Promise<unknown>> = {
        depart: adminDepartForSite,
        arrive: adminArriveAtSite,
        'start-work': adminStartWork,
        complete: adminCompleteWork,
        'force-sign': adminForceSign,
      };
      await apiFns[action](dispatch.id);
      onStatusChange?.();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '상태 변경에 실패했습니다.';
      alert(msg);
    } finally {
      setActionLoading(null);
    }
  };

  const handleAdminCancel = async () => {
    if (!confirm('이 배차를 취소하시겠습니까?')) return;
    setActionLoading('cancel');
    try {
      const res = await adminCancelDispatch(dispatch.id);
      if (res.success) {
        onStatusChange?.();
      } else {
        alert(res.message || '취소에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '취소에 실패했습니다.';
      alert(msg);
    } finally {
      setActionLoading(null);
    }
  };

  // 사진 업로드
  const handlePhotoUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const res = await uploadWorkPhoto(dispatch.id, files[i]);
        if (res.success && res.data) {
          // API가 업로드된 URL을 반환한다고 가정
          setPhotos(prev => [...prev, ...(Array.isArray(res.data) ? res.data : [res.data])]);
        }
      }
      onStatusChange?.();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '사진 업로드에 실패했습니다.';
      alert(msg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [dispatch.id, onStatusChange]);

  // 사진 삭제
  const handlePhotoDelete = async (photoUrl: string) => {
    if (!confirm('이 사진을 삭제하시겠습니까?')) return;
    try {
      const res = await deleteWorkPhoto(dispatch.id, photoUrl);
      if (res.success) {
        setPhotos(prev => prev.filter(p => p !== photoUrl));
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '사진 삭제에 실패했습니다.';
      alert(msg);
    }
  };

  // 서명 완료
  const [signDone, setSignDone] = useState(false);
  const handleSign = async (signatureDataUrl: string) => {
    setSignLoading(true);
    try {
      if (isAdmin) {
        const res = await adminForceSign(dispatch.id);
        if (res.success) {
          setSignDone(true);
          setShowSignPad(false);
        } else {
          alert(res.message || '서명 처리에 실패했습니다.');
        }
      } else {
        // 설치 협력사 서명
        const base64 = signatureDataUrl.replace(/^data:image\/\w+;base64,/, '');
        const res = await signByCompany(dispatch.id, {
          signature: base64,
          clientName: signerName || '설치 협력사 담당자',
          finalPrice: signFinalPrice ? Number(signFinalPrice) : undefined,
          workNotes: signWorkNotes || undefined,
          actualWorkStart: signActualStart || undefined,
          actualWorkEnd: signActualEnd || undefined,
        });
        if (res.success) {
          setSignDone(true);
          setShowSignPad(false);
        } else {
          alert(res.message || '서명 처리에 실패했습니다.');
        }
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '서명 처리에 실패했습니다.';
      alert(msg);
    } finally {
      setSignLoading(false);
    }
  };

  const handleSignSkip = async () => {
    setSignLoading(true);
    try {
      const res = await signByCompany(dispatch.id, {
        signature: '',
        clientName: signerName || dispatch.contactName || '담당자',
        finalPrice: signFinalPrice ? Number(signFinalPrice) : undefined,
        workNotes: signWorkNotes || undefined,
        actualWorkStart: signActualStart || undefined,
        actualWorkEnd: signActualEnd || undefined,
      });
      if (res.success) {
        setSignDone(true);
        setShowSignPad(false);
      } else {
        alert(res.message || '서명 처리에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '서명 처리에 실패했습니다.';
      alert(msg);
    } finally {
      setSignLoading(false);
    }
  };

  const getNextAction = (): { action: string; label: string; color: string } | null => {
    if (!dispatch.match) return null;
    const ms = dispatch.match.status;
    if (ms === MatchStatus.ACCEPTED) return { action: 'depart', label: '출발 처리', color: 'bg-blue-600 hover:bg-blue-700' };
    if (ms === MatchStatus.EN_ROUTE) return { action: 'arrive', label: '도착 처리', color: 'bg-purple-600 hover:bg-purple-700' };
    if (ms === MatchStatus.ARRIVED) return { action: 'start-work', label: '작업 시작', color: 'bg-orange-600 hover:bg-orange-700' };
    if (ms === MatchStatus.WORKING) return { action: 'complete', label: '작업 완료', color: 'bg-green-600 hover:bg-green-700' };
    return null;
  };

  const matchStatusLabel = (status: string) => {
    if (status === 'COMPLETED' && companyConfirmed && isAerialPlatform) return '회수 대기';
    if (status === 'COMPLETED' && companyConfirmed) return '서명 완료';
    const labels: Record<string, string> = {
      ACCEPTED: '수락됨',
      EN_ROUTE: '이동 중',
      ARRIVED: '도착',
      WORKING: '작업 중',
      COMPLETED: '서명 대기',
      SIGNED: '완료',
      CANCELLED: '취소됨',
    };
    return labels[status] || status;
  };

  const matchStatus = dispatch.match?.status;
  const isCompleted = matchStatus === MatchStatus.COMPLETED;
  const isSigned = matchStatus === MatchStatus.SIGNED;
  const isCompanyUser = userRole === UserRole.COMPANY || userRole === UserRole.STAFF;
  const isDriverUser = userRole === UserRole.DRIVER;
  const apiBase = import.meta.env.VITE_API_URL?.replace('/api', '') || '';
  const companyConfirmed = dispatch.match?.companyConfirmed === true;
  const isAerialPlatform = dispatch.equipmentType === 'AERIAL_PLATFORM';

  // 회차비 계산 (출발 후 취소 시)
  const isDriverDeparted = matchStatus && [MatchStatus.EN_ROUTE, MatchStatus.ARRIVED, MatchStatus.WORKING].includes(matchStatus as MatchStatus);
  const driverPhone = dispatch.match?.driverPhone || dispatch.match?.driver?.phone;
  const getReturnFee = (): number => {
    const t = dispatch.tonnage;
    if (!t) return 100000; // 기본값
    if (t.includes('16') || t.includes('이상')) return 200000;
    if (t.includes('5톤')) return 150000;
    return 100000; // 1~3.5톤
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-gray-900">배차 상세</h2>
            <span className={`px-2 py-1 text-xs font-medium rounded ${getStatusStyle(dispatch.status)}`}>
              {DispatchStatusLabels[dispatch.status]}
            </span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* ===== 서명 필요 배너 (COMPLETED 상태, 설치 협력사 사용자) ===== */}
          {dispatch.match && isCompleted && !companyConfirmed && !signDone && !isAdmin && (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-500 rounded-full flex items-center justify-center flex-shrink-0">
                <Pen size={20} className="text-white" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-amber-900">설치 협력사 서명이 필요합니다</p>
                <p className="text-sm text-amber-700">작업이 완료되었습니다. 아래에서 서명해주세요.</p>
              </div>
              <button
                onClick={() => {
                  setShowSignPad(true);
                  // scroll to signature section
                  setTimeout(() => {
                    document.getElementById('company-sign-section')?.scrollIntoView({ behavior: 'smooth' });
                  }, 100);
                }}
                className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 whitespace-nowrap"
              >
                서명하기
              </button>
            </div>
          )}

          {/* 배차 정보 */}
          <div>
            <h3 className="text-lg font-semibold mb-3 pb-2 border-b flex items-center gap-2">
              <FileText size={18} /> 배차 정보
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-gray-500">공사 관리 번호</label>
                {editingCode ? (
                  <div className="flex items-center gap-1.5 mt-1">
                    <input
                      type="text"
                      value={editCodePrefix}
                      onChange={(e) => {
                        const v = e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 2);
                        setEditCodePrefix(v);
                        if (v.length === 2) editCodeSuffixRef.current?.focus();
                      }}
                      maxLength={2}
                      className="w-12 px-1.5 py-1 border rounded text-center font-mono text-sm uppercase"
                      placeholder="AB"
                    />
                    <span className="text-gray-400">-</span>
                    <input
                      ref={editCodeSuffixRef}
                      type="text"
                      inputMode="numeric"
                      value={editCodeSuffix}
                      onChange={(e) => setEditCodeSuffix(e.target.value.replace(/[^0-9]/g, '').slice(0, 7))}
                      maxLength={7}
                      className="w-24 px-1.5 py-1 border rounded font-mono text-sm"
                      placeholder="0000000"
                    />
                    <button onClick={handleSaveCodeNumber} disabled={codeLoading} className="p-1 text-green-600 hover:bg-green-50 rounded disabled:opacity-50">
                      <Check size={16} />
                    </button>
                    <button onClick={() => { setEditingCode(false); setEditCodePrefix((dispatch.codeNumber || '').slice(0, 2)); setEditCodeSuffix((dispatch.codeNumber || '').slice(2)); }} className="p-1 text-gray-400 hover:bg-gray-50 rounded">
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    {dispatch.codeNumber ? (
                      <>
                        <p className="font-medium font-mono">{dispatch.codeNumber.slice(0, 2)}-{dispatch.codeNumber.slice(2)}</p>
                        {dispatch.status !== 'CANCELLED' && (
                          <button onClick={() => setEditingCode(true)} className="p-1 text-gray-400 hover:text-blue-600 rounded" title="수정">
                            <Edit3 size={14} />
                          </button>
                        )}
                      </>
                    ) : (
                      dispatch.status !== 'CANCELLED' && (
                        <button onClick={() => setEditingCode(true)} className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800">
                          <Plus size={14} /> 추가
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className="text-sm text-gray-500">장비 종류</label>
                <p className="font-medium">{EquipmentTypeLabels[dispatch.equipmentType]}</p>
              </div>
              <div className="sm:col-span-2">
                <label className="text-sm text-gray-500">현장 주소</label>
                <p className="font-medium break-words">{dispatch.siteAddress}</p>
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
                <div className="sm:col-span-2">
                  <label className="text-sm text-gray-500">작업 내용</label>
                  <p className="font-medium break-words">{dispatch.workDescription}</p>
                </div>
              )}
            </div>
          </div>

          {/* 현장/설치 협력사 & 담당자 정보 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(dispatch.contactName || dispatch.companyName) && (
              <div className="bg-purple-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Building2 className="text-purple-600" size={18} />
                  <h3 className="font-semibold text-purple-900">현장/설치 협력사</h3>
                </div>
                <div className="space-y-2 text-sm">
                  {dispatch.companyName && (
                    <div className="flex justify-between gap-2">
                      <span className="text-purple-700 flex-shrink-0">설치 협력사</span>
                      <span className="font-medium text-purple-900 truncate">{dispatch.companyName}</span>
                    </div>
                  )}
                  {dispatch.contactName && (
                    <div className="flex justify-between gap-2">
                      <span className="text-purple-700 flex-shrink-0">담당자</span>
                      <span className="font-medium text-purple-900 truncate">{dispatch.contactName}</span>
                    </div>
                  )}
                  {dispatch.contactPhone && (
                    <div className="flex justify-between gap-2">
                      <span className="text-purple-700 flex-shrink-0">연락처</span>
                      <a href={`tel:${dispatch.contactPhone}`} className="font-medium text-purple-900 underline truncate">
                        {dispatch.contactPhone}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <User className="text-blue-600" size={18} />
                <h3 className="font-semibold text-blue-900">담당자 정보</h3>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-blue-700 flex-shrink-0">이름</span>
                  <span className="font-medium text-blue-900 truncate">{dispatch.staff?.name || '-'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-blue-700 flex-shrink-0">연락처</span>
                  <span className="font-medium text-blue-900 truncate">{dispatch.staff?.phone || '-'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ETA 카드 */}
          {showEta && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                    <Navigation size={20} className="text-white" />
                  </div>
                  <div>
                    {etaLoading ? (
                      <p className="text-sm text-gray-500">{etaRequesting ? '장비 공급사에게 위치 요청 중...' : '도착 예정 시간 계산 중...'}</p>
                    ) : eta?.durationMinutes != null ? (
                      <>
                        <p className="text-lg font-bold text-blue-700">
                          약 {eta.durationMinutes}분 후 도착
                        </p>
                        {eta.distanceKm != null && (
                          <p className="text-sm text-blue-600">{eta.distanceKm.toFixed(1)}km 남음</p>
                        )}
                        {eta.updatedAt && (
                          <p className="text-xs text-gray-500 mt-0.5">{getTimeSinceUpdate(eta.updatedAt)}</p>
                        )}
                      </>
                    ) : eta?.driverLatitude != null ? (
                      <>
                        <p className="text-sm font-medium text-blue-700">장비 공급사 위치 확인됨</p>
                        {eta.updatedAt && (
                          <p className="text-xs text-gray-500 mt-0.5">{getTimeSinceUpdate(eta.updatedAt)}</p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-gray-500">위치 정보 없음</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => fetchEta(true)}
                  disabled={etaLoading}
                  className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center disabled:opacity-50"
                  title="갱신"
                >
                  <RefreshCw size={20} className={etaLoading ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>
          )}

          {/* 매칭 정보 */}
          {dispatch.match && (
            <div>
              <h3 className="text-lg font-semibold mb-3 pb-2 border-b flex items-center gap-2">
                <Truck size={18} /> 배정 장비 공급사 정보
              </h3>
              <div className="bg-green-50 rounded-lg p-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-green-700">장비 공급사명</span>
                    <p className="font-medium text-green-900">{dispatch.match?.driverName || dispatch.match.driver?.name || '-'}</p>
                  </div>
                  <div>
                    <span className="text-green-700">연락처</span>
                    <p className="font-medium text-green-900">
                      {dispatch.match?.driverPhone || dispatch.match.driver?.phone ? (
                        <a href={`tel:${dispatch.match?.driverPhone || dispatch.match.driver?.phone}`} className="underline">
                          {dispatch.match?.driverPhone || dispatch.match.driver?.phone}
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
                  {dispatch.match?.finalPrice && (
                    <div>
                      <span className="text-green-700">최종 금액</span>
                      <p className="font-medium text-green-900">{dispatch.match?.finalPrice?.toLocaleString()}원</p>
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

          {/* ===== 현장 사진 섹션 (도착 ~ 서명대기 전) ===== */}
          {dispatch.match && (matchStatus === MatchStatus.ARRIVED || matchStatus === MatchStatus.WORKING) && (
            <div className="pt-4 border-t">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <Camera size={16} />
                현장 사진
              </h3>

              {/* 사진 목록 */}
              {photos.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {photos.map((url, idx) => (
                    <div key={idx} className="relative group aspect-square rounded-lg overflow-hidden border border-gray-200">
                      <img
                        src={url.startsWith('http') ? url : `${apiBase}${url}`}
                        alt={`현장 사진 ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        onClick={() => handlePhotoDelete(url)}
                        className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* 업로드 버튼 */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="w-full py-2.5 border-2 border-dashed border-gray-300 rounded-lg text-sm text-gray-500 hover:border-blue-400 hover:text-blue-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {uploading ? (
                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Camera size={16} />
                )}
                {uploading ? '업로드 중...' : '사진 추가'}
              </button>
            </div>
          )}

          {/* ===== 서명 완료 안내 ===== */}
          {signDone && (
            <div className="pt-4 border-t">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center space-y-3">
                <p className="text-green-800 font-semibold">서명이 완료되었습니다!</p>
                {isAerialPlatform ? (
                  <p className="text-sm text-green-600">장비 공급사의 장비 회수를 기다립니다.</p>
                ) : (
                  <p className="text-sm text-green-600">작업확인서(PDF)가 생성되었습니다.</p>
                )}
                <button
                  onClick={() => onStatusChange?.()}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700"
                >
                  확인
                </button>
              </div>
            </div>
          )}

          {/* ===== 고소작업대: 설치 협력사 서명 완료 후 회수 대기 안내 ===== */}
          {dispatch.match && isCompleted && companyConfirmed && isAerialPlatform && (
            <div className="pt-4 border-t">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center space-y-2">
                <p className="text-blue-800 font-semibold">설치 협력사 서명 완료</p>
                <p className="text-sm text-blue-600">장비 공급사의 장비 회수를 기다리고 있습니다.</p>
              </div>
            </div>
          )}

          {/* ===== COMPLETED(서명 안 됨): 설치 협력사 서명 ===== */}
          {dispatch.match && isCompleted && !companyConfirmed && !signDone && !isAdmin && (
            <div id="company-sign-section" className="pt-4 border-t">
              {!showSignPad ? (
                <button
                  onClick={() => setShowSignPad(true)}
                  className="w-full py-3.5 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 text-base"
                >
                  <Pen size={20} />
                  서명하기
                </button>
              ) : (
                <div className="space-y-4 bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                  <h4 className="font-semibold text-emerald-900 flex items-center gap-2">
                    <Pen size={18} /> 설치 협력사 서명
                  </h4>

                  {/* 서명자 이름 */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">서명자 이름</label>
                    <input
                      type="text"
                      value={signerName}
                      onChange={e => setSignerName(e.target.value)}
                      placeholder="서명자 이름"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                    />
                  </div>

                  {/* 금액 수정 */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">최종 금액 (원)</label>
                    <input
                      type="number"
                      value={signFinalPrice}
                      onChange={e => setSignFinalPrice(e.target.value)}
                      placeholder="금액"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                    />
                  </div>

                  {/* 작업 시간 */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">작업 시작</label>
                      <input
                        type="time"
                        value={signActualStart}
                        onChange={e => setSignActualStart(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">작업 종료</label>
                      <input
                        type="time"
                        value={signActualEnd}
                        onChange={e => setSignActualEnd(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                      />
                    </div>
                  </div>

                  {/* 작업 메모 */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">작업 메모</label>
                    <textarea
                      value={signWorkNotes}
                      onChange={e => setSignWorkNotes(e.target.value)}
                      placeholder="작업 관련 메모를 입력하세요"
                      rows={2}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none bg-white resize-none"
                    />
                  </div>

                  {/* 서명 패드 */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">서명</label>
                    {signLoading ? (
                      <div className="flex justify-center py-8">
                        <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : (
                      <SignaturePad onSign={handleSign} onSkip={handleSignSkip} />
                    )}
                  </div>

                  <button
                    onClick={() => setShowSignPad(false)}
                    className="w-full py-2 text-sm text-gray-500 hover:text-gray-700"
                  >
                    취소
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ===== 작업확인서 보기 (SIGNED 상태) ===== */}
          {dispatch.match && (isSigned || dispatch.status === DispatchStatus.COMPLETED) && dispatch.match.workReportUrl && (
            <div className="pt-4 border-t">
              <a
                href={dispatch.match.workReportUrl.startsWith('http') ? dispatch.match.workReportUrl : `${apiBase}${dispatch.match.workReportUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
              >
                <FileText size={18} />
                작업확인서 보기
                <ExternalLink size={14} />
              </a>
            </div>
          )}

          {/* 어드민: OPEN 상태일 때 장비 공급사 배정 */}
          {isAdmin && dispatch.status === DispatchStatus.OPEN && !dispatch.match && (
            <div className="pt-4 border-t">
              {!showDriverSearch ? (
                <button
                  onClick={() => setShowDriverSearch(true)}
                  className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
                >
                  <UserPlus size={18} />
                  장비 공급사 배정
                </button>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <UserPlus size={16} className="text-blue-600" />
                    <span className="text-sm font-semibold text-gray-700">장비 공급사 배정</span>
                  </div>
                  <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={driverSearch}
                      onChange={e => setDriverSearch(e.target.value)}
                      placeholder="이름, 전화번호, ID로 검색"
                      className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg divide-y">
                    {driversLoading ? (
                      <div className="flex justify-center py-4">
                        <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : filteredDrivers.length === 0 ? (
                      <div className="py-4 text-center text-sm text-gray-400">검색 결과 없음</div>
                    ) : (
                      filteredDrivers.map(d => (
                        <button
                          key={d.id}
                          onClick={() => handleAssignDriver(d.id)}
                          disabled={assignLoading}
                          className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-blue-50 text-left disabled:opacity-50"
                        >
                          <div>
                            <span className="text-sm font-medium text-gray-900">{d.name}</span>
                            {d.phone && <span className="text-xs text-gray-500 ml-2">{d.phone}</span>}
                          </div>
                          <span className="text-xs text-gray-400">ID: {d.id}</span>
                        </button>
                      ))
                    )}
                  </div>
                  <button
                    onClick={() => setShowDriverSearch(false)}
                    className="w-full py-2 text-sm text-gray-500 hover:text-gray-700"
                  >
                    취소
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 어드민: 매칭된 배차 상태 관리 버튼 */}
          {isAdmin && dispatch.match && (() => {
            const next = getNextAction();
            if (!next) return null;
            return (
              <div className="pt-4 border-t space-y-2">
                <p className="text-xs text-gray-500 mb-2">관리자 배차 상태 관리</p>
                <button
                  onClick={() => handleAdminStatusChange(next.action)}
                  disabled={actionLoading !== null}
                  className={`w-full py-3 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 ${next.color}`}
                >
                  {actionLoading === next.action ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <ChevronRight size={18} />
                      {next.label}
                    </>
                  )}
                </button>
              </div>
            );
          })()}

          {/* 어드민: COMPLETED 상태에서 강제 서명 완료 */}
          {isAdmin && isCompleted && (
            <div className="pt-4 border-t">
              <p className="text-xs text-gray-500 mb-2">관리자 강제 완료</p>
              <button
                onClick={() => handleAdminStatusChange('force-sign')}
                disabled={actionLoading !== null}
                className="w-full py-3 text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {actionLoading === 'force-sign' ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <ChevronRight size={18} />
                    서명 없이 강제 완료
                  </>
                )}
              </button>
            </div>
          )}

          {/* 취소 버튼 */}
          {dispatch.status !== DispatchStatus.COMPLETED && dispatch.status !== 'CANCELLED' && (onCancel || isAdmin) && (
            <div className="pt-4 border-t">
              {!showCancelConfirm ? (
                <button
                  onClick={() => setShowCancelConfirm(true)}
                  disabled={actionLoading === 'cancel'}
                  className="w-full py-3 bg-red-50 text-red-600 rounded-lg font-medium hover:bg-red-100 transition-colors border border-red-200 disabled:opacity-50"
                >
                  배차 취소
                </button>
              ) : (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-3">
                  <div className="flex items-center gap-2 text-red-700 font-semibold">
                    <AlertTriangle size={18} />
                    배차 취소 확인
                  </div>

                  {/* 장비 공급사 전화 안내 */}
                  {driverPhone && (
                    <div className="bg-white rounded-lg p-3 border border-red-100">
                      <p className="text-sm text-gray-700 font-medium mb-2">장비 공급사에게 전화 후 취소하세요</p>
                      <a
                        href={`tel:${driverPhone}`}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
                      >
                        <Phone size={14} />
                        {driverPhone}
                      </a>
                    </div>
                  )}

                  {/* 회차비 안내 (출발 후) */}
                  {isDriverDeparted && (
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                      <p className="text-sm text-yellow-800 font-semibold">
                        회차비 {getReturnFee().toLocaleString()}원 발생합니다
                      </p>
                      <p className="text-xs text-yellow-600 mt-1">장비 공급사가 이미 출발한 상태이므로 회차비가 청구됩니다.</p>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowCancelConfirm(false)}
                      className="flex-1 py-2.5 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-200"
                    >
                      돌아가기
                    </button>
                    <button
                      onClick={() => {
                        setShowCancelConfirm(false);
                        if (isAdmin && !onCancel) {
                          handleAdminCancel();
                        } else {
                          onCancel?.();
                        }
                      }}
                      disabled={actionLoading === 'cancel'}
                      className="flex-1 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
                    >
                      {actionLoading === 'cancel' ? '취소 처리 중...' : '취소 확인'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
