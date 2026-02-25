import { useState, useEffect } from 'react';
import { getAllPrices, createPrice, updatePrice, deletePrice, getSetting, updateSetting } from '../api/admin';
import {
  PriceTable,
  EquipmentType,
  EquipmentTypeLabels,
  DurationType,
  CreatePriceRequest,
} from '../types';
import { Plus, Edit2, Trash2, Loader2, X, Save, Moon } from 'lucide-react';

export default function PricingPage() {
  const [prices, setPrices] = useState<PriceTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<EquipmentType | 'ALL'>('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editingPrice, setEditingPrice] = useState<PriceTable | null>(null);

  const fetchPrices = async () => {
    setLoading(true);
    try {
      const response = await getAllPrices();
      if (response.success && response.data) {
        setPrices(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch prices:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrices();
  }, []);

  const handleDelete = async (id: number) => {
    if (!confirm('정말 삭제하시겠습니까?')) return;
    try {
      await deletePrice(id);
      fetchPrices();
    } catch (error) {
      console.error('Failed to delete price:', error);
      alert('삭제에 실패했습니다.');
    }
  };

  const filteredPrices = filter === 'ALL'
    ? prices
    : prices.filter(p => p.equipmentType === filter);

  // 고소작업대와 고소작업차로 그룹화
  const aerialPrices = filteredPrices.filter(p => p.equipmentType === EquipmentType.AERIAL_PLATFORM);
  const truckPrices = filteredPrices.filter(p => p.equipmentType === EquipmentType.HIGH_LIFT_TRUCK);

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">단가표 관리</h1>
        <button
          onClick={() => {
            setEditingPrice(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus size={20} />
          단가 추가
        </button>
      </div>

      {/* 필터 */}
      <div className="mb-6 flex gap-2">
        <button
          onClick={() => setFilter('ALL')}
          className={`px-4 py-2 rounded-lg ${
            filter === 'ALL' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          전체
        </button>
        <button
          onClick={() => setFilter(EquipmentType.AERIAL_PLATFORM)}
          className={`px-4 py-2 rounded-lg ${
            filter === EquipmentType.AERIAL_PLATFORM ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          고소작업대
        </button>
        <button
          onClick={() => setFilter(EquipmentType.HIGH_LIFT_TRUCK)}
          className={`px-4 py-2 rounded-lg ${
            filter === EquipmentType.HIGH_LIFT_TRUCK ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          고소작업차
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={32} className="animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* 고소작업대 테이블 */}
          {(filter === 'ALL' || filter === EquipmentType.AERIAL_PLATFORM) && aerialPrices.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-4">고소작업대 (미터 / 일 기준)</h2>
              <div className="bg-white rounded-lg shadow overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">미터</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">일수</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">기본 가격</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">상태</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">작업</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {aerialPrices.map((price) => (
                      <tr key={price.id} className={!price.isActive ? 'bg-gray-50 opacity-50' : ''}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {price.meter}m
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {price.durationValue}일
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                          {Number(price.basePrice).toLocaleString()}원
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            price.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                          }`}>
                            {price.isActive ? '활성' : '비활성'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <button
                            onClick={() => {
                              setEditingPrice(price);
                              setShowModal(true);
                            }}
                            className="text-blue-600 hover:text-blue-900 mr-3"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(price.id)}
                            className="text-red-600 hover:text-red-900"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 고소작업차 테이블 */}
          {(filter === 'ALL' || filter === EquipmentType.HIGH_LIFT_TRUCK) && truckPrices.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-4">고소작업차 (톤수 / 시간 기준)</h2>
              <div className="bg-white rounded-lg shadow overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">톤수</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">시간</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">기본 가격</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">상태</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">작업</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {truckPrices.map((price) => (
                      <tr key={price.id} className={!price.isActive ? 'bg-gray-50 opacity-50' : ''}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {price.tonnage}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {price.durationValue}시간
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                          {Number(price.basePrice).toLocaleString()}원
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            price.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                          }`}>
                            {price.isActive ? '활성' : '비활성'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <button
                            onClick={() => {
                              setEditingPrice(price);
                              setShowModal(true);
                            }}
                            className="text-blue-600 hover:text-blue-900 mr-3"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(price.id)}
                            className="text-red-600 hover:text-red-900"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {filteredPrices.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              등록된 단가가 없습니다.
            </div>
          )}
        </div>
      )}

      {/* 야간 할증 설정 */}
      <NightSurchargeSection />

      {/* 생성/수정 모달 */}
      {showModal && (
        <PriceModal
          price={editingPrice}
          onClose={() => {
            setShowModal(false);
            setEditingPrice(null);
          }}
          onSave={fetchPrices}
        />
      )}
    </div>
  );
}

// 야간 할증 설정 키
const NIGHT_KEYS = [
  { key: 'night_surcharge_small_base', label: '1~3.5톤 기본 (1시간)', default: '195000' },
  { key: 'night_surcharge_small_per_hour', label: '1~3.5톤 추가 시간당', default: '60000' },
  { key: 'night_surcharge_medium_base', label: '5톤 기본 (1시간)', default: '290000' },
  { key: 'night_surcharge_medium_per_hour', label: '5톤 추가 시간당', default: '70000' },
  { key: 'night_surcharge_large_base', label: '16톤 이상 기본 (1시간)', default: '700000' },
  { key: 'night_surcharge_large_per_hour', label: '16톤 이상 추가 시간당', default: '150000' },
];

function NightSurchargeSection() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [edited, setEdited] = useState(false);

  useEffect(() => {
    const load = async () => {
      const result: Record<string, string> = {};
      for (const nk of NIGHT_KEYS) {
        try {
          const resp = await getSetting(nk.key);
          result[nk.key] = resp.data?.settingValue || nk.default;
        } catch {
          result[nk.key] = nk.default;
        }
      }
      setValues(result);
      setLoading(false);
    };
    load();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      for (const nk of NIGHT_KEYS) {
        await updateSetting(nk.key, {
          settingValue: values[nk.key] || nk.default,
          description: `야간 할증 - ${nk.label}`,
        });
      }
      alert('야간 할증 설정이 저장되었습니다.');
      setEdited(false);
    } catch {
      alert('저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  return (
    <div className="mt-8">
      <div className="flex items-center gap-3 mb-4">
        <Moon size={20} className="text-orange-500" />
        <h2 className="text-lg font-semibold">야간 할증 설정 (18시 이후, 고소작업차)</h2>
      </div>
      <div className="bg-white rounded-lg shadow p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* 1~3.5톤 */}
          <div className="space-y-3">
            <h3 className="font-medium text-sm text-gray-700 border-b pb-2">1~3.5톤</h3>
            {NIGHT_KEYS.filter(k => k.key.includes('small')).map(nk => (
              <div key={nk.key}>
                <label className="block text-xs text-gray-500 mb-1">{nk.label}</label>
                <input
                  type="number"
                  value={values[nk.key] || ''}
                  onChange={e => { setValues(v => ({ ...v, [nk.key]: e.target.value })); setEdited(true); }}
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                  min="0" step="1000"
                />
                {values[nk.key] && <p className="text-xs text-gray-400 mt-0.5">{Number(values[nk.key]).toLocaleString()}원</p>}
              </div>
            ))}
          </div>
          {/* 5톤 */}
          <div className="space-y-3">
            <h3 className="font-medium text-sm text-gray-700 border-b pb-2">5톤</h3>
            {NIGHT_KEYS.filter(k => k.key.includes('medium')).map(nk => (
              <div key={nk.key}>
                <label className="block text-xs text-gray-500 mb-1">{nk.label}</label>
                <input
                  type="number"
                  value={values[nk.key] || ''}
                  onChange={e => { setValues(v => ({ ...v, [nk.key]: e.target.value })); setEdited(true); }}
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                  min="0" step="1000"
                />
                {values[nk.key] && <p className="text-xs text-gray-400 mt-0.5">{Number(values[nk.key]).toLocaleString()}원</p>}
              </div>
            ))}
          </div>
          {/* 16톤 이상 */}
          <div className="space-y-3">
            <h3 className="font-medium text-sm text-gray-700 border-b pb-2">16톤 이상</h3>
            {NIGHT_KEYS.filter(k => k.key.includes('large')).map(nk => (
              <div key={nk.key}>
                <label className="block text-xs text-gray-500 mb-1">{nk.label}</label>
                <input
                  type="number"
                  value={values[nk.key] || ''}
                  onChange={e => { setValues(v => ({ ...v, [nk.key]: e.target.value })); setEdited(true); }}
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                  min="0" step="1000"
                />
                {values[nk.key] && <p className="text-xs text-gray-400 mt-0.5">{Number(values[nk.key]).toLocaleString()}원</p>}
              </div>
            ))}
          </div>
        </div>
        {edited && (
          <div className="mt-4 flex justify-end">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              야간 할증 저장
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function PriceModal({
  price,
  onClose,
  onSave,
}: {
  price: PriceTable | null;
  onClose: () => void;
  onSave: () => void;
}) {
  const isEdit = !!price;
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<CreatePriceRequest>({
    equipmentType: price?.equipmentType || EquipmentType.AERIAL_PLATFORM,
    meter: price?.meter || undefined,
    tonnage: price?.tonnage || undefined,
    durationType: price?.durationType || DurationType.DAY,
    durationValue: price?.durationValue || 1,
    basePrice: price?.basePrice || 0,
  });

  // 장비 타입 변경 시 관련 필드 초기화
  useEffect(() => {
    if (formData.equipmentType === EquipmentType.AERIAL_PLATFORM) {
      setFormData(prev => ({
        ...prev,
        durationType: DurationType.DAY,
        tonnage: undefined,
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        durationType: DurationType.HOUR,
        meter: undefined,
      }));
    }
  }, [formData.equipmentType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // 유효성 검사
    if (formData.equipmentType === EquipmentType.AERIAL_PLATFORM && !formData.meter) {
      alert('미터를 선택해주세요.');
      return;
    }
    if (formData.equipmentType === EquipmentType.HIGH_LIFT_TRUCK && !formData.tonnage) {
      alert('톤수를 선택해주세요.');
      return;
    }
    if (!formData.durationValue || formData.durationValue < 1) {
      alert('기간 값을 입력해주세요.');
      return;
    }
    if (!formData.basePrice || formData.basePrice < 0) {
      alert('가격을 입력해주세요.');
      return;
    }

    setLoading(true);
    try {
      if (isEdit && price) {
        await updatePrice(price.id, formData);
      } else {
        await createPrice(formData);
      }
      onSave();
      onClose();
    } catch (error) {
      console.error('Failed to save price:', error);
      alert('저장에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="p-6 border-b flex items-center justify-between">
          <h2 className="text-xl font-semibold">{isEdit ? '단가 수정' : '단가 추가'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* 장비 타입 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">장비 타입 *</label>
            <select
              value={formData.equipmentType}
              onChange={(e) => setFormData({ ...formData, equipmentType: e.target.value as EquipmentType })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              disabled={isEdit}
            >
              <option value={EquipmentType.AERIAL_PLATFORM}>고소작업대</option>
              <option value={EquipmentType.HIGH_LIFT_TRUCK}>고소작업차</option>
            </select>
          </div>

          {/* 고소작업대: 미터 */}
          {formData.equipmentType === EquipmentType.AERIAL_PLATFORM && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">미터 *</label>
              <select
                value={formData.meter || ''}
                onChange={(e) => setFormData({ ...formData, meter: Number(e.target.value) || undefined })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">선택하세요</option>
                {[7, 10, 12, 15].map((m) => (
                  <option key={m} value={m}>{m}m</option>
                ))}
              </select>
            </div>
          )}

          {/* 고소작업차: 톤수 */}
          {formData.equipmentType === EquipmentType.HIGH_LIFT_TRUCK && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">톤수 *</label>
              <select
                value={formData.tonnage || ''}
                onChange={(e) => setFormData({ ...formData, tonnage: e.target.value || undefined })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">선택하세요</option>
                {['1톤 (12미터)', '2.5톤 (18미터)', '3.5톤 (23미터)', '5톤 (40미터)', '16톤이상'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          )}

          {/* 기간 값 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {formData.equipmentType === EquipmentType.AERIAL_PLATFORM ? '일수' : '시간'} *
            </label>
            <input
              type="number"
              value={formData.durationValue}
              onChange={(e) => setFormData({ ...formData, durationValue: Number(e.target.value) })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              min="1"
              max={formData.equipmentType === EquipmentType.AERIAL_PLATFORM ? 4 : 8}
            />
          </div>

          {/* 기본 가격 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">기본 가격 (원) *</label>
            <input
              type="number"
              value={formData.basePrice}
              onChange={(e) => setFormData({ ...formData, basePrice: Number(e.target.value) })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              min="0"
              step="1000"
            />
            {formData.basePrice > 0 && (
              <p className="text-sm text-gray-500 mt-1">
                {Number(formData.basePrice).toLocaleString()}원
              </p>
            )}
          </div>

          {/* 버튼 */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg text-gray-700 hover:bg-gray-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  저장 중...
                </>
              ) : (
                <>
                  <Save size={16} />
                  저장
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
