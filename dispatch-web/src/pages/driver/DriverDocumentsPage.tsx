import { useState, useEffect, useCallback } from 'react';
import { FileCheck, Upload, CheckCircle, XCircle, Clock, AlertCircle, ExternalLink, Edit3, Truck, User } from 'lucide-react';
import {
  getVerificationSummary, getVerificationHistory, uploadDocument, submitVerification,
  uploadDriverDocument, getGroupEquipments, getMyEquipments, uploadEquipmentDocument,
} from '../../api/driver';
import { useAuthStore } from '../../store/authStore';
import {
  VerificationType, DriverVerificationSummary, DriverVerificationHistory,
  Equipment, EquipmentVerificationGroup, VerificationTypeStatus,
} from '../../types';

const SKY_DRIVER_DOCS = [
  { type: VerificationType.LICENSE, name: '운전면허' },
  { type: VerificationType.BUSINESS, name: '사업자등록증' },
  { type: VerificationType.CARGO, name: '화물운송자격' },
  { type: VerificationType.KOSHA, name: 'KOSHA 이수증' },
  { type: VerificationType.HEALTH_CHECK, name: '건강검진' },
];

const RENTAL_DRIVER_DOCS = [
  { type: VerificationType.BUSINESS, name: '사업자등록증' },
];

const SKY_EQUIPMENT_DOCS = [
  { type: VerificationType.EQUIPMENT_REGISTRATION, name: '자동차등록증' },
  { type: VerificationType.EQUIPMENT_INSURANCE, name: '보험증서' },
  { type: VerificationType.EQUIPMENT_NDT, name: '비파괴검사' },
  { type: VerificationType.EQUIPMENT_SAFETY, name: '안전점검' },
];

const RENTAL_EQUIPMENT_DOCS = [
  { type: VerificationType.EQUIPMENT_INSURANCE, name: '보험증서' },
];

const TYPE_LABELS: Record<string, string> = {
  AERIAL_PLATFORM: '고소작업대',
  HIGH_LIFT_TRUCK: '고소작업차',
  SCISSOR_LIFT: '시저리프트',
  BOOM_LIFT: '붐리프트',
  LADDER_TRUCK: '사다리차',
  CRANE: '크레인',
  FORKLIFT: '지게차',
  OTHER: '기타',
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof CheckCircle }> = {
  VALID: { label: '유효', color: 'text-green-600 bg-green-50', icon: CheckCircle },
  INVALID: { label: '무효', color: 'text-red-600 bg-red-50', icon: XCircle },
  PENDING: { label: '검토 대기', color: 'text-yellow-600 bg-yellow-50', icon: Clock },
  UNKNOWN: { label: '확인 중', color: 'text-blue-600 bg-blue-50', icon: Clock },
};

const FIELD_LABELS: Record<string, string> = {
  licenseNumber: '면허번호',
  name: '성명',
  licenseTypeCode: '면허종류',
  businessNumber: '사업자등록번호',
  birth: '생년월일',
  lcnsNo: '자격번호',
  area: '지역',
  registrationNumber: '등록번호',
  vehicleNumber: '차량번호',
  insuranceNumber: '보험번호',
  expiryDate: '만료일',
  issueDate: '발급일',
  completionNumber: '이수번호',
  completionDate: '이수일',
  checkDate: '검진일',
  inspectionDate: '검사일/점검일',
};

// 서류 타입별 수동 입력 기본 필드
const DEFAULT_FIELDS: Record<string, Record<string, string>> = {
  LICENSE: { licenseNumber: '', name: '', expiryDate: '' },
  BUSINESS: { businessNumber: '', name: '' },
  CARGO: { lcnsNo: '', name: '', expiryDate: '' },
  KOSHA: { name: '', completionDate: '' },
  HEALTH_CHECK: { name: '', checkDate: '' },
  EQUIPMENT_REGISTRATION: { vehicleNumber: '', registrationNumber: '' },
  EQUIPMENT_INSURANCE: { insuranceNumber: '', expiryDate: '' },
  EQUIPMENT_NDT: { inspectionDate: '', expiryDate: '' },
  EQUIPMENT_SAFETY: { inspectionDate: '', expiryDate: '' },
};

export default function DriverDocumentsPage() {
  const user = useAuthStore(s => s.user);
  const isMaster = user?.orgRole === 'MASTER';
  const isRental = user?.accountType === 'RENTAL';
  const DRIVER_DOCS = isRental ? RENTAL_DRIVER_DOCS : SKY_DRIVER_DOCS;
  const EQUIPMENT_DOCS = isRental ? RENTAL_EQUIPMENT_DOCS : SKY_EQUIPMENT_DOCS;

  const [summary, setSummary] = useState<DriverVerificationSummary | null>(null);
  const [history, setHistory] = useState<DriverVerificationHistory[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadModal, setUploadModal] = useState<{ type: string; name: string; equipmentId?: number } | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [fileKey, setFileKey] = useState<string | null>(null);
  const [extractedFields, setExtractedFields] = useState<Record<string, string>>({});
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [summaryRes, historyRes, eqRes] = await Promise.all([
        getVerificationSummary(),
        getVerificationHistory(),
        isMaster ? getGroupEquipments() : getMyEquipments(),
      ]);
      if (summaryRes.success) setSummary(summaryRes.data);
      if (historyRes.success) setHistory(historyRes.data || []);
      if (eqRes.success && eqRes.data) {
        setEquipments(Array.isArray(eqRes.data) ? eqRes.data : []);
      }
    } catch (error) {
      console.error('Failed to fetch verifications:', error);
    } finally {
      setLoading(false);
    }
  }, [isMaster]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const getDocStatus = (type: string): VerificationTypeStatus | undefined => {
    return summary?.verifications?.[type];
  };

  const getEquipmentDocStatus = (equipmentId: number, type: string): VerificationTypeStatus | undefined => {
    const eqGroup = summary?.equipmentVerifications?.find(g => g.equipmentId === equipmentId);
    return eqGroup?.verifications?.[type];
  };

  const resetModal = () => {
    setUploadModal(null);
    setSelectedFile(null);
    setFileKey(null);
    setExtractedFields({});
    setPreviewImage(null);
  };

  // 기사 서류 업로드 (OCR 포함)
  const handleFileSelect = async (file: File) => {
    if (!uploadModal) return;

    // 장비 서류는 별도 처리
    if (uploadModal.equipmentId) {
      await handleEquipmentDocUpload(file);
      return;
    }

    setSelectedFile(file);
    setExtracting(true);
    setFileKey(null);
    setExtractedFields({});
    setPreviewImage(null);

    try {
      const res = await uploadDocument(uploadModal.type, file);
      if (res.success && res.data) {
        const data = res.data;
        setFileKey(data.fileKey || null);

        const fields: Record<string, string> = {};
        if (data.extractedFields && typeof data.extractedFields === 'object') {
          Object.entries(data.extractedFields).forEach(([k, v]) => {
            if (v !== null && v !== undefined && typeof v !== 'object') {
              fields[k] = String(v);
            }
          });
        }
        // OCR 필드가 비어있으면 기본 수동 입력 필드 표시
        if (Object.keys(fields).length === 0 && DEFAULT_FIELDS[uploadModal.type]) {
          setExtractedFields({ ...DEFAULT_FIELDS[uploadModal.type] });
        } else {
          setExtractedFields(fields);
        }

        if (data.maskedImageBase64) {
          const base64 = data.maskedImageBase64;
          setPreviewImage(base64.startsWith('data:') ? base64 : `data:image/jpeg;base64,${base64}`);
        }
      } else {
        setFileKey(res.data?.fileKey || null);
        // API 실패해도 기본 필드 표시
        if (DEFAULT_FIELDS[uploadModal.type]) {
          setExtractedFields({ ...DEFAULT_FIELDS[uploadModal.type] });
        }
      }
    } catch (error) {
      // OCR 완전 실패 시에도 기본 필드 표시
      if (DEFAULT_FIELDS[uploadModal.type]) {
        setExtractedFields({ ...DEFAULT_FIELDS[uploadModal.type] });
      }
    } finally {
      setExtracting(false);
    }
  };

  // 장비 서류 업로드 (OCR 없이 바로 제출)
  const handleEquipmentDocUpload = async (file: File) => {
    if (!uploadModal?.equipmentId) return;
    setSubmitting(true);
    try {
      const res = await uploadEquipmentDocument(uploadModal.equipmentId, uploadModal.type, file);
      if (res.success) {
        alert('장비 서류가 업로드되었습니다. 관리자 검토를 기다려주세요.');
        resetModal();
        fetchData();
      } else {
        alert(res.message || '업로드에 실패했습니다.');
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || '업로드에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFieldChange = (key: string, value: string) => {
    setExtractedFields(prev => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    if (!uploadModal) return;
    setSubmitting(true);
    try {
      let res;
      if (fileKey) {
        // 정상 경로: OCR 추출 성공 → fileKey + fields로 제출
        const submitData: Record<string, unknown> = {
          fileKey: fileKey,
          fields: extractedFields,
        };
        res = await submitVerification(uploadModal.type, submitData);
      } else if (selectedFile) {
        // fallback: OCR 실패 → 파일 직접 업로드
        res = await uploadDriverDocument(uploadModal.type, selectedFile);
      } else {
        alert('파일을 선택해주세요.');
        setSubmitting(false);
        return;
      }
      if (res.success) {
        alert('서류가 제출되었습니다. 관리자 검토를 기다려주세요.');
        resetModal();
        fetchData();
      } else {
        alert(res.message || '제출에 실패했습니다.');
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || '제출에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  };

  // 서류 상태 카운트
  const countByStatus = () => {
    const allStatuses: (VerificationTypeStatus | undefined)[] = [];

    // 기사 서류
    DRIVER_DOCS.forEach(d => allStatuses.push(getDocStatus(d.type)));

    // 장비별 서류
    equipments.forEach(eq => {
      EQUIPMENT_DOCS.forEach(d => allStatuses.push(getEquipmentDocStatus(eq.id, d.type)));
    });

    const valid = allStatuses.filter(s => s?.result === 'VALID').length;
    const pending = allStatuses.filter(s => s?.result && ['PENDING', 'UNKNOWN'].includes(s.result)).length;
    const total = DRIVER_DOCS.length + equipments.length * EQUIPMENT_DOCS.length;
    const notSubmitted = total - allStatuses.filter(s => s?.result).length;

    return { valid, pending, notSubmitted, total };
  };

  const renderDocRow = (
    item: { type: string; name: string },
    status: VerificationTypeStatus | undefined,
    equipmentId?: number,
  ) => {
    const statusKey = status?.result || '';
    const config = STATUS_CONFIG[statusKey];
    const Icon = config?.icon || AlertCircle;

    return (
      <div key={`${item.type}-${equipmentId || 'driver'}`} className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${config ? config.color : 'bg-gray-100 text-gray-400'}`}>
            <Icon size={18} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">{item.name}</p>
            {status ? (
              <p className="text-xs text-gray-500">
                {config?.label || statusKey}
                {status.verifiedAt && ` - ${formatDate(status.verifiedAt)}`}
              </p>
            ) : (
              <p className="text-xs text-gray-400">미제출</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status?.documentFileUrl && (
            <a href={status.documentFileUrl} target="_blank" rel="noopener noreferrer"
              className="p-2 text-gray-400 hover:text-blue-600">
              <ExternalLink size={16} />
            </a>
          )}
          <button
            onClick={() => setUploadModal({ type: item.type, name: item.name, equipmentId })}
            className="px-3 py-1.5 text-xs bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 font-medium"
          >
            {status ? '재등록' : '등록'}
          </button>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const stats = countByStatus();

  return (
    <div>
      <h1 className="text-xl font-bold text-gray-900 mb-4">서류 관리</h1>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: '유효', count: stats.valid, color: 'text-green-600 bg-green-50' },
          { label: '대기/확인 중', count: stats.pending, color: 'text-yellow-600 bg-yellow-50' },
          { label: '미제출', count: stats.notSubmitted, color: 'text-gray-600 bg-gray-50' },
        ].map(s => (
          <div key={s.label} className={`rounded-lg p-3 text-center ${s.color}`}>
            <p className="text-2xl font-bold">{s.count}</p>
            <p className="text-xs mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* 기사 서류 */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
          <User size={16} className="text-blue-600" />
          기사 서류
        </h2>
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 divide-y divide-gray-100">
          {DRIVER_DOCS.map(item => renderDocRow(item, getDocStatus(item.type)))}
        </div>
      </div>

      {/* 장비별 서류 */}
      {equipments.length > 0 ? (
        equipments.map(eq => (
          <div key={eq.id} className="mb-6">
            <h2 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
              <Truck size={16} className="text-green-600" />
              {eq.vehicleNumber || '장비'} ({TYPE_LABELS[eq.type] || eq.type}
              {eq.tonnage ? ` ${eq.tonnage}` : ''}
              {eq.maxHeight ? ` ${eq.maxHeight}m` : ''})
            </h2>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 divide-y divide-gray-100">
              {EQUIPMENT_DOCS.map(item => renderDocRow(item, getEquipmentDocStatus(eq.id, item.type), eq.id))}
            </div>
          </div>
        ))
      ) : (
        <div className="mb-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
            <Truck size={16} className="text-green-600" />
            장비 서류
          </h2>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
            <Truck size={32} className="mx-auto text-gray-300 mb-2" />
            <p className="text-sm text-gray-500">등록된 장비가 없습니다.</p>
            <p className="text-xs text-gray-400 mt-1">장비를 먼저 등록해주세요.</p>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {uploadModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">{uploadModal.name} 등록</h3>
              <button onClick={resetModal}
                className="p-1 text-gray-400 hover:text-gray-600">
                <span className="text-xl">&times;</span>
              </button>
            </div>

            {/* 장비 서류인 경우 안내 */}
            {uploadModal.equipmentId && (
              <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                <p className="text-xs text-blue-700">
                  {equipments.find(e => e.id === uploadModal.equipmentId)?.vehicleNumber || '장비'} 의 서류를 등록합니다.
                  업로드 후 관리자 검토를 거쳐 승인됩니다.
                </p>
              </div>
            )}

            {!selectedFile && !submitting ? (
              <label className="block border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/50">
                <Upload size={32} className="mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-600">파일을 선택하거나 드래그해주세요</p>
                <p className="text-xs text-gray-400 mt-1">JPG, PNG, PDF 지원</p>
                <input type="file" accept="image/*,.pdf" className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])} />
              </label>
            ) : submitting && uploadModal.equipmentId ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3" />
                <p className="text-sm text-gray-500">업로드 중...</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* File info */}
                {selectedFile && (
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <FileCheck size={20} className="text-blue-500" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{selectedFile.name}</p>
                      <p className="text-xs text-gray-500">{(selectedFile.size / 1024).toFixed(0)}KB</p>
                    </div>
                    <button onClick={() => { setSelectedFile(null); setFileKey(null); setExtractedFields({}); setPreviewImage(null); }}
                      className="text-xs text-red-500 hover:underline">변경</button>
                  </div>
                )}

                {extracting ? (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">서류 분석 중...</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {previewImage && (
                      <div>
                        <p className="text-xs text-gray-500 font-medium mb-2">분석 결과 미리보기</p>
                        <img src={previewImage} alt="문서 미리보기"
                          className="w-full rounded-lg border border-gray-200 max-h-48 object-contain bg-gray-50" />
                      </div>
                    )}

                    {Object.keys(extractedFields).length > 0 && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-1.5">
                          <Edit3 size={14} className="text-gray-500" />
                          <p className="text-xs text-gray-500 font-medium">추출된 정보 (수정 가능)</p>
                        </div>
                        {Object.entries(extractedFields).map(([key, value]) => (
                          <div key={key}>
                            <label className="block text-xs text-gray-500 mb-1">
                              {FIELD_LABELS[key] || key}
                            </label>
                            <input
                              type="text"
                              value={value}
                              onChange={(e) => handleFieldChange(key, e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <button
                      onClick={handleSubmit}
                      disabled={submitting || (!fileKey && !selectedFile)}
                      className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                    >
                      {submitting ? '제출 중...' : '서류 제출'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
