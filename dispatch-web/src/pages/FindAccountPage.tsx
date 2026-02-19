import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Mail, Phone } from 'lucide-react';
import { findId, forgotPassword } from '../api/auth';

type Tab = 'find-id' | 'forgot-password';

export default function FindAccountPage() {
  const [tab, setTab] = useState<Tab>('find-id');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');

  const handleFindId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) {
      setError('전화번호를 입력해주세요.');
      return;
    }
    setLoading(true);
    setError('');
    setResult('');

    try {
      const response = await findId(phone.replace(/-/g, ''));
      if (response.success && response.data) {
        setResult(response.data.email);
      } else {
        setError(response.message || '아이디를 찾을 수 없습니다.');
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      setError(error.response?.data?.message || '조회 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError('이메일을 입력해주세요.');
      return;
    }
    setLoading(true);
    setError('');
    setResult('');

    try {
      const response = await forgotPassword(email);
      if (response.success) {
        setResult('비밀번호 재설정 링크가 이메일로 발송되었습니다.');
      } else {
        setError(response.message || '이메일 발송에 실패했습니다.');
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      setError(error.response?.data?.message || '처리 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const switchTab = (newTab: Tab) => {
    setTab(newTab);
    setError('');
    setResult('');
    setPhone('');
    setEmail('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="max-w-md w-full mx-4">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900">계정 찾기</h1>
            <p className="text-gray-500 mt-2">아이디 또는 비밀번호를 찾으세요</p>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-gray-200 mb-6">
            <button
              onClick={() => switchTab('find-id')}
              className={`flex-1 py-3 text-sm font-medium text-center border-b-2 transition-colors ${
                tab === 'find-id'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              아이디 찾기
            </button>
            <button
              onClick={() => switchTab('forgot-password')}
              className={`flex-1 py-3 text-sm font-medium text-center border-b-2 transition-colors ${
                tab === 'forgot-password'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              비밀번호 찾기
            </button>
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4">
              {error}
            </div>
          )}

          {result && (
            <div className="bg-blue-50 text-blue-700 p-4 rounded-lg text-sm mb-4">
              {tab === 'find-id' ? (
                <div className="text-center">
                  <p className="mb-2">등록된 이메일(아이디):</p>
                  <p className="text-lg font-bold">{result}</p>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Mail size={16} />
                  <span>{result}</span>
                </div>
              )}
            </div>
          )}

          {/* Find ID Form */}
          {tab === 'find-id' && (
            <form onSubmit={handleFindId} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  등록된 전화번호
                </label>
                <div className="relative">
                  <Phone size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="010-1234-5678"
                    disabled={loading}
                  />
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
                    조회 중...
                  </>
                ) : (
                  '아이디 찾기'
                )}
              </button>
            </form>
          )}

          {/* Forgot Password Form */}
          {tab === 'forgot-password' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  등록된 이메일
                </label>
                <div className="relative">
                  <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="email@example.com"
                    disabled={loading}
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  등록된 이메일로 비밀번호 재설정 링크를 보내드립니다.
                </p>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    발송 중...
                  </>
                ) : (
                  '재설정 링크 발송'
                )}
              </button>
            </form>
          )}

          <div className="mt-6">
            <Link
              to="/login"
              className="flex items-center justify-center gap-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft size={16} />
              로그인으로 돌아가기
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
