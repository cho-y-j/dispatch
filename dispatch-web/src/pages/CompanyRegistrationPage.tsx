import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Loader2, CheckCircle, ArrowLeft, Search, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { registerCompany, CompanyRegisterRequest } from '../api/company';
import { useKakaoAddress } from '../hooks/useKakaoAddress';

export default function CompanyRegistrationPage() {
  const navigate = useNavigate();
  const isDriverDomain = window.location.hostname.startsWith('sky');
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState<CompanyRegisterRequest>({
    name: '',
    businessNumber: '',
    representative: '',
    address: '',
    phone: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    password: '',
  });
  const [addressDetail, setAddressDetail] = useState('');
  // 회사 전화번호 3칸
  const [phoneArea, setPhoneArea] = useState('');
  const [phoneMid, setPhoneMid] = useState('');
  const [phoneLast, setPhoneLast] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { openAddressSearch } = useKakaoAddress();

  // 약관 동의
  const [termsConsent, setTermsConsent] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [thirdPartyConsent, setThirdPartyConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const allConsent = termsConsent && privacyConsent && thirdPartyConsent && marketingConsent;
  const requiredConsent = termsConsent && privacyConsent && thirdPartyConsent;

  const toggleAllConsent = () => {
    const newVal = !allConsent;
    setTermsConsent(newVal);
    setPrivacyConsent(newVal);
    setThirdPartyConsent(newVal);
    setMarketingConsent(newVal);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError('');
  };

  const formatBusinessNumber = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    return numbers.slice(0, 10);
  };

  const handleBusinessNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatBusinessNumber(e.target.value);
    setFormData((prev) => ({ ...prev, businessNumber: formatted }));
    setError('');
  };

  const formatContactPhone = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 3) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  };

  const handleContactPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatContactPhone(e.target.value);
    setFormData((prev) => ({ ...prev, contactPhone: formatted }));
    setError('');
  };

  const validateStep1 = () => {
    if (!formData.name) {
      setError('회사명을 입력해주세요.');
      return false;
    }
    if (formData.businessNumber && formData.businessNumber.length !== 10) {
      setError('사업자번호는 10자리로 입력해주세요.');
      return false;
    }
    if (!formData.representative) {
      setError('대표자명을 입력해주세요.');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (!formData.contactName) {
      setError('담당자 이름을 입력해주세요.');
      return false;
    }
    if (!formData.contactEmail) {
      setError('담당자 이메일을 입력해주세요.');
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.contactEmail)) {
      setError('올바른 이메일 형식이 아닙니다.');
      return false;
    }
    if (!formData.contactPhone) {
      setError('담당자 전화번호를 입력해주세요.');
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
    if (!requiredConsent) {
      setError('필수 약관에 모두 동의해주세요.');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
      setError('');
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
      setError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep2()) return;

    setLoading(true);
    setError('');

    try {
      const companyPhone = phoneArea ? `${phoneArea}-${phoneMid}-${phoneLast}` : '';
      const fullAddress = addressDetail ? `${formData.address} ${addressDetail}` : formData.address;
      // 서브도메인 추출 (예: "sk.on1.kr" → "sk", "sky.on1.kr" → "sky")
      const hostname = window.location.hostname;
      const parts = hostname.split('.');
      const subdomain = parts.length >= 3 ? parts[0] : undefined;

      const response = await registerCompany({
        ...formData,
        address: fullAddress,
        businessNumber: formData.businessNumber || undefined as unknown as string,
        phone: companyPhone || undefined as unknown as string,
        contactPhone: formData.contactPhone.replace(/-/g, '') ? formData.contactPhone : '',
        domain: subdomain,
        termsConsent,
        privacyConsent,
        thirdPartyConsent,
        marketingConsent,
      });
      if (response.success) {
        setSuccess(true);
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

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="max-w-md w-full mx-4">
          <div className="bg-white rounded-lg shadow-lg p-8 text-center">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-gray-900 mb-2">가입 신청 완료</h1>
            <p className="text-gray-600 mb-6">
              관리자 승인 후 로그인이 가능합니다.<br />
              승인 완료 시 이메일로 안내드리겠습니다.
            </p>
            <button
              onClick={() => navigate('/login')}
              className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              로그인 페이지로 이동
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 py-8">
      <div className="max-w-md w-full mx-4">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-8 h-8 text-blue-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">설치 협력사 회원가입</h1>
            <p className="text-gray-500 mt-2">배차 시스템 설치 협력 서비스를 이용하세요</p>
          </div>

          {/* Progress Steps - 2 steps */}
          <div className="flex items-center justify-center mb-8">
            {[1, 2].map((s) => (
              <div key={s} className="flex items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    step >= s
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 text-gray-500'
                  }`}
                >
                  {s}
                </div>
                {s < 2 && (
                  <div
                    className={`w-12 h-1 ${
                      step > s ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* Step 1: Company Information */}
            {step === 1 && (
              <div className="space-y-4">
                <h2 className="font-semibold text-gray-900 mb-4">회사 정보</h2>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    회사명 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="(주)회사명"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    사업자번호
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    name="businessNumber"
                    value={formData.businessNumber}
                    onChange={handleBusinessNumberChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="1234567890 (10자리)"
                    maxLength={10}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    대표자명 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="representative"
                    value={formData.representative}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="홍길동"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    회사 주소
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      name="address"
                      value={formData.address}
                      readOnly
                      onClick={() =>
                        openAddressSearch((result) => {
                          setFormData((prev) => ({ ...prev, address: result.address }));
                        })
                      }
                      className="flex-1 px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 cursor-pointer outline-none"
                      placeholder="클릭하여 주소 검색"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        openAddressSearch((result) => {
                          setFormData((prev) => ({ ...prev, address: result.address }));
                        })
                      }
                      className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1 shrink-0"
                    >
                      <Search size={16} />
                      검색
                    </button>
                  </div>
                  <input
                    type="text"
                    value={addressDetail}
                    onChange={(e) => setAddressDetail(e.target.value)}
                    className="w-full mt-2 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="상세주소 입력 (동/호수 등)"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    회사 전화번호
                  </label>
                  <div className="flex items-center gap-1.5 overflow-hidden">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={phoneArea}
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, '').slice(0, 4);
                        setPhoneArea(v);
                        if ((v === '02') || (v.length === 3 && v !== '02')) {
                          (document.getElementById('phone-mid') as HTMLInputElement)?.focus();
                        }
                      }}
                      className="w-[72px] shrink-0 px-2 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-center"
                      placeholder="02"
                      maxLength={4}
                    />
                    <span className="text-gray-400 shrink-0">-</span>
                    <input
                      id="phone-mid"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={phoneMid}
                      onChange={(e) => {
                        const isSeoul = phoneArea === '02';
                        const maxMid = isSeoul ? 4 : 3;
                        const v = e.target.value.replace(/\D/g, '').slice(0, maxMid);
                        setPhoneMid(v);
                        if (v.length >= maxMid) {
                          (document.getElementById('phone-last') as HTMLInputElement)?.focus();
                        }
                      }}
                      className="flex-1 min-w-0 px-2 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-center"
                      placeholder={phoneArea === '02' ? '1234' : '123'}
                      maxLength={phoneArea === '02' ? 4 : 3}
                    />
                    <span className="text-gray-400 shrink-0">-</span>
                    <input
                      id="phone-last"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={phoneLast}
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, '').slice(0, 4);
                        setPhoneLast(v);
                      }}
                      className="flex-1 min-w-0 px-2 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-center"
                      placeholder="5678"
                      maxLength={4}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Contact + Account Information */}
            {step === 2 && (
              <div className="space-y-4">
                <h2 className="font-semibold text-gray-900 mb-4">담당자 정보</h2>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    담당자 이름 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="contactName"
                    value={formData.contactName}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="김담당"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    담당자 이메일 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="contactEmail"
                    value={formData.contactEmail}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="contact@company.com"
                  />
                  <p className="text-xs text-gray-500 mt-1">로그인 ID로 사용됩니다</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    담당자 전화번호 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    name="contactPhone"
                    value={formData.contactPhone}
                    onChange={handleContactPhoneChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="010-1234-5678"
                    maxLength={13}
                  />
                </div>

                {/* 구분선 */}
                <div className="border-t border-gray-200 pt-4 mt-4">
                  <h2 className="font-semibold text-gray-900 mb-4">계정 정보</h2>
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

                {/* 승인 안내 */}
                <div className="text-xs text-orange-700 bg-orange-50 rounded-lg p-3">
                  회원가입 후 관리자 승인이 필요합니다. 승인 완료 후 배차 등록이 가능합니다.
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex gap-3 mt-6">
              {step > 1 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-4 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <ArrowLeft size={20} />
                  이전
                </button>
              )}
              {step < 2 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="flex-1 bg-blue-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors"
                >
                  다음
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-blue-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      가입 신청 중...
                    </>
                  ) : (
                    '가입 신청'
                  )}
                </button>
              )}
            </div>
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
