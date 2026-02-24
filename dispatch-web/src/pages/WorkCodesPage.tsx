import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { getWorkCodes, createWorkCode, deleteWorkCode } from '../api/workCode';
import { getDispatchByWorkCodeId } from '../api/dispatch';
import { getAllCompanies } from '../api/admin';
import { lookupPrice, PriceLookupParams } from '../api/price';
import { useKakaoAddress } from '../hooks/useKakaoAddress';
import { WorkCode, CreateWorkCodeRequest, EquipmentType, EquipmentTypeLabels, DurationType, Company, Dispatch } from '../types';
import DispatchDetailModal from '../components/DispatchDetailModal';
import {
  Plus, Trash2, Loader2, Search, X, Copy, Check, MapPin, Clock, Wrench, CircleDollarSign, FileText, ChevronDown, Building2, RotateCcw, Calendar, Filter,
} from 'lucide-react';
import dayjs from 'dayjs';

const REGIONS = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];

const StatusBadge = ({ status }: { status: string }) => {
  const colors: Record<string, string> = {
    AVAILABLE: 'bg-green-100 text-green-800',
    USED: 'bg-gray-100 text-gray-600',
    EXPIRED: 'bg-red-100 text-red-800',
  };
  const labels: Record<string, string> = {
    AVAILABLE: '사용 가능',
    USED: '사용됨',
    EXPIRED: '만료',
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors[status] || 'bg-gray-100'}`}>
      {labels[status] || status}
    </span>
  );
};

const DetailItem = ({ label, value, mono }: { label: string; value: string; mono?: boolean }) => (
  <div>
    <span className="text-xs text-gray-400 block">{label}</span>
    <span className={`text-sm text-gray-800 ${mono ? 'font-mono font-bold tracking-wider text-blue-700' : ''}`}>{value}</span>
  </div>
);

export default function WorkCodesPage() {
  const [workCodes, setWorkCodes] = useState<WorkCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [equipmentFilter, setEquipmentFilter] = useState<string>('');
  const [companyFilter, setCompanyFilter] = useState<string>('');
  const [regionFilter, setRegionFilter] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [dispatchDetail, setDispatchDetail] = useState<Dispatch | null>(null);
  const [dispatchLoading, setDispatchLoading] = useState<number | null>(null);
  const hasActiveFilters = equipmentFilter || companyFilter || regionFilter || dateFrom || dateTo;

  const fetchWorkCodes = async () => {
    setLoading(true);
    try {
      const res = await getWorkCodes();
      if (res.success && res.data) setWorkCodes(res.data);
    } catch (e) {
      console.error('Failed to fetch work codes:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchWorkCodes(); }, []);

  const companyOptions = useMemo(() => {
    const names = new Set(workCodes.map(wc => wc.targetCompanyName).filter(Boolean));
    return Array.from(names) as string[];
  }, [workCodes]);

  const filtered = useMemo(() => {
    let list = workCodes;
    if (statusFilter !== 'ALL') list = list.filter(wc => wc.status === statusFilter);
    if (equipmentFilter) list = list.filter(wc => wc.equipmentType === equipmentFilter);
    if (companyFilter) list = list.filter(wc => wc.targetCompanyName === companyFilter);
    if (regionFilter) list = list.filter(wc => wc.siteAddress?.includes(regionFilter));
    if (dateFrom) list = list.filter(wc => wc.workDate && wc.workDate >= dateFrom);
    if (dateTo) list = list.filter(wc => wc.workDate && wc.workDate <= dateTo);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(wc =>
        wc.code.toLowerCase().includes(q) ||
        (wc.siteAddress && wc.siteAddress.toLowerCase().includes(q)) ||
        (wc.targetCompanyName && wc.targetCompanyName.toLowerCase().includes(q)) ||
        (wc.workDescription && wc.workDescription.toLowerCase().includes(q))
      );
    }
    return list;
  }, [workCodes, statusFilter, searchQuery, equipmentFilter, companyFilter, regionFilter, dateFrom, dateTo]);

  const statusCounts = useMemo(() => {
    const c: Record<string, number> = { ALL: workCodes.length, AVAILABLE: 0, USED: 0, EXPIRED: 0 };
    workCodes.forEach(wc => { if (wc.status in c) c[wc.status]++; });
    return c;
  }, [workCodes]);

  const handleCopy = (code: string, id: number) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('이 작업 코드를 삭제하시겠습니까?')) return;
    setDeleting(id);
    try {
      const res = await deleteWorkCode(id);
      if (res.success) fetchWorkCodes();
    } catch (e) {
      alert('삭제에 실패했습니다.');
    } finally {
      setDeleting(null);
    }
  };

  const handleViewDispatch = async (wc: WorkCode) => {
    if (wc.status !== 'USED') return;
    setDispatchLoading(wc.id);
    try {
      const res = await getDispatchByWorkCodeId(wc.id);
      if (res.success && res.data) {
        setDispatchDetail(res.data);
      }
    } catch (e) {
      alert('연결된 배차를 찾을 수 없습니다.');
    } finally {
      setDispatchLoading(null);
    }
  };

  const handleCreate = async (data: CreateWorkCodeRequest) => {
    try {
      const res = await createWorkCode(data);
      if (res.success) {
        setShowCreate(false);
        fetchWorkCodes();
      }
    } catch (e) {
      alert('생성에 실패했습니다.');
    }
  };

  const tabs = [
    { key: 'ALL', label: '전체' },
    { key: 'AVAILABLE', label: '사용 가능' },
    { key: 'USED', label: '사용됨' },
    { key: 'EXPIRED', label: '만료' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">작업 코드 관리</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
        >
          <Plus size={18} />
          새 코드 생성
        </button>
      </div>

      {/* Status Tabs */}
      <div className="flex gap-2">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setStatusFilter(tab.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              statusFilter === tab.key
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-50 border'
            }`}
          >
            {tab.label}
            <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs ${
              statusFilter === tab.key ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'
            }`}>
              {statusCounts[tab.key]}
            </span>
          </button>
        ))}
      </div>

      {/* Search + Filter toggle */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="text"
            placeholder="코드, 주소, 설치 협력사, 작업설명 검색..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 px-3 py-2.5 border rounded-lg text-sm font-medium transition-colors ${
            hasActiveFilters ? 'bg-blue-50 border-blue-400 text-blue-700' : 'bg-white text-gray-600 hover:bg-gray-50'
          }`}
        >
          <Filter size={16} />
          필터
          {hasActiveFilters && <span className="w-2 h-2 bg-blue-500 rounded-full" />}
        </button>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="bg-white border rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-medium text-gray-700">상세 필터</span>
            {hasActiveFilters && (
              <button
                onClick={() => { setEquipmentFilter(''); setCompanyFilter(''); setRegionFilter(''); setDateFrom(''); setDateTo(''); }}
                className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1"
              >
                <RotateCcw size={12} /> 초기화
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">장비</label>
              <select
                value={equipmentFilter}
                onChange={e => setEquipmentFilter(e.target.value)}
                className={`w-full px-2.5 py-2 border rounded-lg text-sm ${equipmentFilter ? 'border-blue-400 bg-blue-50 text-blue-700' : 'text-gray-600'}`}
              >
                <option value="">전체 장비</option>
                <option value="AERIAL_PLATFORM">고소작업대</option>
                <option value="HIGH_LIFT_TRUCK">고소작업차</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">설치 협력사</label>
              <select
                value={companyFilter}
                onChange={e => setCompanyFilter(e.target.value)}
                className={`w-full px-2.5 py-2 border rounded-lg text-sm ${companyFilter ? 'border-blue-400 bg-blue-50 text-blue-700' : 'text-gray-600'}`}
              >
                <option value="">전체 설치 협력사</option>
                {companyOptions.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">지역</label>
              <select
                value={regionFilter}
                onChange={e => setRegionFilter(e.target.value)}
                className={`w-full px-2.5 py-2 border rounded-lg text-sm ${regionFilter ? 'border-blue-400 bg-blue-50 text-blue-700' : 'text-gray-600'}`}
              >
                <option value="">전체 지역</option>
                {REGIONS.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">시작일</label>
              <input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                className={`w-full px-2.5 py-2 border rounded-lg text-sm ${dateFrom ? 'border-blue-400 bg-blue-50 text-blue-700' : 'text-gray-600'}`}
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">종료일</label>
              <input
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                className={`w-full px-2.5 py-2 border rounded-lg text-sm ${dateTo ? 'border-blue-400 bg-blue-50 text-blue-700' : 'text-gray-600'}`}
              />
            </div>
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="animate-spin text-blue-600" size={32} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center text-gray-500">
          {workCodes.length === 0 ? '생성된 작업 코드가 없습니다.' : '검색 결과가 없습니다.'}
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map(wc => {
            const isExpanded = expandedId === wc.id;
            return (
            <div
              key={wc.id}
              className={`bg-white rounded-lg shadow transition-shadow cursor-pointer ${isExpanded ? 'shadow-md ring-1 ring-blue-200' : 'hover:shadow-md'}`}
              onClick={() => setExpandedId(isExpanded ? null : wc.id)}
            >
              {/* Summary Row */}
              <div className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-lg font-mono font-bold text-blue-700 tracking-wider">{wc.code}</span>
                      <button
                        onClick={e => { e.stopPropagation(); handleCopy(wc.code, wc.id); }}
                        className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                        title="코드 복사"
                      >
                        {copiedId === wc.id ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                      </button>
                      <StatusBadge status={wc.status} />
                      <ChevronDown size={16} className={`text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-sm text-gray-600">
                      {wc.siteAddress && (
                        <div className="flex items-center gap-1.5">
                          <MapPin size={14} className="text-gray-400 flex-shrink-0" />
                          <span className="truncate">{wc.siteAddress}</span>
                        </div>
                      )}
                      {wc.workDate && (
                        <div className="flex items-center gap-1.5">
                          <Clock size={14} className="text-gray-400 flex-shrink-0" />
                          <span>{wc.workDate} {wc.workTime?.slice(0, 5)}</span>
                        </div>
                      )}
                      {wc.equipmentType && (
                        <div className="flex items-center gap-1.5">
                          <Wrench size={14} className="text-gray-400 flex-shrink-0" />
                          <span>{EquipmentTypeLabels[wc.equipmentType]}{wc.equipmentHeight ? ` ${wc.equipmentHeight}m` : ''}</span>
                        </div>
                      )}
                      {wc.price != null && (
                        <div className="flex items-center gap-1.5">
                          <CircleDollarSign size={14} className="text-gray-400 flex-shrink-0" />
                          <span>{Number(wc.price).toLocaleString()}원</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span className="text-xs text-gray-400">
                      {new Date(wc.createdAt).toLocaleDateString('ko-KR')}
                    </span>
                    {wc.status === 'AVAILABLE' && (
                      <button
                        onClick={e => { e.stopPropagation(); handleDelete(wc.id); }}
                        disabled={deleting === wc.id}
                        className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                        title="삭제"
                      >
                        {deleting === wc.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded Detail */}
              {isExpanded && (
                <div className="border-t px-4 pb-4 pt-3 bg-gray-50/50 space-y-3" onClick={e => e.stopPropagation()}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <DetailItem label="작업 코드" value={wc.code} mono />
                    <DetailItem label="상태" value={wc.status === 'AVAILABLE' ? '사용 가능' : wc.status === 'USED' ? '사용됨' : '만료'} />
                    <DetailItem label="원청" value={wc.headOfficeName} />
                    <DetailItem label="지정 설치 협력사" value={wc.targetCompanyName || '전체 설치 협력사'} />
                    <DetailItem label="현장 주소" value={wc.siteAddress ? `${wc.siteAddress}${wc.siteDetail ? ` ${wc.siteDetail}` : ''}` : '-'} />
                    <DetailItem label="작업 일시" value={wc.workDate ? `${wc.workDate} ${wc.workTime?.slice(0, 5) || ''}` : '-'} />
                    <DetailItem label="장비" value={wc.equipmentType ? `${EquipmentTypeLabels[wc.equipmentType]}${wc.equipmentHeight ? ` ${wc.equipmentHeight}m` : ''}` : '-'} />
                    <DetailItem label="단가" value={wc.price != null ? `${Number(wc.price).toLocaleString()}원` : '-'} />
                  </div>
                  {wc.workDescription && (
                    <div>
                      <span className="text-xs text-gray-400 block mb-1">작업 설명</span>
                      <p className="text-sm text-gray-700 bg-white rounded-lg p-3 border">{wc.workDescription}</p>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">
                      생성일: {new Date(wc.createdAt).toLocaleString('ko-KR')}
                    </span>
                    {wc.status === 'USED' && (
                      <button
                        onClick={() => handleViewDispatch(wc)}
                        disabled={dispatchLoading === wc.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
                      >
                        {dispatchLoading === wc.id ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                        배차 상세 보기
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <CreateWorkCodeModal
          onClose={() => setShowCreate(false)}
          onCreate={handleCreate}
        />
      )}

      {/* Dispatch Detail Modal */}
      {dispatchDetail && (
        <DispatchDetailModal
          dispatch={dispatchDetail}
          onClose={() => setDispatchDetail(null)}
        />
      )}
    </div>
  );
}

// ========== Create Modal ==========

function CreateWorkCodeModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (data: CreateWorkCodeRequest) => Promise<void>;
}) {
  const defaultForm: CreateWorkCodeRequest = {
    targetCompanyId: undefined,
    workDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
    workTime: '09:00',
    siteAddress: '',
    siteDetail: '',
    equipmentType: undefined,
    equipmentHeight: undefined,
    price: undefined,
    workDescription: '',
  };
  const [form, setForm] = useState<CreateWorkCodeRequest>({ ...defaultForm });
  const [submitting, setSubmitting] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companySearch, setCompanySearch] = useState('');
  const [companyDropdownOpen, setCompanyDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCompanyDropdownOpen(false);
        setCompanySearch('');
      }
    };
    if (companyDropdownOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [companyDropdownOpen]);

  useEffect(() => {
    getAllCompanies().then(res => {
      if (res.success && res.data) {
        setCompanies(res.data.filter(c => c.status === 'APPROVED'));
      }
    }).catch(() => {});
  }, []);

  const [selectedMeter, setSelectedMeter] = useState<number | null>(null);
  const [selectedTonnage, setSelectedTonnage] = useState<string | null>(null);
  const [selectedHours, setSelectedHours] = useState<number | null>(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const { openAddressSearch } = useKakaoAddress();

  const meterOptions = [7, 10, 12, 15];
  const tonnageOptions = [
    { label: '1~1.4톤', value: '1톤' },
    { label: '2.5~3.5톤', value: '2.5톤' },
    { label: '5톤', value: '5톤' },
    { label: '16톤이상', value: '16톤이상' },
  ];
  const hourOptions = [1, 2, 3, 4, 5, 6, 7, 8];

  const fetchPrice = useCallback(async () => {
    if (form.equipmentType === 'AERIAL_PLATFORM' && selectedMeter) {
      setPriceLoading(true);
      try {
        const params: PriceLookupParams = {
          equipmentType: EquipmentType.AERIAL_PLATFORM,
          meter: selectedMeter,
          durationType: DurationType.DAY,
          durationValue: 1,
        };
        const result = await lookupPrice(params);
        if (result.success && result.data) {
          update('price', result.data.basePrice);
        }
      } catch { /* ignore */ } finally { setPriceLoading(false); }
    } else if (form.equipmentType === 'HIGH_LIFT_TRUCK' && selectedTonnage && selectedHours) {
      setPriceLoading(true);
      try {
        const params: PriceLookupParams = {
          equipmentType: EquipmentType.HIGH_LIFT_TRUCK,
          tonnage: selectedTonnage,
          durationType: DurationType.HOUR,
          durationValue: selectedHours,
        };
        const result = await lookupPrice(params);
        if (result.success && result.data) {
          update('price', result.data.basePrice);
        }
      } catch { /* ignore */ } finally { setPriceLoading(false); }
    }
  }, [form.equipmentType, selectedMeter, selectedTonnage, selectedHours]);

  useEffect(() => { fetchPrice(); }, [fetchPrice]);

  const selectedCompany = companies.find(c => c.id === form.targetCompanyId);
  const filteredCompanies = companies.filter(c =>
    c.name.toLowerCase().includes(companySearch.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data: any = { ...form };
      if (!data.targetCompanyId) delete data.targetCompanyId;
      if (!data.workDate) delete data.workDate;
      if (!data.workTime) delete data.workTime;
      if (!data.siteAddress) delete data.siteAddress;
      if (!data.siteDetail) delete data.siteDetail;
      if (!data.equipmentType) delete data.equipmentType;
      if (data.equipmentHeight == null || data.equipmentHeight === '') delete data.equipmentHeight;
      if (data.price == null || data.price === '') delete data.price;
      if (!data.workDescription) delete data.workDescription;
      await onCreate(data);
    } finally {
      setSubmitting(false);
    }
  };

  const update = (field: string, value: any) => setForm(prev => ({ ...prev, [field]: value }));

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="text-lg font-bold">새 작업 코드 생성</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setForm({ ...defaultForm });
                setSelectedMeter(null); setSelectedTonnage(null); setSelectedHours(null); setCompanySearch('');
              }}
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 hover:text-gray-600 transition-colors"
              title="초기화"
            >
              <RotateCcw size={13} />
              초기화
            </button>
            <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
              <X size={20} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* 작업 코드 (수기 입력) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">작업 코드 <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={form.code || ''}
              onChange={e => update('code', e.target.value.toUpperCase())}
              placeholder="예: SK-2024-001"
              className="w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono tracking-wider"
              required
            />
            <p className="mt-1 text-xs text-gray-400">코드를 직접 입력하세요</p>
          </div>

          {/* 설치 협력사 선택 */}
          <div className="relative" ref={dropdownRef}>
            <label className="block text-sm font-medium text-gray-700 mb-1">설치 협력사 지정 (선택)</label>
            <button
              type="button"
              onClick={() => setCompanyDropdownOpen(!companyDropdownOpen)}
              className="w-full flex items-center justify-between px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              {selectedCompany ? (
                <span className="flex items-center gap-2 text-gray-900">
                  <Building2 size={14} className="text-blue-500" />
                  {selectedCompany.name}
                </span>
              ) : (
                <span className="text-gray-400">전체 설치 협력사</span>
              )}
              <ChevronDown size={16} className="text-gray-400" />
            </button>

            {companyDropdownOpen && (
              <div className="absolute z-10 mt-1 w-full bg-white border rounded-lg shadow-lg max-h-60 overflow-hidden">
                <div className="p-2 border-b">
                  <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={companySearch}
                      onChange={e => setCompanySearch(e.target.value)}
                      placeholder="설치 협력사 검색..."
                      className="w-full pl-8 pr-3 py-2 border rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      autoFocus
                    />
                  </div>
                </div>
                <div className="overflow-y-auto max-h-44">
                  <button
                    type="button"
                    onClick={() => { update('targetCompanyId', undefined); setCompanyDropdownOpen(false); setCompanySearch(''); }}
                    className={`w-full text-left px-3 py-2.5 text-sm hover:bg-gray-50 ${!form.targetCompanyId ? 'bg-blue-50 text-blue-600' : 'text-gray-400'}`}
                  >
                    전체 설치 협력사
                  </button>
                  {filteredCompanies.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { update('targetCompanyId', c.id); setCompanyDropdownOpen(false); setCompanySearch(''); }}
                      className={`w-full text-left px-3 py-2.5 text-sm hover:bg-gray-50 flex items-center gap-2 ${form.targetCompanyId === c.id ? 'bg-blue-50 text-blue-600' : 'text-gray-900'}`}
                    >
                      <Building2 size={14} className="text-gray-400 flex-shrink-0" />
                      {c.name}
                    </button>
                  ))}
                  {filteredCompanies.length === 0 && (
                    <p className="px-3 py-4 text-sm text-gray-400 text-center">검색 결과 없음</p>
                  )}
                </div>
              </div>
            )}
            <p className="mt-1 text-xs text-gray-400">지정하면 해당 설치 협력사만 이 코드를 사용할 수 있습니다</p>
          </div>

          {/* 장비 타입 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">장비 종류</label>
            <select
              value={form.equipmentType || ''}
              onChange={e => {
                const val = e.target.value || undefined;
                update('equipmentType', val);
                update('equipmentHeight', undefined);
                update('price', undefined);
                setSelectedMeter(null);
                setSelectedTonnage(null);
                setSelectedHours(null);
              }}
              className="w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">선택 안 함</option>
              <option value="AERIAL_PLATFORM">고소작업대</option>
              <option value="HIGH_LIFT_TRUCK">고소작업차</option>
            </select>
          </div>

          {/* 고소작업대: 높이 + 단가 자동 */}
          {form.equipmentType === 'AERIAL_PLATFORM' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">작업 높이</label>
              <select
                value={selectedMeter || ''}
                onChange={e => { const v = e.target.value ? Number(e.target.value) : null; setSelectedMeter(v); update('equipmentHeight', v); }}
                className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${!selectedMeter ? 'text-gray-400' : 'text-gray-900'}`}
              >
                <option value="" className="text-gray-400">높이 선택</option>
                {meterOptions.map(m => (
                  <option key={m} value={m} className="text-gray-900">{m}m</option>
                ))}
              </select>
            </div>
          )}

          {/* 고소작업차: 톤수 + 시간 */}
          {form.equipmentType === 'HIGH_LIFT_TRUCK' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">톤수</label>
                <select
                  value={selectedTonnage || ''}
                  onChange={e => setSelectedTonnage(e.target.value || null)}
                  className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${!selectedTonnage ? 'text-gray-400' : 'text-gray-900'}`}
                >
                  <option value="" className="text-gray-400">톤수 선택</option>
                  {tonnageOptions.map(t => (
                    <option key={t.value} value={t.value} className="text-gray-900">{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">작업 시간</label>
                <select
                  value={selectedHours || ''}
                  onChange={e => setSelectedHours(e.target.value ? Number(e.target.value) : null)}
                  className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${!selectedHours ? 'text-gray-400' : 'text-gray-900'}`}
                >
                  <option value="" className="text-gray-400">시간 선택</option>
                  {hourOptions.map(h => (
                    <option key={h} value={h} className="text-gray-900">{h}시간</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* 현장 주소 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">현장 주소</label>
            <div className="flex gap-2">
              <div className="flex-1 relative">
                <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={form.siteAddress || ''}
                  readOnly
                  onClick={() => openAddressSearch((result) => update('siteAddress', result.address))}
                  placeholder="주소를 검색하세요"
                  className="w-full pl-9 pr-3 py-2.5 border rounded-lg text-sm bg-gray-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
                />
              </div>
              <button
                type="button"
                onClick={() => openAddressSearch((result) => update('siteAddress', result.address))}
                className="px-3 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center gap-1.5 text-sm min-h-[44px]"
              >
                <Search size={16} />
                검색
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">상세 주소</label>
            <input
              type="text"
              value={form.siteDetail || ''}
              onChange={e => update('siteDetail', e.target.value)}
              placeholder="OO빌딩 앞"
              className="w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
            />
          </div>

          {/* 날짜/시간 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">작업 날짜</label>
              <input
                type="date"
                value={form.workDate || ''}
                onChange={e => update('workDate', e.target.value)}
                min={dayjs().format('YYYY-MM-DD')}
                className="w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">작업 시간</label>
              <input
                type="time"
                value={form.workTime || ''}
                onChange={e => update('workTime', e.target.value)}
                className="w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
              />
            </div>
          </div>

          {/* 가격 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              단가 (원)
              {priceLoading && <Loader2 size={14} className="inline ml-1 animate-spin text-blue-500" />}
            </label>
            <input
              type="number"
              value={form.price ?? ''}
              onChange={e => update('price', e.target.value ? Number(e.target.value) : undefined)}
              placeholder="장비 선택 시 자동 입력"
              className="w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {form.price != null && form.price > 0 && (
              <p className="mt-1 text-xs text-blue-500">{Number(form.price).toLocaleString()}원 (수동 수정 가능)</p>
            )}
          </div>

          {/* 작업 설명 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">작업 설명</label>
            <textarea
              value={form.workDescription || ''}
              onChange={e => update('workDescription', e.target.value)}
              rows={3}
              placeholder="작업 내용을 입력하세요"
              className="w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Submit */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              코드 생성
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
