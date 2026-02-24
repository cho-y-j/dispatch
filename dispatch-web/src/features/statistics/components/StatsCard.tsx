import { TrendingUp, TrendingDown } from 'lucide-react';
import { StatsCardProps } from '../types/statistics.types';

export function StatsCard({
  icon,
  title,
  value,
  bgColor = 'bg-white',
  iconBgColor = 'bg-white',
  trend,
  trendUp,
  subValue,
  onClick,
}: StatsCardProps) {
  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      className={`${bgColor} rounded-xl p-6 border transition-all ${
        onClick ? 'cursor-pointer hover:shadow-md hover:scale-[1.02]' : ''
      }`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className={`p-3 ${iconBgColor} rounded-lg shadow-sm`}>{icon}</div>
          <div className="text-left">
            <p className="text-sm text-gray-600">{title}</p>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            {subValue && <p className="text-sm text-gray-500 mt-0.5">{subValue}</p>}
          </div>
        </div>
        {trend && (
          <div
            className={`flex items-center gap-1 text-sm font-medium ${
              trendUp ? 'text-green-600' : 'text-orange-600'
            }`}
          >
            {trendUp !== undefined &&
              (trendUp ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              ))}
            <span>{trend}</span>
          </div>
        )}
      </div>
    </Wrapper>
  );
}

// ========================================
// Mini Stats Card (작은 버전)
// ========================================
interface MiniStatsCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  color?: 'blue' | 'green' | 'red' | 'orange' | 'purple' | 'gray';
}

const colorMap = {
  blue: 'bg-blue-50 text-blue-600',
  green: 'bg-green-50 text-green-600',
  red: 'bg-red-50 text-red-600',
  orange: 'bg-orange-50 text-orange-600',
  purple: 'bg-purple-50 text-purple-600',
  gray: 'bg-gray-50 text-gray-600',
};

export function MiniStatsCard({ label, value, icon, color = 'gray' }: MiniStatsCardProps) {
  return (
    <div className={`${colorMap[color]} rounded-lg p-4`}>
      <div className="flex items-center gap-2">
        {icon}
        <div>
          <p className="text-xs text-gray-500">{label}</p>
          <p className="text-lg font-bold">{value}</p>
        </div>
      </div>
    </div>
  );
}

// ========================================
// Stats Summary Row (가로 배열 요약)
// ========================================
interface StatsSummaryRowProps {
  items: Array<{
    label: string;
    value: string | number;
    color?: string;
  }>;
}

export function StatsSummaryRow({ items }: StatsSummaryRowProps) {
  return (
    <div className="flex flex-wrap gap-4">
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <span className="text-sm text-gray-500">{item.label}:</span>
          <span className={`font-semibold ${item.color || 'text-gray-900'}`}>{item.value}</span>
        </div>
      ))}
    </div>
  );
}

// ========================================
// Completion Rate Bar (완료율 바)
// ========================================
interface CompletionRateBarProps {
  rate: number;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function CompletionRateBar({ rate, showLabel = true, size = 'md' }: CompletionRateBarProps) {
  const getBarColor = () => {
    if (rate >= 80) return 'bg-green-500';
    if (rate >= 50) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const sizeClasses = {
    sm: 'h-1.5 w-12',
    md: 'h-2 w-16',
    lg: 'h-3 w-24',
  };

  return (
    <div className="flex items-center gap-2">
      <div className={`${sizeClasses[size]} bg-gray-200 rounded-full overflow-hidden`}>
        <div
          className={`h-full rounded-full transition-all ${getBarColor()}`}
          style={{ width: `${Math.min(rate, 100)}%` }}
        />
      </div>
      {showLabel && <span className="text-sm text-gray-600">{rate}%</span>}
    </div>
  );
}

// ========================================
// Today Stats Card (오늘 현황)
// ========================================
interface TodayStatsCardProps {
  todayDispatches: number;
  todayCompleted: number;
  todayCancelled: number;
}

export function TodayStatsCard({ todayDispatches, todayCompleted, todayCancelled }: TodayStatsCardProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border p-6">
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
        오늘의 현황
      </h3>
      <div className="grid grid-cols-3 gap-4">
        <div className="text-center p-4 bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl">
          <p className="text-3xl font-bold text-gray-900">{todayDispatches}</p>
          <p className="text-sm text-gray-600 mt-1">오늘 배차</p>
        </div>
        <div className="text-center p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-xl">
          <p className="text-3xl font-bold text-green-600">{todayCompleted}</p>
          <p className="text-sm text-gray-600 mt-1">완료</p>
        </div>
        <div className="text-center p-4 bg-gradient-to-br from-red-50 to-red-100 rounded-xl">
          <p className="text-3xl font-bold text-red-600">{todayCancelled}</p>
          <p className="text-sm text-gray-600 mt-1">취소</p>
        </div>
      </div>
    </div>
  );
}

// ========================================
// Pending Alert Card (대기 알림)
// ========================================
interface PendingAlertCardProps {
  pendingDrivers: number;
  pendingCompanies: number;
  onDriversClick?: () => void;
  onCompaniesClick?: () => void;
}

export function PendingAlertCard({
  pendingDrivers,
  pendingCompanies,
  onDriversClick,
  onCompaniesClick,
}: PendingAlertCardProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <button
        onClick={onDriversClick}
        className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-6 border border-amber-200 text-left hover:shadow-md transition-shadow"
      >
        <div className="flex items-center gap-4">
          <div className="p-3 bg-amber-200 rounded-full">
            <div className="w-6 h-6 flex items-center justify-center text-amber-700 font-bold">
              {pendingDrivers}
            </div>
          </div>
          <div>
            <p className="text-3xl font-bold text-amber-800">{pendingDrivers}</p>
            <p className="text-sm text-amber-700">장비 공급사 승인 대기</p>
          </div>
        </div>
      </button>
      <button
        onClick={onCompaniesClick}
        className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-6 border border-amber-200 text-left hover:shadow-md transition-shadow"
      >
        <div className="flex items-center gap-4">
          <div className="p-3 bg-amber-200 rounded-full">
            <div className="w-6 h-6 flex items-center justify-center text-amber-700 font-bold">
              {pendingCompanies}
            </div>
          </div>
          <div>
            <p className="text-3xl font-bold text-amber-800">{pendingCompanies}</p>
            <p className="text-sm text-amber-700">설치 협력사 승인 대기</p>
          </div>
        </div>
      </button>
    </div>
  );
}
