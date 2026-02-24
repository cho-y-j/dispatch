import { useState, useEffect, useCallback } from 'react';
import { FileCheck, Upload, CheckCircle, XCircle, Clock, AlertCircle, ExternalLink, Edit3 } from 'lucide-react';
import { getVerificationSummary, getVerificationHistory, uploadDocument, submitVerification } from '../../api/driver';
import { VerificationType, DriverVerificationSummary, DriverVerificationHistory } from '../../types';

const DOCUMENT_CATEGORIES = [
  {
    label: '장비 공급사 서류',
    items: [
      { type: VerificationType.LICENSE, name: '운전면허' },
      { type: VerificationType.BUSINESS, name: '사업자등록' },
      { type: VerificationType.CARGO, name: '화물운송자격' },
      { type: VerificationType.KOSHA, name: 'KOSHA 이수증' },
      { type: VerificationType.HEALTH_CHECK, name: '건강검진' },
    ],
  },
  {
    label: '장비 서류',
    items: [
      { type: VerificationType.EQUIPMENT_REGISTRATION, name: '자동차 등록증' },
      { type: VerificationType.EQUIPMENT_INSURANCE, name: '보험증서' },
      { type: VerificationType.EQUIPMENT_NDT, name: '비파괴 검사' },
      { type: VerificationType.EQUIPMENT_SAFETY, name: '안전점검' },
    ],
  },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof CheckCircle }> = {
  VALID: { label: '유효', color: 'text-green-600 bg-green-50', icon: CheckCircle },
  INVALID: { label: '무효', color: 'text-red-600 bg-red-50', icon: XCircle },
  PENDING: { label: '확인 대기', color: 'text-yellow-600 bg-yellow-50', icon: Clock },
  UNKNOWN: { label: '확인 중', color: 'text-blue-600 bg-blue-50', icon: Clock },
};

// OCR 추출 필드의 한글 라벨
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
};

export default function DriverDocumentsPage() {
  const [summary, setSummary] = useState<DriverVerificationSummary | null>(null);
  const [history, setHistory] = useState<DriverVerificationHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadModal, setUploadModal] = useState<{ type: string; name: string } | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // 추출 결과를 구조화하여 저장
  const [fileKey, setFileKey] = useState<string | null>(null);
  const [extractedFields, setExtractedFields] = useState<Record<string, string>>({});
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [summaryRes, historyRes] = await Promise.all([
        getVerificationSummary(),
        getVerificationHistory(),
      ]);
      if (summaryRes.success) setSummary(summaryRes.data);
      if (historyRes.success) setHistory(historyRes.data || []);
    } catch (error) {
      console.error('Failed to fetch verifications:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const getDocStatus = (type: string) => {
    const v = summary?.verifications?.[type];
    if (!v) return null;
    return v;
  };

  const getLatestHistory = (type: string) => {
    return history
      .filter(h => h.verificationType === type)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  };

  const resetModal = () => {
    setUploadModal(null);
    setSelectedFile(null);
    setFileKey(null);
    setExtractedFields({});
    setPreviewImage(null);
  };

  const handleFileSelect = async (file: File) => {
    if (!uploadModal) return;
    setSelectedFile(file);
    setExtracting(true);
    setFileKey(null);
    setExtractedFields({});
    setPreviewImage(null);

    try {
      const res = await uploadDocument(uploadModal.type, file);
      if (res.success && res.data) {
        const data = res.data;
        // fileKey 저장
        setFileKey(data.fileKey || null);

        // extractedFields 파싱 - 중첩 객체 처리
        const fields: Record<string, string> = {};
        if (data.extractedFields && typeof data.extractedFields === 'object') {
          Object.entries(data.extractedFields).forEach(([k, v]) => {
            if (v !== null && v !== undefined && typeof v !== 'object') {
              fields[k] = String(v);
            }
          });
        }
        setExtractedFields(fields);

        // 마스킹 이미지 미리보기
        if (data.maskedImageBase64) {
          const base64 = data.maskedImageBase64;
          setPreviewImage(base64.startsWith('data:') ? base64 : `data:image/jpeg;base64,${base64}`);
        }
      } else {
        // 파일은 올라갔지만 OCR 실패
        setFileKey(res.data?.fileKey || null);
      }
    } catch (error) {
      console.error('OCR extraction failed:', error);
    } finally {
      setExtracting(false);
    }
  };

  const handleFieldChange = (key: string, value: string) => {
    setExtractedFields(prev => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    if (!uploadModal) return;
    setSubmitting(true);
    try {
      // 백엔드가 기대하는 구조: { fileKey, fields, nameMismatch }
      const submitData: Record<string, unknown> = {
        fileKey: fileKey,
        fields: extractedFields,
      };
      const res = await submitVerification(uploadModal.type, submitData);
      if (res.success) {
        alert('서류가 제출되었습니다. 검증 결과를 기다려주세요.');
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

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-xl font-bold text-gray-900 mb-4">서류 관리</h1>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: '유효', count: Object.values(summary?.verifications || {}).filter((v: any) => v.result === 'VALID').length, color: 'text-green-600 bg-green-50' },
          { label: '대기/확인 중', count: Object.values(summary?.verifications || {}).filter((v: any) => ['PENDING', 'UNKNOWN'].includes(v.result)).length, color: 'text-yellow-600 bg-yellow-50' },
          { label: '미제출', count: 9 - Object.keys(summary?.verifications || {}).length, color: 'text-gray-600 bg-gray-50' },
        ].map(s => (
          <div key={s.label} className={`rounded-lg p-3 text-center ${s.color}`}>
            <p className="text-2xl font-bold">{s.count}</p>
            <p className="text-xs mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Document Categories */}
      {DOCUMENT_CATEGORIES.map(cat => (
        <div key={cat.label} className="mb-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-2">{cat.label}</h2>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 divide-y divide-gray-100">
            {cat.items.map(item => {
              const status = getDocStatus(item.type);
              const latestHist = getLatestHistory(item.type);
              const statusKey = status?.result || '';
              const config = STATUS_CONFIG[statusKey];
              const Icon = config?.icon || AlertCircle;

              return (
                <div key={item.type} className="p-4 flex items-center justify-between">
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
                          {status.message && ` (${status.message})`}
                        </p>
                      ) : latestHist ? (
                        <p className="text-xs text-gray-500">
                          마지막 제출: {formatDate(latestHist.createdAt)}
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
                      onClick={() => setUploadModal({ type: item.type, name: item.name })}
                      className="px-3 py-1.5 text-xs bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 font-medium"
                    >
                      {status ? '재등록' : '등록'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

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

            {!selectedFile ? (
              <label className="block border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/50">
                <Upload size={32} className="mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-600">파일을 선택하거나 드래그해주세요</p>
                <p className="text-xs text-gray-400 mt-1">JPG, PNG, PDF 지원</p>
                <input type="file" accept="image/*,.pdf" className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])} />
              </label>
            ) : (
              <div className="space-y-4">
                {/* File info */}
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                  <FileCheck size={20} className="text-blue-500" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{selectedFile.name}</p>
                    <p className="text-xs text-gray-500">{(selectedFile.size / 1024).toFixed(0)}KB</p>
                  </div>
                  <button onClick={() => { setSelectedFile(null); setFileKey(null); setExtractedFields({}); setPreviewImage(null); }}
                    className="text-xs text-red-500 hover:underline">변경</button>
                </div>

                {extracting ? (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">서류 분석 중...</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Image preview */}
                    {previewImage && (
                      <div>
                        <p className="text-xs text-gray-500 font-medium mb-2">분석 결과 미리보기</p>
                        <img src={previewImage} alt="문서 미리보기"
                          className="w-full rounded-lg border border-gray-200 max-h-48 object-contain bg-gray-50" />
                      </div>
                    )}

                    {/* Editable extracted fields */}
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

                    {/* No OCR fields - just file uploaded */}
                    {Object.keys(extractedFields).length === 0 && !extracting && (
                      <div className="text-center py-2">
                        <p className="text-sm text-gray-500">파일이 업로드되었습니다.</p>
                        <p className="text-xs text-gray-400 mt-1">자동 추출 정보가 없으면 관리자가 수동 확인합니다.</p>
                      </div>
                    )}

                    {/* Submit button */}
                    <button
                      onClick={handleSubmit}
                      disabled={submitting || (!fileKey && Object.keys(extractedFields).length === 0)}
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
