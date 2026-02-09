import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMyDispatches, getAllDispatches } from '../api/dispatch';
import { getPendingDrivers } from '../api/admin';
import { Dispatch, Driver, UserRole, DispatchStatus, DispatchStatusLabels, EquipmentTypeLabels } from '../types';
import DispatchDetailModal from '../components/DispatchDetailModal';
import {
  FileText,
  Users,
  Clock,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  CalendarDays,
  MapPin,
  Truck,
  User,
} from 'lucide-react';
import dayjs from 'dayjs';

type DateFilter = 'today' | 'tomorrow' | 'week' | 'custom';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [pendingDrivers, setPendingDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);

  // Date filter
  const [dateFilter, setDateFilter] = useState<DateFilter>('today');
  const [customDate, setCustomDate] = useState(dayjs().format('YYYY-MM-DD'));

  // Status filter (clicking stat cards)
  type StatusFilter = 'all' | 'open' | 'matched' | 'inProgress' | 'completed';
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const isAdmin = user?.role === UserRole.ADMIN;

  useEffect(() => {
    const fetchData = async () => {
      try {
        const dispatchResponse = isAdmin
          ? await getAllDispatches()
          : await getMyDispatches();

        if (dispatchResponse.success && dispatchResponse.data) {
          setDispatches(dispatchResponse.data);
        }

        if (isAdmin) {
          const driversResponse = await getPendingDrivers();
          if (driversResponse.success && driversResponse.data) {
            setPendingDrivers(driversResponse.data);
          }
        }
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [isAdmin]);

  const today = dayjs().format('YYYY-MM-DD');
  const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD');
  // 이번 주: 월~일 기준
  const weekStart = dayjs().startOf('week').add(1, 'day').format('YYYY-MM-DD'); // 월요일 (dayjs startOf('week') = 일요일)
  const weekEnd = dayjs().startOf('week').add(7, 'day').format('YYYY-MM-DD'); // 일요일

  // Get date range based on filter
  const getDateRange = (): { start: string; end: string; label: string } => {
    switch (dateFilter) {
      case 'today':
        return { start: today, end: today, label: '오늘' };
      case 'tomorrow':
        return { start: tomorrow, end: tomorrow, label: '내일' };
      case 'week':
        return { start: weekStart, end: weekEnd, label: '이번 주' };
      case 'custom':
        return { start: customDate, end: customDate, label: dayjs(customDate).format('MM/DD (ddd)') };
    }
  };

  const dateRange = getDateRange();

  // Filter dispatches by date range (current ~ future, all statuses except CANCELLED for stats)
  const filteredDispatches = dispatches.filter(
    (d) => d.workDate >= dateRange.start && d.workDate <= dateRange.end
  );

  // Active = not cancelled
  const activeFiltered = filteredDispatches.filter((d) => d.status !== DispatchStatus.CANCELLED);

  const stats = {
    total: activeFiltered.length,
    open: activeFiltered.filter((d) => d.status === DispatchStatus.OPEN).length,
    matched: activeFiltered.filter(
      (d) => d.status === DispatchStatus.MATCHED || d.status === DispatchStatus.DEPARTED
    ).length,
    inProgress: activeFiltered.filter((d) => d.status === DispatchStatus.IN_PROGRESS).length,
    completed: activeFiltered.filter((d) => d.status === DispatchStatus.COMPLETED).length,
  };

  // Overall future stats (for the summary line)
  const allFutureActive = dispatches.filter(
    (d) => d.workDate >= today && d.status !== DispatchStatus.CANCELLED
  );

  // Apply status filter
  const statusFilteredDispatches = filteredDispatches.filter((d) => {
    switch (statusFilter) {
      case 'open':
        return d.status === DispatchStatus.OPEN;
      case 'matched':
        return d.status === DispatchStatus.MATCHED || d.status === DispatchStatus.DEPARTED;
      case 'inProgress':
        return d.status === DispatchStatus.IN_PROGRESS;
      case 'completed':
        return d.status === DispatchStatus.COMPLETED;
      default:
        return true;
    }
  });

  // Sort by workDate then workTime
  const sortedDispatches = [...statusFilteredDispatches].sort((a, b) => {
    const dateCompare = a.workDate.localeCompare(b.workDate);
    if (dateCompare !== 0) return dateCompare;
    return (a.workTime || '').localeCompare(b.workTime || '');
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">대시보드</h1>
        <p className="text-sm text-gray-500">
          전체 예정 배차 <span className="font-bold text-blue-600">{allFutureActive.length}</span>건
        </p>
      </div>

      {/* Date Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <DateFilterButton
          active={dateFilter === 'today'}
          onClick={() => setDateFilter('today')}
          label="오늘"
          sub={dayjs().format('MM/DD')}
        />
        <DateFilterButton
          active={dateFilter === 'tomorrow'}
          onClick={() => setDateFilter('tomorrow')}
          label="내일"
          sub={dayjs().add(1, 'day').format('MM/DD')}
        />
        <DateFilterButton
          active={dateFilter === 'week'}
          onClick={() => setDateFilter('week')}
          label="이번 주"
          sub={`${dayjs().startOf('week').add(1, 'day').format('MM/DD')}~${dayjs().startOf('week').add(7, 'day').format('MM/DD')}`}
        />
        <div className="relative flex items-center">
          <button
            onClick={() => setDateFilter('custom')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors min-h-[44px] ${
              dateFilter === 'custom'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-50 border'
            }`}
          >
            <CalendarDays size={16} />
            날짜 선택
          </button>
          {dateFilter === 'custom' && (
            <input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="ml-2 px-3 py-2 border rounded-lg text-sm min-h-[44px] focus:ring-2 focus:ring-blue-500 outline-none"
            />
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard title="전체" value={stats.total} icon={FileText} color="blue"
          active={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
        <StatCard title="대기 중" value={stats.open} icon={Clock} color="yellow"
          active={statusFilter === 'open'} onClick={() => setStatusFilter('open')} />
        <StatCard title="매칭/출발" value={stats.matched} icon={CheckCircle} color="green"
          active={statusFilter === 'matched'} onClick={() => setStatusFilter('matched')} />
        <StatCard title="작업 중" value={stats.inProgress} icon={AlertCircle} color="orange"
          active={statusFilter === 'inProgress'} onClick={() => setStatusFilter('inProgress')} />
        <StatCard title="완료" value={stats.completed} icon={CheckCircle} color="gray"
          active={statusFilter === 'completed'} onClick={() => setStatusFilter('completed')} />
      </div>

      {/* Admin: Pending Drivers Alert */}
      {isAdmin && pendingDrivers.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Users className="text-yellow-600" size={24} />
              <div>
                <p className="font-medium text-yellow-800">
                  승인 대기 중인 기사가 {pendingDrivers.length}명 있습니다
                </p>
                <p className="text-sm text-yellow-600">
                  기사 승인 페이지에서 확인해주세요.
                </p>
              </div>
            </div>
            <Link
              to="/drivers"
              className="flex items-center gap-1 text-yellow-700 hover:text-yellow-900 font-medium min-h-[44px]"
            >
              확인하기 <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      )}

      {/* Dispatch List */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-4 border-b flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">
            {dateRange.label} 배차
            {statusFilter !== 'all' && (
              <span className="ml-1 text-blue-600">
                ({statusFilter === 'open' ? '대기 중' : statusFilter === 'matched' ? '매칭/출발' : statusFilter === 'inProgress' ? '작업 중' : '완료'})
              </span>
            )}
            <span className="ml-2 text-sm font-normal text-gray-500">
              {sortedDispatches.length}건
            </span>
          </h2>
          <Link
            to="/dispatches"
            className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1 min-h-[44px]"
          >
            전체 보기 <ArrowRight size={16} />
          </Link>
        </div>
        <div className="divide-y">
          {sortedDispatches.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              {dateRange.label}에 해당하는 배차가 없습니다.
            </div>
          ) : (
            sortedDispatches.map((dispatch) => (
              <DispatchRow
                key={dispatch.id}
                dispatch={dispatch}
                showDate={dateFilter === 'week' || dateFilter === 'custom'}
                onClick={() => setSelectedDispatch(dispatch)}
              />
            ))
          )}
        </div>
      </div>

      {/* 배차 상세 모달 */}
      {selectedDispatch && (
        <DispatchDetailModal
          dispatch={selectedDispatch}
          onClose={() => setSelectedDispatch(null)}
        />
      )}
    </div>
  );
}

function DateFilterButton({
  active,
  onClick,
  label,
  sub,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  sub: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors min-h-[44px] ${
        active
          ? 'bg-blue-600 text-white'
          : 'bg-white text-gray-600 hover:bg-gray-50 border'
      }`}
    >
      <div>{label}</div>
      <div className={`text-xs ${active ? 'text-blue-200' : 'text-gray-400'}`}>{sub}</div>
    </button>
  );
}

function DispatchRow({
  dispatch,
  showDate,
  onClick,
}: {
  dispatch: Dispatch;
  showDate: boolean;
  onClick: () => void;
}) {
  const driverName = (dispatch.match as any)?.driverName || dispatch.match?.driver?.name;

  return (
    <button
      onClick={onClick}
      className="block w-full text-left p-4 hover:bg-gray-50 transition-colors cursor-pointer min-h-[44px]"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            {dispatch.codeNumber && (
              <span className="text-xs text-gray-500 font-mono">#{dispatch.codeNumber}</span>
            )}
            <span className="text-xs px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded font-medium">
              {EquipmentTypeLabels[dispatch.equipmentType]}
            </span>
            {dispatch.isUrgent && (
              <span className="text-xs px-1.5 py-0.5 bg-red-100 text-red-700 rounded font-medium flex items-center gap-0.5">
                <AlertCircle size={10} />긴급
              </span>
            )}
          </div>
          <div className="flex items-start gap-1.5 mb-1">
            <MapPin size={14} className="mt-0.5 text-gray-400 flex-shrink-0" />
            <p className="font-medium text-gray-900 truncate">{dispatch.siteAddress}</p>
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span className="flex items-center gap-1">
              <Clock size={12} />
              {showDate && dayjs(dispatch.workDate).format('MM/DD ')}{dispatch.workTime?.slice(0, 5)}
            </span>
            {dispatch.price && (
              <span className="text-green-600 font-medium">{dispatch.price.toLocaleString()}원</span>
            )}
            {driverName && (
              <span className="flex items-center gap-1">
                <User size={12} />
                {driverName}
              </span>
            )}
            {dispatch.companyName && (
              <span className="text-purple-600">{dispatch.companyName}</span>
            )}
          </div>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0 ${getStatusStyle(
            dispatch.status
          )}`}
        >
          {DispatchStatusLabels[dispatch.status]}
        </span>
      </div>
    </button>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  color,
  active,
  onClick,
}: {
  title: string;
  value: number;
  icon: typeof FileText;
  color: 'blue' | 'yellow' | 'orange' | 'green' | 'gray';
  active?: boolean;
  onClick?: () => void;
}) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    orange: 'bg-orange-50 text-orange-600',
    green: 'bg-green-50 text-green-600',
    gray: 'bg-gray-50 text-gray-600',
  };

  return (
    <div
      onClick={onClick}
      className={`rounded-lg shadow p-3 cursor-pointer transition-all min-h-[44px] ${
        active ? 'bg-blue-600 ring-2 ring-blue-600' : 'bg-white hover:shadow-md'
      }`}
    >
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${active ? 'bg-white/20' : colors[color]}`}>
          <Icon size={18} className={active ? 'text-white' : ''} />
        </div>
        <div>
          <p className={`text-xs ${active ? 'text-blue-200' : 'text-gray-500'}`}>{title}</p>
          <p className={`text-xl font-bold ${active ? 'text-white' : 'text-gray-900'}`}>{value}</p>
        </div>
      </div>
    </div>
  );
}

function getStatusStyle(status: DispatchStatus) {
  switch (status) {
    case DispatchStatus.OPEN:
      return 'bg-green-100 text-green-800';
    case DispatchStatus.MATCHED:
      return 'bg-blue-100 text-blue-800';
    case DispatchStatus.DEPARTED:
      return 'bg-purple-100 text-purple-800';
    case DispatchStatus.IN_PROGRESS:
      return 'bg-orange-100 text-orange-800';
    case DispatchStatus.COMPLETED:
      return 'bg-gray-100 text-gray-800';
    case DispatchStatus.CANCELLED:
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}
