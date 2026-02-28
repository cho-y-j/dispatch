import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Clock, Wrench, RefreshCw, Search, Filter, ChevronDown, ChevronUp, ChevronRight, Phone, Building2, User, Truck, AlertTriangle, X } from 'lucide-react';
import { getAvailableDispatches, acceptDispatch, getDriverHistory, getMyEquipments, getGroupEquipments, getMyTeamMembers, acceptDispatchAsSupplier } from '../../api/driver';
import { useAuthStore } from '../../store/authStore';
import { Dispatch, Equipment, EquipmentType, GroupMember, TeamResponse } from '../../types';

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

const formatPhone = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11) return `${digits.slice(0,3)}-${digits.slice(3,7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `${digits.slice(0,3)}-${digits.slice(3,6)}-${digits.slice(6)}`;
  return phone;
};

export default function DriverAvailableDispatchesPage() {
  const navigate = useNavigate();
  const currentUser = useAuthStore(s => s.user);
  const isMaster = currentUser?.orgRole === 'MASTER';

  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [myActiveDispatches, setMyActiveDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  // accountType에 따라 장비 필터 고정
  const userEquipmentType = currentUser?.accountType === 'SKY'
    ? EquipmentType.HIGH_LIFT_TRUCK
    : currentUser?.accountType === 'RENTAL'
      ? EquipmentType.AERIAL_PLATFORM
      : null;
  const [equipmentFilter, setEquipmentFilter] = useState<string>(userEquipmentType || 'ALL');
  const [provinceFilter, setProvinceFilter] = useState<string>('ALL');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);
  const [hasEquipment, setHasEquipment] = useState<boolean | null>(null);

  // MASTER 배차 수락 모달
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [supplierDispatch, setSupplierDispatch] = useState<Dispatch | null>(null);
  const [groupEquipments, setGroupEquipments] = useState<Equipment[]>([]);
  const [teamMembers, setTeamMembers] = useState<GroupMember[]>([]);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<number | null>(null);
  const [selectedExecutorId, setSelectedExecutorId] = useState<number | null>(null);
  const [supplierLoading, setSupplierLoading] = useState(false);

  const fetchDispatches = useCallback(async () => {
    setLoading(true);
    try {
      // 장비 체크를 독립적으로 실행 (다른 API 실패해도 게이트 판단 가능)
      const [availRes, historyRes, equipRes] = await Promise.allSettled([
        getAvailableDispatches(),
        getDriverHistory(),
        getMyEquipments(),
      ]);
      if (availRes.status === 'fulfilled' && availRes.value.success && availRes.value.data) {
        setDispatches(availRes.value.data);
      }
      if (historyRes.status === 'fulfilled' && historyRes.value.success && historyRes.value.data) {
        const active = (historyRes.value.data as Dispatch[]).filter(d => {
          const ms = d.match?.status;
          return ms && ['ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'WORKING', 'COMPLETED'].includes(ms);
        });
        setMyActiveDispatches(active);
      }
      if (equipRes.status === 'fulfilled' && equipRes.value.success) {
        const eqData = equipRes.value.data;
        setHasEquipment(Array.isArray(eqData) ? eqData.length > 0 : false);
      } else {
        // API 실패 시에도 장비 없음으로 처리하여 게이트 표시
        setHasEquipment(false);
      }
    } catch {
      setHasEquipment(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDispatches(); }, [fetchDispatches]);

  const handleAccept = async (dispatch: Dispatch) => {
    if (isMaster) {
      // MASTER: 장비/기사 데이터 먼저 조회
      try {
        const [eqRes, teamRes] = await Promise.all([getGroupEquipments(), getMyTeamMembers()]);
        const eqList: Equipment[] = eqRes.success && Array.isArray(eqRes.data) ? eqRes.data : [];
        const members: GroupMember[] = teamRes.success && teamRes.data ? (teamRes.data as TeamResponse).members || [] : [];

        // 매칭되는 장비 필터 (해당 타입 + 활성 + 사용중 아닌)
        const matchingEq = eqList.filter(e => e.type === dispatch.equipmentType && e.status === 'ACTIVE' && !e.inUse);

        // 장비 1개 + 기사 1명이면 자동 수락
        if (matchingEq.length === 1 && members.length === 1) {
          if (!confirm('이 배차를 수락하시겠습니까?')) return;
          setAccepting(dispatch.id);
          try {
            const res = await acceptDispatchAsSupplier(dispatch.id, {
              equipmentId: matchingEq[0].id,
              executorId: members[0].id,
            });
            if (res.success) {
              alert('배차를 수락했습니다.');
              fetchDispatches();
            } else {
              alert(res.message || '수락에 실패했습니다.');
            }
          } catch (error: any) {
            alert(error?.response?.data?.message || '수락에 실패했습니다.');
          } finally {
            setAccepting(null);
          }
          return;
        }

        // 그 외: 모달 열기
        setGroupEquipments(eqList);
        setTeamMembers(members);
        setSupplierDispatch(dispatch);
        setSelectedEquipmentId(null);
        setSelectedExecutorId(null);
        setShowSupplierModal(true);
      } catch {
        console.error('Failed to load supplier data');
      }
      return;
    }

    // SUB: 기존 직접 수락
    if (!confirm('이 배차를 수락하시겠습니까?')) return;
    setAccepting(dispatch.id);
    try {
      const response = await acceptDispatch(dispatch.id);
      if (response.success) {
        alert('배차를 수락했습니다.');
        fetchDispatches();
      } else {
        alert(response.message || '수락에 실패했습니다.');
      }
    } catch (error: any) {
      const msg = error?.response?.data?.message || '수락에 실패했습니다.';
      if (msg.includes('장비') && confirm(`${msg}\n\n장비 등록 페이지로 이동하시겠습니까?`)) {
        navigate('/driver/equipment');
      } else if (!msg.includes('장비')) {
        alert(msg);
      }
    } finally {
      setAccepting(null);
    }
  };

  const handleSupplierAccept = async () => {
    if (!supplierDispatch || !selectedEquipmentId || !selectedExecutorId) {
      alert('장비와 장비 공급사를 모두 선택해주세요.');
      return;
    }
    setSupplierLoading(true);
    try {
      const res = await acceptDispatchAsSupplier(supplierDispatch.id, {
        equipmentId: selectedEquipmentId,
        executorId: selectedExecutorId,
      });
      if (res.success) {
        alert('배차를 수락했습니다.');
        setShowSupplierModal(false);
        fetchDispatches();
      } else {
        alert(res.message || '수락에 실패했습니다.');
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || '수락에 실패했습니다.');
    } finally {
      setSupplierLoading(false);
    }
  };

  // 장비 선택 시 배정 장비 공급사 자동 선택
  const handleEquipmentSelect = (eqId: number) => {
    setSelectedEquipmentId(eqId);
    const eq = groupEquipments.find(e => e.id === eqId);
    if (eq?.assignedDriverId) {
      setSelectedExecutorId(eq.assignedDriverId);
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

  // 접수 대기 / 접수 종료 분리
  const openDispatches = filtered.filter(d => d.status === 'OPEN');
  const closedDispatches = filtered.filter(d => d.status !== 'OPEN');

  // 접수 대기: 최신 등록순
  openDispatches.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // 날짜별 그룹핑
  type DateGroup = { date: string; open: Dispatch[]; closed: Dispatch[] };
  const dateGroupMap = new Map<string, DateGroup>();
  openDispatches.forEach(d => {
    if (!dateGroupMap.has(d.workDate)) dateGroupMap.set(d.workDate, { date: d.workDate, open: [], closed: [] });
    dateGroupMap.get(d.workDate)!.open.push(d);
  });
  closedDispatches.forEach(d => {
    if (!dateGroupMap.has(d.workDate)) dateGroupMap.set(d.workDate, { date: d.workDate, open: [], closed: [] });
    dateGroupMap.get(d.workDate)!.closed.push(d);
  });
  const dateGroups = Array.from(dateGroupMap.values()).sort((a, b) => b.date.localeCompare(a.date));
  const totalOpen = openDispatches.length;
  const totalClosed = closedDispatches.length;

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()}(${['일','월','화','수','목','금','토'][d.getDay()]})`;
  };

  // 장비 미등록 시 전체 화면 게이트
  if (hasEquipment === false) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-6">
        <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mb-6">
          <Truck size={40} className="text-blue-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">시작하기</h2>
        <p className="text-sm text-gray-500 text-center mb-8">
          배차를 수락하려면 먼저 장비를 등록해야 합니다.<br />
          아래 단계를 완료해 주세요.
        </p>
        <div className="w-full max-w-sm space-y-4">
          <button
            onClick={() => navigate('/driver/equipment')}
            className="w-full flex items-center gap-4 p-4 bg-white border-2 border-blue-200 rounded-xl hover:bg-blue-50 transition-colors"
          >
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center shrink-0">
              <Truck size={24} className="text-blue-600" />
            </div>
            <div className="flex-1 text-left">
              <p className="text-sm font-bold text-gray-900">1. 내 장비 등록하기</p>
              <p className="text-xs text-gray-500 mt-0.5">보유 장비 정보를 등록합니다</p>
            </div>
            <ChevronRight size={20} className="text-gray-400" />
          </button>
          <button
            onClick={() => navigate('/driver/documents')}
            className="w-full flex items-center gap-4 p-4 bg-white border-2 border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
          >
            <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center shrink-0">
              <User size={24} className="text-gray-600" />
            </div>
            <div className="flex-1 text-left">
              <p className="text-sm font-bold text-gray-900">2. 서류 제출하기</p>
              <p className="text-xs text-gray-500 mt-0.5">운전면허, 자격증 등을 제출합니다</p>
            </div>
            <ChevronRight size={20} className="text-gray-400" />
          </button>
        </div>
        <button
          onClick={fetchDispatches}
          className="mt-8 text-sm text-blue-600 hover:underline"
        >
          등록을 완료했다면 새로고침
        </button>
      </div>
    );
  }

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
            {!userEquipmentType ? (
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
            ) : (
              <div>
                <label className="block text-xs text-gray-500 mb-1">장비 타입</label>
                <div className="px-3 py-1.5 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-700">
                  {EQUIPMENT_LABELS[userEquipmentType]}
                </div>
              </div>
            )}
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
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      {d.headOfficeName?.includes('SK') && (
                        <span className="text-blue-600 text-[10px] font-bold">배차</span>
                      )}
                      <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusInfo.color}`}>{statusInfo.label}</span>
                      <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">
                        {EQUIPMENT_LABELS[d.equipmentType] || d.equipmentType}
                      </span>
                      {d.minHeight && <span className="text-[10px] text-blue-600">{d.minHeight}m</span>}
                      {d.tonnage && <span className="text-[10px] text-blue-600">{d.tonnage}</span>}
                    </div>
                    {d.createdAt && (
                      <span className="text-[10px] text-gray-400 shrink-0 ml-1">
                        {new Date(d.createdAt).getMonth() + 1}/{new Date(d.createdAt).getDate()} {new Date(d.createdAt).getHours().toString().padStart(2,'0')}:{new Date(d.createdAt).getMinutes().toString().padStart(2,'0')}
                      </span>
                    )}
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
      <p className="text-sm text-gray-500 mb-3">접수 대기 {totalOpen}건 / 접수 종료 {totalClosed}건</p>

      {/* Dispatch List */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : dateGroups.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Wrench size={40} className="mx-auto mb-3 opacity-50" />
          <p>수락 가능한 배차가 없습니다</p>
        </div>
      ) : (
        <div className="space-y-6">
          {dateGroups.map(group => (
            <div key={group.date}>
              {/* 날짜 헤더 */}
              <div className="flex items-center gap-2 mb-3">
                <div className="h-px flex-1 bg-gray-200" />
                <span className="text-sm font-bold text-gray-700 px-2">{formatDate(group.date)}</span>
                <div className="h-px flex-1 bg-gray-200" />
              </div>

              <div className="space-y-3">
                {/* 접수 대기 카드 */}
                {group.open.length > 0 && (
                  <>
                    <p className="text-xs font-medium text-blue-600 mb-1">접수 대기 ({group.open.length}건)</p>
                    {group.open.map(dispatch => (
                      <div key={dispatch.id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                        <div
                          className="p-4 cursor-pointer hover:bg-gray-50"
                          onClick={() => setSelectedDispatch(selectedDispatch?.id === dispatch.id ? null : dispatch)}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {dispatch.headOfficeName?.includes('SK') && (
                                    <span className="text-blue-600 text-xs font-bold">배차</span>
                                  )}
                                  {dispatch.isUrgent && <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-medium rounded-full">긴급</span>}
                                  <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                                    {EQUIPMENT_LABELS[dispatch.equipmentType] || dispatch.equipmentType}
                                  </span>
                                  {dispatch.minHeight && (
                                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded-full">{dispatch.minHeight}m</span>
                                  )}
                                  {dispatch.tonnage && (
                                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded-full">{dispatch.tonnage}</span>
                                  )}
                                </div>
                                {dispatch.createdAt && (
                                  <span className="text-[11px] text-gray-400 shrink-0 ml-2">
                                    {new Date(dispatch.createdAt).getMonth() + 1}/{new Date(dispatch.createdAt).getDate()} {new Date(dispatch.createdAt).getHours().toString().padStart(2,'0')}:{new Date(dispatch.createdAt).getMinutes().toString().padStart(2,'0')} 등록
                                  </span>
                                )}
                              </div>
                              <div className="flex items-start gap-1.5 text-sm text-gray-700 mb-1.5">
                                <MapPin size={15} className="mt-0.5 shrink-0 text-gray-400" />
                                <span>{dispatch.siteAddress}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-sm text-gray-500">
                                <Clock size={15} className="shrink-0 text-gray-400" />
                                <span>{dispatch.workTime}</span>
                                {dispatch.estimatedHours && <span className="text-xs text-gray-400">({dispatch.estimatedHours}시간)</span>}
                              </div>
                              {dispatch.workDescription && (
                                <div className="text-xs text-gray-500 mt-1 truncate">{dispatch.workDescription}</div>
                              )}
                            </div>
                            <div className="flex flex-col gap-2 ml-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                              {dispatch.latitude && dispatch.longitude && (
                                <button
                                  onClick={() => navigate(`/dispatch-map?lat=${dispatch.latitude}&lng=${dispatch.longitude}&id=${dispatch.id}`)}
                                  className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 flex items-center gap-1 min-h-[36px] justify-center"
                                >
                                  <MapPin size={14} />
                                  지도
                                </button>
                              )}
                              {dispatch.contactPhone && (
                                <a
                                  href={`tel:${dispatch.contactPhone}`}
                                  className="px-3 py-2 bg-green-100 text-green-800 rounded-lg text-xs font-medium hover:bg-green-200 flex items-center gap-1 min-h-[36px] justify-center"
                                >
                                  <Phone size={14} />
                                  전화
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                        {selectedDispatch?.id === dispatch.id && (
                          <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-2">
                            {dispatch.minHeight && (
                              <div>
                                <p className="text-xs text-gray-500 mb-0.5">작업 높이</p>
                                <p className="text-sm text-gray-700">{dispatch.minHeight}m</p>
                              </div>
                            )}
                            <button
                              onClick={(e) => { e.stopPropagation(); handleAccept(dispatch); }}
                              disabled={accepting === dispatch.id}
                              className="w-full mt-2 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                            >
                              {accepting === dispatch.id ? '수락 중...' : '배차 수락'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </>
                )}

                {/* 접수 종료 카드 */}
                {group.closed.length > 0 && (
                  <>
                    <p className="text-xs font-medium text-gray-400 mb-1 mt-2">접수 종료 ({group.closed.length}건)</p>
                    {group.closed.map(dispatch => (
                      <div key={dispatch.id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden opacity-50">
                        <div className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {dispatch.headOfficeName?.includes('SK') && (
                                    <span className="text-blue-600 text-xs font-bold">배차</span>
                                  )}
                                  <span className="px-2 py-0.5 bg-gray-200 text-gray-600 text-xs font-medium rounded-full">접수 종료</span>
                                  <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                                    {EQUIPMENT_LABELS[dispatch.equipmentType] || dispatch.equipmentType}
                                  </span>
                                  {dispatch.minHeight && (
                                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded-full">{dispatch.minHeight}m</span>
                                  )}
                                  {dispatch.tonnage && (
                                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded-full">{dispatch.tonnage}</span>
                                  )}
                                </div>
                                {dispatch.createdAt && (
                                  <span className="text-[11px] text-gray-400 shrink-0 ml-2">
                                    {new Date(dispatch.createdAt).getMonth() + 1}/{new Date(dispatch.createdAt).getDate()} {new Date(dispatch.createdAt).getHours().toString().padStart(2,'0')}:{new Date(dispatch.createdAt).getMinutes().toString().padStart(2,'0')} 등록
                                  </span>
                                )}
                              </div>
                              <div className="flex items-start gap-1.5 text-sm text-gray-700 mb-1.5">
                                <MapPin size={15} className="mt-0.5 shrink-0 text-gray-400" />
                                <span>{dispatch.siteAddress}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-sm text-gray-500">
                                <Clock size={15} className="shrink-0 text-gray-400" />
                                <span>{dispatch.workTime}</span>
                                {dispatch.estimatedHours && <span className="text-xs text-gray-400">({dispatch.estimatedHours}시간)</span>}
                              </div>
                              {dispatch.workDescription && (
                                <div className="text-xs text-gray-500 mt-1 truncate">{dispatch.workDescription}</div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {/* ===== MASTER 배차 수락 모달 ===== */}
      {showSupplierModal && supplierDispatch && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={() => setShowSupplierModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 sticky top-0 bg-white z-10">
              <h2 className="text-lg font-bold text-gray-900">배차 수락</h2>
              <button onClick={() => setShowSupplierModal(false)} className="p-1 text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* 배차 정보 요약 */}
              <div className="bg-gray-50 rounded-lg p-3 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                    {EQUIPMENT_LABELS[supplierDispatch.equipmentType] || supplierDispatch.equipmentType}
                  </span>
                  {supplierDispatch.codeNumber && <span className="text-xs text-gray-400">#{supplierDispatch.codeNumber}</span>}
                </div>
                <div className="flex items-start gap-1.5 text-sm text-gray-700">
                  <MapPin size={14} className="mt-0.5 shrink-0 text-gray-400" />
                  <span>{supplierDispatch.siteAddress}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-gray-500">
                  <Clock size={13} className="shrink-0 text-gray-400" />
                  <span>{formatDate(supplierDispatch.workDate)} {supplierDispatch.workTime}</span>
                </div>
              </div>

              {/* 장비 선택 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">장비 선택 *</label>
                {(() => {
                  const matchingEquipments = groupEquipments.filter(
                    e => e.type === supplierDispatch.equipmentType && e.status === 'ACTIVE'
                  );
                  if (matchingEquipments.length === 0) {
                    return (
                      <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                        해당 타입({EQUIPMENT_LABELS[supplierDispatch.equipmentType]})의 사용 가능한 장비가 없습니다.
                      </p>
                    );
                  }
                  return (
                    <div className="space-y-2">
                      {matchingEquipments.map(eq => (
                        <label
                          key={eq.id}
                          className={`block p-3 border rounded-lg cursor-pointer transition-colors ${
                            selectedEquipmentId === eq.id
                              ? 'border-blue-500 bg-blue-50'
                              : eq.inUse
                                ? 'border-gray-200 bg-gray-50 opacity-50 cursor-not-allowed'
                                : 'border-gray-200 hover:border-blue-300'
                          }`}
                        >
                          <input
                            type="radio"
                            name="equipment"
                            value={eq.id}
                            checked={selectedEquipmentId === eq.id}
                            onChange={() => !eq.inUse && handleEquipmentSelect(eq.id)}
                            disabled={eq.inUse}
                            className="sr-only"
                          />
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium text-gray-900">
                                {eq.vehicleNumber || eq.model || `장비 #${eq.id}`}
                                {eq.tonnage && ` (${eq.tonnage})`}
                                {eq.maxHeight && ` (${eq.maxHeight}m)`}
                              </p>
                              {eq.assignedDriverName && (
                                <p className="text-xs text-gray-500 mt-0.5">배정: {eq.assignedDriverName}</p>
                              )}
                            </div>
                            {eq.inUse && (
                              <span className="text-xs px-1.5 py-0.5 bg-orange-100 text-orange-700 rounded font-medium">사용 중</span>
                            )}
                          </div>
                        </label>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* 장비 공급사 선택 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">장비 공급사 선택 *</label>
                <select
                  value={selectedExecutorId || ''}
                  onChange={e => setSelectedExecutorId(Number(e.target.value) || null)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="">장비 공급사를 선택하세요</option>
                  {teamMembers.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.phone.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3')}){m.orgRole === 'MASTER' ? ' - 대표' : ''}
                    </option>
                  ))}
                </select>
                {selectedEquipmentId && (() => {
                  const eq = groupEquipments.find(e => e.id === selectedEquipmentId);
                  if (eq?.assignedDriverName) {
                    return <p className="text-xs text-blue-600 mt-1">장비에 배정된 장비 공급사: {eq.assignedDriverName}</p>;
                  }
                  return null;
                })()}
              </div>
            </div>

            <div className="flex gap-3 px-5 py-4 border-t border-gray-200 sticky bottom-0 bg-white">
              <button onClick={() => setShowSupplierModal(false)} className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50">
                취소
              </button>
              <button
                onClick={handleSupplierAccept}
                disabled={supplierLoading || !selectedEquipmentId || !selectedExecutorId}
                className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {supplierLoading ? '수락 중...' : '배차 수락'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
