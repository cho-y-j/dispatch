import { useEffect, useState } from 'react';
import { getAllDrivers } from '../api/admin';
import {
  Driver,
  VerificationStatus,
  EquipmentTypeLabels,
} from '../types';
import { Search, User, Phone, Mail, ShieldCheck, ShieldX, ShieldAlert, Loader2, Truck } from 'lucide-react';

export default function PersonnelPage() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchDrivers();
  }, []);

  const fetchDrivers = async () => {
    setLoading(true);
    try {
      const response = await getAllDrivers();
      if (response.success && response.data) {
        setDrivers(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch drivers:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredDrivers = drivers.filter((driver) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      (driver.name && driver.name.toLowerCase().includes(q)) ||
      (driver.phone && driver.phone.replace(/-/g, '').includes(q.replace(/-/g, '')))
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">인원 관리</h1>
        <span className="text-sm text-gray-500">
          총 {filteredDrivers.length}명
          {searchQuery && ` (전체 ${drivers.length}명)`}
        </span>
      </div>

      {/* 검색 */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="이름 또는 전화번호로 검색..."
          className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin text-blue-600" size={32} />
        </div>
      ) : filteredDrivers.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          {searchQuery ? '검색 결과가 없습니다.' : '등록된 장비 공급사가 없습니다.'}
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredDrivers.map((driver) => (
            <DriverCard key={driver.id} driver={driver} />
          ))}
        </div>
      )}
    </div>
  );
}

function DriverCard({ driver }: { driver: Driver }) {
  const handleClick = () => {
    // 새 창으로 장비 공급사 서류 검증 페이지 열기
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
    <div
      className="bg-white rounded-lg shadow p-5 cursor-pointer hover:shadow-md transition-shadow"
      onClick={handleClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
            <User size={24} className="text-blue-600" />
          </div>
          <div>
            <h3 className="font-semibold text-lg text-gray-900">{driver.name || '-'}</h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sm text-gray-500">
              <span className="flex items-center gap-1">
                <Phone size={14} />
                {driver.phone || '-'}
              </span>
              <span className="flex items-center gap-1">
                <Mail size={14} />
                {driver.email || '-'}
              </span>
            </div>
          </div>
        </div>

        <VerificationBadge status={driver.verificationStatus} />
      </div>

      {/* 장비 정보 */}
      {driver.equipments && driver.equipments.length > 0 && (
        <div className="mt-4 pt-3 border-t">
          <div className="flex items-center gap-2 mb-2">
            <Truck size={16} className="text-gray-400" />
            <span className="text-sm font-medium text-gray-600">보유 장비</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {driver.equipments.map((eq, idx) => (
              <span
                key={idx}
                className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
              >
                {EquipmentTypeLabels[eq.type] || eq.type}
                {eq.vehicleNumber && ` (${eq.vehicleNumber})`}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 서류 정보 */}
      <div className="mt-3 pt-3 border-t">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-gray-500">사업자등록번호:</span>
            <span className="font-medium">{driver.businessRegistrationNumber || '-'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-500">운전면허번호:</span>
            <span className="font-medium">{driver.driverLicenseNumber || '-'}</span>
          </div>
        </div>
      </div>

      {driver.verificationMessage && (
        <div className="mt-2 p-2 bg-gray-50 rounded text-sm text-gray-600">
          {driver.verificationMessage}
        </div>
      )}
    </div>
  );
}

function VerificationBadge({ status }: { status: VerificationStatus }) {
  let icon;
  let label: string;
  let style: string;

  switch (status) {
    case VerificationStatus.VERIFIED:
      icon = <ShieldCheck size={18} />;
      label = '검증 완료';
      style = 'bg-green-100 text-green-700';
      break;
    case VerificationStatus.VERIFYING:
      icon = <ShieldAlert size={18} />;
      label = '검증 중';
      style = 'bg-blue-100 text-blue-700';
      break;
    case VerificationStatus.PENDING:
      icon = <ShieldAlert size={18} />;
      label = '검증 대기';
      style = 'bg-yellow-100 text-yellow-700';
      break;
    case VerificationStatus.FAILED:
      icon = <ShieldX size={18} />;
      label = '검증 실패';
      style = 'bg-red-100 text-red-700';
      break;
    case VerificationStatus.REJECTED:
      icon = <ShieldX size={18} />;
      label = '검증 거절';
      style = 'bg-red-100 text-red-700';
      break;
    default:
      icon = <ShieldAlert size={18} />;
      label = String(status);
      style = 'bg-gray-100 text-gray-700';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${style}`}>
      {icon}
      {label}
    </span>
  );
}
