import { Dispatch, DispatchStatusLabels, EquipmentTypeLabels } from '../types';
import { X, FileText, Building2, Truck, User } from 'lucide-react';
import dayjs from 'dayjs';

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

export default function DispatchDetailModal({
  dispatch,
  onClose,
  onCancel,
}: {
  dispatch: Dispatch;
  onClose: () => void;
  onCancel?: () => void;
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
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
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

          {/* 취소 버튼 */}
          {onCancel && (
            <div className="pt-4 border-t">
              <button
                onClick={onCancel}
                className="w-full py-3 bg-red-50 text-red-600 rounded-lg font-medium hover:bg-red-100 transition-colors border border-red-200"
              >
                배차 취소
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
