import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User } from '../types';
import * as authApi from '../api/auth';
import { fcmService } from '../services/fcm';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  passwordChangeRequired: boolean;

  login: (email: string, password: string) => Promise<boolean | string>;
  register: (data: { email: string; password: string; name: string; phone: string; role: string }) => Promise<boolean>;
  logout: () => void;
  checkAuth: () => Promise<void>;
  clearPasswordChangeRequired: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isLoading: false,
      isAuthenticated: false,
      passwordChangeRequired: false,

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        try {
          const response = await authApi.login(email, password);
          if (response.success && response.data) {
            localStorage.setItem('accessToken', response.data.accessToken);
            localStorage.setItem('refreshToken', response.data.refreshToken);
            set({
              user: response.data.user,
              isAuthenticated: true,
              isLoading: false,
              passwordChangeRequired: response.data.passwordChangeRequired || false,
            });

            // FCM 토큰 등록
            fcmService.registerToken().catch(console.error);

            return true;
          }
          // API가 success: false를 반환한 경우
          set({ isLoading: false });
          return response.message || false;
        } catch (error: any) {
          console.error('Login failed:', error);
          // 서버 에러 메시지 추출
          const msg = error?.response?.data?.message;
          set({ isLoading: false });
          return msg || false;
        }
      },

      register: async (data) => {
        set({ isLoading: true });
        try {
          const response = await authApi.register(data);
          if (response.success && response.data) {
            localStorage.setItem('accessToken', response.data.accessToken);
            localStorage.setItem('refreshToken', response.data.refreshToken);
            set({
              user: response.data.user,
              isAuthenticated: true,
              isLoading: false,
            });
            return true;
          }
        } catch (error) {
          console.error('Register failed:', error);
        }
        set({ isLoading: false });
        return false;
      },

      logout: () => {
        // FCM 토큰 삭제
        fcmService.unregisterToken().catch(console.error);

        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        set({ user: null, isAuthenticated: false, passwordChangeRequired: false });
      },

      clearPasswordChangeRequired: () => {
        set({ passwordChangeRequired: false });
      },

      checkAuth: async () => {
        const token = localStorage.getItem('accessToken');
        if (!token) {
          set({ user: null, isAuthenticated: false });
          return;
        }

        // persist에서 이미 복원된 상태가 있으면 로딩 없이 백그라운드 갱신
        const currentState = get();
        if (currentState.isAuthenticated && currentState.user) {
          // 백그라운드에서 프로필 갱신 (실패해도 로그아웃하지 않음)
          try {
            const response = await authApi.getProfile();
            if (response.success && response.data) {
              set({ user: response.data });
            }
          } catch {
            // 네트워크 오류 등 → persist 상태 유지, 로그아웃 안 함
          }
          return;
        }

        // persist 상태 없음 → 토큰으로 인증 시도
        set({ isLoading: true });
        try {
          const response = await authApi.getProfile();
          if (response.success && response.data) {
            set({
              user: response.data,
              isAuthenticated: true,
              isLoading: false,
            });
            return;
          }
        } catch {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
        }
        set({ user: null, isAuthenticated: false, isLoading: false });
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated, passwordChangeRequired: state.passwordChangeRequired }),
    }
  )
);
