import { useEffect, useState } from 'react';
import { getAllDrivers, getPendingDrivers, approveDriver, rejectDriver, updateDriverGrade, createDriver, CreateDriverRequest, addEquipmentForDriver, deleteEquipmentForDriver, updateDriverRegions } from '../api/admin';
import { Driver, VerificationStatus, EquipmentTypeLabels, DriverGrade, DriverGradeLabels } from '../types';
import { Check, X, Loader2, FileText, User, Phone, Mail, Star, Award, AlertTriangle, Eye, Search, Plus, Copy, Truck, Trash2, ChevronDown, ChevronUp, MapPin } from 'lucide-react';
import dayjs from 'dayjs';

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
  const [showApproveModal, setShowApproveModal] = useState<Driver | null>(null);
  const [showRegionModal, setShowRegionModal] = useState<Driver | null>(null);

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

  const handleApproveClick = (driver: Driver) => {
    setShowApproveModal(driver);
  };

  const handleApproveSubmit = async (id: number, regions: string[]) => {
    setProcessingId(id);
    try {
      const response = await approveDriver(id, regions.length > 0 ? regions : undefined);
      if (response.success) {
        alert('승인이 완료되었습니다.');
        setShowApproveModal(null);
        fetchDrivers();
      }
    } catch (error) {
      console.error('Failed to approve driver:', error);
      alert('승인 처리에 실패했습니다.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRegionUpdate = async (id: number, regions: string[]) => {
    setProcessingId(id);
    try {
      const response = await updateDriverRegions(id, regions);
      if (response.success) {
        alert('지역 설정이 변경되었습니다.');
        setShowRegionModal(null);
        fetchDrivers();
      }
    } catch (error) {
      console.error('Failed to update regions:', error);
      alert('지역 설정 변경에 실패했습니다.');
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
              onApprove={() => handleApproveClick(driver)}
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
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">유형</th>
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
                  onRegionChange={() => setShowRegionModal(driver)}
                  onApprove={() => handleApproveClick(driver)}
                  onReject={() => handleReject(driver.id)}
                  processing={processingId === driver.id}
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

      {showApproveModal && (
        <ApproveDriverModal
          driver={showApproveModal}
          processing={processingId === showApproveModal.id}
          onClose={() => setShowApproveModal(null)}
          onSubmit={(regions) => handleApproveSubmit(showApproveModal.id, regions)}
        />
      )}

      {showRegionModal && (
        <RegionSelectModal
          driver={showRegionModal}
          processing={processingId === showRegionModal.id}
          onClose={() => setShowRegionModal(null)}
          onSubmit={(regions) => handleRegionUpdate(showRegionModal.id, regions)}
        />
      )}

    </div>
  );
}

function DriverRow({
  driver,
  onGradeChange,
  onViewDetail,
  onRegionChange,
  onApprove,
  onReject,
  processing,
  onRefresh,
}: {
  driver: Driver;
  onGradeChange: () => void;
  onViewDetail: () => void;
  onRegionChange: () => void;
  onApprove: () => void;
  onReject: () => void;
  processing: boolean;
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
        <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
          driver.accountType === 'SKY' ? 'bg-blue-100 text-blue-800' :
          driver.accountType === 'RENTAL' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'
        }`}>
          {driver.accountType === 'SKY' ? '고소작업차' : driver.accountType === 'RENTAL' ? '고소작업대' : '미설정'}
        </span>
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
          {(driver.verificationStatus === VerificationStatus.PENDING || driver.verificationStatus === VerificationStatus.VERIFYING) && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); onApprove(); }}
                disabled={processing}
                className="text-green-600 hover:text-green-900 text-sm font-medium flex items-center gap-1 disabled:opacity-50"
              >
                {processing ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                승인
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onReject(); }}
                disabled={processing}
                className="text-red-600 hover:text-red-900 text-sm font-medium flex items-center gap-1 disabled:opacity-50"
              >
                <X size={16} />
                거절
              </button>
            </>
          )}
          {driver.verificationStatus === VerificationStatus.VERIFIED && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); onGradeChange(); }}
                className="text-blue-600 hover:text-blue-900 text-sm font-medium flex items-center gap-1"
              >
                <Award size={16} />
                등급
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onRegionChange(); }}
                className="text-green-600 hover:text-green-900 text-sm font-medium flex items-center gap-1"
              >
                <MapPin size={16} />
                지역
              </button>
            </>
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

// 장비 추가/수정 모달 (장비공급사 DriverEquipmentPage 동일 UI)
function AdminEquipmentModal({
  driverId,
  onClose,
  onSuccess,
}: {
  driverId: number;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [eqType, setEqType] = useState('AERIAL_PLATFORM');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [model, setModel] = useState('');
  const [tonnage, setTonnage] = useState('');
  const [maxHeight, setMaxHeight] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const isAerial = eqType === 'AERIAL_PLATFORM';

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const payload: Record<string, unknown> = {
        type: eqType,
        vehicleNumber: vehicleNumber || undefined,
        model: model || undefined,
      };
      if (isAerial) {
        payload.maxHeight = maxHeight ? Number(maxHeight) : undefined;
      } else {
        payload.tonnage = tonnage || undefined;
      }
      const res = await addEquipmentForDriver(driverId, payload as Parameters<typeof addEquipmentForDriver>[1]);
      if (res.success) {
        onSuccess();
        onClose();
      } else {
        setError('장비 추가에 실패했습니다.');
      }
    } catch {
      setError('장비 추가에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="text-lg font-bold text-gray-900">장비 추가</h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">장비 유형 *</label>
            <select value={eqType} onChange={e => setEqType(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none">
              <option value="AERIAL_PLATFORM">고소작업대</option>
              <option value="HIGH_LIFT_TRUCK">고소작업차</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{isAerial ? '관리 번호' : '차량 번호'}</label>
            <input type="text" value={vehicleNumber} onChange={e => setVehicleNumber(e.target.value)} placeholder={isAerial ? '예: AP-001' : '예: 12가 3456'} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          {!isAerial && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">모델명</label>
              <input type="text" value={model} onChange={e => setModel(e.target.value)} placeholder="예: S-1930E" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
          )}
          {isAerial ? (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">작업 높이 *</label>
              <select value={maxHeight} onChange={e => setMaxHeight(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                <option value="">선택하세요</option>
                {[8, 10, 12, 14].map(m => <option key={m} value={String(m)}>수직형 {m}m</option>)}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">톤수 *</label>
              <select value={tonnage} onChange={e => setTonnage(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                <option value="">선택하세요</option>
                {['1톤 (12미터)', '2.5톤 (18미터)', '3.5톤 (23미터)', '5톤 (40미터)', '16톤이상'].map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          )}
          {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>}
        </div>
        <div className="flex gap-3 px-5 py-4 border-t">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 border rounded-lg text-sm text-gray-700 hover:bg-gray-50">취소</button>
          <button onClick={handleSubmit} disabled={loading} className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
            {loading ? '추가 중...' : '등록'}
          </button>
        </div>
      </div>
    </div>
  );
}

// 장비 카드 (장비공급사 DriverEquipmentPage 동일 스타일)
function EquipmentCard({ eq, driverId, onRefresh }: { eq: { id: number; type: string; vehicleNumber?: string; model?: string; tonnage?: string; maxHeight?: number; inUse?: boolean }; driverId: number; onRefresh: () => void }) {
  const handleDelete = async () => {
    if (!confirm('이 장비를 삭제하시겠습니까?')) return;
    try {
      await deleteEquipmentForDriver(driverId, eq.id);
      onRefresh();
    } catch { alert('장비 삭제 실패'); }
  };

  const specLabel = eq.type === 'AERIAL_PLATFORM' && eq.maxHeight ? `수직형 ${eq.maxHeight}m`
    : eq.type === 'HIGH_LIFT_TRUCK' && eq.tonnage ? eq.tonnage : null;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-3 flex items-start justify-between">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center relative">
          <Truck size={18} className="text-blue-600" />
          {eq.inUse && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-orange-500 rounded-full border-2 border-white" />}
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-semibold text-gray-900">{EquipmentTypeLabels[eq.type as keyof typeof EquipmentTypeLabels] || eq.type}</p>
            {eq.inUse && <span className="text-xs px-1.5 py-0.5 bg-orange-100 text-orange-700 rounded font-medium">사용 중</span>}
          </div>
          <div className="flex flex-wrap gap-x-2 gap-y-0.5 mt-0.5">
            {eq.vehicleNumber && <span className="text-xs text-gray-500">{eq.vehicleNumber}</span>}
            {eq.model && <span className="text-xs text-gray-500">{eq.model}</span>}
            {specLabel && <span className="text-xs text-gray-500">{specLabel}</span>}
          </div>
        </div>
      </div>
      <button onClick={handleDelete} className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50" title="삭제">
        <Trash2 size={14} />
      </button>
    </div>
  );
}

// 승인 대기 카드용 장비 관리
function EquipmentManager({ driver, onRefresh }: { driver: Driver; onRefresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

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
          {driver.equipments?.length === 0 && (
            <p className="text-xs text-gray-400 py-2">등록된 장비가 없습니다.</p>
          )}
          {driver.equipments?.map((eq) => (
            <EquipmentCard key={eq.id} eq={eq} driverId={driver.id} onRefresh={onRefresh} />
          ))}
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-800 font-medium"
          >
            <Plus size={14} /> 장비 추가
          </button>
          {showAddModal && (
            <AdminEquipmentModal driverId={driver.id} onClose={() => setShowAddModal(false)} onSuccess={onRefresh} />
          )}
        </div>
      )}
    </div>
  );
}

// 전체 장비 공급사 테이블용 장비 추가 버튼
function InlineEquipmentAdd({ driverId, onAdded }: { driverId: number; onAdded: () => void }) {
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <button onClick={(e) => { e.stopPropagation(); setShowModal(true); }}
        className="p-0.5 text-gray-400 hover:text-blue-600 rounded" title="장비 추가">
        <Plus size={14} />
      </button>
      {showModal && (
        <AdminEquipmentModal driverId={driverId} onClose={() => setShowModal(false)} onSuccess={onAdded} />
      )}
    </>
  );
}

// 승인 모달 (지역 선택 포함)
function ApproveDriverModal({
  driver,
  processing,
  onClose,
  onSubmit,
}: {
  driver: Driver;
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
            <span className="font-medium text-gray-900">{driver.name}</span> (#{driver.id})
            {driver.accountType && (
              <span className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                driver.accountType === 'SKY' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
              }`}>
                {driver.accountType === 'SKY' ? '고소작업차' : '고소작업대'}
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

// 지역 설정 변경 모달 (승인 후)
function RegionSelectModal({
  driver,
  processing,
  onClose,
  onSubmit,
}: {
  driver: Driver;
  processing: boolean;
  onClose: () => void;
  onSubmit: (regions: string[]) => void;
}) {
  const currentRegions = driver.allowedRegions || [];
  const [allRegions, setAllRegions] = useState(currentRegions.length === 0);
  const [selectedRegions, setSelectedRegions] = useState<string[]>(currentRegions);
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
          <h3 className="text-lg font-bold">지역 설정 변경</h3>
          <p className="text-sm text-gray-500 mt-1">
            <span className="font-medium text-gray-900">{driver.name}</span> (#{driver.id})
            {currentRegions.length > 0 && <span className="text-xs text-gray-400 ml-2">현재 {currentRegions.length}개 지역</span>}
          </p>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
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
          <button onClick={() => onSubmit(allRegions ? [] : selectedRegions)} disabled={processing || (!allRegions && selectedRegions.length === 0)} className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2">
            {processing ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />}
            저장
          </button>
        </div>
      </div>
    </div>
  );
}
