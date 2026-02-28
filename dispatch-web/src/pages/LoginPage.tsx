import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { UserRole } from '../types';
import { Loader2, Download, BookOpen, Phone } from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';
import Footer from '../components/Footer';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login, isLoading } = useAuthStore();
  const navigate = useNavigate();
  const { canInstall, install, isInstalled } = usePwaInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
  const isDriverDomain = window.location.hostname.startsWith('sky');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('이메일 또는 전화번호와 비밀번호를 입력해주세요.');
      return;
    }

    try {
      const result = await login(email, password);
      if (result === true) {
        const currentUser = useAuthStore.getState().user;
        if (currentUser?.role === UserRole.DRIVER) {
          navigate('/driver/dispatches');
        } else if (currentUser?.role === UserRole.COMPANY || currentUser?.role === UserRole.STAFF) {
          navigate('/dispatches');
        } else {
          navigate('/dashboard');
        }
      } else {
        const msg = typeof result === 'string' ? result : '아이디 또는 비밀번호가 올바르지 않습니다.';
        setError(msg);
        alert(msg);
        setPassword('');
      }
    } catch {
      const msg = '아이디 또는 비밀번호가 올바르지 않습니다.';
      setError(msg);
      alert(msg);
      setPassword('');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-100">
      <div className="flex-1 flex items-center justify-center">
      <div className="max-w-md w-full mx-4">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="text-center mb-8">
            {isDriverDomain ? (
              <img src="/LiftOn.png" alt="리프트온" className="h-24 mx-auto mb-3 object-contain" />
            ) : (
              <img src="/ADT캡스.png" alt="배차시스템" className="h-24 mx-auto mb-3 object-contain" />
            )}
            <h1 className="text-2xl font-bold text-gray-900">{isDriverDomain ? '리프트온 배차시스템' : '배차시스템'}</h1>
            <p className="text-gray-500 mt-2">로그인</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                이메일 또는 전화번호
              </label>
              <input
                id="email"
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                placeholder="이메일 또는 전화번호"
                disabled={isLoading}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                비밀번호
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                placeholder="••••••••"
                disabled={isLoading}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-blue-700 focus:ring-4 focus:ring-blue-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  로그인 중...
                </>
              ) : (
                '로그인'
              )}
            </button>
          </form>

          <div className="text-center text-sm text-gray-500 mt-6 space-y-2">
            <p>
              <Link to="/find-account" className="text-blue-600 font-medium hover:underline">
                아이디/비밀번호 찾기
              </Link>
            </p>
            <p>
              회원가입이 필요하신가요?
            </p>
            <p className="flex items-center justify-center gap-3">
              {isDriverDomain && (
                <>
                  <Link to="/register/driver" className="text-blue-600 font-medium hover:underline">
                    장비 공급사 회원가입
                  </Link>
                  <span className="text-gray-300">|</span>
                </>
              )}
              <Link to="/register/company" className="text-blue-600 font-medium hover:underline">
                설치 협력사 회원가입
              </Link>
            </p>
          </div>

          {/* 문의 전화번호 */}
          <div className="mt-4 pt-4 border-t border-gray-100">
            <a href="tel:070-4131-0610" className="flex items-center justify-center gap-2 text-sm text-gray-500 hover:text-blue-600 transition-colors">
              <Phone size={14} />
              문의: 070-4131-0610
            </a>
          </div>
        </div>

        {/* PWA 설치 + 사용자 가이드 */}
        <div className="mt-4 flex gap-3">
          {canInstall && (
            <button
              onClick={install}
              className="flex-1 flex items-center justify-center gap-2 py-3 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              <Download size={16} />
              앱 설치
            </button>
          )}
          {isIos && !isStandalone && !isInstalled && (
            <button
              onClick={() => setShowIosGuide(!showIosGuide)}
              className="flex-1 flex items-center justify-center gap-2 py-3 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              <Download size={16} />
              앱 설치 (iOS)
            </button>
          )}
          <a
            href="/user-guide.pptx"
            download="SK쉴더스 리프트온 사용가이드.pptx"
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            <BookOpen size={16} />
            사용가이드
          </a>
        </div>

        {/* iOS 설치 안내 */}
        {showIosGuide && (
          <div className="mt-3 bg-white rounded-lg shadow-sm border border-gray-200 p-4 text-sm text-gray-600 space-y-2">
            <p className="font-medium text-gray-900">iOS 앱 설치 방법</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>하단의 <strong>공유 버튼</strong> (□↑) 탭</li>
              <li><strong>"홈 화면에 추가"</strong> 선택</li>
              <li><strong>"추가"</strong> 탭</li>
            </ol>
          </div>
        )}
      </div>
      </div>
      <Footer />
    </div>
  );
}
