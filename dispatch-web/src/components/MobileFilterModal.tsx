import { useState, useEffect } from 'react';
import { X, MapPin, Navigation, RotateCcw } from 'lucide-react';
import { SIDO_LIST, getSigunguList } from '../data/koreaRegions';

export interface FilterState {
  sido: string;
  sigungu: string;
  useMyLocation: boolean;
  myLatitude: number | null;
  myLongitude: number | null;
  radiusKm: number;
}

const INITIAL_FILTER: FilterState = {
  sido: '',
  sigungu: '',
  useMyLocation: false,
  myLatitude: null,
  myLongitude: null,
  radiusKm: 10,
};

export default function MobileFilterModal({
  onClose,
  onApply,
  initialFilter,
}: {
  onClose: () => void;
  onApply: (filter: FilterState) => void;
  initialFilter?: FilterState;
}) {
  const [filter, setFilter] = useState<FilterState>(initialFilter || INITIAL_FILTER);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');

  const sigunguList = filter.sido ? getSigunguList(filter.sido) : [];

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setLocError('이 브라우저에서 위치를 지원하지 않습니다.');
      return;
    }
    setLocating(true);
    setLocError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFilter((prev) => ({
          ...prev,
          useMyLocation: true,
          myLatitude: pos.coords.latitude,
          myLongitude: pos.coords.longitude,
        }));
        setLocating(false);
      },
      () => {
        setLocError('위치를 가져올 수 없습니다.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleReset = () => {
    setFilter(INITIAL_FILTER);
    setLocError('');
  };

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-end justify-center" onClick={onClose}>
      <div
        className="bg-white w-full max-w-lg rounded-t-2xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h3 className="text-lg font-bold">필터</h3>
          <div className="flex items-center gap-3">
            <button
              onClick={handleReset}
              className="text-sm text-gray-500 flex items-center gap-1 min-h-[44px] px-2"
            >
              <RotateCcw size={14} />
              초기화
            </button>
            <button onClick={onClose} className="min-h-[44px] min-w-[44px] flex items-center justify-center text-gray-400">
              <X size={24} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5 max-h-[60vh] overflow-y-auto">
          {/* 지역 선택 */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1">
              <MapPin size={16} />
              지역 선택
            </label>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={filter.sido}
                onChange={(e) => setFilter({ ...filter, sido: e.target.value, sigungu: '' })}
                className="w-full px-3 py-2.5 border rounded-lg text-sm min-h-[44px]"
              >
                <option value="">시/도 선택</option>
                {SIDO_LIST.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select
                value={filter.sigungu}
                onChange={(e) => setFilter({ ...filter, sigungu: e.target.value })}
                disabled={!filter.sido}
                className="w-full px-3 py-2.5 border rounded-lg text-sm min-h-[44px] disabled:bg-gray-100"
              >
                <option value="">시/군/구 선택</option>
                {sigunguList.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          {/* 내 위치 기반 */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1">
              <Navigation size={16} />
              내 위치 기반
            </label>
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleGetLocation}
                disabled={locating}
                className="w-full px-4 py-2.5 border rounded-lg text-sm font-medium min-h-[44px] flex items-center justify-center gap-2 hover:bg-gray-50 disabled:opacity-50"
              >
                {locating ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600" />
                    위치 확인 중...
                  </>
                ) : filter.myLatitude ? (
                  <>
                    <span className="w-2 h-2 bg-green-500 rounded-full" />
                    위치 확인됨
                  </>
                ) : (
                  '현재 위치 가져오기'
                )}
              </button>
              {locError && <p className="text-xs text-red-500">{locError}</p>}
              {filter.myLatitude && (
                <div className="flex gap-2">
                  {[5, 10, 20, 50].map((km) => (
                    <button
                      key={km}
                      type="button"
                      onClick={() => setFilter({ ...filter, radiusKm: km, useMyLocation: true })}
                      className={`flex-1 py-2 rounded-lg text-sm font-medium min-h-[44px] transition-colors ${
                        filter.radiusKm === km && filter.useMyLocation
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {km}km
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 적용 버튼 */}
        <div className="p-5 border-t">
          <button
            onClick={() => { onApply(filter); onClose(); }}
            className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium text-base min-h-[44px] hover:bg-blue-700 transition-colors"
          >
            적용하기
          </button>
        </div>
      </div>
    </div>
  );
}
