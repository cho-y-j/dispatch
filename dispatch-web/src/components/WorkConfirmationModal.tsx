import { useState, useEffect } from 'react';
import { X, FileText, MapPin, Clock, User, Building2, Phone, Download, CheckCircle } from 'lucide-react';
import { useWorkConfirmationStore } from '../store/workConfirmationStore';
import { getWorkReport } from '../api/workReport';
import { WorkReport } from '../types';

export function WorkConfirmationModal() {
  const { isOpen, dispatchId, closeModal } = useWorkConfirmationStore();
  const [workReport, setWorkReport] = useState<WorkReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && dispatchId) {
      loadWorkReport();
    }
  }, [isOpen, dispatchId]);

  const loadWorkReport = async () => {
    if (!dispatchId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await getWorkReport(dispatchId);
      if (response.success && response.data) {
        setWorkReport(response.data);
      } else {
        setError('작업확인서를 불러올 수 없습니다.');
      }
    } catch (err) {
      console.error('Failed to load work report:', err);
      setError('작업확인서를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setWorkReport(null);
    setError(null);
    closeModal();
  };

  const formatDateTime = (dateString?: string) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 transition-opacity"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <FileText className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">작업 확인서</h2>
                <p className="text-sm text-gray-500">배차 #{dispatchId}</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 max-h-[70vh] overflow-y-auto">
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
              </div>
            ) : error ? (
              <div className="text-center py-12">
                <p className="text-red-500">{error}</p>
                <button
                  onClick={loadWorkReport}
                  className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  다시 시도
                </button>
              </div>
            ) : workReport ? (
              <div className="space-y-6">
                {/* 작업 정보 */}
                <Section title="작업 정보">
                  <InfoRow
                    icon={<MapPin className="w-4 h-4" />}
                    label="현장 주소"
                    value={workReport.siteAddress}
                    subValue={workReport.siteDetail}
                  />
                  <InfoRow
                    icon={<Clock className="w-4 h-4" />}
                    label="작업 일시"
                    value={`${workReport.workDate} ${workReport.workTime}`}
                  />
                  <InfoRow
                    label="장비 타입"
                    value={workReport.equipmentTypeName || '-'}
                  />
                  {workReport.workDescription && (
                    <InfoRow
                      label="작업 내용"
                      value={workReport.workDescription}
                    />
                  )}
                </Section>

                {/* 설치 협력사 정보 */}
                <Section title="설치 협력사 정보">
                  <InfoRow
                    icon={<Building2 className="w-4 h-4" />}
                    label="설치 협력사"
                    value={workReport.companyName || '-'}
                  />
                  <InfoRow
                    icon={<User className="w-4 h-4" />}
                    label="담당자"
                    value={workReport.staffName}
                  />
                  <InfoRow
                    icon={<Phone className="w-4 h-4" />}
                    label="연락처"
                    value={workReport.staffPhone}
                  />
                </Section>

                {/* 장비 공급사 정보 */}
                <Section title="장비 공급사 정보">
                  <InfoRow
                    icon={<User className="w-4 h-4" />}
                    label="장비 공급사명"
                    value={workReport.driverName}
                  />
                  <InfoRow
                    icon={<Phone className="w-4 h-4" />}
                    label="연락처"
                    value={workReport.driverPhone}
                  />
                </Section>

                {/* 요금 정보 */}
                <Section title="요금 정보">
                  <div className="grid grid-cols-2 gap-4">
                    <InfoRow
                      label="기본 요금"
                      value={workReport.originalPrice ? `${workReport.originalPrice.toLocaleString()}원` : '-'}
                    />
                    <InfoRow
                      label="최종 요금"
                      value={workReport.finalPrice ? `${workReport.finalPrice.toLocaleString()}원` : '-'}
                      highlight
                    />
                  </div>
                </Section>

                {/* 작업 시간 */}
                <Section title="작업 시간">
                  <div className="grid grid-cols-2 gap-4">
                    <InfoRow label="매칭 시간" value={formatDateTime(workReport.matchedAt)} />
                    <InfoRow label="출발 시간" value={formatDateTime(workReport.departedAt)} />
                    <InfoRow label="도착 시간" value={formatDateTime(workReport.arrivedAt)} />
                    <InfoRow label="작업 시작" value={formatDateTime(workReport.workStartedAt)} />
                    <InfoRow label="작업 완료" value={formatDateTime(workReport.completedAt)} />
                  </div>
                </Section>

                {/* 서명 정보 */}
                <Section title="서명 정보">
                  <div className="grid grid-cols-3 gap-4">
                    <SignatureBox
                      label="장비 공급사 서명"
                      signature={workReport.driverSignature}
                      signedAt={workReport.driverSignedAt}
                    />
                    <SignatureBox
                      label="현장 담당자 서명"
                      signature={workReport.clientSignature}
                      name={workReport.clientName}
                      signedAt={workReport.clientSignedAt}
                    />
                    <SignatureBox
                      label="설치 협력사 확인"
                      signature={workReport.companySignature}
                      name={workReport.companySignedBy}
                      signedAt={workReport.companySignedAt}
                      confirmed={workReport.companyConfirmed}
                    />
                  </div>
                </Section>

                {/* 메모 */}
                {workReport.workNotes && (
                  <Section title="작업 메모">
                    <p className="text-gray-700 whitespace-pre-wrap">{workReport.workNotes}</p>
                  </Section>
                )}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">
                작업확인서 정보가 없습니다.
              </div>
            )}
          </div>

          {/* Footer */}
          {workReport && (
            <div className="flex items-center justify-between p-6 border-t bg-gray-50 rounded-b-2xl">
              <div className="text-sm text-gray-500">
                상태: <span className="font-medium text-gray-700">{workReport.status}</span>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleClose}
                  className="px-4 py-2 text-gray-700 bg-white border rounded-lg hover:bg-gray-50"
                >
                  닫기
                </button>
                {workReport.workReportUrl && (
                  <a
                    href={workReport.workReportUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    <Download className="w-4 h-4" />
                    PDF 다운로드
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ========================================
// Helper Components
// ========================================
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
        {title}
      </h3>
      <div className="bg-gray-50 rounded-lg p-4 space-y-3">{children}</div>
    </div>
  );
}

interface InfoRowProps {
  icon?: React.ReactNode;
  label: string;
  value: string;
  subValue?: string;
  highlight?: boolean;
}

function InfoRow({ icon, label, value, subValue, highlight }: InfoRowProps) {
  return (
    <div className="flex items-start gap-3">
      {icon && <span className="text-gray-400 mt-0.5">{icon}</span>}
      <div className="flex-1">
        <p className="text-sm text-gray-500">{label}</p>
        <p className={`font-medium ${highlight ? 'text-blue-600 text-lg' : 'text-gray-900'}`}>
          {value}
        </p>
        {subValue && <p className="text-sm text-gray-500">{subValue}</p>}
      </div>
    </div>
  );
}

interface SignatureBoxProps {
  label: string;
  signature?: string;
  name?: string;
  signedAt?: string;
  confirmed?: boolean;
}

function SignatureBox({ label, signature, name, signedAt, confirmed }: SignatureBoxProps) {
  const isSigned = !!signature || confirmed;

  return (
    <div className="text-center">
      <p className="text-sm text-gray-500 mb-2">{label}</p>
      <div
        className={`h-24 border-2 rounded-lg flex items-center justify-center ${
          isSigned ? 'border-green-300 bg-green-50' : 'border-gray-200 bg-white'
        }`}
      >
        {signature ? (
          <img src={signature} alt={label} className="max-h-20 max-w-full" />
        ) : isSigned ? (
          <CheckCircle className="w-8 h-8 text-green-500" />
        ) : (
          <span className="text-gray-400 text-sm">미서명</span>
        )}
      </div>
      {name && <p className="text-sm text-gray-700 mt-1">{name}</p>}
      {signedAt && (
        <p className="text-xs text-gray-400">
          {new Date(signedAt).toLocaleString('ko-KR')}
        </p>
      )}
    </div>
  );
}

export default WorkConfirmationModal;
