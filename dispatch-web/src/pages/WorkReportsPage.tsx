import { useState, useEffect, useRef, useMemo } from 'react';
import { useAuthStore } from '../store/authStore';
import {
  getCompanyWorkReports,
  getAllWorkReports,
  signByCompany,
  uploadWorkPhoto,
  deleteWorkPhoto,
} from '../api/workReport';
import {
  WorkReport,
  UserRole,
  MatchStatusLabels,
  MatchStatus,
} from '../types';
import {
  FileText,
  MapPin,
  Clock,
  User,
  Building2,
  Truck,
  CheckCircle2,
  XCircle,
  PenTool,
  X,
  Download,
  Search,
  Calendar,
  ChevronDown,
  ChevronUp,
  Camera,
  Trash2,
  ImagePlus,
  Eye,
  Filter,
  RotateCcw,
  Check,
} from 'lucide-react';
import dayjs from 'dayjs';

type SortOption = 'regNewest' | 'regOldest' | 'workSoonest' | 'workLatest' | 'priceHigh' | 'priceLow';
type PriceRange = 'under10' | '10to30' | '30to50' | 'over50';

export default function WorkReportsPage() {
  const { user } = useAuthStore();
  const [reports, setReports] = useState<WorkReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<WorkReport | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showSignModal, setShowSignModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [confirmFilter, setConfirmFilter] = useState<'ALL' | 'CONFIRMED' | 'PENDING'>('ALL');
  const [sortOption, setSortOption] = useState<SortOption>('regNewest');

  // Multi-check filters
  const [showFilters, setShowFilters] = useState(false);
  const [regionFilters, setRegionFilters] = useState<string[]>([]);
  const [companyFilters, setCompanyFilters] = useState<string[]>([]);
  const [driverFilters, setDriverFilters] = useState<string[]>([]);
  const [equipmentFilters, setEquipmentFilters] = useState<string[]>([]);
  const [priceFilters, setPriceFilters] = useState<PriceRange[]>([]);

  const isAdmin = user?.role === UserRole.ADMIN;
  const isAdminLike = isAdmin || user?.role === UserRole.HEAD_OFFICE;
  const isCompany = user?.role === UserRole.COMPANY || user?.role === UserRole.STAFF;

  // 내 작업확인서 / 회사 작업확인서 토글 (company 사용자만)
  const [viewMode, setViewMode] = useState<'my' | 'company'>('my');

  const fetchReports = async () => {
    setLoading(true);
    try {
      const response = isAdminLike
        ? await getAllWorkReports()
        : await getCompanyWorkReports();
      if (response.success && response.data) {
        setReports(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch work reports:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [isAdminLike]);

  // viewMode에 따라 필터링 (company 사용자만)
  const viewFilteredReports = useMemo(() => {
    if (isAdminLike || !isCompany) return reports;
    if (viewMode === 'my') {
      return reports.filter((r) => r.staffId === user?.id);
    }
    return reports; // 'company' = 전체
  }, [reports, viewMode, isAdminLike, isCompany, user?.id]);

  const REGIONS = [
    '서울', '경기', '인천', '강원', '충북', '충남', '세종', '대전',
    '광주', '전북', '전남', '대구', '경북', '부산', '울산', '경남', '제주',
  ];

  const filterOptions = useMemo(() => {
    const companies = new Set<string>();
    const drivers = new Set<string>();
    viewFilteredReports.forEach((r) => {
      if (r.companyName) companies.add(r.companyName);
      if (r.driverName) drivers.add(r.driverName);
    });
    return {
      companies: Array.from(companies).sort(),
      drivers: Array.from(drivers).sort(),
    };
  }, [viewFilteredReports]);

  const activeFilterCount = [
    regionFilters.length > 0,
    companyFilters.length > 0,
    driverFilters.length > 0,
    equipmentFilters.length > 0,
    priceFilters.length > 0,
    sortOption !== 'regNewest',
  ].filter(Boolean).length;

  const resetFilters = () => {
    setSortOption('regNewest');
    setRegionFilters([]);
    setCompanyFilters([]);
    setDriverFilters([]);
    setEquipmentFilters([]);
    setPriceFilters([]);
  };

  const filteredReports = (() => {
    let result = viewFilteredReports.filter((report) => {
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        report.siteAddress.toLowerCase().includes(searchLower) ||
        report.driverName.toLowerCase().includes(searchLower) ||
        (report.companyName?.toLowerCase().includes(searchLower) ?? false);

      const matchesDate = !dateFilter || report.workDate === dateFilter;

      const matchesConfirm =
        confirmFilter === 'ALL' ||
        (confirmFilter === 'CONFIRMED' && report.companyConfirmed) ||
        (confirmFilter === 'PENDING' && !report.companyConfirmed);

      return matchesSearch && matchesDate && matchesConfirm;
    });

    // Region
    if (regionFilters.length > 0) {
      result = result.filter((r) => regionFilters.some((reg) => r.siteAddress?.startsWith(reg)));
    }
    // Company
    if (companyFilters.length > 0) {
      result = result.filter((r) => r.companyName && companyFilters.includes(r.companyName));
    }
    // Driver
    if (driverFilters.length > 0) {
      result = result.filter((r) => driverFilters.includes(r.driverName));
    }
    // Equipment
    if (equipmentFilters.length > 0) {
      result = result.filter((r) => r.equipmentTypeName && equipmentFilters.includes(r.equipmentTypeName));
    }
    // Price
    if (priceFilters.length > 0) {
      result = result.filter((r) => {
        const price = r.finalPrice || r.originalPrice || 0;
        return priceFilters.some((pf) => {
          switch (pf) {
            case 'under10': return price < 100000;
            case '10to30': return price >= 100000 && price < 300000;
            case '30to50': return price >= 300000 && price < 500000;
            case 'over50': return price >= 500000;
            default: return false;
          }
        });
      });
    }

    // Sort
    result = [...result].sort((a, b) => {
      switch (sortOption) {
        case 'regNewest':
          return (b.matchedAt || '').localeCompare(a.matchedAt || '');
        case 'regOldest':
          return (a.matchedAt || '').localeCompare(b.matchedAt || '');
        case 'workSoonest':
          return a.workDate.localeCompare(b.workDate) || (a.workTime || '').localeCompare(b.workTime || '');
        case 'workLatest':
          return b.workDate.localeCompare(a.workDate) || (b.workTime || '').localeCompare(a.workTime || '');
        case 'priceHigh':
          return ((b.finalPrice || b.originalPrice || 0) - (a.finalPrice || a.originalPrice || 0));
        case 'priceLow':
          return ((a.finalPrice || a.originalPrice || 0) - (b.finalPrice || b.originalPrice || 0));
        default:
          return 0;
      }
    });

    return result;
  })();

  const handleViewDetail = (report: WorkReport) => {
    setSelectedReport(report);
    setShowDetailModal(true);
  };

  const handleOpenSign = (report: WorkReport) => {
    setSelectedReport(report);
    setShowSignModal(true);
  };

  const handleSignComplete = () => {
    setShowSignModal(false);
    setSelectedReport(null);
    fetchReports();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">작업 확인서</h1>
      </div>

      {/* 내 작업확인서 / 회사 작업확인서 토글 (company 사용자만) */}
      {isCompany && !isAdminLike && (
        <div className="flex bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setViewMode('my')}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              viewMode === 'my'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            내 작업확인서
          </button>
          <button
            onClick={() => setViewMode('company')}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              viewMode === 'company'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            회사 작업확인서
          </button>
        </div>
      )}

      {/* Search + Filter Toggle */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="주소, 장비 공급사명, 설치 협력사 검색..."
              className="w-full pl-9 pr-8 py-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            )}
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-medium border transition-colors min-h-[44px] whitespace-nowrap ${
              showFilters || activeFilterCount > 0 ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Filter size={16} />
            <span className="hidden sm:inline">필터</span>
            {activeFilterCount > 0 && (
              <span className="bg-blue-600 text-white text-xs px-1.5 py-0.5 rounded-full">{activeFilterCount}</span>
            )}
            {showFilters ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="relative">
            <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full pl-9 pr-2 py-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px] bg-white"
            />
          </div>
          <select
            value={confirmFilter}
            onChange={(e) => setConfirmFilter(e.target.value as 'ALL' | 'CONFIRMED' | 'PENDING')}
            className="w-full px-3 py-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px] bg-white"
          >
            <option value="ALL">전체</option>
            <option value="CONFIRMED">확인완료</option>
            <option value="PENDING">확인 대기</option>
          </select>
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="bg-gray-50 border rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">상세 필터</span>
            {activeFilterCount > 0 && (
              <button onClick={resetFilters} className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-500">
                <RotateCcw size={12} /> 초기화
              </button>
            )}
          </div>

          {/* Sort */}
          <div>
            <label className="text-xs text-gray-500 mb-1.5 block font-medium">정렬</label>
            <div className="flex flex-wrap gap-1.5">
              {([
                { value: 'regNewest', label: '등록 최신순' },
                { value: 'regOldest', label: '등록 오래된순' },
                { value: 'workSoonest', label: '작업일 빠른순' },
                { value: 'workLatest', label: '작업일 늦은순' },
                { value: 'priceHigh', label: '가격 높은순' },
                { value: 'priceLow', label: '가격 낮은순' },
              ] as { value: SortOption; label: string }[]).map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setSortOption(opt.value)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    sortOption === opt.value
                      ? 'bg-blue-600 text-white'
                      : 'bg-white border text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Multi-check filters */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            <MultiCheckFilter
              label="지역"
              selected={regionFilters}
              onChange={setRegionFilters}
              options={REGIONS.map((r) => ({ value: r, label: r }))}
            />
            <MultiCheckFilter
              label="설치 협력사"
              selected={companyFilters}
              onChange={setCompanyFilters}
              options={filterOptions.companies.map((c) => ({ value: c, label: c }))}
            />
            <MultiCheckFilter
              label="장비 공급사"
              selected={driverFilters}
              onChange={setDriverFilters}
              options={filterOptions.drivers.map((d) => ({ value: d, label: d }))}
            />
            <MultiCheckFilter
              label="장비"
              selected={equipmentFilters}
              onChange={setEquipmentFilters}
              options={[
                { value: '고소작업대', label: '고소작업대' },
                { value: '고소작업차', label: '고소작업차' },
              ]}
            />
            <MultiCheckFilter
              label="가격"
              selected={priceFilters}
              onChange={(v) => setPriceFilters(v as PriceRange[])}
              options={[
                { value: 'under10', label: '10만 미만' },
                { value: '10to30', label: '10~30만' },
                { value: '30to50', label: '30~50만' },
                { value: 'over50', label: '50만 이상' },
              ]}
            />
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="flex items-center gap-4 text-sm">
        <span className="text-gray-500">
          총 <span className="font-semibold text-gray-900">{filteredReports.length}</span>건
        </span>
        <span className="text-green-600">
          확인 <span className="font-semibold">{filteredReports.filter(r => r.companyConfirmed).length}</span>
        </span>
        <span className="text-orange-600">
          대기 <span className="font-semibold">{filteredReports.filter(r => !r.companyConfirmed).length}</span>
        </span>
      </div>

      {/* Reports List */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          작업 확인서가 없습니다.
        </div>
      ) : (
        <>
          {/* Mobile Card Layout */}
          <div className="lg:hidden space-y-3">
            {filteredReports.map((report) => (
              <div
                key={report.dispatchId}
                className="bg-white rounded-lg shadow p-4 cursor-pointer active:bg-gray-50"
                onClick={() => handleViewDetail(report)}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate">{report.siteAddress}</div>
                    <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                      <span>{dayjs(report.workDate).format('YYYY-MM-DD')}</span>
                      {report.equipmentTypeName && (
                        <>
                          <span>·</span>
                          <span>{report.equipmentTypeName}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <SignatureStatus report={report} />
                </div>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
                  <div className="flex items-center gap-3 text-xs text-gray-600">
                    <span className="flex items-center gap-1">
                      <Truck size={12} />
                      {report.driverName}
                    </span>
                    {isAdminLike && report.companyName && (
                      <span className="flex items-center gap-1">
                        <Building2 size={12} />
                        {report.companyName}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-gray-900">
                      {report.finalPrice?.toLocaleString() || report.originalPrice?.toLocaleString() || '-'}원
                    </span>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      {report.status === MatchStatus.SIGNED ? (
                        <a
                          href={`/api/reports/dispatches/${report.dispatchId}/view`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-blue-600 px-2 py-1 rounded bg-blue-50"
                        >
                          <Eye size={12} />
                          PDF
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-gray-400 px-2 py-1 rounded bg-gray-50 text-xs">
                          PDF 대기
                        </span>
                      )}
                      {!isAdmin && !report.companyConfirmed && report.status === 'COMPLETED' && (
                        <button
                          onClick={() => handleOpenSign(report)}
                          className="text-green-600 px-2 py-1 rounded bg-green-50 font-medium"
                        >
                          서명
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table Layout */}
          <div className="hidden lg:block bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    작업일
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    현장
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    장비 공급사
                  </th>
                  {isAdminLike && (
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      설치 협력사
                    </th>
                  )}
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    금액
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    상태
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    작업
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredReports.map((report) => (
                  <tr key={report.dispatchId} className="hover:bg-gray-50 cursor-pointer" onClick={() => handleViewDetail(report)}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {dayjs(report.workDate).format('YYYY-MM-DD')}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      <div className="max-w-xs truncate" title={report.siteAddress}>
                        {report.siteAddress}
                      </div>
                      {report.equipmentTypeName && (
                        <div className="text-xs text-gray-500">{report.equipmentTypeName}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {report.driverName}
                    </td>
                    {isAdminLike && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {report.companyName || '-'}
                      </td>
                    )}
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {report.finalPrice?.toLocaleString() || report.originalPrice?.toLocaleString() || '-'}원
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <SignatureStatus report={report} />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        {report.status === MatchStatus.SIGNED ? (
                          <a
                            href={`/api/reports/dispatches/${report.dispatchId}/view`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-900"
                          >
                            <Eye size={14} />
                            PDF
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-gray-400 text-xs">
                            PDF 대기
                          </span>
                        )}
                        {!isAdmin && !report.companyConfirmed && report.status === 'COMPLETED' && (
                          <button
                            onClick={() => handleOpenSign(report)}
                            className="text-green-600 hover:text-green-900"
                          >
                            서명
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedReport && (
        <WorkReportDetailModal
          report={selectedReport}
          onClose={() => {
            setShowDetailModal(false);
            setSelectedReport(null);
          }}
        />
      )}

      {/* Sign Modal */}
      {showSignModal && selectedReport && (
        <CompanySignModal
          report={selectedReport}
          onClose={() => {
            setShowSignModal(false);
            setSelectedReport(null);
          }}
          onComplete={handleSignComplete}
        />
      )}
    </div>
  );
}

function SignatureStatus({ report }: { report: WorkReport }) {
  const hasCompany = !!report.companySignature || report.companyConfirmed;
  const matchLabel = report.status ? (MatchStatusLabels[report.status as MatchStatus] || report.status) : null;

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {matchLabel && (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded text-xs ${
            report.status === MatchStatus.SIGNED ? 'bg-blue-100 text-blue-700' :
            report.status === MatchStatus.COMPLETED ? 'bg-yellow-100 text-yellow-700' :
            report.status === MatchStatus.WORKING ? 'bg-purple-100 text-purple-700' :
            'bg-gray-100 text-gray-600'
          }`}
        >
          {matchLabel}
        </span>
      )}
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded text-xs ${
          hasCompany ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
        }`}
        title="설치 협력사 서명"
      >
        {hasCompany ? '확인 완료' : '확인 대기'}
      </span>
    </div>
  );
}

function WorkReportDetailModal({
  report,
  onClose,
}: {
  report: WorkReport;
  onClose: () => void;
}) {
  const [expanded, setExpanded] = useState({
    dispatch: true,
    times: true,
    signatures: true,
  });

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">작업 확인서 상세</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Dispatch Info */}
          <CollapsibleSection
            title="배차 정보"
            icon={<FileText size={20} />}
            expanded={expanded.dispatch}
            onToggle={() => setExpanded({ ...expanded, dispatch: !expanded.dispatch })}
          >
            <div className="grid grid-cols-2 gap-4">
              <InfoRow label="배차 번호" value={`#${report.dispatchId}`} />
              <InfoRow label="작업일" value={dayjs(report.workDate).format('YYYY년 MM월 DD일')} />
              <InfoRow label="작업 시간" value={report.workTime || '-'} />
              <InfoRow label="장비 종류" value={report.equipmentTypeName || '-'} />
              <InfoRow label="현장 주소" value={report.siteAddress} fullWidth />
              {report.siteDetail && (
                <InfoRow label="상세 주소" value={report.siteDetail} fullWidth />
              )}
              {report.workDescription && (
                <InfoRow label="작업 내용" value={report.workDescription} fullWidth />
              )}
            </div>
          </CollapsibleSection>

          {/* People Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Driver */}
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <Truck className="text-blue-600" size={20} />
                <h3 className="font-semibold text-blue-900">장비 공급사 정보</h3>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-blue-700">이름</span>
                  <span className="font-medium text-blue-900">{report.driverName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-700">연락처</span>
                  <span className="font-medium text-blue-900">{report.driverPhone}</span>
                </div>
              </div>
            </div>

            {/* Company */}
            <div className="bg-purple-50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <Building2 className="text-purple-600" size={20} />
                <h3 className="font-semibold text-purple-900">설치 협력사 정보</h3>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-purple-700">회사명</span>
                  <span className="font-medium text-purple-900">{report.companyName || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-700">담당자</span>
                  <span className="font-medium text-purple-900">{report.staffName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-700">연락처</span>
                  <span className="font-medium text-purple-900">{report.staffPhone}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Price Info */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-3">금액 정보</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center p-3 bg-white rounded-lg">
                <div className="text-sm text-gray-500">기본 금액</div>
                <div className="text-lg font-bold text-gray-900">
                  {report.originalPrice?.toLocaleString() || '-'}원
                </div>
              </div>
              <div className="text-center p-3 bg-white rounded-lg">
                <div className="text-sm text-gray-500">최종 금액</div>
                <div className="text-lg font-bold text-blue-600">
                  {report.finalPrice?.toLocaleString() || report.originalPrice?.toLocaleString() || '-'}원
                </div>
              </div>
            </div>
          </div>

          {/* Times */}
          <CollapsibleSection
            title="작업 시간 기록"
            icon={<Clock size={20} />}
            expanded={expanded.times}
            onToggle={() => setExpanded({ ...expanded, times: !expanded.times })}
          >
            <div className="space-y-3">
              <TimeRow label="배차 수락" time={report.matchedAt} />
              <TimeRow label="현장 출발" time={report.departedAt} />
              <TimeRow label="현장 도착" time={report.arrivedAt} />
              <TimeRow label="작업 시작" time={report.workStartedAt} />
              <TimeRow label="작업 완료" time={report.completedAt} />
            </div>
          </CollapsibleSection>

          {/* Work Photos */}
          {(() => {
            let photoList: string[] = [];
            if (report.workPhotos) {
              try {
                const parsed = typeof report.workPhotos === 'string' ? JSON.parse(report.workPhotos) : report.workPhotos;
                photoList = Array.isArray(parsed) ? parsed : [];
              } catch { /* ignore */ }
            }
            return photoList.length > 0 ? (
              <div className="border rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Camera className="text-gray-600" size={20} />
                  <h3 className="font-semibold text-gray-900">현장 사진</h3>
                </div>
                <div className="flex flex-wrap gap-3">
                  {photoList.map((url, i) => (
                    <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                      <img
                        src={url}
                        alt={`현장사진 ${i + 1}`}
                        className="w-40 h-40 object-cover rounded-lg border hover:opacity-80 transition-opacity"
                      />
                    </a>
                  ))}
                </div>
              </div>
            ) : null;
          })()}

          {/* Signatures */}
          <CollapsibleSection
            title="전자서명"
            icon={<PenTool size={20} />}
            expanded={expanded.signatures}
            onToggle={() => setExpanded({ ...expanded, signatures: !expanded.signatures })}
          >
            <SignatureCard
              label="설치 협력사 확인 서명"
              signature={report.companySignature}
              signedAt={report.companySignedAt}
              signerName={report.companySignedBy}
              confirmed={report.companyConfirmed}
            />
          </CollapsibleSection>

          {/* Work Notes */}
          {report.workNotes && (
            <div className="bg-yellow-50 rounded-lg p-4">
              <h3 className="font-semibold text-yellow-900 mb-2">작업 메모</h3>
              <p className="text-sm text-yellow-800 whitespace-pre-wrap">{report.workNotes}</p>
            </div>
          )}

          {/* Work Report PDF */}
          <div className="flex justify-center">
            {report.status === MatchStatus.SIGNED ? (
              <a
                href={`/api/reports/dispatches/${report.dispatchId}/view`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Eye size={20} />
                작업 확인서 보기
              </a>
            ) : (
              <span className="inline-flex items-center gap-2 px-6 py-3 bg-gray-300 text-gray-500 rounded-lg cursor-not-allowed">
                <Eye size={20} />
                서명 완료 후 PDF 열람 가능
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CollapsibleSection({
  title,
  icon,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border rounded-lg">
      <button
        onClick={onToggle}
        className="w-full px-4 py-3 flex items-center justify-between bg-gray-50 hover:bg-gray-100 rounded-t-lg"
      >
        <div className="flex items-center gap-2 font-semibold text-gray-900">
          {icon}
          {title}
        </div>
        {expanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
      </button>
      {expanded && <div className="p-4">{children}</div>}
    </div>
  );
}

function InfoRow({
  label,
  value,
  fullWidth = false,
}: {
  label: string;
  value: string;
  fullWidth?: boolean;
}) {
  return (
    <div className={fullWidth ? 'col-span-2' : ''}>
      <div className="text-sm text-gray-500">{label}</div>
      <div className="font-medium text-gray-900">{value}</div>
    </div>
  );
}

function TimeRow({ label, time }: { label: string; time?: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b last:border-b-0">
      <span className="text-gray-600">{label}</span>
      <span className="font-medium text-gray-900">
        {time ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : '-'}
      </span>
    </div>
  );
}

function SignatureCard({
  label,
  signature,
  signedAt,
  signerName,
  confirmed,
}: {
  label: string;
  signature?: string;
  signedAt?: string;
  signerName?: string;
  confirmed?: boolean;
}) {
  const hasSignature = !!signature || confirmed;

  return (
    <div className={`border rounded-lg p-4 ${hasSignature ? 'bg-green-50 border-green-200' : 'bg-gray-50'}`}>
      <div className="text-sm font-medium text-gray-700 mb-2">{label}</div>
      {signature ? (
        <div className="bg-white rounded border p-2 mb-2">
          <img src={signature} alt={label} className="max-h-24 mx-auto" />
        </div>
      ) : confirmed ? (
        <div className="flex items-center justify-center py-4 text-green-600">
          <CheckCircle2 size={32} />
        </div>
      ) : (
        <div className="flex items-center justify-center py-4 text-gray-400">
          <XCircle size={32} />
        </div>
      )}
      {signerName && (
        <div className="text-sm text-gray-600 text-center">{signerName}</div>
      )}
      {signedAt && (
        <div className="text-xs text-gray-500 text-center mt-1">
          {dayjs(signedAt).format('YYYY-MM-DD HH:mm')}
        </div>
      )}
    </div>
  );
}

function MultiCheckFilter({
  label,
  selected,
  onChange,
  options,
}: {
  label: string;
  selected: string[];
  onChange: (values: string[]) => void;
  options: { value: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const filtered = search.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(search.toLowerCase()))
    : options;

  const toggle = (value: string) => {
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value]
    );
  };

  const selectAll = () => {
    const allValues = filtered.map((o) => o.value);
    const allSelected = allValues.every((v) => selected.includes(v));
    if (allSelected) {
      onChange(selected.filter((v) => !allValues.includes(v)));
    } else {
      onChange([...new Set([...selected, ...allValues])]);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <label className="text-xs text-gray-500 mb-1 block font-medium">{label}</label>
      <button
        onClick={() => { setOpen(!open); setSearch(''); }}
        className={`w-full flex items-center justify-between px-2.5 py-2 border rounded-lg text-sm bg-white hover:bg-gray-50 min-h-[38px] transition-colors ${
          selected.length > 0 ? 'border-blue-400 bg-blue-50' : ''
        }`}
      >
        <span className={`truncate ${selected.length > 0 ? 'text-blue-700 font-medium' : 'text-gray-500'}`}>
          {selected.length === 0 ? `전체 ${label}` : `${selected.length}개 선택`}
        </span>
        <ChevronDown size={14} className={`flex-shrink-0 ml-1 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 w-full min-w-[180px] bg-white border rounded-lg shadow-lg max-h-[280px] flex flex-col">
          {options.length > 5 && (
            <div className="p-2 border-b">
              <div className="relative">
                <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="검색..."
                  className="w-full pl-7 pr-2 py-1.5 text-xs border rounded focus:ring-1 focus:ring-blue-500 outline-none"
                  autoFocus
                />
              </div>
            </div>
          )}
          <div className="px-2 py-1.5 border-b flex items-center justify-between">
            <button onClick={selectAll} className="text-xs text-blue-600 hover:text-blue-800 font-medium">
              {filtered.length > 0 && filtered.every((o) => selected.includes(o.value)) ? '전체 해제' : '전체 선택'}
            </button>
            {selected.length > 0 && (
              <button onClick={() => onChange([])} className="text-xs text-gray-400 hover:text-red-500">
                초기화
              </button>
            )}
          </div>
          <div className="overflow-y-auto flex-1">
            {filtered.length === 0 ? (
              <div className="p-3 text-xs text-gray-400 text-center">결과 없음</div>
            ) : (
              filtered.map((opt) => {
                const checked = selected.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    onClick={() => toggle(opt.value)}
                    className={`flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50 ${
                      checked ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                        checked ? 'bg-blue-600 border-blue-600' : 'border-gray-300'
                      }`}
                    >
                      {checked && <Check size={12} className="text-white" />}
                    </div>
                    <span className={`truncate ${checked ? 'text-blue-700 font-medium' : 'text-gray-700'}`}>
                      {opt.label}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CompanySignModal({
  report,
  onClose,
  onComplete,
}: {
  report: WorkReport;
  onClose: () => void;
  onComplete: () => void;
}) {
  const { user } = useAuthStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [signerName, setSignerName] = useState(user?.name || '');
  const [loading, setLoading] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [finalPrice, setFinalPrice] = useState(
    (report.finalPrice || report.originalPrice)?.toString() || ''
  );
  const [workNotes, setWorkNotes] = useState(report.workNotes || '');
  const [workStartTime, setWorkStartTime] = useState(
    report.workStartedAt ? dayjs(report.workStartedAt).format('HH:mm') : ''
  );
  const [workEndTime, setWorkEndTime] = useState(
    report.completedAt ? dayjs(report.completedAt).format('HH:mm') : ''
  );
  const [photos, setPhotos] = useState<string[]>(() => {
    if (!report.workPhotos) return [];
    try {
      const parsed = typeof report.workPhotos === 'string' ? JSON.parse(report.workPhotos) : report.workPhotos;
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  });
  const [photoUploading, setPhotoUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const totalWorkTime = (() => {
    if (!workStartTime || !workEndTime) return null;
    const [sh, sm] = workStartTime.split(':').map(Number);
    const [eh, em] = workEndTime.split(':').map(Number);
    const diff = (eh * 60 + em) - (sh * 60 + sm);
    if (diff <= 0) return null;
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
  })();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set up canvas
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Clear canvas with white background
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasSignature(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!isDrawing) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;

    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photos.length >= 5) { alert('사진은 최대 5장까지 가능합니다.'); return; }
    setPhotoUploading(true);
    try {
      await uploadWorkPhoto(report.dispatchId, file);
      // re-fetch photos from response or just add locally
      setPhotos(prev => [...prev, URL.createObjectURL(file)]);
      // Actually need server URL, re-fetch
      const { getWorkReport } = await import('../api/workReport');
      const res = await getWorkReport(report.dispatchId);
      if (res.success && res.data?.workPhotos) {
        try {
          const wp = res.data!.workPhotos!;
          const parsed = typeof wp === 'string' ? JSON.parse(wp) : wp;
          setPhotos(Array.isArray(parsed) ? parsed : []);
        } catch { /* keep local */ }
      }
    } catch (err) {
      alert('사진 업로드에 실패했습니다.');
    } finally {
      setPhotoUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePhotoDelete = async (photoUrl: string) => {
    if (!confirm('이 사진을 삭제하시겠습니까?')) return;
    try {
      await deleteWorkPhoto(report.dispatchId, photoUrl);
      setPhotos(prev => prev.filter(u => u !== photoUrl));
    } catch {
      alert('사진 삭제에 실패했습니다.');
    }
  };

  const handleSubmit = async (skipSignature = false) => {
    if (!signerName.trim()) {
      alert('서명자 이름을 입력해주세요.');
      return;
    }

    if (!skipSignature && !hasSignature) {
      alert('서명을 해주세요.');
      return;
    }

    setLoading(true);
    try {
      const canvas = canvasRef.current;
      const signature = skipSignature ? '' : (canvas ? canvas.toDataURL('image/png') : '');

      await signByCompany(report.dispatchId, {
        signature,
        clientName: signerName,
        finalPrice: finalPrice ? parseFloat(finalPrice) : undefined,
        workNotes: workNotes.trim() || undefined,
        actualWorkStart: workStartTime || undefined,
        actualWorkEnd: workEndTime || undefined,
      });

      alert('서명이 완료되었습니다. 작업 확인서가 생성됩니다.');
      onComplete();
    } catch (error) {
      console.error('Failed to sign:', error);
      alert('서명 처리에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg">
        {/* Header */}
        <div className="border-b px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">설치 협력사 최종 서명</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Report Summary */}
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-gray-500">작업일:</span>{' '}
                <span className="font-medium">{dayjs(report.workDate).format('YYYY-MM-DD')}</span>
              </div>
              <div>
                <span className="text-gray-500">장비 공급사:</span>{' '}
                <span className="font-medium">{report.driverName}</span>
              </div>
              <div className="col-span-2">
                <span className="text-gray-500">현장:</span>{' '}
                <span className="font-medium">{report.siteAddress}</span>
              </div>
            </div>
          </div>

          {/* 작업 내용 수정 */}
          <div className="bg-blue-50 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-blue-900 mb-3">작업 내용 확인/수정</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-blue-700 mb-1">최종 금액 (원)</label>
                <input
                  type="number"
                  value={finalPrice}
                  onChange={(e) => setFinalPrice(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="금액 입력"
                />
              </div>
              <div>
                <label className="block text-xs text-blue-700 mb-1">작업 메모</label>
                <textarea
                  value={workNotes}
                  onChange={(e) => setWorkNotes(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  rows={2}
                  placeholder="작업 내용이나 특이사항 메모"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-blue-700 mb-1">작업 시작</label>
                  <input
                    type="time"
                    value={workStartTime}
                    onChange={(e) => setWorkStartTime(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-blue-700 mb-1">작업 종료</label>
                  <input
                    type="time"
                    value={workEndTime}
                    onChange={(e) => setWorkEndTime(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              {totalWorkTime && (
                <div className="bg-blue-100 rounded-lg px-3 py-2 text-center">
                  <span className="text-sm font-semibold text-blue-800">
                    총 작업 시간: {totalWorkTime}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Work Photos */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              현장 사진 <span className="text-red-500">*</span>
              <span className="text-gray-400 font-normal ml-2">{photos.length}/5</span>
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {photos.map((url, i) => (
                <div key={i} className="relative group">
                  <img
                    src={url.startsWith('blob:') ? url : `${import.meta.env.VITE_API_URL?.replace('/api', '') || ''}${url}`}
                    alt={`현장사진 ${i + 1}`}
                    className="w-20 h-20 object-cover rounded-lg border"
                  />
                  {!url.startsWith('blob:') && (
                    <button
                      onClick={() => handlePhotoDelete(url)}
                      className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {photos.length < 5 && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={photoUploading}
                  className="flex items-center gap-2 px-4 py-2 border border-dashed border-gray-300 rounded-lg text-sm text-gray-600 hover:border-blue-400 hover:text-blue-600 transition-colors"
                >
                  {photoUploading ? (
                    <span className="animate-spin w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full" />
                  ) : (
                    <ImagePlus size={16} />
                  )}
                  사진 추가
                </button>
              </div>
            )}
            {photos.length === 0 && (
              <p className="text-gray-400 text-xs mt-1">사진이 없습니다. 필요 시 추가해주세요.</p>
            )}
          </div>

          {/* Signer Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              서명자 이름 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="서명자 이름"
            />
          </div>

          {/* Signature Canvas */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">
                서명 <span className="text-red-500">*</span>
              </label>
              <button
                onClick={clearSignature}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                지우기
              </button>
            </div>
            <div className="border-2 border-dashed border-gray-300 rounded-lg overflow-hidden">
              <canvas
                ref={canvasRef}
                width={400}
                height={150}
                className="w-full cursor-crosshair touch-none"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
              />
            </div>
            {!hasSignature && (
              <p className="text-xs text-red-500 mt-1">
                서명은 필수입니다. 위 영역에 서명해주세요.
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              취소
            </button>
            <button
              onClick={() => handleSubmit(true)}
              disabled={loading || !signerName.trim()}
              className="flex-1 px-4 py-2 border border-orange-300 bg-orange-50 text-orange-600 rounded-lg hover:bg-orange-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              서명 생략
            </button>
            <button
              onClick={() => handleSubmit(false)}
              disabled={loading || !signerName.trim() || !hasSignature}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                  처리 중...
                </>
              ) : (
                <>
                  <CheckCircle2 size={20} />
                  서명 완료
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
