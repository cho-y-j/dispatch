import { useState } from 'react';
import { MapPin, Clock, FileText, User, Phone, Loader2, Check } from 'lucide-react';
import { createDispatch } from '../../api/dispatch';
import { useAuthStore } from '../../store/authStore';
import { EquipmentType } from '../../types';

const EQUIPMENT_TYPES = [
  { value: 'AERIAL_PLATFORM', label: '고소작업대' },
  { value: 'HIGH_LIFT_TRUCK', label: '고소작업차' },
];

export default function DriverCreateDispatchPage() {
  const user = useAuthStore((s) => s.user);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    siteAddress: '',
    siteDetail: '',
    contactName: user?.name || '',
    contactPhone: user?.phone || '',
    workDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    workTime: '09:00',
    equipmentType: 'AERIAL_PLATFORM',
    workDescription: '',
    price: '',
    estimatedHours: '',
  });

  const update = (key: string, value: string) => setForm({ ...form, [key]: value });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.siteAddress) { alert('현장 주소를 입력해주세요.'); return; }
    if (!form.workDate) { alert('작업 날짜를 선택해주세요.'); return; }

    setLoading(true);
    try {
      const res = await createDispatch({
        siteAddress: form.siteAddress,
        siteDetail: form.siteDetail || undefined,
        contactName: form.contactName || undefined,
        contactPhone: form.contactPhone || undefined,
        workDate: form.workDate,
        workTime: form.workTime || '09:00',
        equipmentType: form.equipmentType as EquipmentType,
        workDescription: form.workDescription || undefined,
        price: form.price ? parseInt(form.price) : undefined,
        estimatedHours: form.estimatedHours ? parseInt(form.estimatedHours) : undefined,
      });
      if (res.success) {
        setSuccess(true);
        setTimeout(() => {
          setSuccess(false);
          setForm({
            ...form,
            siteAddress: '',
            siteDetail: '',
            workDescription: '',
            price: '',
            estimatedHours: '',
          });
        }, 2000);
      } else {
        alert(res.message || '배차 등록에 실패했습니다.');
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || '배차 등록에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
          <Check size={32} className="text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">배차가 등록되었습니다</h2>
        <p className="text-gray-500">주변 장비 공급사들에게 알림이 전송됩니다.</p>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-xl font-bold text-gray-900 mb-6">배차 등록</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 현장 주소 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            <MapPin size={14} className="inline mr-1" />현장 주소 *
          </label>
          <input
            value={form.siteAddress}
            onChange={(e) => update('siteAddress', e.target.value)}
            placeholder="서울시 강남구 ..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">상세 주소</label>
          <input
            value={form.siteDetail}
            onChange={(e) => update('siteDetail', e.target.value)}
            placeholder="동, 층, 호 등"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>

        {/* 일시 */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Clock size={14} className="inline mr-1" />작업 날짜 *
            </label>
            <input type="date" value={form.workDate}
              onChange={(e) => update('workDate', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">작업 시간</label>
            <input type="time" value={form.workTime}
              onChange={(e) => update('workTime', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
        </div>

        {/* 장비 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">장비 유형</label>
          <div className="flex gap-2">
            {EQUIPMENT_TYPES.map((t) => (
              <button key={t.value} type="button"
                onClick={() => update('equipmentType', t.value)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${
                  form.equipmentType === t.value
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
              >{t.label}</button>
            ))}
          </div>
        </div>

        {/* 작업시간 / 금액 */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">예상 작업시간</label>
            <select value={form.estimatedHours} onChange={(e) => update('estimatedHours', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
              <option value="">선택</option>
              {[1,2,3,4,5,6,7,8].map(h => <option key={h} value={h}>{h}시간</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">금액 (원)</label>
            <input type="number" value={form.price}
              onChange={(e) => update('price', e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
        </div>

        {/* 담당자 */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <User size={14} className="inline mr-1" />담당자
            </label>
            <input value={form.contactName} onChange={(e) => update('contactName', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Phone size={14} className="inline mr-1" />연락처
            </label>
            <input value={form.contactPhone} onChange={(e) => update('contactPhone', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
        </div>

        {/* 작업 내용 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            <FileText size={14} className="inline mr-1" />작업 내용
          </label>
          <textarea value={form.workDescription} onChange={(e) => update('workDescription', e.target.value)}
            rows={3} placeholder="작업 내용을 입력하세요"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none" />
        </div>

        <button type="submit" disabled={loading}
          className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2">
          {loading ? <><Loader2 size={18} className="animate-spin" /> 등록 중...</> : '배차 등록'}
        </button>
      </form>
    </div>
  );
}
