import { useState, useRef, useEffect } from 'react';
import {
  CalendarDays,
  Filter,
  Search,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  RotateCcw,
} from 'lucide-react';
import {
  StatsFilterBarProps,
  DatePreset,
  DATE_PRESET_OPTIONS,
  SortField,
} from '../types/statistics.types';

export function StatsFilterBar({
  filters,
  onFilterChange,
  sortOptions,
  showSearch = true,
  searchPlaceholder = '검색...',
}: StatsFilterBarProps) {
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [showSortFilter, setShowSortFilter] = useState(false);
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [searchInput, setSearchInput] = useState(filters.searchQuery);

  const dateFilterRef = useRef<HTMLDivElement>(null);
  const sortFilterRef = useRef<HTMLDivElement>(null);

  // 외부 클릭 시 드롭다운 닫기
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dateFilterRef.current && !dateFilterRef.current.contains(event.target as Node)) {
        setShowDateFilter(false);
      }
      if (sortFilterRef.current && !sortFilterRef.current.contains(event.target as Node)) {
        setShowSortFilter(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 검색 디바운싱
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== filters.searchQuery) {
        onFilterChange({ searchQuery: searchInput, page: 1 });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, filters.searchQuery, onFilterChange]);

  const handleDatePresetChange = (preset: DatePreset) => {
    if (preset !== 'custom') {
      onFilterChange({ preset, page: 1 });
      setShowDateFilter(false);
    } else {
      // custom 선택 시 날짜 입력 UI 표시 유지
      onFilterChange({ preset });
    }
  };

  const handleApplyCustomDate = () => {
    if (customStartDate && customEndDate) {
      onFilterChange({
        preset: 'custom',
        dateRange: {
          start: new Date(customStartDate),
          end: new Date(customEndDate),
        },
        page: 1,
      });
      setShowDateFilter(false);
    }
  };

  const handleSortChange = (field: SortField) => {
    const newOrder =
      filters.sortField === field && filters.sortOrder === 'desc' ? 'asc' : 'desc';
    onFilterChange({ sortField: field, sortOrder: newOrder, page: 1 });
    setShowSortFilter(false);
  };

  const getCurrentDateRangeLabel = () => {
    if (filters.preset === 'custom') {
      const start = filters.dateRange.start.toISOString().split('T')[0];
      const end = filters.dateRange.end.toISOString().split('T')[0];
      return `${start} ~ ${end}`;
    }
    return DATE_PRESET_OPTIONS.find((opt) => opt.value === filters.preset)?.label || '최근 7일';
  };

  const getCurrentSortLabel = () => {
    const option = sortOptions.find((opt) => opt.field === filters.sortField);
    return option?.label || '정렬';
  };

  const handleReset = () => {
    setSearchInput('');
    onFilterChange({
      preset: '7days',
      sortField: 'totalDispatches',
      sortOrder: 'desc',
      searchQuery: '',
      page: 1,
    });
  };

  const hasActiveFilters =
    filters.preset !== '7days' ||
    filters.sortField !== 'totalDispatches' ||
    filters.sortOrder !== 'desc' ||
    filters.searchQuery !== '';

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* 날짜 필터 */}
      <div className="relative" ref={dateFilterRef}>
        <button
          onClick={() => setShowDateFilter(!showDateFilter)}
          className="flex items-center gap-2 px-4 py-2 bg-white border rounded-lg hover:bg-gray-50 text-gray-700 transition-colors"
        >
          <CalendarDays className="w-4 h-4" />
          <span className="text-sm">{getCurrentDateRangeLabel()}</span>
          <ChevronDown className={`w-4 h-4 transition-transform ${showDateFilter ? 'rotate-180' : ''}`} />
        </button>

        {showDateFilter && (
          <div className="absolute left-0 mt-2 w-72 bg-white rounded-xl shadow-lg border z-20">
            <div className="p-4">
              <h4 className="font-medium text-gray-900 mb-3">기간 선택</h4>
              <div className="space-y-1">
                {DATE_PRESET_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleDatePresetChange(option.value)}
                    className={`w-full text-left px-3 py-2 rounded-lg transition-colors text-sm ${
                      filters.preset === option.value
                        ? 'bg-blue-100 text-blue-700 font-medium'
                        : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              {filters.preset === 'custom' && (
                <div className="mt-4 pt-4 border-t space-y-3">
                  <div>
                    <label className="block text-sm text-gray-600 mb-1">시작일</label>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 mb-1">종료일</label>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <button
                    onClick={handleApplyCustomDate}
                    disabled={!customStartDate || !customEndDate}
                    className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                  >
                    적용
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 정렬 필터 */}
      <div className="relative" ref={sortFilterRef}>
        <button
          onClick={() => setShowSortFilter(!showSortFilter)}
          className="flex items-center gap-2 px-4 py-2 bg-white border rounded-lg hover:bg-gray-50 text-gray-700 transition-colors"
        >
          <ArrowUpDown className="w-4 h-4" />
          <span className="text-sm">{getCurrentSortLabel()}</span>
          {filters.sortOrder === 'desc' ? (
            <ArrowDown className="w-3 h-3" />
          ) : (
            <ArrowUp className="w-3 h-3" />
          )}
        </button>

        {showSortFilter && (
          <div className="absolute left-0 mt-2 w-56 bg-white rounded-xl shadow-lg border z-20">
            <div className="p-2">
              {sortOptions.map((option) => (
                <button
                  key={option.field}
                  onClick={() => handleSortChange(option.field)}
                  className={`w-full text-left px-3 py-2 rounded-lg transition-colors text-sm ${
                    filters.sortField === option.field
                      ? 'bg-blue-100 text-blue-700'
                      : 'hover:bg-gray-100 text-gray-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{option.label}</p>
                      <p className="text-xs text-gray-500">{option.description}</p>
                    </div>
                    {filters.sortField === option.field && (
                      <span>
                        {filters.sortOrder === 'desc' ? (
                          <ArrowDown className="w-4 h-4" />
                        ) : (
                          <ArrowUp className="w-4 h-4" />
                        )}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 검색 */}
      {showSearch && (
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-10 pr-10 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          {searchInput && (
            <button
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* 초기화 버튼 */}
      {hasActiveFilters && (
        <button
          onClick={handleReset}
          className="flex items-center gap-1.5 px-3 py-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors text-sm"
        >
          <RotateCcw className="w-4 h-4" />
          <span>초기화</span>
        </button>
      )}
    </div>
  );
}

// ========================================
// Tab Navigation (탭 네비게이션)
// ========================================
interface TabItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
}

interface TabNavigationProps {
  tabs: TabItem[];
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export function TabNavigation({ tabs, activeTab, onTabChange }: TabNavigationProps) {
  return (
    <div className="flex gap-1 border-b">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onTabChange(tab.key)}
          className={`px-4 py-3 font-medium border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === tab.key
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

// ========================================
// Page Size Selector (페이지 크기 선택)
// ========================================
interface PageSizeSelectorProps {
  value: number;
  onChange: (size: number) => void;
  options?: number[];
}

export function PageSizeSelector({
  value,
  onChange,
  options = [10, 20, 50, 100],
}: PageSizeSelectorProps) {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-600">
      <span>표시:</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="px-2 py-1 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
      >
        {options.map((size) => (
          <option key={size} value={size}>
            {size}개
          </option>
        ))}
      </select>
    </div>
  );
}
