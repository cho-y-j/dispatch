import { describe, it, expect, vi, beforeEach } from 'vitest';

// exportUtils 내부 함수를 테스트하기 위해 모듈을 먼저 import
// downloadFile은 DOM 조작이므로 모듈 레벨에서 mock

// URL/Blob mocking
const mockCreateObjectURL = vi.fn().mockReturnValue('blob:mock-url');
const mockRevokeObjectURL = vi.fn();

vi.stubGlobal('URL', {
  createObjectURL: mockCreateObjectURL,
  revokeObjectURL: mockRevokeObjectURL,
});

// 내부 pure 함수들을 직접 테스트하기 위해 모듈 가져오기
// exportUtils는 escapeCSVValue, arrayToCSV 등이 모듈 내부이므로
// 외부 API(exportDriversToCSV 등)를 통해 간접 테스트

import {
  exportDriversToCSV,
  exportCompaniesToCSV,
  exportDashboardToCSV,
} from './exportUtils';
import type { ExtendedDriverStatistics, ExtendedCompanyStatistics } from '../types/statistics.types';

describe('exportUtils', () => {
  let mockLink: { href: string; download: string; click: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.clearAllMocks();
    mockLink = { href: '', download: '', click: vi.fn() };
    vi.spyOn(document, 'createElement').mockReturnValue(mockLink as any);
    vi.spyOn(document.body, 'appendChild').mockReturnValue(null as any);
    vi.spyOn(document.body, 'removeChild').mockReturnValue(null as any);
  });

  describe('exportDriversToCSV', () => {
    it('CSV 파일 다운로드 실행', () => {
      const drivers: ExtendedDriverStatistics[] = [{
        driverId: 1,
        driverName: '홍길동',
        phone: '010-1234-5678',
        grade: 'GRADE_1' as any,
        averageRating: 4.5,
        totalRatings: 10,
        totalDispatches: 20,
        completedDispatches: 15,
        cancelledDispatches: 2,
        completionRate: 75,
        warningCount: 1,
        isActive: true,
        verificationStatus: 'VERIFIED' as any,
      }];

      exportDriversToCSV(drivers);

      expect(mockLink.click).toHaveBeenCalled();
      expect(mockLink.download).toMatch(/장비 공급사통계_\d{8}\.csv/);
      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(mockRevokeObjectURL).toHaveBeenCalled();
    });

    it('빈 배열 → 헤더만 있는 CSV', () => {
      exportDriversToCSV([]);
      expect(mockLink.click).toHaveBeenCalled();
    });
  });

  describe('exportCompaniesToCSV', () => {
    it('CSV 파일 다운로드 실행', () => {
      const companies: ExtendedCompanyStatistics[] = [{
        companyId: 1,
        companyName: '테스트건설',
        businessNumber: '123-45-67890',
        status: 'APPROVED' as any,
        totalDispatches: 30,
        completedDispatches: 25,
        cancelledDispatches: 3,
        completionRate: 83,
        totalAmount: 5000000,
        warningCount: 0,
        employeeCount: 5,
      }];

      exportCompaniesToCSV(companies);

      expect(mockLink.click).toHaveBeenCalled();
      expect(mockLink.download).toMatch(/설치 협력사통계_\d{8}\.csv/);
    });
  });

  describe('exportDashboardToCSV', () => {
    it('대시보드 요약 + 상태 분포 CSV 생성', () => {
      const stats = {
        totalDispatches: 100,
        totalDrivers: 20,
        totalCompanies: 10,
        completionRate: 85,
        todayDispatches: 5,
        todayCompleted: 3,
        todayCancelled: 1,
        pendingDrivers: 2,
        pendingCompanies: 1,
        dispatchesByStatus: { OPEN: 10, COMPLETED: 80 },
        dailyStats: [
          { date: '2026-02-19', dispatches: 5, completed: 3, cancelled: 1 },
        ],
      };

      exportDashboardToCSV(stats);

      expect(mockLink.click).toHaveBeenCalled();
      expect(mockLink.download).toMatch(/대시보드통계_\d{8}\.csv/);
    });

    it('dailyStats 없어도 동작', () => {
      const stats = {
        totalDispatches: 0,
        totalDrivers: 0,
        totalCompanies: 0,
        completionRate: 0,
        todayDispatches: 0,
        todayCompleted: 0,
        todayCancelled: 0,
        pendingDrivers: 0,
        pendingCompanies: 0,
        dispatchesByStatus: {},
        dailyStats: [],
      };

      exportDashboardToCSV(stats);
      expect(mockLink.click).toHaveBeenCalled();
    });
  });
});
