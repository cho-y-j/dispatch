import { useState, useEffect, useCallback } from 'react';
import { Truck, Plus, Pencil, Trash2, X } from 'lucide-react';
import { getMyEquipments, addEquipment, updateEquipment, deleteEquipment } from '../../api/driver';
import { EquipmentType } from '../../types';

const ALLOWED_TYPES = [
  { value: EquipmentType.AERIAL_PLATFORM, label: '고소작업대' },
  { value: EquipmentType.HIGH_LIFT_TRUCK, label: '고소작업차' },
];

const TYPE_LABELS: Record<string, string> = {
  AERIAL_PLATFORM: '고소작업대',
  HIGH_LIFT_TRUCK: '고소작업차',
  SCISSOR_LIFT: '시저리프트',
  BOOM_LIFT: '붐리프트',
  LADDER_TRUCK: '사다리차',
  CRANE: '크레인',
  FORKLIFT: '지게차',
  OTHER: '기타',
};

interface EquipmentItem {
  id: number;
  type: string;
  model?: string;
  tonnage?: string;
  maxHeight?: number;
  vehicleNumber?: string;
}

interface EquipmentForm {
  type: string;
  vehicleNumber: string;
  model: string;
  tonnage: string;
  maxHeight: string;
}

const EMPTY_FORM: EquipmentForm = {
  type: EquipmentType.AERIAL_PLATFORM,
  vehicleNumber: '',
  model: '',
  tonnage: '',
  maxHeight: '',
};

export default function DriverEquipmentPage() {
  const [equipments, setEquipments] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<EquipmentForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fetchEquipments = useCallback(async () => {
    try {
      const res = await getMyEquipments();
      if (res.success && res.data) {
        setEquipments(Array.isArray(res.data) ? res.data : []);
      }
    } catch (err) {
      console.error('Failed to fetch equipments:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchEquipments(); }, [fetchEquipments]);

  const isAerialPlatform = form.type === EquipmentType.AERIAL_PLATFORM;

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setShowModal(true);
  };

  const openEditModal = (eq: EquipmentItem) => {
    setEditingId(eq.id);
    setForm({
      type: eq.type,
      vehicleNumber: eq.vehicleNumber || '',
      model: eq.model || '',
      tonnage: eq.tonnage || '',
      maxHeight: eq.maxHeight ? String(eq.maxHeight) : '',
    });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!form.type) {
      setError('장비 유형을 선택해주세요.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload: Record<string, unknown> = {
        type: form.type,
        vehicleNumber: form.vehicleNumber || undefined,
        model: form.model || undefined,
      };

      // 고소작업대 → 높이만, 고소작업차 → 톤수만
      if (isAerialPlatform) {
        payload.maxHeight = form.maxHeight ? Number(form.maxHeight) : undefined;
      } else {
        payload.tonnage = form.tonnage || undefined;
      }

      let res;
      if (editingId) {
        res = await updateEquipment(editingId, payload as Parameters<typeof updateEquipment>[1]);
      } else {
        res = await addEquipment(payload as Parameters<typeof addEquipment>[0]);
      }

      if (res.success) {
        setShowModal(false);
        fetchEquipments();
      } else {
        setError(res.message || '저장에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '저장에 실패했습니다.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('이 장비를 삭제하시겠습니까?')) return;
    try {
      const res = await deleteEquipment(id);
      if (res.success) {
        fetchEquipments();
      } else {
        alert(res.message || '삭제에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '삭제에 실패했습니다.';
      alert(msg);
    }
  };

  const getSpecLabel = (eq: EquipmentItem) => {
    if (eq.type === EquipmentType.AERIAL_PLATFORM && eq.maxHeight) return `수직형 ${eq.maxHeight}m`;
    if (eq.type === EquipmentType.HIGH_LIFT_TRUCK && eq.tonnage) return `${eq.tonnage}`;
    return null;
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">내 장비 관리</h1>
        <button
          onClick={openAddModal}
          className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
        >
          <Plus size={16} />
          장비 추가
        </button>
      </div>

      {equipments.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
          <Truck size={48} className="mx-auto text-gray-300 mb-4" />
          <p className="text-gray-500 mb-2">등록된 장비가 없습니다.</p>
          <p className="text-sm text-gray-400 mb-4">장비를 등록해야 배차를 수락할 수 있습니다.</p>
          <button
            onClick={openAddModal}
            className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
          >
            첫 장비 등록하기
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {equipments.map(eq => (
            <div key={eq.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
                    <Truck size={20} className="text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {TYPE_LABELS[eq.type] || eq.type}
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                      {eq.vehicleNumber && (
                        <span className="text-xs text-gray-500">차량번호: {eq.vehicleNumber}</span>
                      )}
                      {eq.model && (
                        <span className="text-xs text-gray-500">모델: {eq.model}</span>
                      )}
                      {getSpecLabel(eq) && (
                        <span className="text-xs text-gray-500">{getSpecLabel(eq)}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(eq)}
                    className="p-2 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50"
                    title="수정"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    onClick={() => handleDelete(eq.id)}
                    className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                    title="삭제"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-900">
                {editingId ? '장비 수정' : '장비 추가'}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1 text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">장비 유형 *</label>
                <select
                  value={form.type}
                  onChange={e => setForm({ ...form, type: e.target.value, tonnage: '', maxHeight: '' })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  {ALLOWED_TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {isAerialPlatform ? '관리 번호' : '차량 번호'}
                </label>
                <input
                  type="text"
                  value={form.vehicleNumber}
                  onChange={e => setForm({ ...form, vehicleNumber: e.target.value })}
                  placeholder={isAerialPlatform ? '예: AP-001' : '예: 12가 3456'}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              {!isAerialPlatform && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">모델명</label>
                  <input
                    type="text"
                    value={form.model}
                    onChange={e => setForm({ ...form, model: e.target.value })}
                    placeholder="예: S-1930E"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              )}

              {/* 고소작업대: 높이 드롭다운 / 고소작업차: 톤수 드롭다운 */}
              {isAerialPlatform ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">작업 높이 *</label>
                  <select
                    value={form.maxHeight}
                    onChange={e => setForm({ ...form, maxHeight: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="">선택하세요</option>
                    {[6.5, 7, 8, 10, 12, 14, 15, 16].map(m => (
                      <option key={m} value={String(m)}>수직형 {m}m</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">톤수 *</label>
                  <select
                    value={form.tonnage}
                    onChange={e => setForm({ ...form, tonnage: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="">선택하세요</option>
                    {['1톤 (12미터)', '2.5톤 (18미터)', '3.5톤 (23미터)', '5톤 (40미터)', '16톤이상'].map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              )}

              {error && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>
              )}
            </div>

            <div className="flex gap-3 px-5 py-4 border-t border-gray-200">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
              >
                취소
              </button>
              <button
                onClick={handleSubmit}
                disabled={saving}
                className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? '저장 중...' : editingId ? '수정' : '등록'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
