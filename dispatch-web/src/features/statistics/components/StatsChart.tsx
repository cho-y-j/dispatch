import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Line,
} from 'recharts';
import { StatusDistributionData, DailyChartData } from '../types/statistics.types';

// ========================================
// Common Chart Colors
// ========================================
export const CHART_COLORS = {
  primary: '#3B82F6',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  purple: '#8B5CF6',
  gray: '#6B7280',
};

export const PIE_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

// ========================================
// Daily Trend Area Chart (일별 추이 차트)
// ========================================
interface DailyTrendChartProps {
  data: DailyChartData[];
  height?: number;
  showCancelled?: boolean;
}

export function DailyTrendChart({ data, height = 288, showCancelled = true }: DailyTrendChartProps) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="colorDispatches" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CHART_COLORS.primary} stopOpacity={0.3} />
              <stop offset="95%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CHART_COLORS.success} stopOpacity={0.3} />
              <stop offset="95%" stopColor={CHART_COLORS.success} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
          <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
          <YAxis tick={{ fontSize: 12 }} stroke="#9CA3AF" />
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid #E5E7EB',
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
            }}
          />
          <Legend />
          <Area
            type="monotone"
            dataKey="dispatches"
            name="배차"
            stroke={CHART_COLORS.primary}
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#colorDispatches)"
          />
          <Area
            type="monotone"
            dataKey="completed"
            name="완료"
            stroke={CHART_COLORS.success}
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#colorCompleted)"
          />
          {showCancelled && (
            <Line
              type="monotone"
              dataKey="cancelled"
              name="취소"
              stroke={CHART_COLORS.danger}
              strokeWidth={2}
              dot={{ fill: CHART_COLORS.danger }}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ========================================
// Status Distribution Pie Chart (상태 분포 차트)
// ========================================
interface StatusPieChartProps {
  data: StatusDistributionData[];
  height?: number;
  showLegend?: boolean;
  innerRadius?: number;
  outerRadius?: number;
}

export function StatusPieChart({
  data,
  height = 288,
  showLegend = true,
  innerRadius = 60,
  outerRadius = 100,
}: StatusPieChartProps) {
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data as any}
              cx="50%"
              cy="50%"
              innerRadius={innerRadius}
              outerRadius={outerRadius}
              paddingAngle={2}
              dataKey="value"
              label={({ name, percent }: { name?: string; percent?: number }) =>
                `${name ?? ''} ${((percent ?? 0) * 100).toFixed(0)}%`
              }
              labelLine={false}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => [`${value}건`, '']}
              contentStyle={{
                borderRadius: '8px',
                border: '1px solid #E5E7EB',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      {showLegend && (
        <div className="flex flex-wrap justify-center gap-4 mt-4">
          {data.map((entry, index) => (
            <div key={index} className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-sm text-gray-600">{entry.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ========================================
// Horizontal Bar Chart (수평 바 차트)
// ========================================
interface HorizontalBarData {
  name: string;
  value: number;
  subValue?: number;
}

interface HorizontalBarChartProps {
  data: HorizontalBarData[];
  height?: number;
  primaryKey?: string;
  secondaryKey?: string;
  primaryColor?: string;
  secondaryColor?: string;
  valueFormatter?: (value: number) => string;
}

export function HorizontalBarChart({
  data,
  height = 288,
  primaryKey = '완료',
  secondaryKey,
  primaryColor = CHART_COLORS.success,
  secondaryColor = CHART_COLORS.danger,
  valueFormatter,
}: HorizontalBarChartProps) {
  const chartData = data.map((item) => ({
    name: item.name,
    [primaryKey]: item.value,
    ...(secondaryKey && item.subValue !== undefined ? { [secondaryKey]: item.subValue } : {}),
  }));

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
          <XAxis type="number" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
          <YAxis
            dataKey="name"
            type="category"
            tick={{ fontSize: 12 }}
            stroke="#9CA3AF"
            width={80}
          />
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid #E5E7EB',
            }}
            formatter={(value) =>
              valueFormatter ? [valueFormatter(value as number), ''] : [value, '']
            }
          />
          <Legend />
          <Bar dataKey={primaryKey} fill={primaryColor} radius={[0, 4, 4, 0]} />
          {secondaryKey && (
            <Bar dataKey={secondaryKey} fill={secondaryColor} radius={[0, 4, 4, 0]} />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ========================================
// Vertical Bar Chart (수직 바 차트)
// ========================================
interface VerticalBarChartProps {
  data: HorizontalBarData[];
  height?: number;
  primaryKey?: string;
  secondaryKey?: string;
  primaryColor?: string;
  secondaryColor?: string;
}

export function VerticalBarChart({
  data,
  height = 288,
  primaryKey = '총배차',
  secondaryKey = '완료',
  primaryColor = CHART_COLORS.primary,
  secondaryColor = CHART_COLORS.success,
}: VerticalBarChartProps) {
  const chartData = data.map((item) => ({
    name: item.name,
    [primaryKey]: item.value,
    ...(secondaryKey && item.subValue !== undefined ? { [secondaryKey]: item.subValue } : {}),
  }));

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#9CA3AF" />
          <YAxis tick={{ fontSize: 12 }} stroke="#9CA3AF" />
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid #E5E7EB',
            }}
          />
          <Legend />
          <Bar dataKey={primaryKey} fill={primaryColor} radius={[4, 4, 0, 0]} />
          {secondaryKey && (
            <Bar dataKey={secondaryKey} fill={secondaryColor} radius={[4, 4, 0, 0]} />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ========================================
// Simple Pie Chart (단순 파이 차트)
// ========================================
interface SimplePieData {
  name: string;
  value: number;
}

interface SimplePieChartProps {
  data: SimplePieData[];
  height?: number;
  colors?: string[];
}

export function SimplePieChart({
  data,
  height = 288,
  colors = PIE_COLORS,
}: SimplePieChartProps) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data as any}
            cx="50%"
            cy="50%"
            outerRadius={100}
            dataKey="value"
            label={({ name, value }: { name?: string; value?: number }) => `${name ?? ''}: ${value ?? 0}명`}
          >
            {data.map((_, index) => (
              <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

// ========================================
// Chart Card Wrapper (차트 카드 래퍼)
// ========================================
interface ChartCardProps {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}

export function ChartCard({ title, children, action }: ChartCardProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

// ========================================
// Empty Chart State (데이터 없음 상태)
// ========================================
interface EmptyChartStateProps {
  message?: string;
  height?: number;
}

export function EmptyChartState({
  message = '데이터가 없습니다',
  height = 288,
}: EmptyChartStateProps) {
  return (
    <div
      style={{ height }}
      className="flex items-center justify-center text-gray-500"
    >
      {message}
    </div>
  );
}
