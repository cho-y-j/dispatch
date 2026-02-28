import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Loader2, ChevronRight, Eye, EyeOff, Truck, Box } from 'lucide-react';
import { register } from '../api/auth';
import { useAuthStore } from '../store/authStore';

type AccountType = 'SKY' | 'RENTAL';

export default function DriverRegistrationPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [accountType, setAccountType] = useState<AccountType | null>(null);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    phone: '',
  });
  const [confirmPassword, setConfirmPassword] = useState('');

  // 약관 동의
  const [termsConsent, setTermsConsent] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [locationConsent, setLocationConsent] = useState(false);
  const [thirdPartyConsent, setThirdPartyConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const allConsent = termsConsent && privacyConsent && locationConsent && thirdPartyConsent && marketingConsent;
  const requiredConsent = termsConsent && privacyConsent && locationConsent && thirdPartyConsent;

  const toggleAllConsent = () => {
    const newVal = !allConsent;
    setTermsConsent(newVal);
    setPrivacyConsent(newVal);
    setLocationConsent(newVal);
    setThirdPartyConsent(newVal);
    setMarketingConsent(newVal);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError('');
  };

  const validate = () => {
    if (!accountType) {
      setError('계정 유형을 선택해주세요.');
      return false;
    }
    if (!formData.email) {
      setError('이메일을 입력해주세요.');
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setError('올바른 이메일 형식이 아닙니다.');
      return false;
    }
    if (!formData.password) {
      setError('비밀번호를 입력해주세요.');
      return false;
    }
    if (formData.password !== confirmPassword) {
      setError('비밀번호가 일치하지 않습니다.');
      return false;
    }
    if (!formData.name) {
      setError('이름을 입력해주세요.');
      return false;
    }
    if (!formData.phone) {
      setError('전화번호를 입력해주세요.');
      return false;
    }
    if (!requiredConsent) {
      setError('필수 약관에 모두 동의해주세요.');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setError('');

    try {
      const response = await register({
        ...formData,
        role: 'DRIVER',
        accountType: accountType!,
        termsConsent,
        privacyConsent,
        locationConsent,
        thirdPartyConsent,
        marketingConsent,
      });
      if (response.success) {
        // 자동 로그인
        const loginSuccess = await useAuthStore.getState().login(formData.email, formData.password);
        if (loginSuccess) {
          navigate('/driver/dispatches');
        } else {
          navigate('/login');
        }
      } else {
        setError(response.message || '회원가입에 실패했습니다.');
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      setError(error.response?.data?.message || '회원가입 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 py-8">
      <div className="max-w-md w-full mx-4">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <User className="w-8 h-8 text-blue-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">장비 공급사 회원가입</h1>
            <p className="text-gray-500 mt-2">배차 시스템 서비스를 이용하세요</p>
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 계정 유형 선택 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                계정 유형 <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => { setAccountType('SKY'); setError(''); }}
                  className={`p-4 rounded-lg border-2 text-center transition-all ${
                    accountType === 'SKY'
                      ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <Truck size={28} className={`mx-auto mb-2 ${accountType === 'SKY' ? 'text-blue-600' : 'text-gray-400'}`} />
                  <p className={`text-sm font-semibold ${accountType === 'SKY' ? 'text-blue-700' : 'text-gray-700'}`}>고소작업차</p>
                  <p className="text-xs text-gray-400 mt-1">스카이</p>
                </button>
                <button
                  type="button"
                  onClick={() => { setAccountType('RENTAL'); setError(''); }}
                  className={`p-4 rounded-lg border-2 text-center transition-all ${
                    accountType === 'RENTAL'
                      ? 'border-green-500 bg-green-50 ring-2 ring-green-200'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <Box size={28} className={`mx-auto mb-2 ${accountType === 'RENTAL' ? 'text-green-600' : 'text-gray-400'}`} />
                  <p className={`text-sm font-semibold ${accountType === 'RENTAL' ? 'text-green-700' : 'text-gray-700'}`}>고소작업대</p>
                  <p className="text-xs text-gray-400 mt-1">렌탈</p>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                이메일 <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                placeholder="example@email.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                비밀번호 <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  placeholder="비밀번호 입력"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                비밀번호 확인 <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                  className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  placeholder="비밀번호 재입력"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                이름 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                placeholder="홍길동"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                전화번호 <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                inputMode="numeric"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                placeholder="010-1234-5678"
              />
            </div>

            {/* 약관 동의 */}
            <div className="border border-gray-200 rounded-lg mt-2">
              <label className="flex items-center gap-3 px-4 py-3 cursor-pointer border-b border-gray-200 bg-gray-50 rounded-t-lg">
                <input
                  type="checkbox"
                  checked={allConsent}
                  onChange={toggleAllConsent}
                  className="w-5 h-5 text-blue-600 rounded"
                />
                <span className="font-semibold text-gray-900 text-sm">전체 동의</span>
              </label>
              <div className="flex items-center px-4 py-2.5">
                <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={termsConsent}
                    onChange={(e) => setTermsConsent(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded shrink-0"
                  />
                  <span className="text-sm text-gray-700">[필수] 서비스 이용약관 동의</span>
                </label>
                <a href="/terms.html" target="_blank" rel="noopener noreferrer"
                  className="text-xs text-gray-400 hover:text-blue-600 flex items-center gap-0.5 shrink-0 ml-2">
                  보기<ChevronRight size={12} />
                </a>
              </div>
              <div className="flex items-center px-4 py-2.5">
                <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={privacyConsent}
                    onChange={(e) => setPrivacyConsent(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded shrink-0"
                  />
                  <span className="text-sm text-gray-700">[필수] 개인정보 수집 및 이용 동의</span>
                </label>
                <a href="/privacy-policy.html" target="_blank" rel="noopener noreferrer"
                  className="text-xs text-gray-400 hover:text-blue-600 flex items-center gap-0.5 shrink-0 ml-2">
                  보기<ChevronRight size={12} />
                </a>
              </div>
              <div className="flex items-center px-4 py-2.5">
                <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={locationConsent}
                    onChange={(e) => setLocationConsent(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded shrink-0"
                  />
                  <span className="text-sm text-gray-700">[필수] 위치기반서비스 이용약관 동의</span>
                </label>
                <a href="/location-terms.html" target="_blank" rel="noopener noreferrer"
                  className="text-xs text-gray-400 hover:text-blue-600 flex items-center gap-0.5 shrink-0 ml-2">
                  보기<ChevronRight size={12} />
                </a>
              </div>
              <div className="flex items-center px-4 py-2.5">
                <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={thirdPartyConsent}
                    onChange={(e) => setThirdPartyConsent(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded shrink-0"
                  />
                  <span className="text-sm text-gray-700">[필수] 개인정보 제3자 제공 동의</span>
                </label>
                <a href="/privacy-policy.html" target="_blank" rel="noopener noreferrer"
                  className="text-xs text-gray-400 hover:text-blue-600 flex items-center gap-0.5 shrink-0 ml-2">
                  보기<ChevronRight size={12} />
                </a>
              </div>
              <div className="flex items-center px-4 py-2.5">
                <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(e) => setMarketingConsent(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded shrink-0"
                  />
                  <span className="text-sm text-gray-500">[선택] 마케팅 정보 수신 동의</span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  가입 중...
                </>
              ) : (
                '회원가입'
              )}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            이미 계정이 있으신가요?{' '}
            <Link to="/login" className="text-blue-600 font-medium hover:underline">
              로그인
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
