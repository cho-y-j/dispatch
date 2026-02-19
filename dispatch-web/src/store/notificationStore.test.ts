import { describe, it, expect, beforeEach } from 'vitest';
import { useNotificationStore } from './notificationStore';

const createWsMessage = (type: string, title: string, message: string) => ({
  type,
  title,
  message,
  data: null,
  timestamp: new Date().toISOString(),
});

describe('NotificationStore', () => {
  beforeEach(() => {
    useNotificationStore.setState({
      notifications: [],
      unreadCount: 0,
      isConnected: false,
      locationUpdates: new Map(),
    });
  });

  describe('addNotification', () => {
    it('알림 추가 시 unreadCount 증가', () => {
      const store = useNotificationStore.getState();
      store.addNotification(createWsMessage('NEW_DISPATCH', '새 배차', '서울 근처 배차'));

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(1);
      expect(state.unreadCount).toBe(1);
      expect(state.notifications[0].read).toBe(false);
      expect(state.notifications[0].title).toBe('새 배차');
    });

    it('최대 100개까지만 보관', () => {
      const store = useNotificationStore.getState();
      for (let i = 0; i < 110; i++) {
        store.addNotification(createWsMessage('TEST', `알림 ${i}`, `내용 ${i}`));
      }

      expect(useNotificationStore.getState().notifications).toHaveLength(100);
    });

    it('최신 알림이 맨 앞에 추가', () => {
      const store = useNotificationStore.getState();
      store.addNotification(createWsMessage('TYPE1', '첫번째', ''));
      store.addNotification(createWsMessage('TYPE2', '두번째', ''));

      const notifications = useNotificationStore.getState().notifications;
      expect(notifications[0].title).toBe('두번째');
      expect(notifications[1].title).toBe('첫번째');
    });
  });

  describe('markAsRead', () => {
    it('읽음 처리 시 unreadCount 감소', () => {
      const store = useNotificationStore.getState();
      store.addNotification(createWsMessage('T', '알림1', ''));
      store.addNotification(createWsMessage('T', '알림2', ''));

      const id = useNotificationStore.getState().notifications[0].id;
      useNotificationStore.getState().markAsRead(id);

      const state = useNotificationStore.getState();
      expect(state.unreadCount).toBe(1);
      expect(state.notifications.find(n => n.id === id)?.read).toBe(true);
    });

    it('이미 읽은 알림 재호출 시 unreadCount 유지', () => {
      const store = useNotificationStore.getState();
      store.addNotification(createWsMessage('T', '알림', ''));

      const id = useNotificationStore.getState().notifications[0].id;
      useNotificationStore.getState().markAsRead(id);
      useNotificationStore.getState().markAsRead(id); // 중복 호출

      expect(useNotificationStore.getState().unreadCount).toBe(0);
    });
  });

  describe('markAllAsRead', () => {
    it('전체 읽음 처리', () => {
      const store = useNotificationStore.getState();
      for (let i = 0; i < 5; i++) {
        store.addNotification(createWsMessage('T', `알림${i}`, ''));
      }

      expect(useNotificationStore.getState().unreadCount).toBe(5);

      useNotificationStore.getState().markAllAsRead();

      const state = useNotificationStore.getState();
      expect(state.unreadCount).toBe(0);
      expect(state.notifications.every(n => n.read)).toBe(true);
    });
  });

  describe('removeNotification', () => {
    it('읽지 않은 알림 삭제 시 unreadCount 감소', () => {
      const store = useNotificationStore.getState();
      store.addNotification(createWsMessage('T', '알림', ''));

      const id = useNotificationStore.getState().notifications[0].id;
      useNotificationStore.getState().removeNotification(id);

      expect(useNotificationStore.getState().notifications).toHaveLength(0);
      expect(useNotificationStore.getState().unreadCount).toBe(0);
    });

    it('읽은 알림 삭제 시 unreadCount 유지', () => {
      const store = useNotificationStore.getState();
      store.addNotification(createWsMessage('T', '알림1', ''));
      store.addNotification(createWsMessage('T', '알림2', ''));

      const id = useNotificationStore.getState().notifications[0].id;
      useNotificationStore.getState().markAsRead(id);
      useNotificationStore.getState().removeNotification(id);

      expect(useNotificationStore.getState().notifications).toHaveLength(1);
      expect(useNotificationStore.getState().unreadCount).toBe(1); // 알림2는 아직 unread
    });
  });

  describe('clearAll', () => {
    it('전체 초기화', () => {
      const store = useNotificationStore.getState();
      for (let i = 0; i < 5; i++) {
        store.addNotification(createWsMessage('T', `알림${i}`, ''));
      }

      useNotificationStore.getState().clearAll();

      expect(useNotificationStore.getState().notifications).toHaveLength(0);
      expect(useNotificationStore.getState().unreadCount).toBe(0);
    });
  });

  describe('setConnected', () => {
    it('연결 상태 변경', () => {
      useNotificationStore.getState().setConnected(true);
      expect(useNotificationStore.getState().isConnected).toBe(true);

      useNotificationStore.getState().setConnected(false);
      expect(useNotificationStore.getState().isConnected).toBe(false);
    });
  });

  describe('updateLocation', () => {
    it('위치 업데이트 저장', () => {
      const location = { dispatchId: 1, latitude: 37.5, longitude: 127.0 };
      useNotificationStore.getState().updateLocation(location as never);

      const updates = useNotificationStore.getState().locationUpdates;
      expect(updates.get(1)).toEqual(location);
    });

    it('같은 배차 위치 덮어쓰기', () => {
      const loc1 = { dispatchId: 1, latitude: 37.5, longitude: 127.0 };
      const loc2 = { dispatchId: 1, latitude: 37.6, longitude: 127.1 };
      useNotificationStore.getState().updateLocation(loc1 as never);
      useNotificationStore.getState().updateLocation(loc2 as never);

      expect(useNotificationStore.getState().locationUpdates.get(1)).toEqual(loc2);
    });
  });
});
