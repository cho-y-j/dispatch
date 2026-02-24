import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Building2,
  Truck,
  CheckCircle,
  XCircle,
  TrendingUp,
  Users,
  AlertTriangle,
  Phone,
  Mail,
  MapPin,
  Calendar,
  DollarSign,
  X,
} from 'lucide-react';
import { getCompany, getCompanyStatisticsById } from '../api/admin';
import { Company, CompanyStatistics, CompanyStatus, CompanyStatusLabels } from '../types';

export default function CompanyStatisticsDetailPage() {
  const { companyId } = useParams<{ companyId: string }>();
  const [company, setCompany] = useState<Company | null>(null);
  const [stats, setStats] = useState<CompanyStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (companyId) {
      loadData(parseInt(companyId));
    }
  }, [companyId]);

  const loadData = async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      const [companyRes, statsRes] = await Promise.all([
        getCompany(id),
        getCompanyStatisticsById(id),
      ]);

      if (companyRes.success && companyRes.data) {
        setCompany(companyRes.data);
      }
      if (statsRes.success && statsRes.data) {
        setStats(statsRes.data);
      }
    } catch (err) {
      console.error('Failed to load company data:', err);
      setError('설치 협력사 정보를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    window.close();
  };

  const getStatusColor = (status: CompanyStatus) => {
    switch (status) {
      case CompanyStatus.APPROVED:
        return 'bg-green-100 text-green-800';
      case CompanyStatus.PENDING:
        return 'bg-yellow-100 text-yellow-800';
      case CompanyStatus.SUSPENDED:
        return 'bg-orange-100 text-orange-800';
      case CompanyStatus.BANNED:
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const completionRate =
    stats && stats.totalDispatches > 0
      ? Math.round((stats.completedDispatches / stats.totalDispatches) * 100)
      : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-500 mb-4">{error || '설치 협력사를 찾을 수 없습니다.'}</p>
          <button
            onClick={handleClose}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
          >
            닫기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <Building2 className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">{company.name}</h1>
                <p className="text-sm text-gray-500">{company.businessNumber}</p>
              </div>
              <span
                className={`ml-2 px-3 py-1 text-xs font-semibold rounded-full ${getStatusColor(
                  company.status
                )}`}
              >
                {CompanyStatusLabels[company.status]}
              </span>
            </div>
            <button
              onClick={handleClose}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-6 space-y-6">
        {/* Statistics Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard
              icon={<Truck className="w-5 h-5 text-blue-600" />}
              title="총 배차"
              value={`${stats.totalDispatches}건`}
              bgColor="bg-blue-50"
            />
            <StatCard
              icon={<CheckCircle className="w-5 h-5 text-green-600" />}
              title="완료"
              value={`${stats.completedDispatches}건`}
              bgColor="bg-green-50"
            />
            <StatCard
              icon={<XCircle className="w-5 h-5 text-red-600" />}
              title="취소"
              value={`${stats.cancelledDispatches}건`}
              bgColor="bg-red-50"
            />
            <StatCard
              icon={<TrendingUp className="w-5 h-5 text-purple-600" />}
              title="완료율"
              value={`${completionRate}%`}
              bgColor="bg-purple-50"
            />
          </div>
        )}

        {/* Financial Summary */}
        {stats && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-green-600" />
              이용 금액 통계
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500 mb-1">총 이용 금액</p>
                <p className="text-2xl font-bold text-gray-900">
                  {stats.totalAmount.toLocaleString()}원
                </p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500 mb-1">평균 배차 금액</p>
                <p className="text-2xl font-bold text-blue-600">
                  {stats.totalDispatches > 0
                    ? Math.round(stats.totalAmount / stats.totalDispatches).toLocaleString()
                    : 0}
                  원
                </p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500 mb-1">완료 건당 금액</p>
                <p className="text-2xl font-bold text-green-600">
                  {stats.completedDispatches > 0
                    ? Math.round(stats.totalAmount / stats.completedDispatches).toLocaleString()
                    : 0}
                  원
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Completion Rate Bar */}
        {stats && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">배차 완료율</h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">완료율</span>
                <span className="font-semibold">{completionRate}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-4">
                <div
                  className={`h-4 rounded-full transition-all ${
                    completionRate >= 80
                      ? 'bg-green-500'
                      : completionRate >= 50
                      ? 'bg-yellow-500'
                      : 'bg-red-500'
                  }`}
                  style={{ width: `${completionRate}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-gray-500">
                <span>
                  완료: {stats.completedDispatches}건 ({completionRate}%)
                </span>
                <span>
                  취소: {stats.cancelledDispatches}건 (
                  {stats.totalDispatches > 0
                    ? Math.round((stats.cancelledDispatches / stats.totalDispatches) * 100)
                    : 0}
                  %)
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Company Info */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-600" />
            회사 정보
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <InfoRow icon={<Building2 />} label="회사명" value={company.name} />
            <InfoRow icon={<Building2 />} label="사업자번호" value={company.businessNumber} />
            <InfoRow icon={<Building2 />} label="대표자" value={company.representative} />
            <InfoRow
              icon={<MapPin />}
              label="주소"
              value={company.address || '-'}
            />
            <InfoRow
              icon={<Phone />}
              label="회사 전화"
              value={company.phone || '-'}
            />
            <InfoRow
              icon={<Users />}
              label="직원 수"
              value={`${company.employeeCount}명`}
            />
          </div>
        </div>

        {/* Contact Info */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Users className="w-5 h-5 text-purple-600" />
            담당자 정보
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <InfoRow icon={<Users />} label="담당자명" value={company.contactName} />
            <InfoRow icon={<Mail />} label="이메일" value={company.contactEmail} />
            <InfoRow icon={<Phone />} label="연락처" value={company.contactPhone} />
          </div>
        </div>

        {/* Warning & Dates */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-gray-600" />
            기타 정보
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg">
                <AlertTriangle className="w-4 h-4 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">경고 횟수</p>
                <p className={`font-semibold ${company.warningCount > 0 ? 'text-orange-600' : 'text-gray-900'}`}>
                  {company.warningCount}회
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-lg">
                <Calendar className="w-4 h-4 text-gray-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">가입일</p>
                <p className="font-semibold">{new Date(company.createdAt).toLocaleDateString()}</p>
              </div>
            </div>
            {company.approvedAt && (
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">승인일</p>
                  <p className="font-semibold">{new Date(company.approvedAt).toLocaleDateString()}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Business License Image */}
        {company.businessLicenseImage && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">사업자등록증</h2>
            <img
              src={company.businessLicenseImage}
              alt="사업자등록증"
              className="max-w-full h-auto rounded-lg border"
            />
          </div>
        )}
      </div>
    </div>
  );
}

interface StatCardProps {
  icon: React.ReactNode;
  title: string;
  value: string;
  bgColor: string;
}

function StatCard({ icon, title, value, bgColor }: StatCardProps) {
  return (
    <div className={`${bgColor} rounded-xl p-4`}>
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <span className="text-sm text-gray-600">{title}</span>
      </div>
      <p className="text-xl font-bold text-gray-900">{value}</p>
    </div>
  );
}

interface InfoRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function InfoRow({ icon, label, value }: InfoRowProps) {
  return (
    <div className="flex items-center gap-3">
      <div className="p-2 bg-gray-100 rounded-lg text-gray-500">{icon}</div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="font-medium text-gray-900">{value}</p>
      </div>
    </div>
  );
}
