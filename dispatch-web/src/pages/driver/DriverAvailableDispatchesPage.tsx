import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Clock, Wrench, RefreshCw, Search, Filter, ChevronDown, ChevronUp, ChevronRight } from 'lucide-react';
import { getAvailableDispatches, acceptDispatch, getDriverHistory } from '../../api/driver';
import { Dispatch, EquipmentType } from '../../types';

const EQUIPMENT_LABELS: Record<string, string> = {
  AERIAL_PLATFORM: '고소작업대',
  HIGH_LIFT_TRUCK: '고소작업차',
  SCISSOR_LIFT: '시저리프트',
  BOOM_LIFT: '붐리프트',
  LADDER_TRUCK: '사다리차',
  CRANE: '크레인',
  FORKLIFT: '지게차',
  OTHER: '기타',
};

const REGION_TREE: Record<string, string[]> = {
  '서울': ['강남구','강동구','강북구','강서구','관악구','광진구','구로구','금천구','노원구','도봉구','동대문구','동작구','마포구','서대문구','서초구','성동구','성북구','송파구','양천구','영등포구','용산구','은평구','종로구','중구','중랑구'],
  '경기': ['수원시','성남시','용인시','고양시','화성시','부천시','안산시','안양시','남양주시','평택시','시흥시','파주시','의정부시','김포시','광주시','광명시','하남시','군포시','오산시','이천시','양주시','구리시','안성시','포천시','의왕시','여주시','양평군','동두천시','과천시','가평군','연천군'],
  '인천': ['미추홀구','연수구','남동구','부평구','계양구','서구','중구','동구','강화군','옹진군'],
  '부산': ['해운대구','사하구','금정구','북구','사상구','남구','동래구','부산진구','연제구','수영구','영도구','기장군','서구','동구','중구','강서구'],
  '대구': ['수성구','달서구','북구','동구','서구','남구','중구','달성군'],
  '광주': ['북구','서구','남구','동구','광산구'],
  '대전': ['유성구','서구','대덕구','동구','중구'],
  '울산': ['남구','중구','동구','북구','울주군'],
  '세종': [],
  '강원': ['춘천시','원주시','강릉시','속초시','동해시','태백시','삼척시','홍천군','횡성군','영월군','평창군','정선군','철원군','화천군','양구군','인제군','고성군','양양군'],
  '충북': ['청주시','충주시','제천시','보은군','옥천군','영동군','증평군','진천군','괴산군','음성군','단양군'],
  '충남': ['천안시','아산시','논산시','서산시','보령시','공주시','당진시','계룡시','홍성군','예산군','서천군','청양군','부여군','금산군','태안군'],
  '전북': ['전주시','익산시','군산시','정읍시','김제시','남원시','완주군','고창군','부안군','임실군','순창군','진안군','무주군','장수군'],
  '전남': ['여수시','순천시','목포시','나주시','광양시','무안군','해남군','영암군','담양군','장성군','화순군','영광군','함평군','곡성군','구례군','고흥군','보성군','완도군','장흥군','강진군','진도군','신안군'],
  '경북': ['포항시','경주시','구미시','안동시','김천시','영주시','영천시','상주시','경산시','문경시','의성군','청송군','영양군','영덕군','청도군','고령군','성주군','칠곡군','예천군','봉화군','울진군','울릉군'],
  '경남': ['창원시','진주시','김해시','양산시','거제시','통영시','사천시','밀양시','함안군','창녕군','거창군','합천군','고성군','남해군','하동군','산청군','함양군','의령군'],
  '제주': ['제주시','서귀포시'],
};

const MATCH_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  ACCEPTED: { label: '수락됨', color: 'bg-yellow-100 text-yellow-700' },
  EN_ROUTE: { label: '이동 중', color: 'bg-blue-100 text-blue-700' },
  ARRIVED: { label: '도착', color: 'bg-purple-100 text-purple-700' },
  WORKING: { label: '작업 중', color: 'bg-orange-100 text-orange-700' },
  COMPLETED: { label: '작업 완료', color: 'bg-green-100 text-green-700' },
};

export default function DriverAvailableDispatchesPage() {
  const navigate = useNavigate();
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [myActiveDispatches, setMyActiveDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [equipmentFilter, setEquipmentFilter] = useState<string>('ALL');
  const [provinceFilter, setProvinceFilter] = useState<string>('ALL');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);

  const fetchDispatches = useCallback(async () => {
    setLoading(true);
    try {
      const [availRes, historyRes] = await Promise.all([
        getAvailableDispatches(),
        getDriverHistory(),
      ]);
      if (availRes.success && availRes.data) {
        setDispatches(availRes.data);
      }
      if (historyRes.success && historyRes.data) {
        const active = (historyRes.data as Dispatch[]).filter(d => {
          const ms = d.match?.status;
          return ms && ['ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'WORKING', 'COMPLETED'].includes(ms);
        });
        setMyActiveDispatches(active);
      }
    } catch (error) {
      console.error('Failed to fetch dispatches:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDispatches(); }, [fetchDispatches]);

  const handleAccept = async (id: number) => {
    if (!confirm('이 배차를 수락하시겠습니까?')) return;
    setAccepting(id);
    try {
      const response = await acceptDispatch(id);
      if (response.success) {
        alert('배차를 수락했습니다.');
        fetchDispatches();
      } else {
        alert(response.message || '수락에 실패했습니다.');
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || '수락에 실패했습니다.');
    } finally {
      setAccepting(null);
    }
  };

  const filtered = dispatches.filter(d => {
    if (equipmentFilter !== 'ALL' && d.equipmentType !== equipmentFilter) return false;
    if (provinceFilter !== 'ALL' && !d.siteAddress?.includes(provinceFilter)) return false;
    if (districtFilter !== 'ALL' && !d.siteAddress?.includes(districtFilter)) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return d.siteAddress?.toLowerCase().includes(q) ||
        d.workDescription?.toLowerCase().includes(q) ||
        d.contactName?.toLowerCase().includes(q);
    }
    return true;
  });

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()}(${['일','월','화','수','목','금','토'][d.getDay()]})`;
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">배차 목록</h1>
        <button onClick={fetchDispatches} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          새로고침
        </button>
      </div>

      {/* Search + Filter */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
        <div className="flex gap-2 mb-2">
          <div className="flex-1 relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="주소, 작업내용 검색..."
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1 px-3 py-2 border rounded-lg text-sm ${showFilters ? 'bg-blue-50 border-blue-300 text-blue-600' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}
          >
            <Filter size={16} />
            필터
            {showFilters ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap gap-3 pt-3 border-t border-gray-100">
            <div>
              <label className="block text-xs text-gray-500 mb-1">장비 타입</label>
              <select
                value={equipmentFilter}
                onChange={(e) => setEquipmentFilter(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
              >
                <option value="ALL">전체</option>
                <option value={EquipmentType.AERIAL_PLATFORM}>고소작업대</option>
                <option value={EquipmentType.HIGH_LIFT_TRUCK}>고소작업차</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">시/도</label>
              <select
                value={provinceFilter}
                onChange={(e) => { setProvinceFilter(e.target.value); setDistrictFilter('ALL'); }}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
              >
                <option value="ALL">전체</option>
                {Object.keys(REGION_TREE).map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            {provinceFilter !== 'ALL' && REGION_TREE[provinceFilter]?.length > 0 && (
              <div>
                <label className="block text-xs text-gray-500 mb-1">시/군/구</label>
                <select
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                >
                  <option value="ALL">전체</option>
                  {REGION_TREE[provinceFilter].map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 내 진행중 배차 */}
      {myActiveDispatches.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-gray-900">내 진행중 배차</h2>
            <button
              onClick={() => navigate('/driver/my-dispatches')}
              className="text-sm text-blue-600 hover:underline flex items-center gap-0.5"
            >
              전체보기 <ChevronRight size={14} />
            </button>
          </div>
          <div className="space-y-2">
            {myActiveDispatches.map(d => {
              const ms = d.match?.status || '';
              const statusInfo = MATCH_STATUS_LABELS[ms] || { label: ms, color: 'bg-gray-100 text-gray-600' };
              return (
                <div
                  key={d.id}
                  onClick={() => navigate('/driver/my-dispatches')}
                  className="bg-white rounded-lg border border-blue-200 p-3 cursor-pointer hover:bg-blue-50 transition-colors"
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusInfo.color}`}>{statusInfo.label}</span>
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">
                      {EQUIPMENT_LABELS[d.equipmentType] || d.equipmentType}
                    </span>
                  </div>
                  <div className="flex items-start gap-1.5 text-sm text-gray-700">
                    <MapPin size={14} className="mt-0.5 shrink-0 text-gray-400" />
                    <span className="line-clamp-1">{d.siteAddress}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-1">
                    <Clock size={13} className="shrink-0 text-gray-400" />
                    <span>{formatDate(d.workDate)} {d.workTime}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Count */}
      <p className="text-sm text-gray-500 mb-3">{filtered.length}건의 배차</p>

      {/* Dispatch List */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Wrench size={40} className="mx-auto mb-3 opacity-50" />
          <p>수락 가능한 배차가 없습니다</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(dispatch => (
            <div key={dispatch.id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div
                className="p-4 cursor-pointer hover:bg-gray-50"
                onClick={() => setSelectedDispatch(selectedDispatch?.id === dispatch.id ? null : dispatch)}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {dispatch.isUrgent && <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-medium rounded-full">긴급</span>}
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                      {EQUIPMENT_LABELS[dispatch.equipmentType] || dispatch.equipmentType}
                    </span>
                    {dispatch.codeNumber && <span className="text-xs text-gray-400">#{dispatch.codeNumber}</span>}
                  </div>
                </div>

                <div className="flex items-start gap-1.5 text-sm text-gray-700 mb-1">
                  <MapPin size={15} className="mt-0.5 shrink-0 text-gray-400" />
                  <span>{dispatch.siteAddress}</span>
                </div>
                <div className="flex items-center gap-1.5 text-sm text-gray-500">
                  <Clock size={15} className="shrink-0 text-gray-400" />
                  <span>{formatDate(dispatch.workDate)} {dispatch.workTime}</span>
                  {dispatch.estimatedHours && <span className="text-xs text-gray-400">({dispatch.estimatedHours}시간)</span>}
                </div>
              </div>

              {/* Expanded Detail */}
              {selectedDispatch?.id === dispatch.id && (
                <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-2">
                  {dispatch.workDescription && (
                    <div>
                      <p className="text-xs text-gray-500 mb-0.5">작업 내용</p>
                      <p className="text-sm text-gray-700">{dispatch.workDescription}</p>
                    </div>
                  )}
                  {dispatch.contactName && (
                    <div>
                      <p className="text-xs text-gray-500 mb-0.5">담당자</p>
                      <p className="text-sm text-gray-700">{dispatch.contactName} {dispatch.contactPhone && `(${dispatch.contactPhone})`}</p>
                    </div>
                  )}
                  {dispatch.companyName && (
                    <div>
                      <p className="text-xs text-gray-500 mb-0.5">설치 협력사</p>
                      <p className="text-sm text-gray-700">{dispatch.companyName}</p>
                    </div>
                  )}
                  {dispatch.minHeight && (
                    <div>
                      <p className="text-xs text-gray-500 mb-0.5">최소 작업 높이</p>
                      <p className="text-sm text-gray-700">{dispatch.minHeight}m</p>
                    </div>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); handleAccept(dispatch.id); }}
                    disabled={accepting === dispatch.id}
                    className="w-full mt-2 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                  >
                    {accepting === dispatch.id ? '수락 중...' : '배차 수락'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
