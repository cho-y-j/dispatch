import { useState, useEffect, useCallback } from 'react';
import { User, Phone, Mail, Building2, Shield, Star, ToggleLeft, ToggleRight, Save, AlertTriangle } from 'lucide-react';
import { getDriverProfile, updateDriverProfile, setDriverActive, getDriverRatingSummary, getDriverRatings } from '../../api/driver';
import { useAuthStore } from '../../store/authStore';

const GRADE_LABELS: Record<string, { label: string; color: string }> = {
  GRADE_1: { label: '1등급 (최우선)', color: 'text-yellow-600 bg-yellow-50' },
  GRADE_2: { label: '2등급', color: 'text-blue-600 bg-blue-50' },
  GRADE_3: { label: '3등급 (기본)', color: 'text-gray-600 bg-gray-50' },
};

const VERIFICATION_LABELS: Record<string, { label: string; color: string }> = {
  VERIFIED: { label: '인증 완료', color: 'text-green-600 bg-green-50' },
  PENDING: { label: '대기 중', color: 'text-yellow-600 bg-yellow-50' },
  VERIFYING: { label: '검증 중', color: 'text-blue-600 bg-blue-50' },
  FAILED: { label: '검증 실패', color: 'text-red-600 bg-red-50' },
  REJECTED: { label: '거절됨', color: 'text-red-600 bg-red-50' },
};

interface DriverProfile {
  id: number;
  name: string;
  email: string;
  phone: string;
  businessRegistrationNumber?: string;
  businessName?: string;
  driverLicenseNumber?: string;
  verificationStatus: string;
  isActive: boolean;
  grade?: string;
  averageRating?: number;
  totalRatings?: number;
  totalCompletedDispatches?: number;
  warningCount?: number;
  equipments?: Array<{
    id: number;
    type: string;
    model?: string;
    tonnage?: string;
    maxHeight?: number;
    vehicleNumber?: string;
  }>;
  driverGroupName?: string;
  orgRole?: string;
}

interface RatingSummary {
  averageRating: number;
  totalRatings: number;
  distribution?: Record<string, number>;
}

interface Rating {
  id: number;
  rating: number;
  comment?: string;
  raterName?: string;
  createdAt: string;
}

const EQUIPMENT_LABELS: Record<string, string> = {
  AERIAL_PLATFORM: '고소작업대', HIGH_LIFT_TRUCK: '고소작업차', SCISSOR_LIFT: '시저리프트',
  BOOM_LIFT: '붐리프트', LADDER_TRUCK: '사다리차', CRANE: '크레인', FORKLIFT: '지게차', OTHER: '기타',
};

export default function DriverProfilePage() {
  const { user } = useAuthStore();
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [ratingSummary, setRatingSummary] = useState<RatingSummary | null>(null);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editData, setEditData] = useState({
    businessRegistrationNumber: '',
    businessName: '',
    driverLicenseNumber: '',
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [profileRes, ratingRes, ratingsRes] = await Promise.all([
        getDriverProfile(),
        getDriverRatingSummary().catch(() => ({ success: false })),
        getDriverRatings().catch(() => ({ success: false, data: [] })),
      ]);
      if (profileRes.success && profileRes.data) {
        setProfile(profileRes.data);
        setEditData({
          businessRegistrationNumber: profileRes.data.businessRegistrationNumber || '',
          businessName: profileRes.data.businessName || '',
          driverLicenseNumber: profileRes.data.driverLicenseNumber || '',
        });
      }
      if (ratingRes.success && ratingRes.data) setRatingSummary(ratingRes.data);
      if (ratingsRes.success && ratingsRes.data) setRatings(ratingsRes.data);
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await updateDriverProfile(editData);
      if (res.success) {
        alert('프로필이 저장되었습니다.');
        setEditMode(false);
        fetchData();
      } else {
        alert(res.message || '저장에 실패했습니다.');
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!profile) return;
    const next = !profile.isActive;
    if (!confirm(next ? '활동 상태로 변경하시겠습니까?' : '비활동 상태로 변경하시겠습니까?')) return;
    setToggling(true);
    try {
      const res = await setDriverActive(next);
      if (res.success) {
        setProfile({ ...profile, isActive: next });
      } else {
        alert(res.message || '상태 변경에 실패했습니다.');
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || '상태 변경에 실패했습니다.');
    } finally {
      setToggling(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p>프로필 정보를 불러올 수 없습니다.</p>
      </div>
    );
  }

  const gradeInfo = GRADE_LABELS[profile.grade || 'GRADE_3'] || GRADE_LABELS.GRADE_3;
  const verInfo = VERIFICATION_LABELS[profile.verificationStatus] || { label: profile.verificationStatus, color: 'text-gray-600 bg-gray-50' };

  return (
    <div>
      <h1 className="text-xl font-bold text-gray-900 mb-4">프로필</h1>

      {/* Profile Header Card */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-5 mb-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center">
            <User size={28} className="text-blue-600" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-lg font-bold text-gray-900">{profile.name}</h2>
              <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${gradeInfo.color}`}>{gradeInfo.label}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <span className="flex items-center gap-1"><Mail size={14} />{profile.email}</span>
              <span className="flex items-center gap-1"><Phone size={14} />{profile.phone}</span>
            </div>
          </div>
        </div>

        {/* Status badges */}
        <div className="flex items-center gap-3 mt-4 pt-4 border-t border-gray-100">
          <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${verInfo.color}`}>
            <Shield size={12} className="inline mr-1" />{verInfo.label}
          </span>
          <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${profile.isActive ? 'text-green-600 bg-green-50' : 'text-gray-500 bg-gray-100'}`}>
            {profile.isActive ? '활동 중' : '비활동'}
          </span>
          {(profile.warningCount ?? 0) > 0 && (
            <span className="px-2.5 py-1 text-xs font-medium rounded-full text-red-600 bg-red-50">
              <AlertTriangle size={12} className="inline mr-1" />경고 {profile.warningCount}회
            </span>
          )}
        </div>
      </div>

      {/* Active Toggle */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-900">활동 상태</p>
            <p className="text-xs text-gray-500 mt-0.5">비활동 시 새 배차 알림을 받지 않습니다</p>
          </div>
          <button
            onClick={handleToggleActive}
            disabled={toggling}
            className="flex items-center gap-2"
          >
            {profile.isActive ? (
              <ToggleRight size={36} className="text-blue-600" />
            ) : (
              <ToggleLeft size={36} className="text-gray-400" />
            )}
          </button>
        </div>
      </div>

      {/* Rating Summary */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">평점</h3>
        <div className="flex items-center gap-4">
          <div className="text-center">
            <div className="flex items-center gap-1">
              <Star size={20} className="text-yellow-400 fill-yellow-400" />
              <span className="text-2xl font-bold text-gray-900">
                {(ratingSummary?.averageRating ?? profile.averageRating ?? 0).toFixed(1)}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">{ratingSummary?.totalRatings ?? profile.totalRatings ?? 0}건의 평가</p>
          </div>
          <div className="flex-1 space-y-1">
            {[5, 4, 3, 2, 1].map(star => {
              const count = ratingSummary?.distribution?.[String(star)] || 0;
              const total = ratingSummary?.totalRatings || profile.totalRatings || 1;
              const pct = Math.round((count / total) * 100) || 0;
              return (
                <div key={star} className="flex items-center gap-2 text-xs">
                  <span className="w-4 text-gray-500">{star}</span>
                  <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-yellow-400 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-6 text-right text-gray-400">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Ratings */}
      {ratings.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">최근 평가</h3>
          <div className="space-y-3">
            {ratings.slice(0, 5).map(r => (
              <div key={r.id} className="flex items-start gap-3 pb-3 border-b border-gray-50 last:border-0 last:pb-0">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={12} className={i < r.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'} />
                  ))}
                </div>
                <div className="flex-1 min-w-0">
                  {r.comment && <p className="text-sm text-gray-700">{r.comment}</p>}
                  <p className="text-xs text-gray-400 mt-0.5">{r.raterName} - {formatDate(r.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Equipment Info */}
      {profile.equipments && profile.equipments.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">보유 장비</h3>
          <div className="space-y-2">
            {profile.equipments.map(eq => (
              <div key={eq.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-900">{EQUIPMENT_LABELS[eq.type] || eq.type}</p>
                  <p className="text-xs text-gray-500">
                    {[eq.model, eq.tonnage && `${eq.tonnage}톤`, eq.maxHeight && `${eq.maxHeight}m`, eq.vehicleNumber].filter(Boolean).join(' | ')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Group Info */}
      {profile.driverGroupName && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">소속 그룹</h3>
          <div className="flex items-center gap-3">
            <Building2 size={20} className="text-gray-400" />
            <div>
              <p className="text-sm font-medium text-gray-900">{profile.driverGroupName}</p>
              <p className="text-xs text-gray-500">{profile.orgRole === 'MASTER' ? '마스터' : '소속 기사'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Business Info - Editable */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-700">사업자 정보</h3>
          {!editMode ? (
            <button onClick={() => setEditMode(true)} className="text-xs text-blue-600 hover:underline">수정</button>
          ) : (
            <button onClick={() => setEditMode(false)} className="text-xs text-gray-500 hover:underline">취소</button>
          )}
        </div>

        {editMode ? (
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">사업자명</label>
              <input type="text" value={editData.businessName}
                onChange={(e) => setEditData({ ...editData, businessName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">사업자등록번호</label>
              <input type="text" value={editData.businessRegistrationNumber}
                onChange={(e) => setEditData({ ...editData, businessRegistrationNumber: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">운전면허번호</label>
              <input type="text" value={editData.driverLicenseNumber}
                onChange={(e) => setEditData({ ...editData, driverLicenseNumber: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            <button onClick={handleSave} disabled={saving}
              className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-1.5">
              <Save size={14} />
              {saving ? '저장 중...' : '저장'}
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between py-1.5">
              <span className="text-xs text-gray-500">사업자명</span>
              <span className="text-sm text-gray-900">{profile.businessName || '-'}</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-xs text-gray-500">사업자등록번호</span>
              <span className="text-sm text-gray-900">{profile.businessRegistrationNumber || '-'}</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-xs text-gray-500">운전면허번호</span>
              <span className="text-sm text-gray-900">{profile.driverLicenseNumber || '-'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-blue-600">{profile.totalCompletedDispatches ?? 0}</p>
          <p className="text-xs text-gray-500 mt-0.5">완료 배차</p>
        </div>
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-yellow-500">{(profile.averageRating ?? 0).toFixed(1)}</p>
          <p className="text-xs text-gray-500 mt-0.5">평균 평점</p>
        </div>
      </div>
    </div>
  );
}
