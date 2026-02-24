import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  getDriverVerificationSummary,
  getDriverVerificationHistory,
  approveDriver,
  rejectDriver,
} from '../api/admin';
import {
  DriverVerificationSummary,
  DriverVerificationHistory,
  VerifyResult,
  VerifyResultLabels,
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
} from 'lucide-react';

const VerificationTypeLabels: Record<string, string> = {
  LICENSE: '운전면허',
  BUSINESS: '사업자등록증',
  CARGO: '화물운송자격',
  KOSHA: 'KOSHA 이수증',
  HEALTH_CHECK: '건강검진',
  EQUIPMENT_REGISTRATION: '장비등록증',
  EQUIPMENT_INSURANCE: '장비보험',
  EQUIPMENT_NDT: '비파괴검사',
  EQUIPMENT_SAFETY: '안전검사',
};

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

  const handleApproveDriver = async () => {
    if (!driverId) return;
    if (!confirm('이 장비 공급사를 승인하시겠습니까?')) return;

    setActionLoading('approve');
    try {
      const res = await approveDriver(Number(driverId));
      if (res.success) {
        alert('승인이 완료되었습니다.');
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

  const getResultIcon = (result: string | undefined) => {
    switch (result) {
      case 'VALID':
        return <CheckCircle className="text-green-500" size={20} />;
      case 'INVALID':
        return <XCircle className="text-red-500" size={20} />;
      case 'UNKNOWN':
        return <Clock className="text-yellow-500" size={20} />;
      default:
        return <AlertCircle className="text-gray-400" size={20} />;
    }
  };

  const getResultLabel = (result: string | undefined): string => {
    if (!result) return '미검증';
    return VerifyResultLabels[result as VerifyResult] || result;
  };

  const getResultStyle = (result: string | undefined): string => {
    switch (result) {
      case 'VALID':
        return 'bg-green-100 text-green-800';
      case 'INVALID':
        return 'bg-red-100 text-red-800';
      case 'UNKNOWN':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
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

  const verificationTypes = Object.keys(VerificationTypeLabels);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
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

        {/* Verifications Grid */}
        <div className="grid gap-4">
          {verificationTypes.map((type) => {
            const verification = summary.verifications?.[type];
            const typeHistory = history.filter((h) => h.verificationType === type);
            const latestHistory = typeHistory[0];

            return (
              <div key={type} className="bg-white rounded-lg shadow-sm p-5">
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

                  {/* File Link */}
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

                {/* Verification Date */}
                {verification?.verifiedAt && (
                  <p className="mt-2 text-xs text-gray-400">
                    최근 검증: {new Date(verification.verifiedAt).toLocaleString('ko-KR')}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Approve / Reject Buttons - 승인대기 장비 공급사만 표시 */}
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
                승인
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
                거절
              </button>
            </div>
          </div>
        )}

        {/* History - 주석 처리 */}
        {/*
        {history.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm p-6 mt-6">
            <h3 className="font-semibold text-gray-900 mb-4">검증 이력</h3>
            <div className="space-y-3">
              {history.slice(0, 10).map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div className="flex items-center gap-3">
                    {getResultIcon(String(item.result))}
                    <div>
                      <span className="font-medium text-gray-900">
                        {VerificationTypeLabels[item.verificationType] || item.verificationType}
                      </span>
                      {item.message && (
                        <p className="text-sm text-gray-500">{item.message}</p>
                      )}
                    </div>
                  </div>
                  <span className="text-sm text-gray-400">
                    {new Date(item.createdAt).toLocaleString('ko-KR')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        */}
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
    </div>
  );
}
