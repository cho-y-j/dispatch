import { useState, useEffect, useCallback, useRef } from 'react';
import { Truck, Plus, Pencil, Trash2, X, Users, UserPlus, UserMinus, FileText, Upload, CheckCircle, Clock, AlertCircle, XCircle } from 'lucide-react';
import {
  getMyEquipments, addEquipment, updateEquipment, deleteEquipment,
  getGroupEquipments, assignDriverToEquipment, unassignDriverFromEquipment,
  getMyTeamMembers, addTeamMember, removeTeamMember,
  createTeamMember, uploadTeamMemberDocument, uploadEquipmentDocumentAsMaster,
  getVerificationSummary,
} from '../../api/driver';
import { useAuthStore } from '../../store/authStore';
import { EquipmentType, Equipment, GroupMember, TeamResponse, VerificationTypeStatus } from '../../types';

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

const DRIVER_DOC_TYPES = [
  { value: 'LICENSE', label: '운전면허' },
  { value: 'BUSINESS', label: '사업자등록증' },
  { value: 'CARGO', label: '화물운송자격' },
  { value: 'KOSHA', label: 'KOSHA 이수증' },
  { value: 'HEALTH_CHECK', label: '건강검진' },
];

const EQUIPMENT_DOC_TYPES = [
  { value: 'EQUIPMENT_REGISTRATION', label: '자동차등록증' },
  { value: 'EQUIPMENT_INSURANCE', label: '보험증서' },
  { value: 'EQUIPMENT_NDT', label: '비파괴검사' },
  { value: 'EQUIPMENT_SAFETY', label: '안전점검' },
];

interface EquipmentForm {
  type: string;
  vehicleNumber: string;
  model: string;
  tonnage: string;
  maxHeight: string;
}

const ACCOUNT_TYPE_TO_EQUIPMENT: Record<string, string> = {
  SKY: EquipmentType.HIGH_LIFT_TRUCK,
  RENTAL: EquipmentType.AERIAL_PLATFORM,
};

const getResultBadge = (result?: string) => {
  switch (result) {
    case 'VALID':
      return <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-green-100 text-green-700"><CheckCircle size={12} />유효</span>;
    case 'PENDING':
      return <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-700"><Clock size={12} />검토 대기</span>;
    case 'INVALID':
      return <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-red-100 text-red-700"><XCircle size={12} />무효</span>;
    default:
      return <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-500"><AlertCircle size={12} />미제출</span>;
  }
};

export default function DriverEquipmentPage() {
  const user = useAuthStore(s => s.user);
  const isMaster = user?.orgRole === 'MASTER';

  // accountType에 따라 장비 타입 고정
  const fixedEquipmentType = user?.accountType ? ACCOUNT_TYPE_TO_EQUIPMENT[user.accountType] : null;
  const defaultType = fixedEquipmentType || EquipmentType.AERIAL_PLATFORM;
  const EMPTY_FORM: EquipmentForm = { type: defaultType, vehicleNumber: '', model: '', tonnage: '', maxHeight: '' };

  const [activeTab, setActiveTab] = useState<'equipment' | 'members'>('equipment');
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [teamData, setTeamData] = useState<TeamResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Equipment modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<EquipmentForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Member add modal (existing phone search)
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [searchPhone, setSearchPhone] = useState('');
  const [addMemberLoading, setAddMemberLoading] = useState(false);
  const [addMemberError, setAddMemberError] = useState('');

  // Member create modal (new account)
  const [showCreateMemberModal, setShowCreateMemberModal] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', phone: '', password: '' });
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdAccount, setCreatedAccount] = useState<{ name: string; phone: string; password: string } | null>(null);

  // Document management modal
  const [showDocModal, setShowDocModal] = useState(false);
  const [docTarget, setDocTarget] = useState<{ type: 'member' | 'equipment'; id: number; name: string } | null>(null);
  const [docUploading, setDocUploading] = useState<string | null>(null);
  const [verificationSummary, setVerificationSummary] = useState<Record<string, VerificationTypeStatus> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingDocType, setPendingDocType] = useState<string | null>(null);

  const fetchEquipments = useCallback(async () => {
    try {
      const res = isMaster ? await getGroupEquipments() : await getMyEquipments();
      if (res.success && res.data) {
        setEquipments(Array.isArray(res.data) ? res.data : []);
      }
    } catch (err) {
      console.error('Failed to fetch equipments:', err);
    }
  }, [isMaster]);

  const fetchTeam = useCallback(async () => {
    try {
      const res = await getMyTeamMembers();
      if (res.success && res.data) {
        setTeamData(res.data as TeamResponse);
      }
    } catch (err) {
      console.error('Failed to fetch team:', err);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([fetchEquipments(), fetchTeam()]);
      setLoading(false);
    };
    load();
  }, [fetchEquipments, fetchTeam]);

  const isAerialPlatform = form.type === EquipmentType.AERIAL_PLATFORM;

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setShowModal(true);
  };

  const openEditModal = (eq: Equipment) => {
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
    if (!form.type) { setError('장비 유형을 선택해주세요.'); return; }
    setSaving(true);
    setError('');
    try {
      const payload: Record<string, unknown> = {
        type: form.type,
        vehicleNumber: form.vehicleNumber || undefined,
        model: form.model || undefined,
      };
      if (isAerialPlatform) {
        payload.maxHeight = form.maxHeight ? Number(form.maxHeight) : undefined;
      } else {
        payload.tonnage = form.tonnage || undefined;
      }

      const res = editingId
        ? await updateEquipment(editingId, payload as Parameters<typeof updateEquipment>[1])
        : await addEquipment(payload as Parameters<typeof addEquipment>[0]);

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
      if (res.success) fetchEquipments();
      else alert(res.message || '삭제에 실패했습니다.');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '삭제에 실패했습니다.';
      alert(msg);
    }
  };

  const handleAssignDriver = async (equipmentId: number, driverId: number) => {
    try {
      const res = await assignDriverToEquipment(equipmentId, driverId);
      if (res.success) fetchEquipments();
      else alert(res.message || '배정에 실패했습니다.');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '배정에 실패했습니다.';
      alert(msg);
    }
  };

  const handleUnassignDriver = async (equipmentId: number) => {
    try {
      const res = await unassignDriverFromEquipment(equipmentId);
      if (res.success) fetchEquipments();
      else alert(res.message || '배정 해제에 실패했습니다.');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '배정 해제에 실패했습니다.';
      alert(msg);
    }
  };

  const handleAddMember = async () => {
    if (!searchPhone.trim()) { setAddMemberError('전화번호를 입력해주세요.'); return; }
    setAddMemberLoading(true);
    setAddMemberError('');
    try {
      const res = await addTeamMember(searchPhone.trim());
      if (res.success) {
        setShowAddMemberModal(false);
        setSearchPhone('');
        fetchTeam();
      } else {
        setAddMemberError(res.message || '추가에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '추가에 실패했습니다.';
      setAddMemberError(msg);
    } finally {
      setAddMemberLoading(false);
    }
  };

  const handleCreateMember = async () => {
    if (!createForm.name.trim()) { setCreateError('이름을 입력해주세요.'); return; }
    if (!createForm.phone.trim()) { setCreateError('전화번호를 입력해주세요.'); return; }
    setCreateLoading(true);
    setCreateError('');
    try {
      const res = await createTeamMember({
        name: createForm.name.trim(),
        phone: createForm.phone.trim(),
        password: createForm.password.trim() || undefined,
      });
      if (res.success && res.data) {
        setCreatedAccount({
          name: res.data.name,
          phone: res.data.phone,
          password: res.data.password,
        });
        fetchTeam();
      } else {
        setCreateError(res.message || '생성에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '생성에 실패했습니다.';
      setCreateError(msg);
    } finally {
      setCreateLoading(false);
    }
  };

  const handleRemoveMember = async (memberId: number, memberName: string) => {
    if (!confirm(`${memberName}님을 팀에서 제거하시겠습니까?\n배정된 장비도 자동으로 해제됩니다.`)) return;
    try {
      const res = await removeTeamMember(memberId);
      if (res.success) {
        fetchTeam();
        fetchEquipments();
      } else {
        alert(res.message || '제거에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '제거에 실패했습니다.';
      alert(msg);
    }
  };

  // Document management
  const openMemberDocs = async (member: GroupMember) => {
    setDocTarget({ type: 'member', id: member.id, name: member.name });
    setVerificationSummary(null);
    setShowDocModal(true);
    // Fetch verification summary for this member
    try {
      const res = await getVerificationSummary();
      if (res.success && res.data) {
        setVerificationSummary(res.data.verifications || {});
      }
    } catch {
      // If fetching summary for this specific member fails, show empty
    }
  };

  const openEquipmentDocs = (eq: Equipment) => {
    setDocTarget({ type: 'equipment', id: eq.id, name: `${TYPE_LABELS[eq.type] || eq.type} ${eq.vehicleNumber || ''}` });
    setVerificationSummary(null);
    setShowDocModal(true);
  };

  const handleDocUpload = (docType: string) => {
    setPendingDocType(docType);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pendingDocType || !docTarget) return;

    setDocUploading(pendingDocType);
    try {
      let res;
      if (docTarget.type === 'member') {
        res = await uploadTeamMemberDocument(docTarget.id, pendingDocType, file);
      } else {
        res = await uploadEquipmentDocumentAsMaster(docTarget.id, pendingDocType, file);
      }
      if (res.success) {
        alert('서류가 업로드되었습니다.');
        // Update the local verification summary
        if (res.data) {
          setVerificationSummary(prev => ({
            ...prev,
            [pendingDocType!]: {
              result: res.data.result,
              message: res.data.message,
              documentFileUrl: res.data.documentFileUrl,
              verifiedAt: res.data.createdAt,
            },
          }));
        }
      } else {
        alert(res.message || '업로드에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '업로드에 실패했습니다.';
      alert(msg);
    } finally {
      setDocUploading(null);
      setPendingDocType(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const getSpecLabel = (eq: Equipment) => {
    if (eq.type === EquipmentType.AERIAL_PLATFORM && eq.maxHeight) return `수직형 ${eq.maxHeight}m`;
    if (eq.type === EquipmentType.HIGH_LIFT_TRUCK && eq.tonnage) return `${eq.tonnage}`;
    return null;
  };

  const members = teamData?.members || [];

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div>
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={handleFileSelected}
      />

      {/* Page title */}
      <h1 className="text-xl font-bold text-gray-900 mb-4">
        {isMaster ? '장비/장비 공급사 관리' : '내 장비 관리'}
      </h1>

      {/* Tabs - only show for MASTER */}
      {isMaster && (
        <div className="flex border-b border-gray-200 mb-4">
          <button
            onClick={() => setActiveTab('equipment')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'equipment'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <Truck size={16} className="inline mr-1.5 -mt-0.5" />
            장비 관리
          </button>
          <button
            onClick={() => setActiveTab('members')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'members'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <Users size={16} className="inline mr-1.5 -mt-0.5" />
            소속 장비 공급사 ({members.length})
          </button>
        </div>
      )}

      {/* ===== Equipment Tab ===== */}
      {activeTab === 'equipment' && (
        <>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-gray-500">
              {isMaster ? `${teamData?.groupName || ''} 전체 장비` : '내 조직 장비'}
            </p>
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
              <button onClick={openAddModal} className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">
                첫 장비 등록하기
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {equipments.map(eq => (
                <div key={eq.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center relative">
                        <Truck size={20} className="text-blue-600" />
                        {eq.inUse && (
                          <span className="absolute -top-1 -right-1 w-3 h-3 bg-orange-500 rounded-full border-2 border-white" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">
                            {TYPE_LABELS[eq.type] || eq.type}
                          </p>
                          {eq.inUse && (
                            <span className="text-xs px-1.5 py-0.5 bg-orange-100 text-orange-700 rounded font-medium">
                              사용 중
                            </span>
                          )}
                        </div>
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
                      {isMaster && (
                        <button onClick={() => openEquipmentDocs(eq)} className="p-2 text-gray-400 hover:text-green-600 rounded-lg hover:bg-green-50" title="서류 관리">
                          <FileText size={16} />
                        </button>
                      )}
                      <button onClick={() => openEditModal(eq)} className="p-2 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50" title="수정">
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => handleDelete(eq.id)} className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50" title="삭제">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* 배정 장비 공급사 (MASTER만 변경 가능) */}
                  <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                    <span className="text-xs text-gray-500">배정 장비 공급사:</span>
                    {isMaster ? (
                      <div className="flex items-center gap-2">
                        <select
                          value={eq.assignedDriverId || ''}
                          onChange={e => {
                            const val = e.target.value;
                            if (val) handleAssignDriver(eq.id, Number(val));
                            else handleUnassignDriver(eq.id);
                          }}
                          className="text-xs px-2 py-1 border border-gray-300 rounded-md focus:ring-1 focus:ring-blue-500 outline-none"
                        >
                          <option value="">미배정</option>
                          {members
                            .filter(m => m.orgRole !== null)
                            .map(m => (
                              <option key={m.id} value={m.id}>
                                {m.name}{m.orgRole === 'MASTER' ? ' (대표)' : ''}
                              </option>
                            ))}
                        </select>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-700">
                        {eq.assignedDriverName || '미배정'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ===== Members Tab (MASTER only) ===== */}
      {activeTab === 'members' && isMaster && (
        <>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-gray-500">{teamData?.groupName || ''}</p>
            <div className="flex gap-2">
              <button
                onClick={() => { setShowCreateMemberModal(true); setCreateForm({ name: '', phone: '', password: '' }); setCreateError(''); setCreatedAccount(null); }}
                className="flex items-center gap-1.5 px-3 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700"
              >
                <Plus size={16} />
                새 계정 생성
              </button>
              <button
                onClick={() => { setShowAddMemberModal(true); setSearchPhone(''); setAddMemberError(''); }}
                className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
              >
                <UserPlus size={16} />
                기존 계정 추가
              </button>
            </div>
          </div>

          {members.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
              <Users size={48} className="mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500">소속 장비 공급사가 없습니다.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {members.map(m => (
                <div key={m.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold ${
                        m.orgRole === 'MASTER' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {m.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-gray-900">{m.name}</p>
                          <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                            m.orgRole === 'MASTER' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                          }`}>
                            {m.orgRole === 'MASTER' ? '대표' : 'SUB'}
                          </span>
                          {m.id === user?.id && (
                            <span className="text-xs text-gray-400">(나)</span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {m.phone.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openMemberDocs(m)}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs text-green-700 border border-green-200 rounded-lg hover:bg-green-50"
                      >
                        <FileText size={14} />
                        서류
                      </button>
                      {m.orgRole !== 'MASTER' && m.id !== user?.id && (
                        <button
                          onClick={() => handleRemoveMember(m.id, m.name)}
                          className="flex items-center gap-1 px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50"
                        >
                          <UserMinus size={14} />
                          제거
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ===== Equipment Add/Edit Modal ===== */}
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
              {fixedEquipmentType ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">장비 유형</label>
                  <div className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700">
                    {TYPE_LABELS[form.type] || form.type}
                  </div>
                </div>
              ) : (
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
              )}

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

              {isAerialPlatform ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">작업 높이 *</label>
                  <select
                    value={form.maxHeight}
                    onChange={e => setForm({ ...form, maxHeight: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="">선택하세요</option>
                    {[8, 10, 12, 14].map(m => (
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

              {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>}
            </div>

            <div className="flex gap-3 px-5 py-4 border-t border-gray-200">
              <button onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50">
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

      {/* ===== Add Member Modal (existing account) ===== */}
      {showAddMemberModal && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={() => setShowAddMemberModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-900">기존 계정 추가</h2>
              <button onClick={() => setShowAddMemberModal(false)} className="p-1 text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">전화번호</label>
                <input
                  type="tel"
                  value={searchPhone}
                  onChange={e => setSearchPhone(e.target.value)}
                  placeholder="010-xxxx-xxxx"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  onKeyDown={e => e.key === 'Enter' && handleAddMember()}
                />
                <p className="text-xs text-gray-400 mt-1">이미 가입된 장비 공급사 계정의 전화번호를 입력하세요.</p>
              </div>

              {addMemberError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{addMemberError}</p>
              )}
            </div>

            <div className="flex gap-3 px-5 py-4 border-t border-gray-200">
              <button onClick={() => setShowAddMemberModal(false)} className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50">
                취소
              </button>
              <button
                onClick={handleAddMember}
                disabled={addMemberLoading}
                className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {addMemberLoading ? '추가 중...' : '추가'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== Create Member Modal (new account) ===== */}
      {showCreateMemberModal && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={() => setShowCreateMemberModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-900">새 계정 생성</h2>
              <button onClick={() => setShowCreateMemberModal(false)} className="p-1 text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            {createdAccount ? (
              // 생성 완료 화면
              <div className="p-5">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle size={20} className="text-green-600" />
                    <p className="text-sm font-semibold text-green-800">계정이 생성되었습니다</p>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">이름</span>
                      <span className="font-medium text-gray-900">{createdAccount.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">전화번호 (로그인 ID)</span>
                      <span className="font-medium text-gray-900">{createdAccount.phone}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">비밀번호</span>
                      <span className="font-medium text-gray-900">{createdAccount.password}</span>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-gray-500 mb-4">이 정보를 해당 장비 공급사에게 전달해주세요. 첫 로그인 시 비밀번호 변경이 필요합니다.</p>
                <button
                  onClick={() => setShowCreateMemberModal(false)}
                  className="w-full px-4 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
                >
                  확인
                </button>
              </div>
            ) : (
              // 입력 폼
              <>
                <div className="p-5 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">이름 *</label>
                    <input
                      type="text"
                      value={createForm.name}
                      onChange={e => setCreateForm({ ...createForm, name: e.target.value })}
                      placeholder="홍길동"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">전화번호 * (로그인 ID)</label>
                    <input
                      type="tel"
                      value={createForm.phone}
                      onChange={e => setCreateForm({ ...createForm, phone: e.target.value })}
                      placeholder="01012345678"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">비밀번호 (선택)</label>
                    <input
                      type="text"
                      value={createForm.password}
                      onChange={e => setCreateForm({ ...createForm, password: e.target.value })}
                      placeholder="기본값: 11112222"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    <p className="text-xs text-gray-400 mt-1">비워두면 기본 비밀번호(11112222)가 설정됩니다.</p>
                  </div>

                  {createError && (
                    <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{createError}</p>
                  )}
                </div>

                <div className="flex gap-3 px-5 py-4 border-t border-gray-200">
                  <button onClick={() => setShowCreateMemberModal(false)} className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50">
                    취소
                  </button>
                  <button
                    onClick={handleCreateMember}
                    disabled={createLoading}
                    className="flex-1 px-4 py-2.5 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                  >
                    {createLoading ? '생성 중...' : '계정 생성'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ===== Document Management Modal ===== */}
      {showDocModal && docTarget && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={() => setShowDocModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 sticky top-0 bg-white">
              <h2 className="text-lg font-bold text-gray-900">
                {docTarget.name} 서류 관리
              </h2>
              <button onClick={() => setShowDocModal(false)} className="p-1 text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-3">
              {(docTarget.type === 'member' ? DRIVER_DOC_TYPES : EQUIPMENT_DOC_TYPES).map(doc => {
                const status = verificationSummary?.[doc.value];
                return (
                  <div key={doc.value} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileText size={18} className="text-gray-400" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">{doc.label}</p>
                        <div className="mt-0.5">{getResultBadge(status?.result)}</div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDocUpload(doc.value)}
                      disabled={docUploading === doc.value}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      {docUploading === doc.value ? (
                        <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white" />
                      ) : (
                        <Upload size={14} />
                      )}
                      {status?.result ? '재업로드' : '업로드'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
