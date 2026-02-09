import { useState, useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  StatsFilterState,
  DEFAULT_FILTER_STATE,
  SortField,
  SortOrder,
  DatePreset,
  DateRange,
} from '../types/statistics.types';

// URL 파라미터 키
const PARAM_KEYS = {
  PRESET: 'preset',
  START: 'start',
  END: 'end',
  SORT_FIELD: 'sort',
  SORT_ORDER: 'order',
  SEARCH: 'q',
  PAGE: 'page',
  PAGE_SIZE: 'size',
} as const;

// 날짜 프리셋에서 실제 날짜 범위 계산
function getDateRangeFromPreset(preset: DatePreset, customStart?: Date, customEnd?: Date): DateRange {
  const today = new Date();
  today.setHours(23, 59, 59, 999);

  const start = new Date();
  start.setHours(0, 0, 0, 0);

  switch (preset) {
    case 'today':
      return { start, end: today };
    case '7days':
      start.setDate(start.getDate() - 6);
      return { start, end: today };
    case '30days':
      start.setDate(start.getDate() - 29);
      return { start, end: today };
    case '90days':
      start.setDate(start.getDate() - 89);
      return { start, end: today };
    case 'custom':
      return {
        start: customStart || new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
        end: customEnd || today,
      };
    default:
      start.setDate(start.getDate() - 6);
      return { start, end: today };
  }
}

// 날짜를 ISO 문자열로 (YYYY-MM-DD)
function formatDateToISO(date: Date): string {
  return date.toISOString().split('T')[0];
}

// ISO 문자열을 Date로
function parseISODate(dateStr: string): Date | null {
  const date = new Date(dateStr);
  return isNaN(date.getTime()) ? null : date;
}

export interface UseStatsFilterOptions {
  syncWithUrl?: boolean;
  defaultState?: Partial<StatsFilterState>;
}

export interface UseStatsFilterReturn {
  filters: StatsFilterState;
  setFilters: (filters: Partial<StatsFilterState>) => void;
  setDatePreset: (preset: DatePreset) => void;
  setCustomDateRange: (start: Date, end: Date) => void;
  setSort: (field: SortField, order?: SortOrder) => void;
  toggleSortOrder: () => void;
  setSearch: (query: string) => void;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  resetFilters: () => void;
  // 계산된 값
  dateRangeLabel: string;
  isCustomDateRange: boolean;
}

export function useStatsFilter(options: UseStatsFilterOptions = {}): UseStatsFilterReturn {
  const { syncWithUrl = true, defaultState = {} } = options;
  const [searchParams, setSearchParams] = useSearchParams();

  // 초기 상태 계산 (URL 파라미터 우선)
  const getInitialState = useCallback((): StatsFilterState => {
    const mergedDefault = { ...DEFAULT_FILTER_STATE, ...defaultState };

    if (!syncWithUrl) {
      return mergedDefault;
    }

    const preset = (searchParams.get(PARAM_KEYS.PRESET) as DatePreset) || mergedDefault.preset;
    const startStr = searchParams.get(PARAM_KEYS.START);
    const endStr = searchParams.get(PARAM_KEYS.END);
    const customStart = startStr ? parseISODate(startStr) : undefined;
    const customEnd = endStr ? parseISODate(endStr) : undefined;

    return {
      preset,
      dateRange: getDateRangeFromPreset(preset, customStart ?? undefined, customEnd ?? undefined),
      sortField: (searchParams.get(PARAM_KEYS.SORT_FIELD) as SortField) || mergedDefault.sortField,
      sortOrder: (searchParams.get(PARAM_KEYS.SORT_ORDER) as SortOrder) || mergedDefault.sortOrder,
      searchQuery: searchParams.get(PARAM_KEYS.SEARCH) || mergedDefault.searchQuery,
      page: parseInt(searchParams.get(PARAM_KEYS.PAGE) || String(mergedDefault.page), 10),
      pageSize: parseInt(searchParams.get(PARAM_KEYS.PAGE_SIZE) || String(mergedDefault.pageSize), 10),
    };
  }, [searchParams, syncWithUrl, defaultState]);

  const [filters, setFiltersState] = useState<StatsFilterState>(getInitialState);

  // URL 파라미터 동기화
  const updateUrlParams = useCallback(
    (newFilters: StatsFilterState) => {
      if (!syncWithUrl) return;

      const params = new URLSearchParams();

      // 기본값이 아닌 경우에만 URL에 추가
      if (newFilters.preset !== DEFAULT_FILTER_STATE.preset) {
        params.set(PARAM_KEYS.PRESET, newFilters.preset);
      }
      if (newFilters.preset === 'custom') {
        params.set(PARAM_KEYS.START, formatDateToISO(newFilters.dateRange.start));
        params.set(PARAM_KEYS.END, formatDateToISO(newFilters.dateRange.end));
      }
      if (newFilters.sortField !== DEFAULT_FILTER_STATE.sortField) {
        params.set(PARAM_KEYS.SORT_FIELD, newFilters.sortField);
      }
      if (newFilters.sortOrder !== DEFAULT_FILTER_STATE.sortOrder) {
        params.set(PARAM_KEYS.SORT_ORDER, newFilters.sortOrder);
      }
      if (newFilters.searchQuery) {
        params.set(PARAM_KEYS.SEARCH, newFilters.searchQuery);
      }
      if (newFilters.page !== 1) {
        params.set(PARAM_KEYS.PAGE, String(newFilters.page));
      }
      if (newFilters.pageSize !== DEFAULT_FILTER_STATE.pageSize) {
        params.set(PARAM_KEYS.PAGE_SIZE, String(newFilters.pageSize));
      }

      setSearchParams(params, { replace: true });
    },
    [syncWithUrl, setSearchParams]
  );

  // 필터 업데이트
  const setFilters = useCallback(
    (partialFilters: Partial<StatsFilterState>) => {
      setFiltersState((prev) => {
        const newFilters = { ...prev, ...partialFilters };
        updateUrlParams(newFilters);
        return newFilters;
      });
    },
    [updateUrlParams]
  );

  // 날짜 프리셋 변경
  const setDatePreset = useCallback(
    (preset: DatePreset) => {
      const dateRange = getDateRangeFromPreset(preset);
      setFilters({ preset, dateRange, page: 1 });
    },
    [setFilters]
  );

  // 커스텀 날짜 범위 설정
  const setCustomDateRange = useCallback(
    (start: Date, end: Date) => {
      setFilters({
        preset: 'custom',
        dateRange: { start, end },
        page: 1,
      });
    },
    [setFilters]
  );

  // 정렬 변경
  const setSort = useCallback(
    (field: SortField, order?: SortOrder) => {
      setFilters({
        sortField: field,
        sortOrder: order || (filters.sortField === field && filters.sortOrder === 'desc' ? 'asc' : 'desc'),
        page: 1,
      });
    },
    [setFilters, filters.sortField, filters.sortOrder]
  );

  // 정렬 순서 토글
  const toggleSortOrder = useCallback(() => {
    setFilters({
      sortOrder: filters.sortOrder === 'desc' ? 'asc' : 'desc',
    });
  }, [setFilters, filters.sortOrder]);

  // 검색어 변경
  const setSearch = useCallback(
    (query: string) => {
      setFilters({ searchQuery: query, page: 1 });
    },
    [setFilters]
  );

  // 페이지 변경
  const setPage = useCallback(
    (page: number) => {
      setFilters({ page });
    },
    [setFilters]
  );

  // 페이지 사이즈 변경
  const setPageSize = useCallback(
    (pageSize: number) => {
      setFilters({ pageSize, page: 1 });
    },
    [setFilters]
  );

  // 필터 초기화
  const resetFilters = useCallback(() => {
    const newFilters = { ...DEFAULT_FILTER_STATE, ...defaultState };
    setFiltersState(newFilters);
    updateUrlParams(newFilters);
  }, [defaultState, updateUrlParams]);

  // 날짜 범위 라벨
  const dateRangeLabel = useMemo(() => {
    if (filters.preset === 'custom') {
      return `${formatDateToISO(filters.dateRange.start)} ~ ${formatDateToISO(filters.dateRange.end)}`;
    }

    const labels: Record<DatePreset, string> = {
      today: '오늘',
      '7days': '최근 7일',
      '30days': '최근 30일',
      '90days': '최근 90일',
      custom: '직접 설정',
    };

    return labels[filters.preset] || '최근 7일';
  }, [filters.preset, filters.dateRange]);

  // 커스텀 날짜 범위인지 확인
  const isCustomDateRange = filters.preset === 'custom';

  return {
    filters,
    setFilters,
    setDatePreset,
    setCustomDateRange,
    setSort,
    toggleSortOrder,
    setSearch,
    setPage,
    setPageSize,
    resetFilters,
    dateRangeLabel,
    isCustomDateRange,
  };
}

// ========================================
// 데이터 필터링/정렬 유틸리티 훅
// ========================================
export interface UseFilteredDataOptions<T> {
  data: T[];
  filters: StatsFilterState;
  searchFields: (keyof T)[];
  getCompletionRate?: (item: T) => number;
}

export function useFilteredData<T extends Record<string, any>>({
  data,
  filters,
  searchFields,
  getCompletionRate,
}: UseFilteredDataOptions<T>) {
  return useMemo(() => {
    let result = [...data];

    // 검색 필터 적용
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase();
      result = result.filter((item) =>
        searchFields.some((field) => {
          const value = item[field];
          return value && String(value).toLowerCase().includes(query);
        })
      );
    }

    // 정렬 적용
    result.sort((a, b) => {
      let aValue: number;
      let bValue: number;

      switch (filters.sortField) {
        case 'completionRate':
          aValue = getCompletionRate ? getCompletionRate(a) : 0;
          bValue = getCompletionRate ? getCompletionRate(b) : 0;
          break;
        case 'completedCount':
          aValue = a.completedDispatches || 0;
          bValue = b.completedDispatches || 0;
          break;
        case 'cancelledCount':
          aValue = a.cancelledDispatches || 0;
          bValue = b.cancelledDispatches || 0;
          break;
        default:
          aValue = a[filters.sortField] || 0;
          bValue = b[filters.sortField] || 0;
      }

      return filters.sortOrder === 'desc' ? bValue - aValue : aValue - bValue;
    });

    // 페이지네이션 적용
    const totalItems = result.length;
    const totalPages = Math.ceil(totalItems / filters.pageSize);
    const startIndex = (filters.page - 1) * filters.pageSize;
    const paginatedData = result.slice(startIndex, startIndex + filters.pageSize);

    return {
      data: paginatedData,
      allData: result,
      pagination: {
        currentPage: filters.page,
        pageSize: filters.pageSize,
        totalItems,
        totalPages,
      },
    };
  }, [data, filters, searchFields, getCompletionRate]);
}
