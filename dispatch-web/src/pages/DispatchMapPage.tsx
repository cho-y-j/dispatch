import { useEffect, useRef, useState, useCallback } from 'react';
import { getAllDispatches } from '../api/dispatch';
import { Dispatch } from '../types';
import { RefreshCw } from 'lucide-react';

const KAKAO_JS_KEY = import.meta.env.VITE_KAKAO_JS_KEY;

const STATUS_CONFIG: Record<string, { color: string; label: string; markerColor: string }> = {
  OPEN: { color: '#3B82F6', label: '대기중', markerColor: '#3B82F6' },
  MATCHED: { color: '#F59E0B', label: '매칭됨', markerColor: '#F59E0B' },
  IN_PROGRESS: { color: '#10B981', label: '진행중', markerColor: '#10B981' },
  COMPLETED: { color: '#6B7280', label: '완료', markerColor: '#6B7280' },
  CANCELLED: { color: '#EF4444', label: '취소', markerColor: '#EF4444' },
};

function createMarkerSvg(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="40" viewBox="0 0 28 40">
    <path d="M14 0C6.27 0 0 6.27 0 14c0 10.5 14 26 14 26s14-15.5 14-26C28 6.27 21.73 0 14 0z" fill="${color}"/>
    <circle cx="14" cy="14" r="6" fill="white"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function DispatchMapPage() {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const infoWindowRef = useRef<any>(null);
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [sdkReady, setSdkReady] = useState(false);
  const [activeFilters, setActiveFilters] = useState<Set<string>>(
    new Set(['OPEN', 'MATCHED', 'IN_PROGRESS'])
  );
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);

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
      const res = await getAllDispatches();
      if (res.success) {
        setDispatches(res.data || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDispatches();
  }, [loadDispatches]);

  // 지도 초기화
  useEffect(() => {
    if (!sdkReady || !mapRef.current || mapInstanceRef.current) return;
    const center = new window.kakao.maps.LatLng(36.5, 127.5); // 한국 중앙
    mapInstanceRef.current = new window.kakao.maps.Map(mapRef.current, {
      center,
      level: 13,
    });
  }, [sdkReady]);

  // 마커 표시
  useEffect(() => {
    if (!sdkReady || !mapInstanceRef.current) return;

    // 기존 마커 제거
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
    if (infoWindowRef.current) {
      infoWindowRef.current.close();
    }

    const filtered = dispatches.filter(
      (d) => d.latitude && d.longitude && activeFilters.has(d.status)
    );

    const bounds = new window.kakao.maps.LatLngBounds();
    let hasMarkers = false;

    filtered.forEach((d) => {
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

      window.kakao.maps.event.addListener(marker, 'click', () => {
        setSelectedDispatch(d);
        if (infoWindowRef.current) infoWindowRef.current.close();

        const matchStatus = d.match?.status;
        let statusLabel = cfg.label;
        if (matchStatus === 'WORKING') statusLabel = '작업중';
        else if (matchStatus === 'ARRIVED') statusLabel = '현장 도착';
        else if (matchStatus === 'EN_ROUTE') statusLabel = '이동중';

        const content = `
          <div style="padding:10px;min-width:200px;font-size:13px;line-height:1.5;">
            <div style="font-weight:bold;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
              <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${cfg.markerColor};"></span>
              ${statusLabel}
              <span style="color:#999;font-weight:normal;">#${d.id}</span>
            </div>
            <div style="color:#333;">${d.siteAddress || ''}</div>
            ${d.siteDetail ? `<div style="color:#666;">${d.siteDetail}</div>` : ''}
            <div style="color:#666;margin-top:4px;">${d.workDate || ''} ${d.workTime || ''}</div>
            ${d.equipmentType ? `<div style="color:#666;">장비: ${d.equipmentType}</div>` : ''}
            ${d.match?.driverName ? `<div style="color:#666;">기사: ${d.match.driverName}</div>` : ''}
            ${d.price ? `<div style="color:#16a34a;font-weight:600;margin-top:2px;">${Number(d.price).toLocaleString()}원</div>` : ''}
          </div>
        `;
        const iw = new window.kakao.maps.InfoWindow({ content, removable: true });
        iw.open(mapInstanceRef.current, marker);
        infoWindowRef.current = iw;
      });

      markersRef.current.push(marker);
      bounds.extend(pos);
      hasMarkers = true;
    });

    if (hasMarkers) {
      mapInstanceRef.current.setBounds(bounds);
    }
  }, [sdkReady, dispatches, activeFilters]);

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

  const filteredCount = dispatches.filter(
    (d) => d.latitude && d.longitude && activeFilters.has(d.status)
  ).length;

  if (!KAKAO_JS_KEY) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-gray-500">카카오맵 API 키가 설정되지 않았습니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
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

      {/* 필터 */}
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
          지도에 {filteredCount}건 표시
        </span>
      </div>

      {/* 지도 */}
      <div className="relative bg-white rounded-lg shadow overflow-hidden" style={{ height: 'calc(100vh - 240px)' }}>
        {(!sdkReady || loading) && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        )}
        <div ref={mapRef} className="w-full h-full" />
      </div>
    </div>
  );
}
