import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuthStore } from './store/authStore';
import { UserRole } from './types';
import { fcmService } from './services/fcm';
import { useFcm } from './hooks/useFcm';

import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/LoginPage';
import CompanyRegistrationPage from './pages/CompanyRegistrationPage';
import DashboardPage from './pages/DashboardPage';
import DispatchesPage from './pages/DispatchesPage';
import DriversPage from './pages/DriversPage';
import CompaniesPage from './pages/CompaniesPage';
import WarningsPage from './pages/WarningsPage';
import StatisticsPage from './pages/StatisticsPage';
import CompanyStatisticsPage from './pages/CompanyStatisticsPage';
import SettingsPage from './pages/SettingsPage';
import WorkReportsPage from './pages/WorkReportsPage';
import PersonnelPage from './pages/PersonnelPage';
import DriverVerificationPage from './pages/DriverVerificationPage';
import CompanyStatisticsDetailPage from './pages/CompanyStatisticsDetailPage';
import PricingPage from './pages/PricingPage';
import DriverSettlementDetailPage from './pages/DriverSettlementDetailPage';
import WorkCodesPage from './pages/WorkCodesPage';
import DispatchMapPage from './pages/DispatchMapPage';
import TeamManagementPage from './pages/TeamManagementPage';
import WorkConfirmationModal from './components/WorkConfirmationModal';
import DriverRegistrationPage from './pages/DriverRegistrationPage';
import FindAccountPage from './pages/FindAccountPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import PasswordChangePage from './pages/PasswordChangePage';
import AccountSettingsPage from './pages/AccountSettingsPage';
import DriverAvailableDispatchesPage from './pages/driver/DriverAvailableDispatchesPage';
import DriverMyDispatchesPage from './pages/driver/DriverMyDispatchesPage';
import DriverDocumentsPage from './pages/driver/DriverDocumentsPage';
import DriverMapPage from './pages/driver/DriverMapPage';
import DriverProfilePage from './pages/driver/DriverProfilePage';
import DriverStatisticsPage from './pages/driver/DriverStatisticsPage';
import DriverEquipmentPage from './pages/driver/DriverEquipmentPage';
import DriverCreateDispatchPage from './pages/driver/DriverCreateDispatchPage';

function ProtectedRoute({ children, adminOnly = false, masterOnly = false }: { children: React.ReactNode; adminOnly?: boolean; masterOnly?: boolean }) {
  const { isAuthenticated, user, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && user?.role !== UserRole.ADMIN && user?.role !== UserRole.HEAD_OFFICE) {
    return <Navigate to="/dispatches" replace />;
  }

  if (masterOnly && user?.orgRole === 'SUB') {
    return <Navigate to="/dispatches" replace />;
  }

  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuthStore();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (isAuthenticated) {
    if (user?.role === UserRole.DRIVER) {
      return <Navigate to="/driver/dispatches" replace />;
    }
    return <Navigate to="/dispatches" replace />;
  }

  return <>{children}</>;
}

function RoleRedirect() {
  const { user } = useAuthStore();
  if (user?.role === UserRole.DRIVER) {
    return <Navigate to="/driver/dispatches" replace />;
  }
  if (user?.role === UserRole.HEAD_OFFICE) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Navigate to="/dispatches" replace />;
}

function App() {
  const { checkAuth, isAuthenticated } = useAuthStore();
  useFcm(); // FCM 포그라운드 메시지 리스너 활성화

  useEffect(() => {
    // FCM 서비스 초기화
    fcmService.initialize();
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // 로그인 후 FCM 토큰 등록
  useEffect(() => {
    if (isAuthenticated) {
      fcmService.registerToken().catch(console.error);
    }
  }, [isAuthenticated]);

  return (
    <BrowserRouter>
      {/* 전역 모달: 작업확인서 */}
      <WorkConfirmationModal />

      <Routes>
        {/* Public Routes */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <LoginPage />
            </PublicRoute>
          }
        />
        <Route
          path="/register/driver"
          element={
            <PublicRoute>
              <DriverRegistrationPage />
            </PublicRoute>
          }
        />
        <Route
          path="/register/company"
          element={
            <PublicRoute>
              <CompanyRegistrationPage />
            </PublicRoute>
          }
        />
        <Route
          path="/find-account"
          element={
            <PublicRoute>
              <FindAccountPage />
            </PublicRoute>
          }
        />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="/change-password"
          element={
            <ProtectedRoute>
              <PasswordChangePage />
            </ProtectedRoute>
          }
        />

        {/* Popup Window Routes (독립 페이지) */}
        <Route
          path="/drivers/:driverId/verification"
          element={
            <ProtectedRoute adminOnly>
              <DriverVerificationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/companies/:companyId/statistics"
          element={
            <ProtectedRoute adminOnly>
              <CompanyStatisticsDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settlement/drivers/:driverId"
          element={
            <ProtectedRoute>
              <DriverSettlementDetailPage />
            </ProtectedRoute>
          }
        />

        {/* Protected Routes */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<RoleRedirect />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="dispatches" element={<DispatchesPage />} />
          <Route path="dispatch-map" element={<DispatchMapPage />} />
          <Route path="personnel" element={<PersonnelPage />} />
          <Route path="teams" element={<ProtectedRoute masterOnly><TeamManagementPage /></ProtectedRoute>} />
          <Route path="work-reports" element={<WorkReportsPage />} />
          <Route
            path="drivers"
            element={
              <ProtectedRoute adminOnly>
                <DriversPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="companies"
            element={
              <ProtectedRoute adminOnly>
                <CompaniesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="warnings"
            element={
              <ProtectedRoute adminOnly>
                <WarningsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="statistics"
            element={
              <ProtectedRoute adminOnly>
                <StatisticsPage />
              </ProtectedRoute>
            }
          />
          <Route path="company-statistics" element={<ProtectedRoute masterOnly><CompanyStatisticsPage /></ProtectedRoute>} />
          <Route
            path="settings"
            element={
              <ProtectedRoute adminOnly>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="work-codes"
            element={
              <ProtectedRoute adminOnly>
                <WorkCodesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="pricing"
            element={
              <ProtectedRoute adminOnly>
                <PricingPage />
              </ProtectedRoute>
            }
          />

          {/* Account Settings & Password Change */}
          <Route path="account-settings" element={<AccountSettingsPage />} />
          <Route path="password-change" element={<PasswordChangePage />} />

          {/* Driver Routes */}
          <Route path="driver/dispatches" element={<DriverAvailableDispatchesPage />} />
          <Route path="driver/create-dispatch" element={<DriverCreateDispatchPage />} />
          <Route path="driver/my-dispatches" element={<DriverMyDispatchesPage />} />
          <Route path="driver/documents" element={<DriverDocumentsPage />} />
          <Route path="driver/map" element={<DriverMapPage />} />
          <Route path="driver/profile" element={<DriverProfilePage />} />
          <Route path="driver/statistics" element={<DriverStatisticsPage />} />
          <Route path="driver/equipment" element={<DriverEquipmentPage />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<RoleRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
