import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, KeyRound, LogOut, Building2, Save, ChevronRight } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { updateProfile } from '../api/auth';
import { getMyCompany, updateMyCompany } from '../api/company';
import { UserRole, Company } from '../types';

export default function AccountSettingsPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const isCompanyUser = user?.role === UserRole.COMPANY || user?.role === UserRole.STAFF;

  // 개인 정보
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(
    user?.phone && !user.phone.startsWith('tmp_') ? user.phone : ''
  );
  const [memberCode, setMemberCode] = useState(user?.memberCode || '');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  // 회사 정보
  const [company, setCompany] = useState<Company | null>(null);
  const [companyForm, setCompanyForm] = useState({
    name: '',
    representative: '',
    address: '',
    phone: '',
    contactName: '',
    contactPhone: '',
  });
  const [companyLoading, setCompanyLoading] = useState(false);
  const [companyMsg, setCompanyMsg] = useState('');

  useEffect(() => {
    if (isCompanyUser) {
      getMyCompany().then(res => {
        if (res.success && res.data) {
          setCompany(res.data);
          setCompanyForm({
            name: res.data.name || '',
            representative: res.data.representative || '',
            address: res.data.address || '',
            phone: res.data.phone || '',
            contactName: res.data.contactName || '',
            contactPhone: res.data.contactPhone || '',
          });
        }
      }).catch(() => {});
    }
  }, [isCompanyUser]);

  const handleProfileSave = async () => {
    setProfileLoading(true);
    setProfileMsg('');
    try {
      const res = await updateProfile(name, phone, memberCode);
      if (res.success) {
        setProfileMsg('저장되었습니다.');
        // authStore의 user 정보 갱신
        useAuthStore.setState(state => ({
          user: state.user ? { ...state.user, name, phone: phone.replaceAll('-', ''), memberCode: memberCode || undefined } : null,
        }));
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '저장에 실패했습니다.';
      setProfileMsg(msg);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleCompanySave = async () => {
    setCompanyLoading(true);
    setCompanyMsg('');
    try {
      const res = await updateMyCompany(companyForm);
      if (res.success) {
        setCompanyMsg('저장되었습니다.');
        if (res.data) setCompany(res.data);
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '저장에 실패했습니다.';
      setCompanyMsg(msg);
    } finally {
      setCompanyLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const inputClass = 'w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm';
  const labelClass = 'block text-sm font-medium text-gray-700 mb-1';

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <h1 className="text-xl font-bold text-gray-900">설정</h1>

      {/* 개인 정보 */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
        <div className="flex items-center gap-2 mb-4">
          <User className="w-5 h-5 text-blue-600" />
          <h2 className="text-base font-semibold text-gray-900">내 정보</h2>
        </div>

        <div className="space-y-3">
          <div>
            <label className={labelClass}>이메일</label>
            <input type="email" value={user?.email || ''} disabled
              className={`${inputClass} bg-gray-50 text-gray-500`} />
          </div>
          <div>
            <label className={labelClass}>이름</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)}
              className={inputClass} placeholder="이름" />
          </div>
          <div>
            <label className={labelClass}>전화번호</label>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value)}
              className={inputClass} placeholder="전화번호" />
          </div>
          {isCompanyUser && (
            <div>
              <label className={labelClass}>팀원 코드</label>
              <input type="text" value={memberCode} onChange={e => setMemberCode(e.target.value)}
                className={inputClass} placeholder="팀원 코드 (예: M001)" />
              <p className="text-xs text-gray-400 mt-1">팀 관리 및 검색에 사용되는 코드입니다.</p>
            </div>
          )}
        </div>

        {profileMsg && (
          <p className={`text-sm mt-3 p-2 rounded ${profileMsg === '저장되었습니다.' ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'}`}>
            {profileMsg}
          </p>
        )}

        <button onClick={handleProfileSave} disabled={profileLoading}
          className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm font-medium">
          <Save className="w-4 h-4" />
          {profileLoading ? '저장 중...' : '내 정보 저장'}
        </button>
      </div>

      {/* 회사 정보 (설치 협력사만) */}
      {isCompanyUser && company && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-semibold text-gray-900">회사 정보</h2>
          </div>

          <div className="space-y-3">
            <div>
              <label className={labelClass}>회사명</label>
              <input type="text" value={companyForm.name}
                onChange={e => setCompanyForm(p => ({ ...p, name: e.target.value }))}
                className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>대표자</label>
              <input type="text" value={companyForm.representative}
                onChange={e => setCompanyForm(p => ({ ...p, representative: e.target.value }))}
                className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>회사 주소</label>
              <input type="text" value={companyForm.address}
                onChange={e => setCompanyForm(p => ({ ...p, address: e.target.value }))}
                className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>회사 전화번호</label>
              <input type="tel" value={companyForm.phone}
                onChange={e => setCompanyForm(p => ({ ...p, phone: e.target.value }))}
                className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>담당자명</label>
              <input type="text" value={companyForm.contactName}
                onChange={e => setCompanyForm(p => ({ ...p, contactName: e.target.value }))}
                className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>담당자 전화번호</label>
              <input type="tel" value={companyForm.contactPhone}
                onChange={e => setCompanyForm(p => ({ ...p, contactPhone: e.target.value }))}
                className={inputClass} />
            </div>
          </div>

          {companyMsg && (
            <p className={`text-sm mt-3 p-2 rounded ${companyMsg === '저장되었습니다.' ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'}`}>
              {companyMsg}
            </p>
          )}

          <button onClick={handleCompanySave} disabled={companyLoading}
            className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm font-medium">
            <Save className="w-4 h-4" />
            {companyLoading ? '저장 중...' : '회사 정보 저장'}
          </button>
        </div>
      )}

      {/* 비밀번호 변경 */}
      <button onClick={() => navigate('/password-change')}
        className="w-full bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
        <div className="flex items-center gap-3">
          <KeyRound className="w-5 h-5 text-gray-600" />
          <span className="text-sm font-medium text-gray-900">비밀번호 변경</span>
        </div>
        <ChevronRight className="w-5 h-5 text-gray-400" />
      </button>

      {/* 로그아웃 */}
      <button onClick={handleLogout}
        className="w-full bg-white rounded-xl shadow-sm border border-red-200 p-4 flex items-center justify-center gap-2 text-red-600 hover:bg-red-50 transition-colors">
        <LogOut className="w-5 h-5" />
        <span className="text-sm font-medium">로그아웃</span>
      </button>
    </div>
  );
}
