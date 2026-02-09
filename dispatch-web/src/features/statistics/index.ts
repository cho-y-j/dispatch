// Statistics Feature - Public API

// Types - Statistics (기존 통계)
export {
  type StatsUserType,
  type SortField,
  type SortOrder,
  type DatePreset,
  type DateRange,
  type StatsFilterState,
  DEFAULT_FILTER_STATE,
  type SortOption,
  DRIVER_SORT_OPTIONS,
  COMPANY_SORT_OPTIONS,
  type DatePresetOption,
  DATE_PRESET_OPTIONS as STATS_DATE_PRESET_OPTIONS,  // 이름 변경으로 충돌 방지
  type StatsDashboardProps,
  type ExtendedDriverStatistics,
  type ExtendedCompanyStatistics,
  type ScopedDriverStatistics,
  type TableColumn,
  type PaginationState,
  type PaginatedResult,
  type DailyChartData,
  type StatusDistributionData,
  type GradeDistributionData,
  type WorkConfirmationModalState,
  type StatsCardProps,
  type StatsFilterBarProps,
  type StatsTableProps,
} from './types/statistics.types';

// Types - Settlement (정산 시스템)
export * from './types/settlement.types';

// Hooks
export { useStatsFilter, useFilteredData } from './hooks/useStatsFilter';
export { useSettlementFilter } from './hooks/useSettlementFilter';

// Utils
export * from './utils/statsCalculations';
export * from './utils/exportUtils';

// Components
export { StatsDashboard, default as StatsDashboardDefault } from './components/StatsDashboard';
export {
  StatsCard,
  MiniStatsCard,
  StatsSummaryRow,
  CompletionRateBar,
  TodayStatsCard,
  PendingAlertCard,
} from './components/StatsCard';
export {
  StatsFilterBar,
  TabNavigation,
  PageSizeSelector,
} from './components/StatsFilterBar';
export {
  StatsTable,
  TablePagination,
  StatusBadge,
  WarningBadge,
  RatingDisplay,
  CountDisplay,
  ActiveStatus,
} from './components/StatsTable';
export {
  DailyTrendChart,
  StatusPieChart,
  HorizontalBarChart,
  VerticalBarChart,
  SimplePieChart,
  ChartCard,
  EmptyChartState,
  CHART_COLORS,
  PIE_COLORS,
} from './components/StatsChart';

// Settlement Components
export { DateRangePicker } from './components/DateRangePicker';
export { SettlementTab } from './components/SettlementTab';
export { DriverSettlementDetail } from './components/DriverSettlementDetail';
export { DriverFinancialStatsTab } from './components/DriverFinancialStatsTab';
