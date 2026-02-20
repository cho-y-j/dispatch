import { useState, useEffect, useRef, useCallback } from 'react';
import { RefreshCw, Search, X } from 'lucide-react';
import { getAvailableDispatches, acceptDispatch } from '../../api/driver';
import { Dispatch, EquipmentType } from '../../types';

const EQUIPMENT_LABELS: Record<string, string> = {
  AERIAL_PLATFORM: '고소작업대', HIGH_LIFT_TRUCK: '고소작업차', SCISSOR_LIFT: '시저리프트',
  BOOM_LIFT: '붐리프트', LADDER_TRUCK: '사다리차', CRANE: '크레인', FORKLIFT: '지게차', OTHER: '기타',
};

declare global {
  interface Window {
    __driverAcceptDispatch?: (id: number) => void;
    __driverOpenRoadview?: (lat: number, lng: number) => void;
  }
}

export default function DriverMapPage() {
  const mapRef = useRef<HTMLDivElement>(null);
  const roadviewRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const roadviewInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const infoWindowRef = useRef<any>(null);
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [equipmentFilter, setEquipmentFilter] = useState<string>('ALL');
  const [roadviewVisible, setRoadviewVisible] = useState(false);
  const [roadviewError, setRoadviewError] = useState(false);

  const fetchDispatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAvailableDispatches();
      if (res.success && res.data) setDispatches(res.data);
    } catch (error) {
      console.error('Failed:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDispatches(); }, [fetchDispatches]);

  // Accept dispatch from info window
  useEffect(() => {
    window.__driverAcceptDispatch = async (id: number) => {
      if (!confirm('이 배차를 수락하시겠습니까?')) return;
      try {
        const res = await acceptDispatch(id);
        if (res.success) {
          alert('배차를 수락했습니다.');
          fetchDispatches();
        } else {
          alert(res.message || '수락 실패');
        }
      } catch (error: any) {
        alert(error?.response?.data?.message || '수락 실패');
      }
    };
    return () => { delete window.__driverAcceptDispatch; };
  }, [fetchDispatches]);

  // Roadview opener
  const openRoadview = useCallback((lat: number, lng: number) => {
    setRoadviewVisible(true);
    setRoadviewError(false);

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

  // Register global roadview function
  useEffect(() => {
    window.__driverOpenRoadview = openRoadview;
    return () => { delete window.__driverOpenRoadview; };
  }, [openRoadview]);

  const closeRoadview = () => {
    setRoadviewVisible(false);
    setRoadviewError(false);
    setTimeout(() => mapInstanceRef.current?.relayout(), 100);
  };

  // Load Kakao Maps SDK
  useEffect(() => {
    const kakaoKey = import.meta.env.VITE_KAKAO_JS_KEY;
    if (!kakaoKey) return;

    if (window.kakao?.maps) {
      window.kakao.maps.load(() => setMapReady(true));
      return;
    }

    const script = document.createElement('script');
    script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoKey}&autoload=false`;
    script.onload = () => window.kakao.maps.load(() => setMapReady(true));
    document.head.appendChild(script);
  }, []);

  // Initialize map
  useEffect(() => {
    if (!mapReady || !mapRef.current || mapInstanceRef.current) return;
    const map = new window.kakao.maps.Map(mapRef.current, {
      center: new window.kakao.maps.LatLng(36.5, 127.5),
      level: 12,
    });
    mapInstanceRef.current = map;
  }, [mapReady]);

  // Update markers
  useEffect(() => {
    if (!mapInstanceRef.current || !mapReady) return;

    // Clear existing
    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];
    if (infoWindowRef.current) {
      infoWindowRef.current.close();
    }

    const filtered = dispatches.filter(d => {
      if (!d.latitude || !d.longitude) return false;
      if (equipmentFilter !== 'ALL' && d.equipmentType !== equipmentFilter) return false;
      if (searchQuery && !d.siteAddress?.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });

    const bounds = new window.kakao.maps.LatLngBounds();
    let hasMarkers = false;

    filtered.forEach(d => {
      if (!d.latitude || !d.longitude) return;
      const position = new window.kakao.maps.LatLng(d.latitude, d.longitude);
      bounds.extend(position);
      hasMarkers = true;

      const markerImage = new window.kakao.maps.MarkerImage(
        createMarkerSvg('#3B82F6'),
        new window.kakao.maps.Size(28, 36),
        { offset: new window.kakao.maps.Point(14, 36) }
      );

      const marker = new window.kakao.maps.Marker({ position, map: mapInstanceRef.current, image: markerImage });

      const formatDate = (ds: string) => {
        const dt = new Date(ds);
        return `${dt.getMonth()+1}/${dt.getDate()}`;
      };

      const infoContent = `
        <div style="padding:12px;min-width:220px;font-size:13px;line-height:1.5">
          <div style="font-weight:600;margin-bottom:4px">${d.siteAddress}</div>
          <div style="color:#666">${formatDate(d.workDate)} ${d.workTime || ''}</div>
          <div style="color:#666">${EQUIPMENT_LABELS[d.equipmentType] || d.equipmentType}${d.price ? ` | ${d.price.toLocaleString()}원` : ''}</div>
          ${d.workDescription ? `<div style="color:#888;margin-top:2px;font-size:12px">${d.workDescription.substring(0, 40)}</div>` : ''}
          <div style="display:flex;gap:6px;margin-top:8px">
            <button onclick="window.__driverOpenRoadview(${d.latitude},${d.longitude})"
              style="flex:1;padding:6px;background:#6B7280;color:#fff;border:none;border-radius:6px;font-size:12px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              로드뷰
            </button>
            <button onclick="window.__driverAcceptDispatch(${d.id})"
              style="flex:2;padding:6px;background:#2563EB;color:#fff;border:none;border-radius:6px;font-size:12px;cursor:pointer">
              배차 수락
            </button>
          </div>
        </div>
      `;

      const infoWindow = new window.kakao.maps.InfoWindow({ content: infoContent, removable: true });
      window.kakao.maps.event.addListener(marker, 'click', () => {
        if (infoWindowRef.current) infoWindowRef.current.close();
        infoWindow.open(mapInstanceRef.current, marker);
        infoWindowRef.current = infoWindow;
      });

      markersRef.current.push(marker);
    });

    if (hasMarkers) {
      mapInstanceRef.current.setBounds(bounds);
    }
  }, [dispatches, mapReady, equipmentFilter, searchQuery]);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">배차 지도</h1>
        <button onClick={fetchDispatches} disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-3 mb-3 flex gap-2">
        <div className="flex-1 relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="주소 검색..."
            className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <select value={equipmentFilter} onChange={(e) => setEquipmentFilter(e.target.value)}
          className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm">
          <option value="ALL">전체 장비</option>
          <option value={EquipmentType.AERIAL_PLATFORM}>고소작업대</option>
          <option value={EquipmentType.HIGH_LIFT_TRUCK}>고소작업차</option>
        </select>
      </div>

      {/* Map + Roadview */}
      <div className="relative rounded-lg overflow-hidden border border-gray-200" style={{ height: 'calc(100vh - 260px)', minHeight: '400px' }}>
        {(!mapReady || loading) && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        )}
        <div className="flex h-full">
          <div ref={mapRef} className={`h-full transition-all ${roadviewVisible ? 'w-1/2' : 'w-full'}`} />
          {roadviewVisible && (
            <div className="w-1/2 h-full relative border-l border-gray-200">
              <div className="absolute top-2 right-2 z-10">
                <button
                  onClick={closeRoadview}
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

      <p className="text-xs text-gray-400 mt-2 text-right">{dispatches.length}건의 배차</p>
    </div>
  );
}

function createMarkerSvg(color: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36">
    <path d="M14 0C6.27 0 0 6.27 0 14c0 10.5 14 22 14 22s14-11.5 14-22C28 6.27 21.73 0 14 0z" fill="${color}"/>
    <circle cx="14" cy="14" r="6" fill="white"/>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
