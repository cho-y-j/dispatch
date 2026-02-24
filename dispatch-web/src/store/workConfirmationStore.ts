import { create } from 'zustand';

// 작업확인서 모달 상태 관리 (전역)
// 장비 공급사/배차 상세에서 특정 배차 건 클릭 시 작업확인서 모달 열기

interface WorkConfirmationState {
  // 모달 상태
  isOpen: boolean;
  dispatchId: number | null;
  matchId: number | null;

  // 액션
  openModal: (dispatchId: number, matchId?: number) => void;
  closeModal: () => void;

  // 추가 상태 (로딩, 에러)
  isLoading: boolean;
  error: string | null;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useWorkConfirmationStore = create<WorkConfirmationState>((set) => ({
  // 초기 상태
  isOpen: false,
  dispatchId: null,
  matchId: null,
  isLoading: false,
  error: null,

  // 모달 열기
  openModal: (dispatchId, matchId) => {
    set({
      isOpen: true,
      dispatchId,
      matchId: matchId || null,
      error: null,
    });
  },

  // 모달 닫기
  closeModal: () => {
    set({
      isOpen: false,
      dispatchId: null,
      matchId: null,
      error: null,
    });
  },

  // 로딩 상태 설정
  setLoading: (loading) => {
    set({ isLoading: loading });
  },

  // 에러 상태 설정
  setError: (error) => {
    set({ error });
  },
}));

// ========================================
// Selector Hooks (최적화된 셀렉터)
// ========================================
export const useWorkConfirmationModal = () =>
  useWorkConfirmationStore((state) => ({
    isOpen: state.isOpen,
    dispatchId: state.dispatchId,
    matchId: state.matchId,
    openModal: state.openModal,
    closeModal: state.closeModal,
  }));

export const useWorkConfirmationLoading = () =>
  useWorkConfirmationStore((state) => ({
    isLoading: state.isLoading,
    error: state.error,
    setLoading: state.setLoading,
    setError: state.setError,
  }));
