import { useEffect, useState } from 'react';
import { getAllDrivers, getPendingDrivers, approveDriver, rejectDriver, updateDriverGrade, createDriver, CreateDriverRequest, addEquipmentForDriver, deleteEquipmentForDriver } from '../api/admin';
import { Driver, VerificationStatus, EquipmentTypeLabels, DriverGrade, DriverGradeLabels } from '../types';
import { Check, X, Loader2, FileText, User, Phone, Mail, Star, Award, AlertTriangle, Eye, Search, Plus, Copy, Truck, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import dayjs from 'dayjs';

type TabType = 'all' | 'pending';

export default function DriversPage() {
  const [activeTab, setActiveTab] = useState<TabType>('pending');
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [showGradeModal, setShowGradeModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchDrivers = async () => {
    setLoading(true);
    try {
      const response = activeTab === 'pending'
        ? await getPendingDrivers()
        : await getAllDrivers();
      if (response.success && response.data) {
        setDrivers(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch drivers:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDrivers();
  }, [activeTab]);

  const handleApprove = async (id: number) => {
    if (!confirm('이 장비 공급사를 승인하시겠습니까?')) return;

    setProcessingId(id);
    try {
      const response = await approveDriver(id);
      if (response.success) {
        alert('승인이 완료되었습니다.');
        fetchDrivers();
      }
    } catch (error) {
      console.error('Failed to approve driver:', error);
      alert('승인 처리에 실패했습니다.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: number) => {
    const reason = prompt('거절 사유를 입력해주세요:');
    if (reason === null) return;

    setProcessingId(id);
    try {
      const response = await rejectDriver(id, reason);
      if (response.success) {
        alert('거절 처리가 완료되었습니다.');
        fetchDrivers();
      }
    } catch (error) {
      console.error('Failed to reject driver:', error);
      alert('거절 처리에 실패했습니다.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleGradeChange = (driver: Driver) => {
    setSelectedDriver(driver);
    setShowGradeModal(true);
  };

  const handleViewDetail = (driver: Driver) => {
    const width = 900;
    const height = 800;
    const left = (window.screen.width - width) / 2;
    const top = (window.screen.height - height) / 2;
    window.open(
      `/drivers/${driver.id}/verification?mode=view`,
      `driver_${driver.id}`,
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
    );
  };

  const handleGradeUpdate = async (driverId: number, grade: DriverGrade, reason?: string) => {
    try {
      const response = await updateDriverGrade(driverId, grade, reason);
      if (response.success) {
        setShowGradeModal(false);
        setSelectedDriver(null);
        fetchDrivers();
      }
    } catch (error) {
      console.error('Failed to update grade:', error);
      alert('등급 변경에 실패했습니다.');
    }
  };

  // 검색 필터 적용
  const filteredDrivers = drivers.filter((driver) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (driver.name || '').toLowerCase().includes(q) ||
      (driver.phone || '').toLowerCase().includes(q) ||
      (driver.email || '').toLowerCase().includes(q) ||
      (driver.businessName || '').toLowerCase().includes(q) ||
      (driver.businessRegistrationNumber || '').toLowerCase().includes(q) ||
      (driver.driverGroupName || '').toLowerCase().includes(q) ||
      (driver.equipments || []).some((eq) =>
        (EquipmentTypeLabels[eq.type] || '').toLowerCase().includes(q) ||
        (eq.vehicleNumber || '').toLowerCase().includes(q)
      )
    );
  });

  // 최신 가입순 정렬 (가장 늦게 가입한 사람이 위로)
  const sortedDrivers = [...filteredDrivers].sort((a, b) => {
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">장비 공급사 관리</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus size={18} />
          장비 공급사 추가
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-4">
        <button
          onClick={() => { setActiveTab('pending'); setSearchQuery(''); }}
          className={`px-4 py-2 rounded-lg font-medium ${
            activeTab === 'pending'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          승인 대기
          {activeTab === 'pending' && drivers.length > 0 && (
            <span className="ml-2 bg-blue-500 text-white text-xs px-1.5 py-0.5 rounded-full">{drivers.length}</span>
          )}
        </button>
        <button
          onClick={() => { setActiveTab('all'); setSearchQuery(''); }}
          className={`px-4 py-2 rounded-lg font-medium ${
            activeTab === 'all'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          전체 장비 공급사
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="이름, 전화번호, 이메일, 상호명, 장비, 차량번호 검색..."
          className="w-full pl-9 pr-8 py-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={16} />
          </button>
        )}
      </div>

      {/* Result count */}
      {searchQuery.trim() && (
        <p className="text-sm text-gray-500">
          검색 결과: {sortedDrivers.length}건
          {sortedDrivers.length !== drivers.length && ` / 전체 ${drivers.length}건`}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : sortedDrivers.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          {searchQuery.trim()
            ? '검색 결과가 없습니다.'
            : activeTab === 'pending'
              ? '승인 대기 중인 장비 공급사가 없습니다.'
              : '등록된 장비 공급사가 없습니다.'
          }
        </div>
      ) : activeTab === 'pending' ? (
        <div className="grid gap-4">
          {sortedDrivers.map((driver) => (
            <PendingDriverCard
              key={driver.id}
              driver={driver}
              onApprove={() => handleApprove(driver.id)}
              onReject={() => handleReject(driver.id)}
              processing={processingId === driver.id}
              onRefresh={fetchDrivers}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">장비 공급사</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">등급</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">평점</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">장비</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">상태</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">작업</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {sortedDrivers.map((driver) => (
                <DriverRow
                  key={driver.id}
                  driver={driver}
                  onGradeChange={() => handleGradeChange(driver)}
                  onViewDetail={() => handleViewDetail(driver)}
                  onRefresh={fetchDrivers}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showGradeModal && selectedDriver && (
        <GradeChangeModal
          driver={selectedDriver}
          onClose={() => {
            setShowGradeModal(false);
            setSelectedDriver(null);
          }}
          onSubmit={handleGradeUpdate}
        />
      )}

      {showCreateModal && (
        <CreateDriverModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            fetchDrivers();
          }}
        />
      )}

    </div>
  );
}

function DriverRow({
  driver,
  onGradeChange,
  onViewDetail,
  onRefresh,
}: {
  driver: Driver;
  onGradeChange: () => void;
  onViewDetail: () => void;
  onRefresh: () => void;
}) {
  const getGradeStyle = (grade?: DriverGrade) => {
    switch (grade) {
      case DriverGrade.GRADE_1:
        return 'bg-yellow-100 text-yellow-800';
      case DriverGrade.GRADE_2:
        return 'bg-blue-100 text-blue-800';
      case DriverGrade.GRADE_3:
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-500';
    }
  };

  return (
    <tr className="hover:bg-gray-50 cursor-pointer" onClick={onViewDetail}>
      <td className="px-6 py-4 whitespace-nowrap">
        <div className="flex items-center">
          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
            <User size={20} className="text-blue-600" />
          </div>
          <div className="ml-3">
            <p className="text-sm font-medium text-gray-900">
              {driver.name || '-'}
              <span className="ml-1 text-xs text-gray-400 font-normal">#{driver.id}</span>
            </p>
            <p className="text-sm text-gray-500">{driver.phone || '-'}</p>
          </div>
        </div>
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getGradeStyle(driver.grade)}`}>
          {driver.grade ? DriverGradeLabels[driver.grade] : '미설정'}
        </span>
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <div className="flex items-center gap-1">
          <Star size={16} className="text-yellow-500" />
          <span className="text-sm">{driver.averageRating?.toFixed(1) || '-'}</span>
          {driver.totalRatings > 0 && (
            <span className="text-xs text-gray-500">({driver.totalRatings})</span>
          )}
        </div>
      </td>
      <td className="px-6 py-4">
        <div className="flex flex-wrap gap-1 items-center">
          {driver.equipments?.map((eq, idx) => (
            <span key={idx} className="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs rounded">
              {EquipmentTypeLabels[eq.type]}
            </span>
          ))}
          <InlineEquipmentAdd driverId={driver.id} onAdded={onRefresh} />
        </div>
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <span
          className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getVerificationStyle(
            driver.verificationStatus
          )}`}
        >
          {getVerificationLabel(driver.verificationStatus)}
        </span>
        {driver.warningCount > 0 && (
          <span className="ml-2 inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
            <AlertTriangle size={12} className="mr-1" />
            경고 {driver.warningCount}
          </span>
        )}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-right">
        <div className="flex items-center gap-2 justify-end">
          <button
            onClick={(e) => { e.stopPropagation(); onViewDetail(); }}
            className="text-gray-600 hover:text-gray-900 text-sm font-medium flex items-center gap-1"
          >
            <Eye size={16} />
            상세
          </button>
          {driver.verificationStatus === VerificationStatus.VERIFIED && (
            <button
              onClick={(e) => { e.stopPropagation(); onGradeChange(); }}
              className="text-blue-600 hover:text-blue-900 text-sm font-medium flex items-center gap-1"
            >
              <Award size={16} />
              등급 변경
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

function PendingDriverCard({
  driver,
  onApprove,
  onReject,
  processing,
  onRefresh,
}: {
  driver: Driver;
  onApprove: () => void;
  onReject: () => void;
  processing: boolean;
  onRefresh: () => void;
}) {
  const handleCardClick = () => {
    const width = 900;
    const height = 800;
    const left = (window.screen.width - width) / 2;
    const top = (window.screen.height - height) / 2;
    window.open(
      `/drivers/${driver.id}/verification`,
      `driver_${driver.id}`,
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
    );
  };

  return (
    <div className="bg-white rounded-lg shadow p-4 cursor-pointer hover:shadow-md transition-shadow" onClick={handleCardClick}>
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <User size={24} className="text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">
                {driver.name || '-'}
                <span className="ml-2 text-sm text-gray-400 font-normal">#{driver.id}</span>
              </h3>
              <p className="text-sm text-gray-500">
                가입일: {dayjs(driver.createdAt).format('YYYY-MM-DD')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
            <div className="flex items-center gap-2 text-gray-600">
              <Mail size={16} />
              {driver.email || '-'}
            </div>
            <div className="flex items-center gap-2 text-gray-600">
              <Phone size={16} />
              {driver.phone || '-'}
            </div>
          </div>

          <div className="pt-3 border-t space-y-2">
            <h4 className="font-medium text-sm text-gray-700">제출 서류</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <DocumentItem
                label="사업자등록번호"
                value={driver.businessRegistrationNumber}
                hasImage={!!driver.businessRegistrationImage}
              />
              <DocumentItem
                label="운전면허번호"
                value={driver.driverLicenseNumber}
                hasImage={!!driver.driverLicenseImage}
              />
            </div>
          </div>

          <div className="pt-3 border-t space-y-2">
            <EquipmentManager driver={driver} onRefresh={onRefresh} />
          </div>

          <div className="pt-3 border-t">
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getVerificationStyle(
                driver.verificationStatus
              )}`}
            >
              {getVerificationLabel(driver.verificationStatus)}
            </span>
          </div>
        </div>

        <div className="flex lg:flex-col gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); onApprove(); }}
            disabled={processing}
            className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
          >
            {processing ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
            승인
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onReject(); }}
            disabled={processing}
            className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
          >
            {processing ? <Loader2 size={18} className="animate-spin" /> : <X size={18} />}
            거절
          </button>
        </div>
      </div>
    </div>
  );
}

function GradeChangeModal({
  driver,
  onClose,
  onSubmit,
}: {
  driver: Driver;
  onClose: () => void;
  onSubmit: (driverId: number, grade: DriverGrade, reason?: string) => Promise<void>;
}) {
  const [grade, setGrade] = useState<DriverGrade>(driver.grade || DriverGrade.GRADE_3);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await onSubmit(driver.id, grade, reason);
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h2 className="text-xl font-bold mb-4">장비 공급사 등급 변경</h2>
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <p className="text-sm text-gray-600">장비 공급사: <span className="font-medium text-gray-900">{driver.name}</span></p>
          <p className="text-sm text-gray-600">현재 등급: <span className="font-medium text-gray-900">{driver.grade ? DriverGradeLabels[driver.grade] : '미설정'}</span></p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">변경할 등급 *</label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value as DriverGrade)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            >
              {Object.entries(DriverGradeLabels).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">변경 사유</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              rows={3}
              placeholder="등급 변경 사유를 입력하세요"
            />
          </div>
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? '변경 중...' : '등급 변경'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DocumentItem({
  label,
  value,
  hasImage,
}: {
  label: string;
  value?: string;
  hasImage: boolean;
}) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <FileText size={16} className={hasImage ? 'text-green-600' : 'text-gray-400'} />
      <span className="text-gray-600">{label}:</span>
      <span className="font-medium">{value || '-'}</span>
      {hasImage && <span className="text-xs text-green-600">(이미지 첨부됨)</span>}
    </div>
  );
}

function getVerificationStyle(status: VerificationStatus) {
  switch (status) {
    case VerificationStatus.PENDING:
      return 'bg-yellow-100 text-yellow-800';
    case VerificationStatus.VERIFYING:
      return 'bg-blue-100 text-blue-800';
    case VerificationStatus.VERIFIED:
      return 'bg-green-100 text-green-800';
    case VerificationStatus.FAILED:
    case VerificationStatus.REJECTED:
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

function getVerificationLabel(status: VerificationStatus) {
  switch (status) {
    case VerificationStatus.PENDING:
      return '검증 대기';
    case VerificationStatus.VERIFYING:
      return '검증 중';
    case VerificationStatus.VERIFIED:
      return '검증 완료';
    case VerificationStatus.FAILED:
      return '검증 실패';
    case VerificationStatus.REJECTED:
      return '검증 거절';
    default:
      return status;
  }
}

function CreateDriverModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState<CreateDriverRequest>({
    name: '',
    email: '',
    phone: '',
    password: '11112222',
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload: CreateDriverRequest = {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
      };
      if (formData.password && formData.password.length >= 8) {
        payload.password = formData.password;
      }
      if (formData.equipmentType) {
        payload.equipmentType = formData.equipmentType;
        payload.vehicleNumber = formData.vehicleNumber;
        payload.model = formData.model;
        if (formData.equipmentType === 'AERIAL_PLATFORM') {
          payload.maxHeight = formData.maxHeight;
        } else {
          payload.tonnage = formData.tonnage;
        }
      }
      const response = await createDriver(payload);
      if (response.success && response.data) {
        setResult({
          email: formData.email,
          password: formData.password || '11112222',
        });
      }
    } catch (error: any) {
      const msg = error?.response?.data?.message || '장비 공급사 계정 생성에 실패했습니다.';
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!result) return;
    const text = `이메일: ${result.email}\n비밀번호: ${result.password}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h2 className="text-xl font-bold mb-4">장비 공급사 계정 생성</h2>

        {result ? (
          <div className="space-y-4">
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-800 font-medium mb-3">장비 공급사 계정이 생성되었습니다!</p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">이메일:</span>
                  <span className="font-medium">{result.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">초기 비밀번호:</span>
                  <span className="font-mono font-medium">{result.password}</span>
                </div>
              </div>
            </div>
            <p className="text-xs text-gray-500">
              이 정보를 장비 공급사에게 전달해주세요. 초기 비밀번호는 다시 확인할 수 없습니다.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleCopy}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                <Copy size={16} />
                {copied ? '복사됨!' : '계정정보 복사'}
              </button>
              <button
                onClick={onSuccess}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                확인
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이름 *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="장비 공급사 이름"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이메일 *</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="example@email.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">전화번호 *</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="010-0000-0000"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">비밀번호</label>
              <input
                type="text"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="8자 이상"
                minLength={8}
              />
              <p className="text-xs text-gray-500 mt-1">기본값: 11112222</p>
            </div>

            <hr />
            <h3 className="font-medium text-gray-900">장비 정보</h3>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">장비 유형</label>
              <select
                value={formData.equipmentType || ''}
                onChange={(e) => setFormData({ ...formData, equipmentType: e.target.value || undefined, tonnage: undefined, maxHeight: undefined })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">장비 없음</option>
                <option value="AERIAL_PLATFORM">고소작업대</option>
                <option value="HIGH_LIFT_TRUCK">고소작업차</option>
              </select>
            </div>

            {formData.equipmentType && (
              <>
                {formData.equipmentType === 'AERIAL_PLATFORM' ? (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">작업 높이 *</label>
                    <select
                      value={formData.maxHeight || ''}
                      onChange={(e) => setFormData({ ...formData, maxHeight: Number(e.target.value) || undefined })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      <option value="">선택하세요</option>
                      {[7, 10, 12, 15].map(m => (
                        <option key={m} value={m}>{m}m</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">톤수 *</label>
                    <select
                      value={formData.tonnage || ''}
                      onChange={(e) => setFormData({ ...formData, tonnage: e.target.value || undefined })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      <option value="">선택하세요</option>
                      {['1톤 (12미터)', '2.5톤 (18미터)', '3.5톤 (23미터)', '5톤 (40미터)', '16톤이상'].map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">차량 번호</label>
                  <input
                    type="text"
                    value={formData.vehicleNumber || ''}
                    onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="예: 12가 3456"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">모델명</label>
                  <input
                    type="text"
                    value={formData.model || ''}
                    onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="예: S-1930E"
                  />
                </div>
              </>
            )}

            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? '생성 중...' : '장비 공급사 생성'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// 승인 대기 카드용 장비 관리 (토글 방식)
function EquipmentManager({ driver, onRefresh }: { driver: Driver; onRefresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [eqType, setEqType] = useState('AERIAL_PLATFORM');
  const [model, setModel] = useState('');
  const [tonnage, setTonnage] = useState('');
  const [maxHeight, setMaxHeight] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdd = async () => {
    setLoading(true);
    try {
      const res = await addEquipmentForDriver(driver.id, {
        type: eqType,
        model: model || undefined,
        tonnage: tonnage || undefined,
        maxHeight: maxHeight ? parseFloat(maxHeight) : undefined,
        vehicleNumber: vehicleNumber || undefined,
      });
      if (res.success) {
        setAdding(false);
        setModel(''); setTonnage(''); setMaxHeight(''); setVehicleNumber('');
        onRefresh();
      }
    } catch { alert('장비 추가 실패'); }
    finally { setLoading(false); }
  };

  const handleDelete = async (eqId: number) => {
    if (!confirm('이 장비를 삭제하시겠습니까?')) return;
    try {
      await deleteEquipmentForDriver(driver.id, eqId);
      onRefresh();
    } catch { alert('장비 삭제 실패'); }
  };

  return (
    <div>
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-blue-600"
      >
        <Truck size={16} />
        보유 장비 ({driver.equipments?.length || 0})
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {open && (
        <div className="mt-2 space-y-2" onClick={(e) => e.stopPropagation()}>
          {driver.equipments?.map((eq) => (
            <div key={eq.id} className="flex items-center justify-between bg-gray-50 rounded px-3 py-1.5">
              <span className="text-sm">
                {EquipmentTypeLabels[eq.type]}
                {eq.model && ` - ${eq.model}`}
                {eq.tonnage && ` (${eq.tonnage})`}
                {eq.vehicleNumber && ` [${eq.vehicleNumber}]`}
              </span>
              <button onClick={() => handleDelete(eq.id)} className="text-red-400 hover:text-red-600">
                <Trash2 size={14} />
              </button>
            </div>
          ))}

          {!adding ? (
            <button
              onClick={() => setAdding(true)}
              className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
            >
              <Plus size={14} /> 장비 추가
            </button>
          ) : (
            <div className="bg-blue-50 rounded-lg p-3 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <select value={eqType} onChange={(e) => setEqType(e.target.value)}
                  className="text-sm border rounded px-2 py-1.5">
                  <option value="AERIAL_PLATFORM">고소작업대</option>
                  <option value="HIGH_LIFT_TRUCK">고소작업차</option>
                  <option value="SCISSOR_LIFT">시저리프트</option>
                  <option value="BOOM_LIFT">붐리프트</option>
                  <option value="LADDER_TRUCK">사다리차</option>
                  <option value="CRANE">크레인</option>
                  <option value="FORKLIFT">지게차</option>
                </select>
                <input placeholder="차량번호" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)}
                  className="text-sm border rounded px-2 py-1.5" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input placeholder="모델명" value={model} onChange={(e) => setModel(e.target.value)}
                  className="text-sm border rounded px-2 py-1.5" />
                <input placeholder="톤수" value={tonnage} onChange={(e) => setTonnage(e.target.value)}
                  className="text-sm border rounded px-2 py-1.5" />
                <input placeholder="최대높이(m)" value={maxHeight} onChange={(e) => setMaxHeight(e.target.value)}
                  className="text-sm border rounded px-2 py-1.5" type="number" />
              </div>
              <div className="flex gap-2">
                <button onClick={handleAdd} disabled={loading}
                  className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50">
                  {loading ? '추가 중...' : '추가'}
                </button>
                <button onClick={() => setAdding(false)}
                  className="px-3 py-1 border text-sm rounded text-gray-600 hover:bg-gray-50">
                  취소
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// 전체 장비 공급사 테이블용 인라인 장비 추가 버튼
function InlineEquipmentAdd({ driverId, onAdded }: { driverId: number; onAdded: () => void }) {
  const [show, setShow] = useState(false);
  const [eqType, setEqType] = useState('AERIAL_PLATFORM');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdd = async () => {
    setLoading(true);
    try {
      const res = await addEquipmentForDriver(driverId, { type: eqType, vehicleNumber: vehicleNumber || undefined });
      if (res.success) {
        setShow(false);
        setVehicleNumber('');
        onAdded();
      }
    } catch { alert('장비 추가 실패'); }
    finally { setLoading(false); }
  };

  if (!show) {
    return (
      <button onClick={(e) => { e.stopPropagation(); setShow(true); }}
        className="p-0.5 text-gray-400 hover:text-blue-600 rounded" title="장비 추가">
        <Plus size={14} />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <select value={eqType} onChange={(e) => setEqType(e.target.value)}
        className="text-xs border rounded px-1 py-0.5">
        <option value="AERIAL_PLATFORM">고소작업대</option>
        <option value="HIGH_LIFT_TRUCK">고소작업차</option>
        <option value="SCISSOR_LIFT">시저리프트</option>
        <option value="BOOM_LIFT">붐리프트</option>
      </select>
      <input placeholder="차량번호" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)}
        className="text-xs border rounded px-1 py-0.5 w-24" />
      <button onClick={handleAdd} disabled={loading}
        className="text-xs px-1.5 py-0.5 bg-blue-600 text-white rounded disabled:opacity-50">
        {loading ? '...' : '추가'}
      </button>
      <button onClick={() => setShow(false)} className="text-xs text-gray-400 hover:text-gray-600">
        <X size={12} />
      </button>
    </div>
  );
}

