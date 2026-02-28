import { useState, useEffect, useCallback, useRef, DragEvent, ChangeEvent } from 'react';
import {
  Plus, GripVertical, Trash2, Pencil, UserPlus, X, Users,
  Search, ChevronDown, ArrowRightLeft, Mail, Phone, Copy,
  Settings, Upload, Download, FileSpreadsheet,
} from 'lucide-react';
import { Team, TeamMember, TeamCreateRequest, TeamMemberCreateRequest, BulkMemberItem, BulkMemberCreateResponse } from '../types';
import { useAuthStore } from '../store/authStore';
import * as teamApi from '../api/team';

interface MemberWithTeam extends TeamMember {
  teamId: number;
  _teamName: string;
}

export default function TeamManagementPage() {
  const { user } = useAuthStore();
  const isMaster = user?.orgRole !== 'SUB';

  const [teams, setTeams] = useState<Team[]>([]);
  const [allMembers, setAllMembers] = useState<MemberWithTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [memberTab, setMemberTab] = useState<'all' | 'unassigned'>('all');
  const [memberSearch, setMemberSearch] = useState('');
  const [teamSearch, setTeamSearch] = useState('');
  const [expandedTeams, setExpandedTeams] = useState<Set<number>>(new Set());

  // Drag state
  const [dragMember, setDragMember] = useState<MemberWithTeam | null>(null);
  const [dragOverTeamId, setDragOverTeamId] = useState<number | null>(null);

  // Quick assign popover
  const [quickAssignMember, setQuickAssignMember] = useState<MemberWithTeam | null>(null);

  // Modals
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [memberTeamId, setMemberTeamId] = useState<number | null>(null);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [settingsMember, setSettingsMember] = useState<MemberWithTeam | null>(null);

  // Inline team creation
  const [showInlineTeamInput, setShowInlineTeamInput] = useState(false);
  const [inlineTeamName, setInlineTeamName] = useState('');
  const [inlineTeamLoading, setInlineTeamLoading] = useState(false);

  const loadData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [teamsRes, membersRes] = await Promise.all([
        teamApi.getTeams(),
        teamApi.getMyMembers(),
      ]);
      if (teamsRes.success && teamsRes.data) {
        setTeams(teamsRes.data);
        if (teamsRes.data.length > 0 && expandedTeams.size === 0) {
          setExpandedTeams(new Set([teamsRes.data[0].id]));
        }
      }
      if (membersRes.success && membersRes.data) {
        setAllMembers(membersRes.data.map((m: any) => ({
          ...m,
          teamId: m.teamId || 0,
          _teamName: m.teamName || '',
        })));
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(true); }, [loadData]);

  const unassignedCount = allMembers.filter(m => !m.teamId).length;

  const filteredMembers = allMembers.filter(m => {
    if (m.name === '탈퇴회원') return false;
    if (memberTab === 'unassigned' && m.teamId) return false;
    if (memberSearch.trim()) {
      const q = memberSearch.toLowerCase();
      return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || (m.phone || '').includes(q) || (m.memberCode || '').toLowerCase().includes(q);
    }
    return true;
  });

  // --- Drag & Drop ---
  const handleDragStart = (e: DragEvent, member: MemberWithTeam) => {
    if (!isMaster) return;
    setDragMember(member);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(member.id));
  };

  const handleDragOver = (e: DragEvent, teamId: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverTeamId !== teamId) setDragOverTeamId(teamId);
  };

  const handleDragLeave = () => setDragOverTeamId(null);

  const handleDrop = async (e: DragEvent, toTeamId: number) => {
    e.preventDefault();
    setDragOverTeamId(null);
    if (!dragMember || dragMember.teamId === toTeamId) {
      setDragMember(null);
      return;
    }
    await doTransfer(dragMember, toTeamId);
    setDragMember(null);
  };

  const doTransfer = async (member: MemberWithTeam, toTeamId: number) => {
    const fromTeamId = member.teamId;
    const toTeam = teams.find(t => t.id === toTeamId);

    // Optimistic update - teams
    setTeams(prev => prev.map(t => {
      if (t.id === fromTeamId) {
        return { ...t, members: (t.members || []).filter(m => m.id !== member.id), memberCount: Math.max(0, t.memberCount - 1) };
      }
      if (t.id === toTeamId) {
        const moved: TeamMember = { ...member, teamName: t.name };
        return { ...t, members: [...(t.members || []), moved], memberCount: t.memberCount + 1 };
      }
      return t;
    }));

    // Optimistic update - allMembers
    setAllMembers(prev => prev.map(m =>
      m.id === member.id ? { ...m, teamId: toTeamId, _teamName: toTeam?.name || '', teamName: toTeam?.name || '' } : m
    ));

    setExpandedTeams(prev => new Set([...prev, toTeamId]));

    try {
      await teamApi.transferMember(member.id, toTeamId);
    } catch {
      alert('팀 이동에 실패했습니다.');
      loadData();
    }
  };

  const handleQuickAssign = async (member: MemberWithTeam, toTeamId: number) => {
    setQuickAssignMember(null);
    if (member.teamId === toTeamId) return;
    await doTransfer(member, toTeamId);
  };

  const toggleExpand = (teamId: number) => {
    setExpandedTeams(prev => {
      const next = new Set(prev);
      if (next.has(teamId)) next.delete(teamId); else next.add(teamId);
      return next;
    });
  };

  // Inline team creation
  const handleInlineCreateTeam = async () => {
    if (!inlineTeamName.trim()) return;
    setInlineTeamLoading(true);
    try {
      await teamApi.createTeam({ name: inlineTeamName, description: '' });
      setInlineTeamName('');
      setShowInlineTeamInput(false);
      await loadData();
    } catch {
      alert('팀 생성에 실패했습니다.');
    } finally {
      setInlineTeamLoading(false);
    }
  };

  // Team CRUD
  const handleEditTeam = async (data: TeamCreateRequest) => {
    if (!editingTeam) return;
    try {
      await teamApi.updateTeam(editingTeam.id, data);
      setShowTeamModal(false);
      setEditingTeam(null);
      await loadData();
    } catch { alert('팀 수정에 실패했습니다.'); }
  };

  const handleDeleteTeam = async (team: Team) => {
    if (!confirm(`"${team.name}" 팀을 삭제하시겠습니까? 멤버가 있으면 삭제할 수 없습니다.`)) return;
    try {
      await teamApi.deleteTeam(team.id);
      await loadData();
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message || '팀 삭제에 실패했습니다.';
      alert(msg);
    }
  };

  // Member CRUD
  const handleCreateMember = async (data: TeamMemberCreateRequest, teamId: number | null) => {
    try {
      if (teamId) {
        await teamApi.createTeamMember(teamId, data);
      } else {
        await teamApi.createMyMember(data);
      }
      await loadData();
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message || '팀원 추가에 실패했습니다.';
      alert(msg);
      throw error;
    }
  };

  const handleWithdrawMember = async (member: TeamMember) => {
    if (!confirm(`"${member.name}" 님의 계정을 삭제(탈퇴)하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`)) return;
    try {
      await teamApi.withdrawMember(member.id);
      await loadData();
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message || '계정 삭제에 실패했습니다.';
      alert(msg);
    }
  };

  const handleRemoveMember = async (teamId: number, member: TeamMember) => {
    if (!confirm(`"${member.name}" 님을 팀에서 제거하시겠습니까?`)) return;
    try {
      await teamApi.removeTeamMember(teamId, member.id);
      await loadData();
    } catch { alert('팀원 제거에 실패했습니다.'); }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="p-6 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">팀 관리</h1>
          <p className="text-sm text-gray-500 mt-1">팀을 생성하고 팀원을 관리합니다{isMaster ? ' (드래그로 팀 이동)' : ''}</p>
        </div>
      </div>

      {/* Split View */}
      <div className="flex gap-5 flex-1 min-h-0">
        {/* ========== LEFT: 팀원 목록 ========== */}
        <div className="w-[380px] flex-shrink-0 bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col">
          <div className="p-4 border-b border-gray-100">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                팀원 목록
                <span className="text-sm font-normal text-gray-500">({allMembers.filter(m => m.name !== '탈퇴회원').length}명)</span>
              </h2>
              {isMaster && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setShowExcelModal(true)}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-green-600 text-white text-xs rounded-lg hover:bg-green-700 transition-colors"
                    title="엑셀 일괄 등록"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    일괄 등록
                  </button>
                  <button
                    onClick={() => { setMemberTeamId(null); setShowMemberModal(true); }}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    계정 생성
                  </button>
                </div>
              )}
            </div>

            {/* Tabs */}
            <div className="flex gap-2 mb-3">
              <button onClick={() => setMemberTab('all')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${memberTab === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                전체
              </button>
              <button onClick={() => setMemberTab('unassigned')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${memberTab === 'unassigned' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                미배정
                {unassignedCount > 0 && (
                  <span className={`ml-1 text-xs px-1.5 py-0.5 rounded-full ${memberTab === 'unassigned' ? 'bg-blue-500 text-white' : 'bg-orange-100 text-orange-700'}`}>
                    {unassignedCount}
                  </span>
                )}
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input type="text" value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="이름, 이메일, 전화번호 검색..."
                className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
          </div>

          {/* Member List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {filteredMembers.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-sm">
                {memberSearch ? '검색 결과가 없습니다' : memberTab === 'unassigned' ? '미배정 인원이 없습니다' : '팀원이 없습니다'}
              </div>
            ) : (
              filteredMembers.map(member => (
                <MemberItem
                  key={member.id}
                  member={member}
                  teams={teams}
                  isMaster={isMaster}
                  onDragStart={handleDragStart}
                  onQuickAssign={handleQuickAssign}
                  onOpenSettings={() => setSettingsMember(member)}
                  quickAssignOpen={quickAssignMember?.id === member.id}
                  onToggleQuickAssign={(m) => setQuickAssignMember(quickAssignMember?.id === m.id ? null : m)}
                />
              ))
            )}
          </div>
        </div>

        {/* ========== RIGHT: 팀 보드 ========== */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              팀 보드
              <span className="text-sm font-normal text-gray-500">({teams.length}개 팀)</span>
            </h2>
            <div className="relative w-56">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input type="text" value={teamSearch} onChange={(e) => setTeamSearch(e.target.value)}
                placeholder="팀 이름 또는 코드 검색..."
                className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pb-4">
            {teams.filter(t => { if (!teamSearch.trim()) return true; const q = teamSearch.toLowerCase(); return t.name.toLowerCase().includes(q) || (t.code && t.code.toLowerCase().includes(q)) || (t.members || []).some(m => (m.memberCode || '').toLowerCase().includes(q)); }).map(team => (
              <TeamAccordion
                key={team.id}
                team={team}
                expanded={expandedTeams.has(team.id)}
                onToggle={() => toggleExpand(team.id)}
                dragOver={dragOverTeamId === team.id}
                onDragOver={(e) => handleDragOver(e, team.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, team.id)}
                onEdit={isMaster ? () => { setEditingTeam(team); setShowTeamModal(true); } : undefined}
                onDelete={isMaster ? () => handleDeleteTeam(team) : undefined}
                onRemoveMember={isMaster ? (m) => handleRemoveMember(team.id, m) : undefined}
              />
            ))}

            {/* Inline Team Creation */}
            {isMaster && (
              showInlineTeamInput ? (
                <div className="bg-white rounded-xl border-2 border-blue-300 p-4">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      autoFocus
                      value={inlineTeamName}
                      onChange={(e) => setInlineTeamName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleInlineCreateTeam(); if (e.key === 'Escape') { setShowInlineTeamInput(false); setInlineTeamName(''); } }}
                      placeholder="팀 이름 입력 후 Enter..."
                      className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    <button onClick={handleInlineCreateTeam} disabled={inlineTeamLoading || !inlineTeamName.trim()}
                      className="px-3 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50">
                      {inlineTeamLoading ? '...' : '생성'}
                    </button>
                    <button onClick={() => { setShowInlineTeamInput(false); setInlineTeamName(''); }}
                      className="p-2 text-gray-400 hover:text-gray-600">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowInlineTeamInput(true)}
                  className="w-full py-4 border-2 border-dashed border-gray-300 rounded-xl text-gray-400 hover:border-blue-400 hover:text-blue-500 transition-colors flex items-center justify-center gap-2"
                >
                  <Plus className="w-5 h-5" />
                  새 팀 만들기
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      {showTeamModal && editingTeam && (
        <TeamFormModal
          team={editingTeam}
          onClose={() => { setShowTeamModal(false); setEditingTeam(null); }}
          onSubmit={handleEditTeam}
        />
      )}
      {showMemberModal && (
        <MemberFormModal
          onClose={() => { setShowMemberModal(false); setMemberTeamId(null); loadData(); }}
          onSubmit={handleCreateMember}
          teams={teams}
          preselectedTeamId={memberTeamId}
        />
      )}
      {showExcelModal && (
        <ExcelUploadModal
          onClose={() => { setShowExcelModal(false); loadData(); }}
          teams={teams}
        />
      )}
      {settingsMember && (
        <MemberSettingsModal
          member={settingsMember}
          teams={teams}
          onClose={() => { setSettingsMember(null); }}
          onWithdraw={() => { handleWithdrawMember(settingsMember); setSettingsMember(null); }}
          onTransfer={async (toTeamId) => { await doTransfer(settingsMember, toTeamId); setSettingsMember(null); }}
          onPasswordReset={async (newPw) => {
            try {
              await teamApi.resetMemberPassword(settingsMember.id, newPw);
              alert('비밀번호가 변경되었습니다.');
              setSettingsMember(null);
            } catch (error: unknown) {
              const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message || '비밀번호 변경에 실패했습니다.';
              alert(msg);
            }
          }}
          onUpdate={async (data) => {
            try {
              await teamApi.updateMember(settingsMember.id, data);
              alert('정보가 수정되었습니다.');
              setSettingsMember(null);
              await loadData();
            } catch (error: unknown) {
              const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message || '정보 수정에 실패했습니다.';
              alert(msg);
            }
          }}
        />
      )}
    </div>
  );
}

// ===================================================================
// 좌측 멤버 아이템 (드래그 + 퀵 어사인 + 설정)
// ===================================================================
function MemberItem({
  member, teams, isMaster, onDragStart, onQuickAssign, onOpenSettings, quickAssignOpen, onToggleQuickAssign,
}: {
  member: MemberWithTeam;
  teams: Team[];
  isMaster: boolean;
  onDragStart: (e: DragEvent, m: MemberWithTeam) => void;
  onQuickAssign: (m: MemberWithTeam, toTeamId: number) => void;
  onOpenSettings: () => void;
  quickAssignOpen: boolean;
  onToggleQuickAssign: (m: MemberWithTeam) => void;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!quickAssignOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onToggleQuickAssign(member);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [quickAssignOpen]);

  return (
    <div
      draggable={isMaster}
      onDragStart={(e) => onDragStart(e, member)}
      className={`bg-gray-50 rounded-lg border border-gray-200 p-3 ${isMaster ? 'cursor-grab active:cursor-grabbing' : ''} hover:shadow-sm transition-shadow relative`}
    >
      <div className="flex items-center gap-2">
        {isMaster && <GripVertical className="w-4 h-4 text-gray-300 flex-shrink-0" />}
        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-sm font-medium flex-shrink-0">
          {member.name.charAt(0)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm text-gray-900 truncate">{member.name}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full flex-shrink-0 ${
              member.orgRole === 'MASTER' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-500'
            }`}>
              {member.orgRole === 'MASTER' ? '관리자' : '팀원'}
            </span>
            {member.memberCode && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 font-mono flex-shrink-0">{member.memberCode}</span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className={`text-xs px-1.5 py-0.5 rounded truncate ${member.teamId ? 'text-blue-600 bg-blue-50' : 'text-orange-600 bg-orange-50'}`}>
              {member._teamName || '미배정'}
            </span>
          </div>
        </div>

        {isMaster && (
          <div className="flex items-center gap-0.5">
            {/* Quick Assign Button */}
            <div className="relative" ref={popoverRef}>
              <button
                onClick={(e) => { e.stopPropagation(); onToggleQuickAssign(member); }}
                className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                title="팀 이동"
              >
                <ArrowRightLeft className="w-4 h-4" />
              </button>

              {quickAssignOpen && (
                <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-20 py-1">
                  <div className="px-3 py-1.5 text-xs font-medium text-gray-400 uppercase">이동할 팀</div>
                  {teams.filter(t => t.id !== member.teamId).map(t => (
                    <button
                      key={t.id}
                      onClick={(e) => { e.stopPropagation(); onQuickAssign(member, t.id); }}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 hover:text-blue-700 flex items-center justify-between"
                    >
                      <span className="truncate">{t.name}</span>
                      <span className="text-xs text-gray-400 flex-shrink-0 ml-2">{t.memberCount}명</span>
                    </button>
                  ))}
                  {teams.filter(t => t.id !== member.teamId).length === 0 && (
                    <div className="px-3 py-2 text-sm text-gray-400">다른 팀이 없습니다</div>
                  )}
                </div>
              )}
            </div>

            {/* Settings Button (replaces Delete) */}
            <button
              onClick={(e) => { e.stopPropagation(); onOpenSettings(); }}
              className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
              title="팀원 설정"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ===================================================================
// 우측 팀 아코디언 카드
// ===================================================================
function TeamAccordion({
  team, expanded, onToggle, dragOver,
  onDragOver, onDragLeave, onDrop,
  onEdit, onDelete, onRemoveMember,
}: {
  team: Team;
  expanded: boolean;
  onToggle: () => void;
  dragOver: boolean;
  onDragOver: (e: DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent) => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onRemoveMember?: (m: TeamMember) => void;
}) {
  return (
    <div
      className={`bg-white rounded-xl border-2 transition-colors ${dragOver ? 'border-blue-400 bg-blue-50/30 shadow-md' : 'border-gray-200'}`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 cursor-pointer select-none" onClick={onToggle}>
        <div className="flex items-center gap-3">
          <div className={`transition-transform ${expanded ? 'rotate-0' : '-rotate-90'}`}>
            <ChevronDown className="w-5 h-5 text-gray-400" />
          </div>
          <Users className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold text-gray-900">{team.name}</h3>
          {team.code && <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-mono">{team.code}</span>}
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
            {team.members?.length || 0}명
          </span>
          {team.description && <span className="text-xs text-gray-400 hidden sm:inline">- {team.description}</span>}
        </div>
        {(onEdit || onDelete) && (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            {onEdit && (
              <button onClick={onEdit} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded" title="팀 수정">
                <Pencil className="w-4 h-4" />
              </button>
            )}
            {onDelete && (
              <button onClick={onDelete} className="p-1.5 bg-red-50 text-red-500 hover:text-red-700 hover:bg-red-100 rounded" title="팀 삭제">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Body (Accordion) */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-gray-100">
          {(!team.members || team.members.length === 0) ? (
            <div className="text-center py-6 text-sm text-gray-400">
              {dragOver ? (
                <p className="text-blue-500 font-medium">여기에 드롭하여 팀원 배정</p>
              ) : (
                <p>멤버가 없습니다</p>
              )}
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {team.members.map(member => (
                <div key={member.id} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-xs font-medium">
                      {member.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-gray-900">{member.name}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${member.orgRole === 'MASTER' ? 'bg-amber-100 text-amber-700' : 'bg-gray-200 text-gray-500'}`}>
                          {member.orgRole === 'MASTER' ? '관리자' : '팀원'}
                        </span>
                        {member.memberCode && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 font-mono">{member.memberCode}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
                        {!member.email.endsWith('@phone.local') && (
                          <span className="flex items-center gap-0.5"><Mail className="w-3 h-3" />{member.email}</span>
                        )}
                        {member.phone && !member.phone.startsWith('tmp_') && (
                          <span className="flex items-center gap-0.5"><Phone className="w-3 h-3" />{member.phone}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {onRemoveMember && (
                    <button onClick={() => onRemoveMember(member)} className="p-1.5 bg-red-50 text-red-400 hover:text-red-600 hover:bg-red-100 rounded" title="팀에서 제거">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ===================================================================
// Modals
// ===================================================================
function TeamFormModal({ team, onClose, onSubmit }: {
  team: Team;
  onClose: () => void;
  onSubmit: (data: TeamCreateRequest) => Promise<void>;
}) {
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState(team.name);
  const [code, setCode] = useState(team.code || '');
  const [description, setDescription] = useState(team.description || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await onSubmit({ name, code: code || undefined, description });
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-bold mb-4">팀 수정</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">팀 이름 *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="팀 이름" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">공사팀 코드</label>
            <input type="text" value={code} onChange={(e) => setCode(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="공사팀 코드 (선택)" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
            <input type="text" value={description} onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="팀 설명 (선택)" />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">취소</button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {loading ? '처리 중...' : '수정'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ===================================================================
// 팀원 계정 생성 모달 (이메일+전화번호 → 단일 identifier 필드)
// ===================================================================
function MemberFormModal({ onClose, onSubmit, teams, preselectedTeamId }: {
  onClose: () => void;
  onSubmit: (data: TeamMemberCreateRequest, teamId: number | null) => Promise<void>;
  teams: Team[];
  preselectedTeamId: number | null;
}) {
  const [loading, setLoading] = useState(false);
  const [selectedTeamId, setSelectedTeamId] = useState<number | ''>(preselectedTeamId || '');
  const [formData, setFormData] = useState<TeamMemberCreateRequest>({
    name: '', identifier: '', password: '11112222', orgRole: 'SUB',
  });
  const [result, setResult] = useState<{ identifier: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit(formData, selectedTeamId ? (selectedTeamId as number) : null);
      setResult({ identifier: formData.identifier, password: formData.password });
    } catch {
      // onSubmit handles error alert
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!result) return;
    navigator.clipboard.writeText(`ID: ${result.identifier}\n비밀번호: ${result.password}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-bold mb-4">팀원 계정 생성</h2>

        {result ? (
          <div className="space-y-4">
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-800 font-medium mb-3">계정이 생성되었습니다!</p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">ID (이메일/전화번호):</span>
                  <span className="font-medium">{result.identifier}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">초기 비밀번호:</span>
                  <span className="font-mono font-medium">{result.password}</span>
                </div>
              </div>
            </div>
            <p className="text-xs text-gray-500">이 정보를 팀원에게 전달해주세요. 초기 비밀번호는 다시 확인할 수 없습니다.</p>
            <div className="flex gap-3">
              <button onClick={handleCopy}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                <Copy className="w-4 h-4" />
                {copied ? '복사됨!' : '계정정보 복사'}
              </button>
              <button onClick={onClose}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                확인
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-500 mb-4">새 팀원의 로그인 계정을 생성합니다.</p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">소속 팀 (선택)</label>
                <select value={selectedTeamId} onChange={(e) => setSelectedTeamId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                  <option value="">미배정</option>
                  {teams.map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.members?.length || 0}명)</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">이름 *</label>
                <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="홍길동" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">이메일 또는 전화번호 *</label>
                <input type="text" required value={formData.identifier} onChange={(e) => setFormData({ ...formData, identifier: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="이메일 또는 전화번호 (예: 01012345678)" />
                <p className="text-xs text-gray-500 mt-1">전화번호로 입력 시 해당 번호로 로그인할 수 있습니다.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">초기 비밀번호 *</label>
                <input type="text" required value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="8자 이상" />
                <p className="text-xs text-gray-500 mt-1">기본값: 11112222</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">역할</label>
                <select value={formData.orgRole} onChange={(e) => setFormData({ ...formData, orgRole: e.target.value as 'MASTER' | 'SUB' })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                  <option value="SUB">팀원 (SUB)</option>
                  <option value="MASTER">관리자 (MASTER)</option>
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={onClose} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">취소</button>
                <button type="submit" disabled={loading || !formData.name || !formData.identifier || !formData.password}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
                  {loading ? '생성 중...' : '계정 생성'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

// ===================================================================
// 팀원 설정 모달 (비밀번호 변경 + 팀 이동 + 계정 탈퇴)
// ===================================================================
function MemberSettingsModal({ member, teams, onClose, onWithdraw, onTransfer, onPasswordReset, onUpdate }: {
  member: MemberWithTeam;
  teams: Team[];
  onClose: () => void;
  onWithdraw: () => void;
  onTransfer: (toTeamId: number) => Promise<void>;
  onPasswordReset: (newPassword: string) => Promise<void>;
  onUpdate: (data: { name: string; memberCode: string; orgRole: string }) => Promise<void>;
}) {
  const [tab, setTab] = useState<'edit' | 'password' | 'transfer' | 'withdraw'>('edit');
  const [newPassword, setNewPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [selectedTeamId, setSelectedTeamId] = useState<number | ''>('');
  const [editName, setEditName] = useState(member.name);
  const [editMemberCode, setEditMemberCode] = useState(member.memberCode || '');
  const [editOrgRole, setEditOrgRole] = useState(member.orgRole || 'SUB');
  const [editLoading, setEditLoading] = useState(false);

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    setEditLoading(true);
    try {
      await onUpdate({ name: editName.trim(), memberCode: editMemberCode.trim(), orgRole: editOrgRole });
    } finally {
      setEditLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim()) return;
    setPwLoading(true);
    try {
      await onPasswordReset(newPassword);
    } finally {
      setPwLoading(false);
    }
  };

  const handleTransfer = async () => {
    if (!selectedTeamId) return;
    await onTransfer(selectedTeamId as number);
  };

  const displayId = member.email.endsWith('@phone.local')
    ? member.phone
    : member.email;

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">팀원 설정</h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        {/* Member Info */}
        <div className="p-3 bg-gray-50 rounded-lg mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-medium">
              {member.name.charAt(0)}
            </div>
            <div>
              <p className="font-medium text-gray-900">{member.name}</p>
              <p className="text-xs text-gray-500">{displayId} / {member._teamName || '미배정'}</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-4 border-b border-gray-200">
          <button onClick={() => setTab('edit')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === 'edit' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            정보 수정
          </button>
          <button onClick={() => setTab('password')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === 'password' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            비밀번호 변경
          </button>
          <button onClick={() => setTab('transfer')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === 'transfer' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            팀 이동
          </button>
          <button onClick={() => setTab('withdraw')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === 'withdraw' ? 'border-red-600 text-red-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            계정 삭제
          </button>
        </div>

        {/* Tab Content */}
        {tab === 'edit' && (
          <form onSubmit={handleEditSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이름</label>
              <input type="text" required value={editName} onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="이름" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">팀원 코드</label>
              <input type="text" value={editMemberCode} onChange={(e) => setEditMemberCode(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="팀원 코드 (예: M001)" />
              <p className="text-xs text-gray-500 mt-1">팀 관리 및 검색에 사용되는 코드입니다.</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">역할</label>
              <select value={editOrgRole} onChange={(e) => setEditOrgRole(e.target.value as 'MASTER' | 'SUB')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                <option value="SUB">팀원 (SUB)</option>
                <option value="MASTER">관리자 (MASTER)</option>
              </select>
            </div>
            <button type="submit" disabled={editLoading || !editName.trim()}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {editLoading ? '저장 중...' : '정보 저장'}
            </button>
          </form>
        )}

        {tab === 'password' && (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">새 비밀번호</label>
              <input type="text" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="새 비밀번호 입력" />
              <p className="text-xs text-gray-500 mt-1">변경된 비밀번호로 바로 로그인할 수 있습니다.</p>
            </div>
            <button type="submit" disabled={pwLoading || !newPassword.trim()}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {pwLoading ? '변경 중...' : '비밀번호 변경'}
            </button>
          </form>
        )}

        {tab === 'transfer' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이동할 팀</label>
              <select value={selectedTeamId} onChange={(e) => setSelectedTeamId(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                <option value="">팀 선택...</option>
                {teams.filter(t => t.id !== member.teamId).map(t => (
                  <option key={t.id} value={t.id}>{t.name} ({t.members?.length || 0}명)</option>
                ))}
              </select>
            </div>
            <button onClick={handleTransfer} disabled={!selectedTeamId}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
              팀 이동
            </button>
          </div>
        )}

        {tab === 'withdraw' && (
          <div className="space-y-4">
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-800 font-medium mb-1">계정을 삭제하시겠습니까?</p>
              <p className="text-sm text-red-600">이 작업은 되돌릴 수 없습니다. "{member.name}" 님의 계정이 영구적으로 삭제됩니다.</p>
            </div>
            <button onClick={onWithdraw}
              className="w-full px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">
              계정 삭제 (탈퇴)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ===================================================================
// 엑셀 일괄 업로드 모달
// ===================================================================
function ExcelUploadModal({ onClose, teams }: {
  onClose: () => void;
  teams: Team[];
}) {
  const [step, setStep] = useState<'upload' | 'preview' | 'result'>('upload');
  const [parsedData, setParsedData] = useState<BulkMemberItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<BulkMemberCreateResponse | null>(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadTemplate = () => {
    // CSV 예시 파일 생성 (xlsx 라이브러리 없이도 동작)
    const BOM = '\uFEFF';
    const header = '공사팀코드,소속팀,팀원코드,이름,ID(이메일 또는 전화번호),초기비밀번호,역할';
    const row1 = 'A001,A팀,M001,홍길동,="01012345678",11112222,팀원';
    const row2 = 'B002,B팀,M002,김철수,kim@email.com,11112222,관리자';
    const csv = BOM + [header, row1, row2].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '팀원등록_예시.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    try {
      const ext = file.name.split('.').pop()?.toLowerCase();

      if (ext === 'csv' || ext === 'txt') {
        // CSV parsing
        const text = await file.text();
        const lines = text.split(/\r?\n/).filter(l => l.trim());
        if (lines.length < 2) {
          setError('데이터가 없습니다. 헤더와 최소 1행의 데이터가 필요합니다.');
          return;
        }

        const rows = lines.slice(1); // skip header
        const items: BulkMemberItem[] = rows.map(line => {
          const cols = line.split(',').map(c => c.trim().replace(/^="(.*)"$/, '$1'));
          const roleStr = (cols[6] || '팀원').trim();
          const orgRole: 'MASTER' | 'SUB' = (roleStr === '관리자' || roleStr === 'MASTER') ? 'MASTER' : 'SUB';
          return {
            teamCode: cols[0] || '',
            teamName: cols[1] || '',
            memberCode: cols[2] || '',
            name: cols[3] || '',
            identifier: cols[4] || '',
            password: cols[5] || '11112222',
            orgRole,
          };
        }).filter(item => item.name && item.identifier);

        if (items.length === 0) {
          setError('유효한 데이터가 없습니다.');
          return;
        }

        setParsedData(items);
        setStep('preview');
      } else if (ext === 'xlsx' || ext === 'xls') {
        // xlsx 라이브러리 동적 로드
        try {
          const XLSX = await import('xlsx');
          const data = await file.arrayBuffer();
          const wb = XLSX.read(data);
          const ws = wb.Sheets[wb.SheetNames[0]];
          const json: any[] = XLSX.utils.sheet_to_json(ws, { header: 1 });

          if (json.length < 2) {
            setError('데이터가 없습니다.');
            return;
          }

          const rows = json.slice(1); // skip header
          const items: BulkMemberItem[] = rows
            .filter((r: any[]) => r.length >= 5 && r[3] && r[4])
            .map((r: any[]) => {
              const roleStr = String(r[6] || '팀원').trim();
              const orgRole: 'MASTER' | 'SUB' = (roleStr === '관리자' || roleStr === 'MASTER') ? 'MASTER' : 'SUB';
              return {
                teamCode: String(r[0] || ''),
                teamName: String(r[1] || ''),
                memberCode: String(r[2] || ''),
                name: String(r[3] || ''),
                identifier: String(r[4] || ''),
                password: String(r[5] || '11112222'),
                orgRole,
              };
            });

          if (items.length === 0) {
            setError('유효한 데이터가 없습니다.');
            return;
          }

          setParsedData(items);
          setStep('preview');
        } catch {
          setError('엑셀 파일을 읽을 수 없습니다. CSV 파일을 사용해주세요.');
        }
      } else {
        setError('지원하지 않는 파일 형식입니다. CSV 또는 Excel 파일을 사용해주세요.');
      }
    } catch (err) {
      setError('파일을 읽는 중 오류가 발생했습니다.');
      console.error(err);
    }
  };

  const handleUpload = async () => {
    setUploading(true);
    try {
      const res = await teamApi.bulkCreateMembers(parsedData);
      if (res.success && res.data) {
        setResult(res.data);
        setStep('result');
      } else {
        setError('업로드에 실패했습니다.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '업로드에 실패했습니다.';
      setError(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-green-600" />
            엑셀 일괄 등록
          </h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-sm">{error}</div>
        )}

        {step === 'upload' && (
          <div className="space-y-4">
            <p className="text-sm text-gray-500">CSV 또는 Excel 파일로 팀원을 일괄 등록합니다.</p>

            {/* Template download */}
            <button onClick={downloadTemplate}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 text-sm">
              <Download className="w-4 h-4" />
              예시 파일 다운로드 (CSV)
            </button>

            <div className="text-xs text-gray-400 space-y-1">
              <p>컬럼: 공사팀코드 | 소속팀 | 이름 | ID(이메일 또는 전화번호) | 초기비밀번호 | 역할</p>
              <p>역할: "팀원" 또는 "관리자" (기본값: 팀원)</p>
              <p>소속팀이 없으면 자동 생성됩니다. 이미 등록된 인원은 자동 스킵됩니다.</p>
            </div>

            {/* File upload area */}
            <div
              className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const file = e.dataTransfer.files[0];
                if (file) {
                  const dt = new DataTransfer();
                  dt.items.add(file);
                  if (fileInputRef.current) {
                    fileInputRef.current.files = dt.files;
                    fileInputRef.current.dispatchEvent(new Event('change', { bubbles: true }));
                  }
                }
              }}
            >
              <Upload className="w-10 h-10 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-600">파일을 드래그하거나 클릭하여 선택</p>
              <p className="text-xs text-gray-400 mt-1">.csv, .xlsx, .xls</p>
            </div>
            <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFileChange} />
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4">
            <p className="text-sm text-gray-500">총 {parsedData.length}명의 데이터를 확인해주세요.</p>

            <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left text-gray-600">팀코드</th>
                    <th className="px-3 py-2 text-left text-gray-600">소속팀</th>
                    <th className="px-3 py-2 text-left text-gray-600">이름</th>
                    <th className="px-3 py-2 text-left text-gray-600">ID</th>
                    <th className="px-3 py-2 text-left text-gray-600">비밀번호</th>
                    <th className="px-3 py-2 text-left text-gray-600">역할</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {parsedData.map((item, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-3 py-2 font-mono text-xs">{item.teamCode || '-'}</td>
                      <td className="px-3 py-2">{item.teamName || '-'}</td>
                      <td className="px-3 py-2">{item.name}</td>
                      <td className="px-3 py-2 font-mono text-xs">{item.identifier}</td>
                      <td className="px-3 py-2 font-mono text-xs">{item.password}</td>
                      <td className="px-3 py-2">
                        <span className={`text-xs px-1.5 py-0.5 rounded-full ${item.orgRole === 'MASTER' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600'}`}>
                          {item.orgRole === 'MASTER' ? '관리자' : '팀원'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex gap-3">
              <button onClick={() => { setStep('upload'); setParsedData([]); }}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                뒤로
              </button>
              <button onClick={handleUpload} disabled={uploading}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
                {uploading ? '등록 중...' : `${parsedData.length}명 일괄 등록`}
              </button>
            </div>
          </div>
        )}

        {step === 'result' && result && (
          <div className="space-y-4">
            <div className={`p-4 rounded-lg border ${result.failCount === 0 ? 'bg-green-50 border-green-200' : 'bg-yellow-50 border-yellow-200'}`}>
              <p className="font-medium mb-1">
                {result.failCount === 0 ? '등록이 완료되었습니다!' : '일부 등록에 실패했습니다.'}
              </p>
              <p className="text-sm">
                신규 등록: <span className="font-medium text-green-700">{result.successCount}명</span>
                {(result.skippedCount || 0) > 0 && <> / 기존 인원 스킵: <span className="font-medium text-blue-700">{result.skippedCount}명</span></>}
                {result.failCount > 0 && <> / 실패: <span className="font-medium text-red-700">{result.failCount}명</span></>}
              </p>
            </div>

            {result.failCount > 0 && (
              <div className="max-h-40 overflow-y-auto border border-red-200 rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-red-50 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left text-red-600">이름</th>
                      <th className="px-3 py-2 text-left text-red-600">ID</th>
                      <th className="px-3 py-2 text-left text-red-600">실패 사유</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-red-100">
                    {result.results.filter(r => !r.success).map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2">{r.name}</td>
                        <td className="px-3 py-2 font-mono text-xs">{r.identifier}</td>
                        <td className="px-3 py-2 text-red-600 text-xs">{r.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <button onClick={onClose}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              확인
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
