import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { UserRole } from '../types';
import {
  LayoutDashboard,
  FileText,
  Users,
  Building2,
  AlertTriangle,
  BarChart3,
  Settings,
  Menu,
  X,
  ClipboardCheck,
  UserSearch,
  CircleDollarSign,
  Download,
  KeyRound,
  MapPin,
  Truck,
  PlusCircle,
} from 'lucide-react';
import { useState } from 'react';
import { useWebSocket } from '../hooks/useWebSocket';
import { usePwaInstall } from '../hooks/usePwaInstall';
import NotificationDropdown from '../components/NotificationDropdown';
import Footer from '../components/Footer';

export default function MainLayout() {
  const { user } = useAuthStore();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { canInstall, install } = usePwaInstall();

  // WebSocket 연결
  useWebSocket();

  const isAdmin = user?.role === UserRole.ADMIN;
  const isHeadOffice = user?.role === UserRole.HEAD_OFFICE;
  const isAdminLike = isAdmin || isHeadOffice;
  const isDriver = user?.role === UserRole.DRIVER;

  const menuItems = isDriver ? [
    { path: '/driver/dispatches', label: '배차 목록', icon: FileText },
    { path: '/driver/create-dispatch', label: '배차 등록', icon: PlusCircle },
    { path: '/driver/my-dispatches', label: '내 배차', icon: ClipboardCheck },
    { path: '/dispatch-map', label: '배차 지도', icon: MapPin },
    { path: '/driver/equipment', label: '장비 관리', icon: Truck },
    { path: '/driver/documents', label: '서류 관리', icon: KeyRound },
    { path: '/driver/statistics', label: '통계', icon: BarChart3 },
    { path: '/driver/profile', label: '프로필', icon: Users },
  ] : [
    ...(!isHeadOffice ? [{ path: '/dispatches', label: '배차 관리', icon: FileText }] : []),
    { path: '/dashboard', label: '대시보드', icon: LayoutDashboard },
    { path: '/dispatch-map', label: '배차 지도', icon: MapPin },
    { path: '/work-reports', label: '작업 확인서', icon: ClipboardCheck },
    ...(!isAdminLike && user?.orgRole === 'MASTER' ? [
      { path: '/teams', label: '팀 관리', icon: Users },
    ] : []),
    ...(isAdminLike ? [
      ...(isAdmin ? [
        { path: '/drivers', label: '장비 공급사 관리', icon: Users },
      ] : []),
      { path: '/companies', label: '설치 협력사 관리', icon: Building2 },
      ...(isAdmin ? [
        { path: '/warnings', label: '경고/정지 관리', icon: AlertTriangle },
      ] : []),
      { path: '/statistics', label: '통계', icon: BarChart3 },
      ...(isAdmin ? [
        { path: '/pricing', label: '단가 관리', icon: CircleDollarSign },
        { path: '/settings', label: '설정', icon: Settings },
      ] : []),
    ] : [
      ...(user?.orgRole === 'MASTER' ? [
        { path: '/company-statistics', label: '통계', icon: BarChart3 },
      ] : []),
    ]),
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-30 h-full w-64 bg-white border-r border-gray-200 transform transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-4 flex items-center h-[53px] border-b border-gray-200">
          <div>
            <h1 className="text-lg font-bold text-blue-600 leading-tight">{window.location.hostname.startsWith('sky') ? '리프트온 배차시스템' : 'ADT캡스 배차시스템'}</h1>
            <p className="text-xs text-gray-500 leading-tight">
              {isAdmin ? '관리자' : isHeadOffice ? '원청' : isDriver ? '장비 공급사' : '직원'} 웹
            </p>
          </div>
        </div>

        <nav className="p-4 flex-1 overflow-y-auto">
          <ul className="space-y-2">
            {menuItems.map((item) => (
              <li key={item.path}>
                <Link
                  to={item.path}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors min-h-[44px] ${
                    isActive(item.path)
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <item.icon size={20} />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="absolute bottom-0 left-0 right-0 border-t border-gray-200">
          {/* PWA Install Button */}
          {canInstall && (
            <div className="px-4 pt-3">
              <button
                onClick={install}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors min-h-[44px]"
              >
                <Download size={16} />
                앱 설치
              </button>
            </div>
          )}
          <div className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900">{user?.name}</p>
                <p className="text-sm text-gray-500">{user?.email}</p>
              </div>
              <Link
                to="/account-settings"
                onClick={() => setSidebarOpen(false)}
                className="p-2 text-gray-400 hover:text-blue-600 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                title="설정"
              >
                <Settings size={20} />
              </Link>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:ml-64 flex flex-col min-h-screen">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
          <div className="flex items-center justify-between px-4 h-[53px]">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-gray-600 hover:text-gray-900 min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
            <div className="flex-1 lg:flex-none" />
            <div className="flex items-center gap-4">
              <NotificationDropdown />
              <div className="text-sm text-gray-500">
                {user?.role === UserRole.ADMIN ? '관리자' : user?.role === UserRole.HEAD_OFFICE ? '원청' : user?.role === UserRole.DRIVER ? '장비 공급사' : '직원'}:{' '}
                <span className="font-medium text-gray-900">{user?.name}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-6 flex-1">
          <Outlet />
        </main>

        <Footer />
      </div>
    </div>
  );
}
