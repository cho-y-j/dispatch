import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getAllDispatches, getMyDispatches } from '../api/dispatch';
import { getAvailableDispatches, getDriverHistory } from '../api/driver';
import { useAuthStore } from '../store/authStore';
import { Dispatch, EquipmentTypeLabels, UserRole } from '../types';
import { RefreshCw, Search, X, ChevronDown, ChevronUp, Filter, RotateCcw, Eye, EyeOff } from 'lucide-react';

const KAKAO_JS_KEY = import.meta.env.VITE_KAKAO_JS_KEY;

const STATUS_CONFIG: Record<string, { color: string; label: string; markerColor: string }> = {
  OPEN: { color: '#3B82F6', label: '대기중', markerColor: '#3B82F6' },
  MATCHED: { color: '#F59E0B', label: '매칭됨', markerColor: '#F59E0B' },
  IN_PROGRESS: { color: '#10B981', label: '진행중', markerColor: '#10B981' },
  COMPLETED: { color: '#6B7280', label: '완료', markerColor: '#6B7280' },
  CANCELLED: { color: '#EF4444', label: '취소', markerColor: '#EF4444' },
};

const REGIONS = [
  '서울', '경기', '인천', '강원', '충북', '충남', '세종', '대전',
  '광주', '전북', '전남', '대구', '경북', '부산', '울산', '경남', '제주',
];

function createMarkerSvg(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="40" viewBox="0 0 28 40">
    <path d="M14 0C6.27 0 0 6.27 0 14c0 10.5 14 26 14 26s14-15.5 14-26C28 6.27 21.73 0 14 0z" fill="${color}"/>
    <circle cx="14" cy="14" r="6" fill="white"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function DispatchMapPage() {
  const { user } = useAuthStore();
  const isAdminLike = user?.role === UserRole.ADMIN || user?.role === UserRole.HEAD_OFFICE;
  const isDriver = user?.role === UserRole.DRIVER;
  const [searchParams] = useSearchParams();
  const targetLat = searchParams.get('lat');
  const targetLng = searchParams.get('lng');
  const targetId = searchParams.get('id');
  const targetAppliedRef = useRef(false);

  const mapRef = useRef<HTMLDivElement>(null);
  const roadviewRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const roadviewInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const infoWindowRef = useRef<any>(null);
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [sdkReady, setSdkReady] = useState(false);
  const [activeFilters, setActiveFilters] = useState<Set<string>>(
    new Set(['OPEN', 'MATCHED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])
  );
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);
  const [roadviewVisible, setRoadviewVisible] = useState(false);
  const [roadviewError, setRoadviewError] = useState(false);

  // 확장 필터
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilters, setRegionFilters] = useState<string[]>([]);
  const [companyFilters, setCompanyFilters] = useState<string[]>([]);
  const [equipmentFilters, setEquipmentFilters] = useState<string[]>([]);

  // SDK 로드
  useEffect(() => {
    if (!KAKAO_JS_KEY) return;
    if (window.kakao?.maps) {
      window.kakao.maps.load(() => setSdkReady(true));
      return;
    }
    const script = document.createElement('script');
    script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_JS_KEY}&libraries=services&autoload=false`;
    script.async = true;
    script.onload = () => {
      window.kakao.maps.load(() => setSdkReady(true));
    };
    document.head.appendChild(script);
  }, []);

  // 배차 로드
  const loadDispatches = useCallback(async () => {
    setLoading(true);
    try {
      if (isDriver) {
        // 장비 공급사: 수락 가능한 배차 + 내 배차 이력 합치기
        const [availRes, historyRes] = await Promise.all([
          getAvailableDispatches(),
          getDriverHistory(),
        ]);
        const available = availRes.success ? (availRes.data || []) : [];
        const history = historyRes.success ? (historyRes.data || []) : [];
        // 중복 제거 (ID 기준)
        const merged = [...available];
        const existingIds = new Set(available.map((d: Dispatch) => d.id));
        history.forEach((d: Dispatch) => {
          if (!existingIds.has(d.id)) merged.push(d);
        });
        setDispatches(merged);
      } else {
        const res = isAdminLike ? await getAllDispatches() : await getMyDispatches();
        if (res.success) {
          setDispatches(res.data || []);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [isAdminLike, isDriver]);

  useEffect(() => {
    loadDispatches();
  }, [loadDispatches]);

  // 동적 옵션 목록
  const filterOptions = useMemo(() => {
    const companies = new Set<string>();
    const equipments = new Set<string>();
    dispatches.forEach((d) => {
      if (d.companyName) companies.add(d.companyName);
      if (d.equipmentType) equipments.add(d.equipmentType);
    });
    return {
      companies: Array.from(companies).sort(),
      equipments: Array.from(equipments).sort(),
    };
  }, [dispatches]);

  const activeFilterCount = [
    searchQuery.trim() !== '',
    regionFilters.length > 0,
    companyFilters.length > 0,
    equipmentFilters.length > 0,
  ].filter(Boolean).length;

  const resetAllFilters = () => {
    setSearchQuery('');
    setRegionFilters([]);
    setCompanyFilters([]);
    setEquipmentFilters([]);
  };

  // 필터링된 배차
  const filteredDispatches = useMemo(() => {
    return dispatches.filter((d) => {
      // 좌표 있는 것만
      if (!d.latitude || !d.longitude) return false;
      // 상태 필터
      if (!activeFilters.has(d.status)) return false;
      // 검색
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const driverName = (d.match?.driverName || d.match?.driver?.name || '').toLowerCase();
        if (
          !d.siteAddress?.toLowerCase().includes(q) &&
          !d.codeNumber?.toLowerCase().includes(q) &&
          !d.workDescription?.toLowerCase().includes(q) &&
          !d.companyName?.toLowerCase().includes(q) &&
          !driverName.includes(q) &&
          !d.contactName?.toLowerCase().includes(q) &&
          !d.contactPhone?.toLowerCase().includes(q)
        ) return false;
      }
      // 지역
      if (regionFilters.length > 0) {
        if (!regionFilters.some((r) => d.siteAddress?.startsWith(r))) return false;
      }
      // 설치 협력사
      if (companyFilters.length > 0) {
        if (!d.companyName || !companyFilters.includes(d.companyName)) return false;
      }
      // 장비
      if (equipmentFilters.length > 0) {
        if (!equipmentFilters.includes(d.equipmentType)) return false;
      }
      return true;
    });
  }, [dispatches, activeFilters, searchQuery, regionFilters, companyFilters, equipmentFilters]);

  // 로드뷰 열기
  const openRoadview = useCallback((lat: number, lng: number) => {
    setRoadviewVisible(true);
    setRoadviewError(false);

    // 로드뷰 초기화는 DOM이 렌더된 후
    setTimeout(() => {
      if (!roadviewRef.current || !window.kakao?.maps) return;

      // 지도 리사이즈
      if (mapInstanceRef.current) {
        mapInstanceRef.current.relayout();
      }

      const roadview = new window.kakao.maps.Roadview(roadviewRef.current);
      roadviewInstanceRef.current = roadview;
      const roadviewClient = new window.kakao.maps.RoadviewClient();
      const position = new window.kakao.maps.LatLng(lat, lng);

      roadviewClient.getNearestPanoId(position, 100, (panoId: number) => {
        if (panoId) {
          roadview.setPanoId(panoId, position);
        } else {
          setRoadviewError(true);
        }
      });
    }, 150);
  }, []);

  // 글로벌 함수 등록 (InfoWindow HTML에서 호출)
  useEffect(() => {
    (window as any).__openRoadview = openRoadview;
    return () => { delete (window as any).__openRoadview; };
  }, [openRoadview]);

  // 지도 초기화
  useEffect(() => {
    if (!sdkReady || !mapRef.current || mapInstanceRef.current) return;
    const center = new window.kakao.maps.LatLng(36.5, 127.5);
    mapInstanceRef.current = new window.kakao.maps.Map(mapRef.current, {
      center,
      level: 13,
    });
  }, [sdkReady]);

  // 마커 표시
  useEffect(() => {
    if (!sdkReady || !mapInstanceRef.current) return;

    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
    if (infoWindowRef.current) {
      infoWindowRef.current.close();
    }

    const bounds = new window.kakao.maps.LatLngBounds();
    let hasMarkers = false;

    filteredDispatches.forEach((d) => {
      const pos = new window.kakao.maps.LatLng(d.latitude!, d.longitude!);
      const cfg = STATUS_CONFIG[d.status] || STATUS_CONFIG.OPEN;

      const imageSize = new window.kakao.maps.Size(28, 40);
      const imageOption = { offset: new window.kakao.maps.Point(14, 40) };
      const markerImage = new window.kakao.maps.MarkerImage(
        createMarkerSvg(cfg.markerColor),
        imageSize,
        imageOption
      );

      const marker = new window.kakao.maps.Marker({
        position: pos,
        map: mapInstanceRef.current,
        image: markerImage,
      });

      const openInfoWindow = () => {
        setSelectedDispatch(d);
        if (infoWindowRef.current) infoWindowRef.current.close();

        const matchStatus = d.match?.status;
        let statusLabel = cfg.label;
        if (matchStatus === 'WORKING') statusLabel = '작업중';
        else if (matchStatus === 'ARRIVED') statusLabel = '현장 도착';
        else if (matchStatus === 'EN_ROUTE') statusLabel = '이동중';

        const eqLabel = d.equipmentType ? (EquipmentTypeLabels[d.equipmentType as keyof typeof EquipmentTypeLabels] || d.equipmentType) : '';

        const content = `
          <div style="padding:10px;min-width:220px;font-size:13px;line-height:1.5;">
            <div style="font-weight:bold;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
              <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${cfg.markerColor};"></span>
              ${statusLabel}
              <span style="color:#999;font-weight:normal;">#${d.id}</span>
            </div>
            <div style="color:#333;">${d.siteAddress || ''}</div>
            ${d.siteDetail ? `<div style="color:#666;">${d.siteDetail}</div>` : ''}
            <div style="color:#666;margin-top:4px;">${d.workDate || ''} ${d.workTime || ''}</div>
            ${eqLabel ? `<div style="color:#666;">장비: ${eqLabel}</div>` : ''}
            ${d.companyName ? `<div style="color:#666;">설치 협력사: ${d.companyName}</div>` : ''}
            ${d.match?.driverName ? `<div style="color:#666;">장비 공급사: ${d.match.driverName}</div>` : ''}
            ${d.contactName ? `<div style="color:#666;">담당: ${d.contactName}${d.contactPhone ? ` ${d.contactPhone}` : ''}</div>` : ''}
            ${d.price ? `<div style="color:#16a34a;font-weight:600;margin-top:2px;">${Number(d.price).toLocaleString()}원</div>` : ''}
            <button onclick="window.__openRoadview(${d.latitude},${d.longitude})" style="margin-top:6px;padding:4px 10px;background:#2563EB;color:#fff;border:none;border-radius:4px;font-size:12px;cursor:pointer;display:flex;align-items:center;gap:4px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
              로드뷰
            </button>
          </div>
        `;
        const iw = new window.kakao.maps.InfoWindow({ content, removable: true });
        iw.open(mapInstanceRef.current, marker);
        infoWindowRef.current = iw;
      };

      window.kakao.maps.event.addListener(marker, 'click', openInfoWindow);
      window.kakao.maps.event.addListener(marker, 'mouseover', openInfoWindow);

      markersRef.current.push(marker);
      bounds.extend(pos);
      hasMarkers = true;

      // URL params로 특정 배차 위치로 이동
      if (targetId && String(d.id) === targetId && !targetAppliedRef.current) {
        targetAppliedRef.current = true;
        setTimeout(() => {
          mapInstanceRef.current.setCenter(pos);
          mapInstanceRef.current.setLevel(5);
          openInfoWindow();
        }, 300);
      }
    });

    if (hasMarkers && !targetAppliedRef.current) {
      mapInstanceRef.current.setBounds(bounds);
    }

    // URL params로 lat/lng만 있고 id 매칭 안 된 경우
    if (targetLat && targetLng && !targetAppliedRef.current) {
      targetAppliedRef.current = true;
      const pos = new window.kakao.maps.LatLng(parseFloat(targetLat), parseFloat(targetLng));
      mapInstanceRef.current.setCenter(pos);
      mapInstanceRef.current.setLevel(5);
    }
  }, [sdkReady, filteredDispatches]);

  const toggleFilter = (status: string) => {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(status)) {
        next.delete(status);
      } else {
        next.add(status);
      }
      return next;
    });
  };

  const toggleChip = (value: string, list: string[], setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  if (!KAKAO_JS_KEY) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-gray-500">카카오맵 API 키가 설정되지 않았습니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">배차 지도</h1>
        <button
          onClick={loadDispatches}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-white border rounded-lg hover:bg-gray-50 text-sm"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          새로고침
        </button>
      </div>

      {/* 검색 + 필터 토글 */}
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="주소, 설치 협력사, 장비 공급사명, 담당자, 전화번호 검색..."
            className="w-full pl-9 pr-8 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X size={16} />
            </button>
          )}
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${
            showFilters || activeFilterCount > 0 ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white text-gray-600 hover:bg-gray-50'
          }`}
        >
          <Filter size={16} />
          필터
          {activeFilterCount > 0 && (
            <span className="bg-blue-600 text-white text-xs px-1.5 py-0.5 rounded-full">{activeFilterCount}</span>
          )}
          {showFilters ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* 확장 필터 패널 */}
      {showFilters && (
        <div className="bg-gray-50 border rounded-lg p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">상세 필터</span>
            {activeFilterCount > 0 && (
              <button onClick={resetAllFilters} className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-500">
                <RotateCcw size={12} /> 초기화
              </button>
            )}
          </div>

          {/* 지역 */}
          <div>
            <label className="text-xs text-gray-500 mb-1 block font-medium">지역</label>
            <div className="flex flex-wrap gap-1">
              {REGIONS.map((r) => (
                <button
                  key={r}
                  onClick={() => toggleChip(r, regionFilters, setRegionFilters)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                    regionFilters.includes(r)
                      ? 'bg-blue-600 text-white'
                      : 'bg-white border text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* 설치 협력사 */}
          {filterOptions.companies.length > 0 && (
            <div>
              <label className="text-xs text-gray-500 mb-1 block font-medium">설치 협력사</label>
              <div className="flex flex-wrap gap-1">
                {filterOptions.companies.map((c) => (
                  <button
                    key={c}
                    onClick={() => toggleChip(c, companyFilters, setCompanyFilters)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                      companyFilters.includes(c)
                        ? 'bg-purple-600 text-white'
                        : 'bg-white border text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 장비 */}
          {filterOptions.equipments.length > 0 && (
            <div>
              <label className="text-xs text-gray-500 mb-1 block font-medium">장비</label>
              <div className="flex flex-wrap gap-1">
                {filterOptions.equipments.map((eq) => (
                  <button
                    key={eq}
                    onClick={() => toggleChip(eq, equipmentFilters, setEquipmentFilters)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                      equipmentFilters.includes(eq)
                        ? 'bg-green-600 text-white'
                        : 'bg-white border text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {EquipmentTypeLabels[eq as keyof typeof EquipmentTypeLabels] || eq}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 상태 필터 + 카운트 */}
      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(STATUS_CONFIG).map(([status, cfg]) => {
          const count = dispatches.filter(
            (d) => d.status === status && d.latitude && d.longitude
          ).length;
          const isActive = activeFilters.has(status);
          return (
            <button
              key={status}
              onClick={() => toggleFilter(status)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm border transition-colors ${
                isActive
                  ? 'border-current text-white'
                  : 'border-gray-200 text-gray-400 bg-white'
              }`}
              style={isActive ? { backgroundColor: cfg.color, borderColor: cfg.color } : {}}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: isActive ? '#fff' : cfg.color }}
              />
              {cfg.label}
              <span className={`text-xs ${isActive ? 'text-white/80' : 'text-gray-400'}`}>
                {count}
              </span>
            </button>
          );
        })}
        <span className="text-sm text-gray-500 ml-2">
          지도에 {filteredDispatches.length}건 표시
          {activeFilterCount > 0 && (
            <span className="text-blue-600"> (필터 적용중)</span>
          )}
        </span>
      </div>

      {/* 지도 + 로드뷰 */}
      <div className="relative bg-white rounded-lg shadow overflow-hidden" style={{ height: showFilters ? 'calc(100vh - 420px)' : 'calc(100vh - 260px)' }}>
        {(!sdkReady || loading) && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        )}
        <div className="flex flex-col lg:flex-row h-full">
          <div ref={mapRef} className={`transition-all ${roadviewVisible ? 'h-1/2 lg:h-full w-full lg:w-1/2' : 'h-full w-full'}`} />
          {roadviewVisible && (
            <div className="h-1/2 lg:h-full w-full lg:w-1/2 relative border-t lg:border-t-0 lg:border-l">
              <div className="absolute top-2 right-2 z-10">
                <button
                  onClick={() => { setRoadviewVisible(false); setRoadviewError(false); setTimeout(() => mapInstanceRef.current?.relayout(), 100); }}
                  className="bg-white shadow rounded-lg px-3 py-1.5 text-sm flex items-center gap-1.5 hover:bg-gray-50"
                >
                  <X size={14} />
                  닫기
                </button>
              </div>
              {roadviewError ? (
                <div className="flex items-center justify-center h-full text-gray-500 text-sm">
                  이 위치에서 로드뷰를 사용할 수 없습니다
                </div>
              ) : (
                <div ref={roadviewRef} className="w-full h-full" />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
