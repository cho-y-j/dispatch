import { useState, useEffect, useCallback, DragEvent } from 'react';
import { Plus, GripVertical, Trash2, Edit2, UserPlus, X, Users } from 'lucide-react';
import { Team, TeamMember, TeamCreateRequest, TeamMemberCreateRequest } from '../types';
import { useAuthStore } from '../store/authStore';
import * as teamApi from '../api/team';

export default function TeamManagementPage() {
  const { user } = useAuthStore();
  const isMaster = user?.orgRole !== 'SUB';

  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Drag state
  const [dragMember, setDragMember] = useState<{ member: TeamMember; fromTeamId: number } | null>(null);
  const [dragOverTeamId, setDragOverTeamId] = useState<number | null>(null);

  // Modals
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [editTeam, setEditTeam] = useState<Team | null>(null);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [memberTeamId, setMemberTeamId] = useState<number | null>(null);
  const [showTransferConfirm, setShowTransferConfirm] = useState<{
    member: TeamMember;
    fromTeamId: number;
    toTeamId: number;
    fromTeamName: string;
    toTeamName: string;
  } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{ member: TeamMember; teamId: number } | null>(null);
  const [showDeleteTeamConfirm, setShowDeleteTeamConfirm] = useState<Team | null>(null);

  // Form state
  const [teamForm, setTeamForm] = useState<TeamCreateRequest>({ name: '', description: '' });
  const [memberForm, setMemberForm] = useState<TeamMemberCreateRequest>({
    name: '', email: '', phone: '', password: '', orgRole: 'SUB',
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchTeams = useCallback(async () => {
    try {
      setLoading(true);
      const res = await teamApi.getTeams();
      if (res.success && res.data) {
        setTeams(res.data);
      }
    } catch {
      setError('팀 목록을 불러오지 못했습니다');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTeams();
  }, [fetchTeams]);

  // --- Drag & Drop ---
  const handleDragStart = (e: DragEvent, member: TeamMember, teamId: number) => {
    if (!isMaster) return;
    setDragMember({ member, fromTeamId: teamId });
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(member.id));
  };

  const handleDragOver = (e: DragEvent, teamId: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverTeamId(teamId);
  };

  const handleDragLeave = () => {
    setDragOverTeamId(null);
  };

  const handleDrop = (e: DragEvent, toTeamId: number) => {
    e.preventDefault();
    setDragOverTeamId(null);
    if (!dragMember || dragMember.fromTeamId === toTeamId) {
      setDragMember(null);
      return;
    }
    const fromTeam = teams.find(t => t.id === dragMember.fromTeamId);
    const toTeam = teams.find(t => t.id === toTeamId);
    setShowTransferConfirm({
      member: dragMember.member,
      fromTeamId: dragMember.fromTeamId,
      toTeamId,
      fromTeamName: fromTeam?.name || '',
      toTeamName: toTeam?.name || '',
    });
    setDragMember(null);
  };

  const handleTransferConfirm = async () => {
    if (!showTransferConfirm) return;
    try {
      setSubmitting(true);
      await teamApi.transferMember(showTransferConfirm.member.id, showTransferConfirm.toTeamId);
      setShowTransferConfirm(null);
      fetchTeams();
    } catch {
      alert('팀 이동에 실패했습니다');
    } finally {
      setSubmitting(false);
    }
  };

  // --- Team CRUD ---
  const handleCreateTeam = async () => {
    if (!teamForm.name.trim()) return;
    try {
      setSubmitting(true);
      if (editTeam) {
        await teamApi.updateTeam(editTeam.id, teamForm);
      } else {
        await teamApi.createTeam(teamForm);
      }
      setShowTeamModal(false);
      setEditTeam(null);
      setTeamForm({ name: '', description: '' });
      fetchTeams();
    } catch {
      alert(editTeam ? '팀 수정에 실패했습니다' : '팀 생성에 실패했습니다');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTeam = async () => {
    if (!showDeleteTeamConfirm) return;
    try {
      setSubmitting(true);
      await teamApi.deleteTeam(showDeleteTeamConfirm.id);
      setShowDeleteTeamConfirm(null);
      fetchTeams();
    } catch {
      alert('팀 삭제에 실패했습니다. 멤버가 있는 팀은 삭제할 수 없습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  // --- Member CRUD ---
  const handleCreateMember = async () => {
    if (!memberTeamId || !memberForm.name.trim() || !memberForm.email.trim() || !memberForm.password.trim()) return;
    try {
      setSubmitting(true);
      await teamApi.createTeamMember(memberTeamId, memberForm);
      setShowMemberModal(false);
      setMemberTeamId(null);
      setMemberForm({ name: '', email: '', phone: '', password: '', orgRole: 'SUB' });
      fetchTeams();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '팀원 추가에 실패했습니다';
      alert(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!showDeleteConfirm) return;
    try {
      setSubmitting(true);
      await teamApi.removeTeamMember(showDeleteConfirm.teamId, showDeleteConfirm.member.id);
      setShowDeleteConfirm(null);
      fetchTeams();
    } catch {
      alert('팀원 제거에 실패했습니다');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12 text-red-500">{error}</div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">팀 관리</h1>
          <p className="text-sm text-gray-500 mt-1">팀을 생성하고 팀원을 관리합니다{isMaster ? ' (드래그로 팀 이동)' : ''}</p>
        </div>
        {isMaster && (
          <button
            onClick={() => {
              setEditTeam(null);
              setTeamForm({ name: '', description: '' });
              setShowTeamModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={18} />
            새 팀
          </button>
        )}
      </div>

      {/* Kanban Board */}
      <div className="flex gap-4 overflow-x-auto pb-4" style={{ minHeight: '60vh' }}>
        {teams.map(team => (
          <div
            key={team.id}
            className={`flex-shrink-0 w-72 bg-gray-50 rounded-xl border-2 transition-colors ${
              dragOverTeamId === team.id ? 'border-blue-400 bg-blue-50' : 'border-gray-200'
            }`}
            onDragOver={(e) => handleDragOver(e, team.id)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, team.id)}
          >
            {/* Team Header */}
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users size={18} className="text-blue-600" />
                  <h3 className="font-semibold text-gray-900">{team.name}</h3>
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                    {team.members?.length || 0}
                  </span>
                </div>
                {isMaster && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditTeam(team);
                        setTeamForm({ name: team.name, description: team.description || '' });
                        setShowTeamModal(true);
                      }}
                      className="p-1 text-gray-400 hover:text-blue-600"
                      title="팀 수정"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={() => setShowDeleteTeamConfirm(team)}
                      className="p-1 text-gray-400 hover:text-red-500"
                      title="팀 삭제"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
              {team.description && (
                <p className="text-xs text-gray-500 mt-1">{team.description}</p>
              )}
            </div>

            {/* Members */}
            <div className="p-3 space-y-2 min-h-[120px]">
              {isMaster && (
                <button
                  onClick={() => {
                    setMemberTeamId(team.id);
                    setMemberForm({ name: '', email: '', phone: '', password: '', orgRole: 'SUB' });
                    setShowMemberModal(true);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg text-sm text-gray-500 hover:border-blue-400 hover:text-blue-600 transition-colors"
                >
                  <UserPlus size={14} />
                  멤버 추가
                </button>
              )}

              {team.members?.map(member => (
                <div
                  key={member.id}
                  draggable={isMaster}
                  onDragStart={(e) => handleDragStart(e, member, team.id)}
                  className={`bg-white rounded-lg border border-gray-200 p-3 shadow-sm ${
                    isMaster ? 'cursor-grab active:cursor-grabbing hover:shadow-md' : ''
                  } transition-shadow`}
                >
                  <div className="flex items-start gap-2">
                    {isMaster && (
                      <GripVertical size={14} className="text-gray-300 mt-1 flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-gray-900 truncate">{member.name}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded ${
                          member.orgRole === 'MASTER'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {member.orgRole === 'MASTER' ? '관리자' : '팀원'}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 truncate mt-0.5">{member.email}</p>
                      {member.phone && (
                        <p className="text-xs text-gray-400 mt-0.5">{member.phone}</p>
                      )}
                    </div>
                    {isMaster && (
                      <button
                        onClick={() => setShowDeleteConfirm({ member, teamId: team.id })}
                        className="p-1 text-gray-300 hover:text-red-500 flex-shrink-0"
                        title="팀원 제거"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {(!team.members || team.members.length === 0) && (
                <div className="text-center py-6 text-sm text-gray-400">
                  멤버 없음
                </div>
              )}
            </div>
          </div>
        ))}

        {/* New Team placeholder */}
        {isMaster && (
          <div
            onClick={() => {
              setEditTeam(null);
              setTeamForm({ name: '', description: '' });
              setShowTeamModal(true);
            }}
            className="flex-shrink-0 w-72 bg-gray-50/50 rounded-xl border-2 border-dashed border-gray-300 flex items-center justify-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 transition-colors"
            style={{ minHeight: 200 }}
          >
            <div className="text-center text-gray-400">
              <Plus size={32} className="mx-auto mb-2" />
              <p className="text-sm">새 팀 추가</p>
            </div>
          </div>
        )}

        {teams.length === 0 && !isMaster && (
          <div className="text-center py-12 text-gray-500 w-full">
            등록된 팀이 없습니다
          </div>
        )}
      </div>

      {/* Team Create/Edit Modal */}
      {showTeamModal && (
        <Modal onClose={() => setShowTeamModal(false)}>
          <h2 className="text-lg font-bold mb-4">{editTeam ? '팀 수정' : '새 팀 생성'}</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">팀 이름 *</label>
              <input
                type="text"
                value={teamForm.name}
                onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="예: 강남 현장팀"
                autoFocus
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
              <input
                type="text"
                value={teamForm.description || ''}
                onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="팀 설명 (선택사항)"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowTeamModal(false)}
                className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                취소
              </button>
              <button
                onClick={handleCreateTeam}
                disabled={submitting || !teamForm.name.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? '처리 중...' : editTeam ? '수정' : '생성'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Member Create Modal */}
      {showMemberModal && (
        <Modal onClose={() => setShowMemberModal(false)}>
          <h2 className="text-lg font-bold mb-4">팀원 계정 생성</h2>
          <p className="text-sm text-gray-500 mb-4">새 팀원의 계정을 생성합니다. 첫 로그인 시 비밀번호 변경이 필요합니다.</p>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이름 *</label>
              <input
                type="text"
                value={memberForm.name}
                onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="홍길동"
                autoFocus
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이메일 *</label>
              <input
                type="email"
                value={memberForm.email}
                onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="example@company.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">전화번호</label>
              <input
                type="tel"
                value={memberForm.phone}
                onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="010-1234-5678"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">임시 비밀번호 *</label>
              <input
                type="text"
                value={memberForm.password}
                onChange={(e) => setMemberForm({ ...memberForm, password: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="첫 로그인 시 변경 필요"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">역할</label>
              <select
                value={memberForm.orgRole}
                onChange={(e) => setMemberForm({ ...memberForm, orgRole: e.target.value as 'MASTER' | 'SUB' })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="SUB">팀원 (현장 작업)</option>
                <option value="MASTER">관리자 (관리 + 현장 작업)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowMemberModal(false)}
                className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                취소
              </button>
              <button
                onClick={handleCreateMember}
                disabled={submitting || !memberForm.name.trim() || !memberForm.email.trim() || !memberForm.password.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? '처리 중...' : '계정 생성'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Transfer Confirm Modal */}
      {showTransferConfirm && (
        <Modal onClose={() => setShowTransferConfirm(null)}>
          <h2 className="text-lg font-bold mb-4">팀 이동 확인</h2>
          <p className="text-gray-700">
            <span className="font-semibold">{showTransferConfirm.member.name}</span>님을{' '}
            <span className="text-blue-600 font-semibold">{showTransferConfirm.fromTeamName}</span>에서{' '}
            <span className="text-blue-600 font-semibold">{showTransferConfirm.toTeamName}</span>(으)로
            이동하시겠습니까?
          </p>
          <div className="flex justify-end gap-2 mt-6">
            <button
              onClick={() => setShowTransferConfirm(null)}
              className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              취소
            </button>
            <button
              onClick={handleTransferConfirm}
              disabled={submitting}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? '이동 중...' : '이동'}
            </button>
          </div>
        </Modal>
      )}

      {/* Delete Member Confirm Modal */}
      {showDeleteConfirm && (
        <Modal onClose={() => setShowDeleteConfirm(null)}>
          <h2 className="text-lg font-bold mb-4">팀원 제거</h2>
          <p className="text-gray-700">
            <span className="font-semibold">{showDeleteConfirm.member.name}</span>님을 팀에서 제거하시겠습니까?
          </p>
          <p className="text-sm text-gray-500 mt-2">계정은 삭제되지 않으며 팀 소속만 해제됩니다.</p>
          <div className="flex justify-end gap-2 mt-6">
            <button
              onClick={() => setShowDeleteConfirm(null)}
              className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              취소
            </button>
            <button
              onClick={handleRemoveMember}
              disabled={submitting}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              {submitting ? '처리 중...' : '제거'}
            </button>
          </div>
        </Modal>
      )}

      {/* Delete Team Confirm Modal */}
      {showDeleteTeamConfirm && (
        <Modal onClose={() => setShowDeleteTeamConfirm(null)}>
          <h2 className="text-lg font-bold mb-4">팀 삭제</h2>
          <p className="text-gray-700">
            <span className="font-semibold">{showDeleteTeamConfirm.name}</span> 팀을 삭제하시겠습니까?
          </p>
          <p className="text-sm text-gray-500 mt-2">멤버가 있는 팀은 삭제할 수 없습니다.</p>
          <div className="flex justify-end gap-2 mt-6">
            <button
              onClick={() => setShowDeleteTeamConfirm(null)}
              className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              취소
            </button>
            <button
              onClick={handleDeleteTeam}
              disabled={submitting}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              {submitting ? '처리 중...' : '삭제'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
        >
          <X size={20} />
        </button>
        {children}
      </div>
    </div>
  );
}
