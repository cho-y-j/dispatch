import { useEffect, useState, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  getDriverVerificationSummary,
  getDriverVerificationHistory,
  approveDriver,
  rejectDriver,
  manualApproveVerification,
  manualRejectVerification,
  adminUploadDriverDocument,
  adminUploadEquipmentDocument,
} from '../api/admin';
import {
  DriverVerificationSummary,
  DriverVerificationHistory,
  EquipmentVerificationGroup,
  VerifyResult,
  VerifyResultLabels,
  VerificationTypeStatus,
} from '../types';
import {
  User,
  Phone,
  Mail,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  Loader2,
  ExternalLink,
  RefreshCw,
  Upload,
  Truck,
  ChevronDown,
  ChevronUp,
  Check,
  MapPin,
} from 'lucide-react';

const VerificationTypeLabels: Record<string, string> = {
  LICENSE: '운전면허',
  BUSINESS: '사업자등록증',
  CARGO: '화물운송자격',
  KOSHA: 'KOSHA 이수증',
  HEALTH_CHECK: '건강검진',
  EQUIPMENT_REGISTRATION: '자동차등록증',
  EQUIPMENT_INSURANCE: '보험증서',
  EQUIPMENT_NDT: '비파괴검사',
  EQUIPMENT_SAFETY: '안전점검',
};

const DRIVER_DOC_TYPES = ['LICENSE', 'BUSINESS', 'CARGO', 'KOSHA', 'HEALTH_CHECK'];
const EQUIPMENT_DOC_TYPES = ['EQUIPMENT_REGISTRATION', 'EQUIPMENT_INSURANCE', 'EQUIPMENT_NDT', 'EQUIPMENT_SAFETY'];

export default function DriverVerificationPage() {
  const { driverId } = useParams<{ driverId: string }>();
  const [searchParams] = useSearchParams();
  const viewOnly = searchParams.get('mode') === 'view';
  const [summary, setSummary] = useState<DriverVerificationSummary | null>(null);
  const [history, setHistory] = useState<DriverVerificationHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingUpload, setPendingUpload] = useState<{ type: string; equipmentId?: number } | null>(null);
  const [showApproveModal, setShowApproveModal] = useState(false);

  const fetchData = async () => {
    if (!driverId) return;

    setLoading(true);
    setError(null);

    try {
      const [summaryRes, historyRes] = await Promise.all([
        getDriverVerificationSummary(Number(driverId)),
        getDriverVerificationHistory(Number(driverId)),
      ]);

      if (summaryRes.success && summaryRes.data) {
        setSummary(summaryRes.data);
      }
      if (historyRes.success && historyRes.data) {
        setHistory(historyRes.data);
      }
    } catch (err) {
      console.error('Failed to fetch verification data:', err);
      setError('데이터를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [driverId]);

  const handleApproveDriver = () => {
    if (!driverId) return;
    setShowApproveModal(true);
  };

  const handleApproveSubmit = async (regions: string[]) => {
    if (!driverId) return;
    setActionLoading('approve');
    try {
      const res = await approveDriver(Number(driverId), regions.length > 0 ? regions : undefined);
      if (res.success) {
        alert('승인이 완료되었습니다.');
        setShowApproveModal(false);
        fetchData();
      } else {
        alert('승인 실패: ' + (res.message || '알 수 없는 오류'));
      }
    } catch (err) {
      console.error('Approve failed:', err);
      alert('승인 처리 중 오류가 발생했습니다.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectDriver = async () => {
    if (!driverId) return;
    const reason = window.prompt('거절 사유를 입력해주세요:');
    if (reason === null) return;

    setActionLoading('reject');
    try {
      const res = await rejectDriver(Number(driverId), reason);
      if (res.success) {
        alert('거절 처리가 완료되었습니다.');
        fetchData();
      } else {
        alert('거절 실패: ' + (res.message || '알 수 없는 오류'));
      }
    } catch (err) {
      console.error('Reject failed:', err);
      alert('거절 처리 중 오류가 발생했습니다.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleManualApprove = async (type: string) => {
    if (!driverId) return;
    setActionLoading(`approve-${type}`);
    try {
      const res = await manualApproveVerification(Number(driverId), type, '관리자 수동 승인');
      if (res.success) {
        fetchData();
      } else {
        alert(res.message || '승인 실패');
      }
    } catch {
      alert('승인 처리 중 오류가 발생했습니다.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleManualReject = async (type: string) => {
    if (!driverId) return;
    const reason = window.prompt('거절 사유:');
    if (reason === null) return;
    setActionLoading(`reject-${type}`);
    try {
      const res = await manualRejectVerification(Number(driverId), type, reason);
      if (res.success) {
        fetchData();
      } else {
        alert(res.message || '거절 실패');
      }
    } catch {
      alert('거절 처리 중 오류가 발생했습니다.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleUploadClick = (type: string, equipmentId?: number) => {
    setPendingUpload({ type, equipmentId });
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pendingUpload || !driverId) return;

    setUploadingType(pendingUpload.equipmentId ? `${pendingUpload.type}-${pendingUpload.equipmentId}` : pendingUpload.type);
    try {
      let res;
      if (pendingUpload.equipmentId) {
        res = await adminUploadEquipmentDocument(Number(driverId), pendingUpload.equipmentId, pendingUpload.type, file);
      } else {
        res = await adminUploadDriverDocument(Number(driverId), pendingUpload.type, file);
      }
      if (res.success) {
        alert('서류가 등록되었습니다 (자동 승인)');
        fetchData();
      } else {
        alert(res.message || '업로드 실패');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '업로드 실패';
      alert(msg);
    } finally {
      setUploadingType(null);
      setPendingUpload(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const getResultIcon = (result: string | undefined) => {
    switch (result) {
      case 'VALID':
        return <CheckCircle className="text-green-500" size={20} />;
      case 'INVALID':
        return <XCircle className="text-red-500" size={20} />;
      case 'PENDING':
        return <Clock className="text-yellow-500" size={20} />;
      case 'UNKNOWN':
        return <Clock className="text-yellow-500" size={20} />;
      default:
        return <AlertCircle className="text-gray-400" size={20} />;
    }
  };

  const getResultLabel = (result: string | undefined): string => {
    if (!result) return '미제출';
    if (result === 'PENDING') return '검토 대기';
    return VerifyResultLabels[result as VerifyResult] || result;
  };

  const getResultStyle = (result: string | undefined): string => {
    switch (result) {
      case 'VALID':
        return 'bg-green-100 text-green-800';
      case 'INVALID':
        return 'bg-red-100 text-red-800';
      case 'PENDING':
        return 'bg-yellow-100 text-yellow-800';
      case 'UNKNOWN':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const renderVerificationCard = (type: string, verification: VerificationTypeStatus | undefined, equipmentId?: number) => {
    const uploadKey = equipmentId ? `${type}-${equipmentId}` : type;
    const isPending = verification?.result === 'PENDING';

    return (
      <div key={`${type}-${equipmentId || 'driver'}`} className="bg-white rounded-lg shadow-sm p-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <FileText className="text-gray-400" size={24} />
            <div>
              <h3 className="font-semibold text-gray-900">
                {VerificationTypeLabels[type]}
              </h3>
              <div className="flex items-center gap-2 mt-1">
                {getResultIcon(verification?.result)}
                <span className={`px-2 py-0.5 rounded text-sm font-medium ${getResultStyle(verification?.result)}`}>
                  {getResultLabel(verification?.result)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {verification?.documentFileUrl && (
              <a
                href={verification.documentFileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 px-3 py-2 text-blue-600 hover:bg-blue-50 rounded-lg text-sm"
              >
                <ExternalLink size={16} />
                파일 보기
              </a>
            )}
            {!viewOnly && (
              <button
                onClick={() => handleUploadClick(type, equipmentId)}
                disabled={uploadingType === uploadKey}
                className="flex items-center gap-1 px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {uploadingType === uploadKey ? (
                  <Loader2 className="animate-spin" size={14} />
                ) : (
                  <Upload size={14} />
                )}
                {verification?.result ? '재업로드' : '업로드'}
              </button>
            )}
          </div>
        </div>

        {/* Message */}
        {verification?.message && (
          <p className="mt-3 text-sm text-gray-600 bg-gray-50 p-3 rounded">
            {verification.message}
          </p>
        )}

        {/* Document Preview */}
        {verification?.documentFileUrl && (
          <div className="mt-4 border rounded-lg overflow-hidden">
            {verification.documentFileUrl.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
              <img
                src={verification.documentFileUrl}
                alt={VerificationTypeLabels[type]}
                className="max-w-full h-auto max-h-96 mx-auto cursor-pointer hover:opacity-80 transition-opacity"
                onClick={() => setPreviewImage(verification.documentFileUrl!)}
              />
            ) : verification.documentFileUrl.match(/\.pdf$/i) ? (
              <div className="p-4 bg-gray-100 text-center">
                <FileText className="mx-auto text-gray-400 mb-2" size={48} />
                <a
                  href={verification.documentFileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  PDF 파일 열기
                </a>
              </div>
            ) : (
              <div className="p-4 bg-gray-100 text-center">
                <a
                  href={verification.documentFileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  파일 다운로드
                </a>
              </div>
            )}
          </div>
        )}

        {/* PENDING actions */}
        {isPending && !viewOnly && (
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => handleManualApprove(type)}
              disabled={actionLoading === `approve-${type}`}
              className="flex items-center gap-1 px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {actionLoading === `approve-${type}` ? <Loader2 className="animate-spin" size={14} /> : <CheckCircle size={14} />}
              승인
            </button>
            <button
              onClick={() => handleManualReject(type)}
              disabled={actionLoading === `reject-${type}`}
              className="flex items-center gap-1 px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              {actionLoading === `reject-${type}` ? <Loader2 className="animate-spin" size={14} /> : <XCircle size={14} />}
              거절
            </button>
          </div>
        )}

        {/* Verification Date */}
        {verification?.verifiedAt && (
          <p className="mt-2 text-xs text-gray-400">
            최근 검증: {new Date(verification.verifiedAt).toLocaleString('ko-KR')}
          </p>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="animate-spin text-blue-600" size={48} />
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto text-red-500 mb-4" size={48} />
          <p className="text-gray-600">{error || '장비 공급사 정보를 찾을 수 없습니다.'}</p>
          <button
            onClick={fetchData}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            다시 시도
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={handleFileSelected}
      />

      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-gray-900">장비 공급사 서류 검증</h1>
            <button
              onClick={fetchData}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
            >
              <RefreshCw size={18} />
              새로고침
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
              <User size={32} className="text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">{summary.driverName}</h2>
              <div className="flex flex-wrap items-center gap-4 mt-1 text-sm text-gray-500">
                <span className="flex items-center gap-1">
                  <Mail size={14} />
                  {summary.driverEmail}
                </span>
                {summary.phone && (
                  <span className="flex items-center gap-1">
                    <Phone size={14} />
                    {summary.phone}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Driver Documents Section */}
        <div className="mb-6">
          <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
            <User size={20} className="text-blue-600" />
            기사 서류
          </h3>
          <div className="grid gap-4">
            {DRIVER_DOC_TYPES.map((type) => {
              const verification = summary.verifications?.[type];
              return renderVerificationCard(type, verification);
            })}
          </div>
        </div>

        {/* Equipment Documents Section */}
        {summary.equipmentVerifications && summary.equipmentVerifications.length > 0 ? (
          summary.equipmentVerifications.map((eqGroup: EquipmentVerificationGroup) => (
            <div key={eqGroup.equipmentId} className="mb-6">
              <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                <Truck size={20} className="text-green-600" />
                {eqGroup.vehicleNumber || '장비'} ({eqGroup.equipmentDisplayName})
              </h3>
              <div className="grid gap-4">
                {EQUIPMENT_DOC_TYPES.map((type) => {
                  const verification = eqGroup.verifications?.[type];
                  return renderVerificationCard(type, verification, eqGroup.equipmentId);
                })}
              </div>
            </div>
          ))
        ) : (
          /* Legacy: show equipment docs without grouping if no equipmentVerifications */
          <div className="mb-6">
            <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
              <Truck size={20} className="text-green-600" />
              장비 서류
            </h3>
            <div className="grid gap-4">
              {EQUIPMENT_DOC_TYPES.map((type) => {
                const verification = summary.verifications?.[type];
                return renderVerificationCard(type, verification);
              })}
            </div>
          </div>
        )}

        {/* Approve / Reject Buttons */}
        {!viewOnly && (
          <div className="bg-white rounded-lg shadow-sm p-6 mt-6">
            <div className="flex gap-4">
              <button
                onClick={handleApproveDriver}
                disabled={actionLoading !== null}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-lg font-medium transition-colors"
              >
                {actionLoading === 'approve' ? (
                  <Loader2 className="animate-spin" size={20} />
                ) : (
                  <CheckCircle size={20} />
                )}
                장비 공급사 승인
              </button>
              <button
                onClick={handleRejectDriver}
                disabled={actionLoading !== null}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 text-lg font-medium transition-colors"
              >
                {actionLoading === 'reject' ? (
                  <Loader2 className="animate-spin" size={20} />
                ) : (
                  <XCircle size={20} />
                )}
                장비 공급사 거절
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
          onClick={() => setPreviewImage(null)}
        >
          <button
            onClick={() => setPreviewImage(null)}
            className="absolute top-4 right-4 p-2 bg-gray-200 hover:bg-gray-300 rounded-full transition-colors"
          >
            <XCircle size={24} className="text-gray-600" />
          </button>
          <img
            src={previewImage}
            alt="서류 미리보기"
            className="max-w-[90vw] max-h-[90vh] object-contain rounded-lg shadow-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Approve Region Modal */}
      {showApproveModal && (
        <ApproveRegionModal
          driverName={summary?.driverName || ''}
          driverId={Number(driverId)}
          accountType={summary?.accountType}
          processing={actionLoading === 'approve'}
          onClose={() => setShowApproveModal(false)}
          onSubmit={handleApproveSubmit}
        />
      )}
    </div>
  );
}

const REGION_TREE: Record<string, string[]> = {
  '서울': ['강남구','강동구','강북구','강서구','관악구','광진구','구로구','금천구','노원구','도봉구','동대문구','동작구','마포구','서대문구','서초구','성동구','성북구','송파구','양천구','영등포구','용산구','은평구','종로구','중구','중랑구'],
  '경기': ['고양시','과천시','광명시','광주시','구리시','군포시','김포시','남양주시','동두천시','부천시','성남시','수원시','시흥시','안산시','안성시','안양시','양주시','여주시','오산시','용인시','의왕시','의정부시','이천시','파주시','평택시','포천시','하남시','화성시'],
  '인천': ['계양구','남동구','동구','미추홀구','부평구','서구','연수구','중구','강화군','옹진군'],
  '부산': ['강서구','금정구','기장군','남구','동구','동래구','부산진구','북구','사상구','사하구','서구','수영구','연제구','영도구','중구','해운대구'],
  '대구': ['남구','달서구','달성군','동구','북구','서구','수성구','중구'],
  '대전': ['대덕구','동구','서구','유성구','중구'],
  '광주': ['광산구','남구','동구','북구','서구'],
  '울산': ['남구','동구','북구','울주군','중구'],
  '세종': ['세종시'],
  '강원': ['강릉시','동해시','삼척시','속초시','원주시','춘천시','태백시','홍천군','횡성군','영월군','평창군','정선군','철원군','화천군','양구군','인제군','고성군','양양군'],
  '충북': ['청주시','충주시','제천시','보은군','옥천군','영동군','증평군','진천군','괴산군','음성군','단양군'],
  '충남': ['천안시','공주시','보령시','아산시','서산시','논산시','계룡시','당진시','금산군','부여군','서천군','청양군','홍성군','예산군','태안군'],
  '전북': ['전주시','군산시','익산시','정읍시','남원시','김제시','완주군','진안군','무주군','장수군','임실군','순창군','고창군','부안군'],
  '전남': ['목포시','여수시','순천시','나주시','광양시','담양군','곡성군','구례군','고흥군','보성군','화순군','장흥군','강진군','해남군','영암군','무안군','함평군','영광군','장성군','완도군','진도군','신안군'],
  '경북': ['포항시','경주시','김천시','안동시','구미시','영주시','영천시','상주시','문경시','경산시','군위군','의성군','청송군','영양군','영덕군','청도군','고령군','성주군','칠곡군','예천군','봉화군','울진군','울릉군'],
  '경남': ['창원시','진주시','통영시','사천시','김해시','밀양시','거제시','양산시','의령군','함안군','창녕군','고성군','남해군','하동군','산청군','함양군','거창군','합천군'],
  '제주': ['제주시','서귀포시'],
};

function ApproveRegionModal({
  driverName,
  driverId,
  accountType,
  processing,
  onClose,
  onSubmit,
}: {
  driverName: string;
  driverId: number;
  accountType?: string;
  processing: boolean;
  onClose: () => void;
  onSubmit: (regions: string[]) => void;
}) {
  const [allRegions, setAllRegions] = useState(false);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [expandedSido, setExpandedSido] = useState<string | null>(null);

  const toggleSido = (sido: string) => {
    const guList = REGION_TREE[sido] || [];
    const sidoRegions = guList.map(gu => `${sido}>${gu}`);
    const allSelected = sidoRegions.every(r => selectedRegions.includes(r));
    if (allSelected) {
      setSelectedRegions(prev => prev.filter(r => !r.startsWith(`${sido}>`)));
    } else {
      setSelectedRegions(prev => [...new Set([...prev, ...sidoRegions])]);
    }
  };

  const toggleGu = (sido: string, gu: string) => {
    const key = `${sido}>${gu}`;
    setSelectedRegions(prev =>
      prev.includes(key) ? prev.filter(r => r !== key) : [...prev, key]
    );
  };

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="p-5 border-b">
          <h3 className="text-lg font-bold">장비 공급사 승인</h3>
          <p className="text-sm text-gray-500 mt-1">
            <span className="font-medium text-gray-900">{driverName}</span> (#{driverId})
            {accountType && (
              <span className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                accountType === 'SKY' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
              }`}>
                {accountType === 'SKY' ? '고소작업차' : '고소작업대'}
              </span>
            )}
          </p>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          <label className="block text-sm font-medium text-gray-700 mb-3">배차 노출 지역 설정</label>
          <label className="flex items-center gap-3 mb-4 cursor-pointer">
            <input type="checkbox" checked={allRegions} onChange={() => setAllRegions(!allRegions)} className="w-5 h-5 text-blue-600 rounded" />
            <span className="text-sm font-medium">전체 지역 (제한 없음)</span>
          </label>

          {!allRegions && (
            <div className="border rounded-lg max-h-64 overflow-y-auto">
              {Object.entries(REGION_TREE).map(([sido, guList]) => {
                const sidoRegions = guList.map(gu => `${sido}>${gu}`);
                const selectedCount = sidoRegions.filter(r => selectedRegions.includes(r)).length;
                const allSelected = selectedCount === guList.length;
                return (
                  <div key={sido} className="border-b last:border-b-0">
                    <div className="flex items-center px-3 py-2 hover:bg-gray-50">
                      <input type="checkbox" checked={allSelected} onChange={() => toggleSido(sido)} className="w-4 h-4 text-blue-600 rounded mr-2" />
                      <button onClick={() => setExpandedSido(expandedSido === sido ? null : sido)} className="flex-1 text-left text-sm font-medium flex items-center justify-between">
                        <span>{sido} {selectedCount > 0 && <span className="text-blue-600 text-xs">({selectedCount})</span>}</span>
                        {expandedSido === sido ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>
                    {expandedSido === sido && (
                      <div className="px-6 pb-2 grid grid-cols-3 gap-1">
                        {guList.map(gu => (
                          <label key={gu} className="flex items-center gap-1.5 cursor-pointer py-0.5">
                            <input type="checkbox" checked={selectedRegions.includes(`${sido}>${gu}`)} onChange={() => toggleGu(sido, gu)} className="w-3.5 h-3.5 text-blue-600 rounded" />
                            <span className="text-xs text-gray-700">{gu}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {!allRegions && selectedRegions.length > 0 && (
            <p className="text-xs text-blue-600 mt-2">{selectedRegions.length}개 지역 선택됨</p>
          )}
        </div>

        <div className="p-5 border-t flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 border rounded-lg text-gray-700 hover:bg-gray-50">취소</button>
          <button onClick={() => onSubmit(allRegions ? [] : selectedRegions)} disabled={processing || (!allRegions && selectedRegions.length === 0)} className="flex-1 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2">
            {processing ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
            승인
          </button>
        </div>
      </div>
    </div>
  );
}
