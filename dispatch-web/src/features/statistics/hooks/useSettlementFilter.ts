import { useState, useCallback, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ISettlementFilterParams,
  IDateRange,
  DatePresetType,
  SettlementSortField,
  DATE_PRESET_OPTIONS,
  formatDateToISO,
  parseISODate,
  getDateRangeLabel,
} from '../types/settlement.types';

// URL 파라미터 키
const PARAM_KEYS = {
  PRESET: 'preset',
  START: 'start',
  END: 'end',
  SORT: 'sort',
  ORDER: 'order',
  KEYWORD: 'q',
  PAGE: 'page',
  SIZE: 'size',
} as const;

export interface UseSettlementFilterOptions {
  syncWithUrl?: boolean;
}

export interface UseSettlementFilterReturn {
  // 필터 상태
  filters: ISettlementFilterParams;
  dateRange: IDateRange;
  preset: DatePresetType;

  // 필터 변경 함수
  setPreset: (preset: DatePresetType) => void;
  setCustomDateRange: (startDate: Date, endDate: Date) => void;
  setKeyword: (keyword: string) => void;
  setSort: (field: SettlementSortField, order?: 'asc' | 'desc') => void;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  resetFilters: () => void;

  // 계산된 값
  dateRangeLabel: string;
  isCustomRange: boolean;
}

// 기본 상태 (이번 달 1일 ~ 현재)
function getDefaultState(): {
  preset: DatePresetType;
  dateRange: IDateRange;
  filters: ISettlementFilterParams;
} {
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  return {
    preset: 'thisMonth',
    dateRange: {
      startDate: firstDayOfMonth,
      endDate: now,
    },
    filters: {
      startDate: formatDateToISO(firstDayOfMonth),
      endDate: formatDateToISO(now),
      sortField: 'totalPayout',
      sortOrder: 'desc',
      page: 1,
      pageSize: 20,
    },
  };
}

export function useSettlementFilter(
  options: UseSettlementFilterOptions = {}
): UseSettlementFilterReturn {
  const { syncWithUrl = true } = options;
  const [searchParams, setSearchParams] = useSearchParams();

  // URL에서 초기값 파싱
  const getInitialState = useCallback(() => {
    const defaultState = getDefaultState();

    if (!syncWithUrl) {
      return defaultState;
    }

    const presetParam = searchParams.get(PARAM_KEYS.PRESET) as DatePresetType | null;
    const startParam = searchParams.get(PARAM_KEYS.START);
    const endParam = searchParams.get(PARAM_KEYS.END);

    let preset: DatePresetType = presetParam || 'thisMonth';
    let dateRange: IDateRange;

    if (preset === 'custom' && startParam && endParam) {
      dateRange = {
        startDate: parseISODate(startParam),
        endDate: parseISODate(endParam),
      };
    } else if (presetParam) {
      const option = DATE_PRESET_OPTIONS.find((o) => o.value === presetParam);
      dateRange = option ? option.getRange() : defaultState.dateRange;
    } else {
      dateRange = defaultState.dateRange;
    }

    return {
      preset,
      dateRange,
      filters: {
        startDate: formatDateToISO(dateRange.startDate),
        endDate: formatDateToISO(dateRange.endDate),
        keyword: searchParams.get(PARAM_KEYS.KEYWORD) || undefined,
        sortField: (searchParams.get(PARAM_KEYS.SORT) as SettlementSortField) || 'totalPayout',
        sortOrder: (searchParams.get(PARAM_KEYS.ORDER) as 'asc' | 'desc') || 'desc',
        page: parseInt(searchParams.get(PARAM_KEYS.PAGE) || '1', 10),
        pageSize: parseInt(searchParams.get(PARAM_KEYS.SIZE) || '20', 10),
      },
    };
  }, [searchParams, syncWithUrl]);

  const initialState = getInitialState();
  const [preset, setPresetState] = useState<DatePresetType>(initialState.preset);
  const [dateRange, setDateRangeState] = useState<IDateRange>(initialState.dateRange);
  const [filters, setFiltersState] = useState<ISettlementFilterParams>(initialState.filters);

  // URL 파라미터 업데이트
  const updateUrlParams = useCallback(
    (newPreset: DatePresetType, newFilters: ISettlementFilterParams) => {
      if (!syncWithUrl) return;

      const params = new URLSearchParams();

      if (newPreset !== 'thisMonth') {
        params.set(PARAM_KEYS.PRESET, newPreset);
      }
      if (newPreset === 'custom') {
        params.set(PARAM_KEYS.START, newFilters.startDate);
        params.set(PARAM_KEYS.END, newFilters.endDate);
      }
      if (newFilters.keyword) {
        params.set(PARAM_KEYS.KEYWORD, newFilters.keyword);
      }
      if (newFilters.sortField && newFilters.sortField !== 'totalPayout') {
        params.set(PARAM_KEYS.SORT, newFilters.sortField);
      }
      if (newFilters.sortOrder && newFilters.sortOrder !== 'desc') {
        params.set(PARAM_KEYS.ORDER, newFilters.sortOrder);
      }
      if (newFilters.page && newFilters.page !== 1) {
        params.set(PARAM_KEYS.PAGE, String(newFilters.page));
      }
      if (newFilters.pageSize && newFilters.pageSize !== 20) {
        params.set(PARAM_KEYS.SIZE, String(newFilters.pageSize));
      }

      setSearchParams(params, { replace: true });
    },
    [syncWithUrl, setSearchParams]
  );

  // 프리셋 변경
  const setPreset = useCallback(
    (newPreset: DatePresetType) => {
      const option = DATE_PRESET_OPTIONS.find((o) => o.value === newPreset);
      if (!option) return;

      const newDateRange = option.getRange();
      const newFilters: ISettlementFilterParams = {
        ...filters,
        startDate: formatDateToISO(newDateRange.startDate),
        endDate: formatDateToISO(newDateRange.endDate),
        page: 1, // 기간 변경 시 첫 페이지로
      };

      setPresetState(newPreset);
      setDateRangeState(newDateRange);
      setFiltersState(newFilters);
      updateUrlParams(newPreset, newFilters);
    },
    [filters, updateUrlParams]
  );

  // 커스텀 날짜 범위 설정
  const setCustomDateRange = useCallback(
    (startDate: Date, endDate: Date) => {
      const newDateRange: IDateRange = { startDate, endDate };
      const newFilters: ISettlementFilterParams = {
        ...filters,
        startDate: formatDateToISO(startDate),
        endDate: formatDateToISO(endDate),
        page: 1,
      };

      setPresetState('custom');
      setDateRangeState(newDateRange);
      setFiltersState(newFilters);
      updateUrlParams('custom', newFilters);
    },
    [filters, updateUrlParams]
  );

  // 검색어 변경
  const setKeyword = useCallback(
    (keyword: string) => {
      const newFilters: ISettlementFilterParams = {
        ...filters,
        keyword: keyword || undefined,
        page: 1,
      };
      setFiltersState(newFilters);
      updateUrlParams(preset, newFilters);
    },
    [filters, preset, updateUrlParams]
  );

  // 정렬 변경
  const setSort = useCallback(
    (field: SettlementSortField, order?: 'asc' | 'desc') => {
      const newOrder = order || (filters.sortField === field && filters.sortOrder === 'desc' ? 'asc' : 'desc');
      const newFilters: ISettlementFilterParams = {
        ...filters,
        sortField: field,
        sortOrder: newOrder,
        page: 1,
      };
      setFiltersState(newFilters);
      updateUrlParams(preset, newFilters);
    },
    [filters, preset, updateUrlParams]
  );

  // 페이지 변경
  const setPage = useCallback(
    (page: number) => {
      const newFilters: ISettlementFilterParams = { ...filters, page };
      setFiltersState(newFilters);
      updateUrlParams(preset, newFilters);
    },
    [filters, preset, updateUrlParams]
  );

  // 페이지 사이즈 변경
  const setPageSize = useCallback(
    (size: number) => {
      const newFilters: ISettlementFilterParams = { ...filters, pageSize: size, page: 1 };
      setFiltersState(newFilters);
      updateUrlParams(preset, newFilters);
    },
    [filters, preset, updateUrlParams]
  );

  // 필터 초기화
  const resetFilters = useCallback(() => {
    const defaultState = getDefaultState();
    setPresetState(defaultState.preset);
    setDateRangeState(defaultState.dateRange);
    setFiltersState(defaultState.filters);
    updateUrlParams(defaultState.preset, defaultState.filters);
  }, [updateUrlParams]);

  // 날짜 범위 라벨
  const dateRangeLabel = useMemo(() => {
    if (preset === 'custom') {
      return getDateRangeLabel(dateRange.startDate, dateRange.endDate);
    }
    const option = DATE_PRESET_OPTIONS.find((o) => o.value === preset);
    return option?.label || '이번 달';
  }, [preset, dateRange]);

  return {
    filters,
    dateRange,
    preset,
    setPreset,
    setCustomDateRange,
    setKeyword,
    setSort,
    setPage,
    setPageSize,
    resetFilters,
    dateRangeLabel,
    isCustomRange: preset === 'custom',
  };
}

export default useSettlementFilter;
