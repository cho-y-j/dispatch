import { useState, useEffect, useRef, useCallback, DragEvent } from 'react';
import {
  Building2, Check, X, Plus, Search, AlertTriangle, Ban, Eye,
  ChevronRight, ChevronDown, Users, ArrowLeft, Phone, Mail,
  Pencil, Trash2, UserPlus, GripVertical, ArrowRightLeft, Copy,
  UserCheck, MapPin, Loader2, UserX,
} from 'lucide-react';
import {
  Company, CompanyStatus, CompanyStatusLabels,
  Driver,
  Team, TeamMember, TeamCreateRequest, TeamMemberCreateRequest,
} from '../types';
import {
  getAllCompanies, getPendingCompanies, approveCompany,
  rejectCompany, deleteCompany, createCompany, CreateCompanyRequest,
  getApprovedDrivers, setPreferredDriver,
} from '../api/admin';
import {
  getCompanyTeams, createTeam, updateTeam, deleteTeam,
  createTeamMember, removeTeamMember, transferMember,
  getCompanyMembers, createCompanyMember, withdrawMember,
} from '../api/team';
import { useKakaoAddress } from '../hooks/useKakaoAddress';

const SHORT_PROVINCE: Record<string, string> = {
  '서울특별시': '서울', '부산광역시': '부산', '대구광역시': '대구', '인천광역시': '인천',
  '광주광역시': '광주', '대전광역시': '대전', '울산광역시': '울산', '세종특별자치시': '세종',
  '경기도': '경기', '강원특별자치도': '강원', '강원도': '강원',
  '충청북도': '충북', '충청남도': '충남', '전라북도': '전북', '전북특별자치도': '전북',
  '전라남도': '전남', '경상북도': '경북', '경상남도': '경남', '제주특별자치도': '제주',
};
function shortAddress(addr?: string | null): string {
  if (!addr) return '';
  const parts = addr.trim().split(/\s+/);
  if (parts.length < 2) return addr;
  const province = SHORT_PROVINCE[parts[0]] || parts[0];
  const city = parts[1].replace(/(시|군|구)$/, '');
  return `${province} ${city}`;
}

type TabType = 'all' | 'pending';

interface MemberWithTeam extends TeamMember {
  teamId: number;
  _teamName: string;
}

export default function CompaniesPage() {
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [drillCompany, setDrillCompany] = useState<Company | null>(null);

  useEffect(() => { loadCompanies(); }, [activeTab]);

  const loadCompanies = async () => {
    setLoading(true);
    try {
      const response = activeTab === 'pending' ? await getPendingCompanies() : await getAllCompanies();
      if (response.success && response.data) setCompanies(response.data);
    } catch (error) {
      console.error('Failed to load companies:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: number) => {
    if (!confirm('이 설치 협력사를 승인하시겠습니까?')) return;
    setActionLoading(id);
    try {
      const response = await approveCompany(id);
      if (response.success) loadCompanies();
    } catch (error) { console.error(error); } finally { setActionLoading(null); }
  };

  const handleReject = async (id: number) => {
    const reason = prompt('거절 사유를 입력하세요:');
    if (!reason) return;
    setActionLoading(id);
    try {
      const response = await rejectCompany(id, reason);
      if (response.success) loadCompanies();
    } catch (error) { console.error(error); } finally { setActionLoading(null); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('이 설치 협력사를 퇴장 처리하시겠습니까?')) return;
    setActionLoading(id);
    try {
      const response = await deleteCompany(id);
      if (response.success) loadCompanies();
    } catch (error) { console.error(error); } finally { setActionLoading(null); }
  };

  const filteredCompanies = companies.filter(c =>
    c.name.toLowerCase().includes(searchKeyword.toLowerCase()) || c.businessNumber.includes(searchKeyword)
  );

  const getStatusColor = (status: CompanyStatus) => {
    switch (status) {
      case CompanyStatus.APPROVED: return 'bg-green-100 text-green-800';
      case CompanyStatus.PENDING: return 'bg-yellow-100 text-yellow-800';
      case CompanyStatus.SUSPENDED: return 'bg-orange-100 text-orange-800';
      case CompanyStatus.BANNED: return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  // ===== Split View =====
  if (drillCompany) {
    return (
      <TeamSplitView
        company={drillCompany}
        onBack={() => setDrillCompany(null)}
      />
    );
  }

  // ===== Company List =====
  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">설치 협력사 관리</h1>
          <p className="text-gray-600">설치 협력사(업체) 승인 및 관리 - 클릭하여 팀 관리</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus className="w-5 h-5" />
          설치 협력사 등록
        </button>
      </div>

      <div className="flex gap-4 mb-6">
        <button onClick={() => setActiveTab('all')}
          className={`px-4 py-2 rounded-lg font-medium ${activeTab === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
          전체 설치 협력사
        </button>
        <button onClick={() => setActiveTab('pending')}
          className={`px-4 py-2 rounded-lg font-medium ${activeTab === 'pending' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
          승인 대기
        </button>
      </div>

      <div className="mb-6 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
        <input type="text" placeholder="회사명 또는 사업자번호로 검색..." value={searchKeyword}
          onChange={(e) => setSearchKeyword(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>
      ) : filteredCompanies.length === 0 ? (
        <div className="text-center py-12 text-gray-500"><Building2 className="w-12 h-12 mx-auto mb-4 text-gray-300" /><p>설치 협력사가 없습니다</p></div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">회사 정보</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">담당자</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">전담 장비 공급사</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">상태</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">경고</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">작업</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredCompanies.map((company) => (
                <tr key={company.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => setDrillCompany(company)}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                        <Building2 className="h-5 w-5 text-blue-600" />
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900 flex items-center gap-1">{company.name}<ChevronRight className="w-4 h-4 text-gray-400" /></div>
                        <div className="text-sm text-gray-500">{company.businessNumber}</div>
                        {company.representative && <div className="text-xs text-gray-400">대표: {company.representative}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{company.contactName}</div>
                    <div className="text-sm text-gray-500">{company.contactPhone}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {company.preferredDriverName ? (
                      <div>
                        <div className="text-sm font-medium text-blue-700 flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5" />
                          {company.preferredDriverName}
                        </div>
                        {company.preferredDriverAddress && (
                          <div className="text-xs text-gray-400 truncate max-w-[150px]">({shortAddress(company.preferredDriverAddress)})</div>
                        )}
                      </div>
                    ) : (
                      <span className="text-sm text-gray-400">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(company.status)}`}>
                      {CompanyStatusLabels[company.status]}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {company.warningCount > 0
                      ? <span className="flex items-center text-orange-600"><AlertTriangle className="w-4 h-4 mr-1" />{company.warningCount}회</span>
                      : <span className="text-gray-400">-</span>}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => { setSelectedCompany(company); setShowDetailModal(true); }} className="text-gray-600 hover:text-gray-900" title="상세보기"><Eye className="w-5 h-5" /></button>
                      {company.status === CompanyStatus.PENDING && (
                        <>
                          <button onClick={() => handleApprove(company.id)} disabled={actionLoading === company.id} className="text-green-600 hover:text-green-900 disabled:opacity-50" title="승인"><Check className="w-5 h-5" /></button>
                          <button onClick={() => handleReject(company.id)} disabled={actionLoading === company.id} className="text-red-600 hover:text-red-900 disabled:opacity-50" title="거절"><X className="w-5 h-5" /></button>
                        </>
                      )}
                      {company.status === CompanyStatus.APPROVED && (
                        <button onClick={() => handleDelete(company.id)} disabled={actionLoading === company.id} className="p-1.5 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-900 rounded disabled:opacity-50" title="퇴장"><Ban className="w-5 h-5" /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreateModal && <CreateCompanyModal onClose={() => setShowCreateModal(false)} onSuccess={() => { setShowCreateModal(false); loadCompanies(); }} />}
      {showDetailModal && selectedCompany && <CompanyDetailModal company={selectedCompany} onClose={() => { setShowDetailModal(false); setSelectedCompany(null); }} />}
    </div>
  );
}

// ===================================================================
// Split View: 좌측 팀원 목록 + 우측 팀 보드
// ===================================================================
function TeamSplitView({ company: initialCompany, onBack }: { company: Company; onBack: () => void }) {
  const [company, setCompany] = useState<Company>(initialCompany);
  const [teams, setTeams] = useState<Team[]>([]);
  const [allMembers, setAllMembers] = useState<MemberWithTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [memberTab, setMemberTab] = useState<'all' | 'unassigned'>('all');
  const [memberSearch, setMemberSearch] = useState('');
  const [expandedTeams, setExpandedTeams] = useState<Set<number>>(new Set());

  // 전담 장비 공급사 관련
  const [showDriverSearch, setShowDriverSearch] = useState(false);
  const [driverSearchQuery, setDriverSearchQuery] = useState('');
  const [allDrivers, setAllDrivers] = useState<Driver[]>([]);
  const [driverLoading, setDriverLoading] = useState(false);
  const [savingDriver, setSavingDriver] = useState(false);

  const loadDrivers = useCallback(async () => {
    setDriverLoading(true);
    try {
      const res = await getApprovedDrivers();
      if (res.success && res.data) setAllDrivers(res.data);
    } catch (e) { console.error(e); }
    finally { setDriverLoading(false); }
  }, []);

  const handleSetPreferredDriver = async (driverId: number | null) => {
    setSavingDriver(true);
    try {
      const res = await setPreferredDriver(company.id, driverId);
      if (res.success && res.data) {
        setCompany(res.data);
        setShowDriverSearch(false);
        setDriverSearchQuery('');
      }
    } catch (e) { console.error(e); alert('전담 장비 공급사 설정에 실패했습니다.'); }
    finally { setSavingDriver(false); }
  };

  const filteredDrivers = allDrivers.filter(d => {
    if (!driverSearchQuery.trim()) return true;
    const q = driverSearchQuery.toLowerCase();
    return d.name.toLowerCase().includes(q) || (d.phone || '').includes(q) || (d.driverGroupAddress || '').toLowerCase().includes(q);
  });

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

  // Inline team creation
  const [showInlineTeamInput, setShowInlineTeamInput] = useState(false);
  const [inlineTeamName, setInlineTeamName] = useState('');
  const [inlineTeamLoading, setInlineTeamLoading] = useState(false);

  const loadData = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [teamsRes, membersRes] = await Promise.all([
        getCompanyTeams(company.id),
        getCompanyMembers(company.id),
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
  };

  useEffect(() => { loadData(true); }, [company.id]);

  // 미배정 멤버 수
  const unassignedCount = allMembers.filter(m => !m.teamId).length;

  // 필터링
  const filteredMembers = allMembers.filter(m => {
    if (memberTab === 'unassigned' && m.teamId) return false;
    if (memberSearch.trim()) {
      const q = memberSearch.toLowerCase();
      return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || (m.phone || '').includes(q);
    }
    return true;
  });

  // --- Drag & Drop ---
  const handleDragStart = (e: DragEvent, member: MemberWithTeam) => {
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

  // Optimistic transfer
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

    // Expand target team
    setExpandedTeams(prev => new Set([...prev, toTeamId]));

    try {
      await transferMember(member.id, toTeamId);
    } catch {
      alert('팀 이동에 실패했습니다.');
      loadData(); // rollback
    }
  };

  // Quick assign
  const handleQuickAssign = async (member: MemberWithTeam, toTeamId: number) => {
    setQuickAssignMember(null);
    if (member.teamId === toTeamId) return;
    await doTransfer(member, toTeamId);
  };

  // Toggle accordion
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
      await createTeam({ name: inlineTeamName, companyId: company.id } as TeamCreateRequest & { companyId: number });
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
      await updateTeam(editingTeam.id, data);
      setShowTeamModal(false);
      setEditingTeam(null);
      await loadData();
    } catch { alert('팀 수정에 실패했습니다.'); }
  };

  const handleDeleteTeam = async (team: Team) => {
    if (!confirm(`"${team.name}" 팀을 삭제하시겠습니까? 멤버가 있으면 삭제할 수 없습니다.`)) return;
    try {
      await deleteTeam(team.id);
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
        await createTeamMember(teamId, data);
      } else {
        await createCompanyMember(company.id, data);
      }
      await loadData();
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message || '팀원 추가에 실패했습니다.';
      alert(msg);
      throw error;
    }
  };

  const handleRemoveMember = async (teamId: number, member: TeamMember) => {
    if (!confirm(`"${member.name}" 님을 팀에서 제거하시겠습니까?`)) return;
    try {
      await removeTeamMember(teamId, member.id);
      await loadData();
    } catch { alert('팀원 제거에 실패했습니다.'); }
  };

  const handleWithdrawMember = async (member: TeamMember | MemberWithTeam) => {
    if (!confirm(`"${member.name}" 님의 계정을 탈퇴 처리하시겠습니까?\n\n⚠️ 이 작업은 되돌릴 수 없습니다.\n이름, 이메일, 전화번호가 모두 삭제됩니다.`)) return;
    try {
      await withdrawMember(member.id);
      alert(`"${member.name}" 님의 계정이 탈퇴 처리되었습니다.`);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '회원 탈퇴에 실패했습니다.';
      alert(msg);
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <button onClick={onBack} className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4">
          <ArrowLeft className="w-5 h-5" /> 설치 협력사 목록
        </button>
        <div className="flex justify-center py-24"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>
      </div>
    );
  }

  return (
    <div className="p-6 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-lg"><ArrowLeft className="w-5 h-5" /></button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{company.name}</h1>
            <p className="text-sm text-gray-500">사업자번호 {company.businessNumber} / 담당자 {company.contactName}</p>
          </div>
        </div>
      </div>

      {/* 전담 장비 공급사 섹션 */}
      <div className="mb-4 bg-white rounded-xl border border-gray-200 shadow-sm p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-blue-600" />
            전담 장비 공급사
          </h3>
          {company.preferredDriverId ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setShowDriverSearch(true); loadDrivers(); }}
                className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100"
              >
                변경
              </button>
              <button
                onClick={() => { if (confirm('전담 장비 공급사를 해제하시겠습니까?')) handleSetPreferredDriver(null); }}
                disabled={savingDriver}
                className="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-50"
              >
                해제
              </button>
            </div>
          ) : (
            <button
              onClick={() => { setShowDriverSearch(true); loadDrivers(); }}
              className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100"
            >
              설정
            </button>
          )}
        </div>
        {company.preferredDriverName ? (
          <div className="mt-3 flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-medium">
              {company.preferredDriverName.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900">{company.preferredDriverName}</p>
              {company.preferredDriverPhone && (
                <p className="text-xs text-gray-500 flex items-center gap-1"><Phone className="w-3 h-3" />{company.preferredDriverPhone}</p>
              )}
              {company.preferredDriverAddress && (
                <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3" />({shortAddress(company.preferredDriverAddress)})</p>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-gray-400">설정된 전담 장비 공급사가 없습니다</p>
        )}
      </div>

      {/* 전담 장비 공급사 검색 모달 */}
      {showDriverSearch && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setShowDriverSearch(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <h2 className="text-lg font-bold">전담 장비 공급사 선택</h2>
              <button onClick={() => setShowDriverSearch(false)} className="p-1 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="px-5 py-3 border-b">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  value={driverSearchQuery}
                  onChange={e => setDriverSearchQuery(e.target.value)}
                  placeholder="장비 공급사 이름, 전화번호, 주소로 검색..."
                  className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  autoFocus
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-3">
              {driverLoading ? (
                <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-blue-600" /></div>
              ) : filteredDrivers.length === 0 ? (
                <p className="text-center py-8 text-gray-400 text-sm">검색 결과가 없습니다</p>
              ) : (
                <div className="space-y-2">
                  {filteredDrivers.map(driver => (
                    <button
                      key={driver.id}
                      onClick={() => handleSetPreferredDriver(driver.id)}
                      disabled={savingDriver}
                      className={`w-full text-left p-3 rounded-lg border transition-colors disabled:opacity-50 ${
                        company.preferredDriverId === driver.id
                          ? 'border-blue-400 bg-blue-50'
                          : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-sm font-medium flex-shrink-0">
                          {driver.name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-gray-900">{driver.name}</span>
                            {driver.phone && <span className="text-xs text-gray-500">{driver.phone}</span>}
                          </div>
                          {driver.driverGroupAddress && (
                            <p className="text-xs text-gray-400 truncate mt-0.5">{driver.driverGroupAddress}</p>
                          )}
                        </div>
                        {company.preferredDriverId === driver.id && (
                          <Check className="w-5 h-5 text-blue-600 flex-shrink-0" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Split View */}
      <div className="flex gap-5 flex-1 min-h-0">
        {/* ========== LEFT: 팀원 목록 ========== */}
        <div className="w-[380px] flex-shrink-0 bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col">
          <div className="p-4 border-b border-gray-100">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                팀원 목록
                <span className="text-sm font-normal text-gray-500">({allMembers.length}명)</span>
              </h2>
              <button
                onClick={() => { setMemberTeamId(null); setShowMemberModal(true); }}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                계정 생성
              </button>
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
                  onDragStart={handleDragStart}
                  onQuickAssign={handleQuickAssign}
                  quickAssignOpen={quickAssignMember?.id === member.id}
                  onToggleQuickAssign={(m) => setQuickAssignMember(quickAssignMember?.id === m.id ? null : m)}
                  onWithdraw={handleWithdrawMember}
                />
              ))
            )}
          </div>
        </div>

        {/* ========== RIGHT: 팀 보드 ========== */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-600" />
              팀 보드
              <span className="text-sm font-normal text-gray-500">({teams.length}개 팀)</span>
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pb-4">
            {teams.map(team => (
              <TeamAccordion
                key={team.id}
                team={team}
                expanded={expandedTeams.has(team.id)}
                onToggle={() => toggleExpand(team.id)}
                dragOver={dragOverTeamId === team.id}
                onDragOver={(e) => handleDragOver(e, team.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, team.id)}
                onEdit={() => { setEditingTeam(team); setShowTeamModal(true); }}
                onDelete={() => handleDeleteTeam(team)}
                onRemoveMember={(m) => handleRemoveMember(team.id, m)}
                onWithdrawMember={handleWithdrawMember}
              />
            ))}

            {/* Inline Team Creation */}
            {showInlineTeamInput ? (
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
    </div>
  );
}

// ===================================================================
// 좌측 멤버 아이템 (드래그 + 퀵 어사인)
// ===================================================================
function MemberItem({
  member, teams, onDragStart, onQuickAssign, quickAssignOpen, onToggleQuickAssign, onWithdraw,
}: {
  member: MemberWithTeam;
  teams: Team[];
  onDragStart: (e: DragEvent, m: MemberWithTeam) => void;
  onQuickAssign: (m: MemberWithTeam, toTeamId: number) => void;
  quickAssignOpen: boolean;
  onToggleQuickAssign: (m: MemberWithTeam) => void;
  onWithdraw: (m: MemberWithTeam) => void;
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
      draggable
      onDragStart={(e) => onDragStart(e, member)}
      className="bg-gray-50 rounded-lg border border-gray-200 p-3 cursor-grab active:cursor-grabbing hover:shadow-sm transition-shadow relative"
    >
      <div className="flex items-center gap-2">
        <GripVertical className="w-4 h-4 text-gray-300 flex-shrink-0" />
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
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className={`text-xs px-1.5 py-0.5 rounded truncate ${member.teamId ? 'text-blue-600 bg-blue-50' : 'text-orange-600 bg-orange-50'}`}>
              {member._teamName || '미배정'}
            </span>
          </div>
        </div>

        {/* Withdraw Button */}
        <button
          onClick={(e) => { e.stopPropagation(); onWithdraw(member); }}
          className="p-1.5 text-gray-300 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
          title="회원 탈퇴"
        >
          <UserX className="w-4 h-4" />
        </button>

        {/* Quick Assign Button */}
        <div className="relative" ref={popoverRef}>
          <button
            onClick={(e) => { e.stopPropagation(); onToggleQuickAssign(member); }}
            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
            title="팀 이동"
          >
            <ArrowRightLeft className="w-4 h-4" />
          </button>

          {/* Popover */}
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
  onEdit, onDelete, onRemoveMember, onWithdrawMember,
}: {
  team: Team;
  expanded: boolean;
  onToggle: () => void;
  dragOver: boolean;
  onDragOver: (e: DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent) => void;
  onEdit: () => void;
  onDelete: () => void;
  onRemoveMember: (m: TeamMember) => void;
  onWithdrawMember: (m: TeamMember) => void;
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
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
            {team.members?.length || 0}명
          </span>
          {team.description && <span className="text-xs text-gray-400 hidden sm:inline">- {team.description}</span>}
        </div>
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button onClick={onEdit} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded" title="팀 수정">
            <Pencil className="w-4 h-4" />
          </button>
          <button onClick={onDelete} className="p-1.5 bg-red-50 text-red-500 hover:text-red-700 hover:bg-red-100 rounded" title="팀 삭제">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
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
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
                        <span className="flex items-center gap-0.5"><Mail className="w-3 h-3" />{member.email}</span>
                        {member.phone && <span className="flex items-center gap-0.5"><Phone className="w-3 h-3" />{member.phone}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => onRemoveMember(member)} className="p-1.5 bg-gray-50 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded" title="팀에서 제거">
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => onWithdrawMember(member)} className="p-1.5 bg-red-50 text-red-400 hover:text-red-600 hover:bg-red-100 rounded" title="회원 탈퇴">
                      <UserX className="w-4 h-4" />
                    </button>
                  </div>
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
  const [description, setDescription] = useState(team.description || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await onSubmit({ name, description });
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h2 className="text-xl font-bold mb-4">팀 수정</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">팀 이름 *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="팀 이름" />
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
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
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
            <p className="text-sm text-gray-500 mb-4">새 팀원의 로그인 계정을 생성합니다. 팀은 나중에 배정할 수 있습니다.</p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">소속 팀</label>
                <select value={selectedTeamId} onChange={(e) => setSelectedTeamId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                  <option value="">미배정 (나중에 배정)</option>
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

function CreateCompanyModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<CreateCompanyRequest>({
    name: '', businessNumber: '', representative: '', address: '', phone: '',
    contactName: '', contactEmail: '', contactPhone: '', password: '11112222',
  });
  const [addressDetail, setAddressDetail] = useState('');
  const { openAddressSearch } = useKakaoAddress();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const fullAddress = addressDetail ? `${formData.address} ${addressDetail}` : formData.address;
      const response = await createCompany({ ...formData, address: fullAddress });
      if (response.success) { alert('설치 협력사가 등록되었습니다.'); onSuccess(); }
    } catch { alert('설치 협력사 등록에 실패했습니다.'); } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <h2 className="text-xl font-bold mb-4">설치 협력사 등록</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">회사명 *</label>
            <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">사업자번호 *</label>
            <input type="text" required placeholder="1234567890" value={formData.businessNumber}
              onChange={(e) => setFormData({ ...formData, businessNumber: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">대표자명 *</label>
            <input type="text" required value={formData.representative} onChange={(e) => setFormData({ ...formData, representative: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">주소</label>
            <div className="flex gap-2">
              <input type="text" readOnly value={formData.address} placeholder="클릭하여 주소 검색"
                onClick={() => openAddressSearch((result) => setFormData((prev) => ({ ...prev, address: result.address })))}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 cursor-pointer focus:ring-2 focus:ring-blue-500" />
              <button type="button" onClick={() => openAddressSearch((result) => setFormData((prev) => ({ ...prev, address: result.address })))}
                className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1">
                <Search size={16} /> 검색
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">상세주소</label>
            <input type="text" value={addressDetail} onChange={(e) => setAddressDetail(e.target.value)}
              placeholder="동/호수 등 상세주소 입력"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">대표자 전화번호</label>
            <input type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="대표자 연락처"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
          </div>
          <hr />
          <h3 className="font-medium text-gray-900">담당자 정보</h3>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">담당자 이름 *</label>
            <input type="text" required value={formData.contactName} onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">담당자 이메일 *</label>
            <input type="email" required value={formData.contactEmail} onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">담당자 전화번호 *</label>
            <input type="tel" required value={formData.contactPhone} onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">초기 비밀번호</label>
            <input type="text" placeholder="8자 이상" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">취소</button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {loading ? '등록 중...' : '등록'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CompanyDetailModal({ company, onClose }: { company: Company; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <h2 className="text-xl font-bold mb-4">설치 협력사 상세정보</h2>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className="text-sm text-gray-500">회사명</label><p className="font-medium">{company.name}</p></div>
            <div><label className="text-sm text-gray-500">사업자번호</label><p className="font-medium">{company.businessNumber}</p></div>
            <div><label className="text-sm text-gray-500">대표자</label><p className="font-medium">{company.representative}</p></div>
            <div><label className="text-sm text-gray-500">상태</label><p className="font-medium">{CompanyStatusLabels[company.status]}</p></div>
            <div><label className="text-sm text-gray-500">주소</label><p className="font-medium">{company.address || '-'}</p></div>
            <div><label className="text-sm text-gray-500">대표자 전화번호</label><p className="font-medium">{company.phone || '-'}</p></div>
          </div>
          <hr />
          <h3 className="font-medium text-gray-900">담당자 정보</h3>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="text-sm text-gray-500">이름</label><p className="font-medium">{company.contactName}</p></div>
            <div><label className="text-sm text-gray-500">이메일</label><p className="font-medium">{company.contactEmail}</p></div>
            <div><label className="text-sm text-gray-500">전화번호</label><p className="font-medium">{company.contactPhone}</p></div>
            <div><label className="text-sm text-gray-500">직원 수</label><p className="font-medium">{company.employeeCount}명</p></div>
          </div>
          <hr />
          <h3 className="font-medium text-gray-900">전담 장비 공급사</h3>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="text-sm text-gray-500">장비 공급사명</label><p className="font-medium">{company.preferredDriverName || '-'}</p></div>
            <div><label className="text-sm text-gray-500">주소</label><p className="font-medium">{company.preferredDriverAddress || '-'}</p></div>
          </div>
          <hr />
          <div className="grid grid-cols-2 gap-4">
            <div><label className="text-sm text-gray-500">경고 횟수</label><p className="font-medium">{company.warningCount}회</p></div>
            <div><label className="text-sm text-gray-500">가입일</label><p className="font-medium">{new Date(company.createdAt).toLocaleDateString()}</p></div>
            {company.approvedAt && <div><label className="text-sm text-gray-500">승인일</label><p className="font-medium">{new Date(company.approvedAt).toLocaleDateString()}</p></div>}
          </div>
          {company.businessLicenseImage && (
            <div><label className="text-sm text-gray-500">사업자등록증</label><img src={company.businessLicenseImage} alt="사업자등록증" className="mt-2 max-w-full h-auto rounded border" /></div>
          )}
        </div>
        <div className="mt-6"><button onClick={onClose} className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">닫기</button></div>
      </div>
    </div>
  );
}
