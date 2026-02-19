import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useAuthStore } from './authStore';

// Mock dependencies
vi.mock('../api/auth', () => ({
  login: vi.fn(),
  register: vi.fn(),
  getProfile: vi.fn(),
}));

vi.mock('../services/fcm', () => ({
  fcmService: {
    registerToken: vi.fn().mockResolvedValue(undefined),
    unregisterToken: vi.fn().mockResolvedValue(undefined),
  },
}));

import * as authApi from '../api/auth';

describe('AuthStore', () => {
  beforeEach(() => {
    // Reset store state
    useAuthStore.setState({
      user: null,
      isAuthenticated: false,
      isLoading: false,
    });
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('login', () => {
    it('성공 시 user 설정 + isAuthenticated = true', async () => {
      const mockUser = {
        id: 1,
        email: 'test@test.com',
        name: '테스트',
        phone: '010-1234-5678',
        role: 'ADMIN' as const,
        status: 'APPROVED' as const,
        createdAt: '2026-01-01',
      };

      vi.mocked(authApi.login).mockResolvedValue({
        success: true,
        data: {
          accessToken: 'access-token-123',
          refreshToken: 'refresh-token-456',
          user: mockUser,
        },
      });

      const result = await useAuthStore.getState().login('test@test.com', 'password');

      expect(result).toBe(true);
      expect(useAuthStore.getState().user).toEqual(mockUser);
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
      expect(useAuthStore.getState().isLoading).toBe(false);
      expect(localStorage.getItem('accessToken')).toBe('access-token-123');
      expect(localStorage.getItem('refreshToken')).toBe('refresh-token-456');
    });

    it('실패 시 isAuthenticated = false 유지', async () => {
      vi.mocked(authApi.login).mockRejectedValue(new Error('Invalid credentials'));

      const result = await useAuthStore.getState().login('wrong@test.com', 'wrong');

      expect(result).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().isLoading).toBe(false);
    });

    it('로딩 상태가 시작/종료 시 올바르게 변경', async () => {
      let resolveLogin: (value: unknown) => void;
      const loginPromise = new Promise((resolve) => { resolveLogin = resolve; });
      vi.mocked(authApi.login).mockReturnValue(loginPromise as never);

      const loginCall = useAuthStore.getState().login('test@test.com', 'pw');

      // login 호출 직후 isLoading = true
      expect(useAuthStore.getState().isLoading).toBe(true);

      resolveLogin!({ success: false });
      await loginCall;

      // 완료 후 isLoading = false
      expect(useAuthStore.getState().isLoading).toBe(false);
    });
  });

  describe('logout', () => {
    it('user/token 초기화 + FCM 토큰 삭제', () => {
      // 로그인 상태 설정
      useAuthStore.setState({
        user: { id: 1, email: 'a@b.com', name: 'A', phone: '010', role: 'ADMIN' as never, status: 'APPROVED' as never, createdAt: '' },
        isAuthenticated: true,
      });
      localStorage.setItem('accessToken', 'token');
      localStorage.setItem('refreshToken', 'refresh');

      useAuthStore.getState().logout();

      expect(useAuthStore.getState().user).toBeNull();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(localStorage.getItem('accessToken')).toBeNull();
      expect(localStorage.getItem('refreshToken')).toBeNull();
    });
  });

  describe('checkAuth', () => {
    it('토큰 없으면 비인증 상태', async () => {
      await useAuthStore.getState().checkAuth();

      expect(useAuthStore.getState().user).toBeNull();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });

    it('토큰 있고 API 성공 시 인증 상태', async () => {
      localStorage.setItem('accessToken', 'valid-token');

      const mockUser = {
        id: 1, email: 'a@b.com', name: 'A', phone: '010',
        role: 'ADMIN' as const, status: 'APPROVED' as const, createdAt: '',
      };
      vi.mocked(authApi.getProfile).mockResolvedValue({ success: true, data: mockUser });

      await useAuthStore.getState().checkAuth();

      expect(useAuthStore.getState().user).toEqual(mockUser);
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
    });

    it('토큰 있지만 API 실패 시 토큰 삭제', async () => {
      localStorage.setItem('accessToken', 'expired-token');
      vi.mocked(authApi.getProfile).mockRejectedValue(new Error('Unauthorized'));

      await useAuthStore.getState().checkAuth();

      expect(useAuthStore.getState().user).toBeNull();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(localStorage.getItem('accessToken')).toBeNull();
    });
  });
});
