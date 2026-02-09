import { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import {
  DatePresetType,
  DATE_PRESET_OPTIONS,
  formatDateToISO,
  getDateRangeLabel,
} from '../types/settlement.types';

interface DateRangePickerProps {
  startDate: Date;
  endDate: Date;
  preset: DatePresetType;
  onPresetChange: (preset: DatePresetType) => void;
  onDateChange: (startDate: Date, endDate: Date) => void;
  minDate?: Date;
  maxDate?: Date;
}

export function DateRangePicker({
  startDate,
  endDate,
  preset,
  onPresetChange,
  onDateChange,
  minDate,
  maxDate = new Date(),
}: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectingStart, setSelectingStart] = useState(true);
  const [tempStartDate, setTempStartDate] = useState(startDate);
  const [tempEndDate, setTempEndDate] = useState(endDate);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 외부 클릭 시 닫기
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setShowCalendar(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 프리셋 선택 시
  const handlePresetSelect = (selectedPreset: DatePresetType) => {
    if (selectedPreset === 'custom') {
      setShowCalendar(true);
      setSelectingStart(true);
      setTempStartDate(startDate);
      setTempEndDate(endDate);
    } else {
      const option = DATE_PRESET_OPTIONS.find((o) => o.value === selectedPreset);
      if (option) {
        const range = option.getRange();
        onDateChange(range.startDate, range.endDate);
        onPresetChange(selectedPreset);
        setIsOpen(false);
        setShowCalendar(false);
      }
    }
  };

  // 캘린더에서 날짜 선택
  const handleDateSelect = (date: Date) => {
    if (selectingStart) {
      setTempStartDate(date);
      setTempEndDate(date);
      setSelectingStart(false);
    } else {
      if (date < tempStartDate) {
        setTempStartDate(date);
        setTempEndDate(tempStartDate);
      } else {
        setTempEndDate(date);
      }
      // 적용
      const finalStart = date < tempStartDate ? date : tempStartDate;
      const finalEnd = date < tempStartDate ? tempStartDate : date;
      onDateChange(finalStart, finalEnd);
      onPresetChange('custom');
      setIsOpen(false);
      setShowCalendar(false);
    }
  };

  // 현재 선택된 프리셋 라벨
  const currentLabel =
    preset === 'custom'
      ? getDateRangeLabel(startDate, endDate)
      : DATE_PRESET_OPTIONS.find((o) => o.value === preset)?.label || '이번 달';

  return (
    <div className="relative" ref={dropdownRef}>
      {/* 트리거 버튼 */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors min-w-[200px]"
      >
        <Calendar className="w-4 h-4 text-gray-500" />
        <span className="text-sm font-medium text-gray-700 flex-1 text-left">{currentLabel}</span>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* 드롭다운 */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-lg z-50 min-w-[320px]">
          <div className="flex">
            {/* 프리셋 목록 */}
            <div className="border-r border-gray-100 p-2 w-36">
              <p className="text-xs text-gray-500 font-medium px-2 py-1 mb-1">기간 선택</p>
              {DATE_PRESET_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  onClick={() => handlePresetSelect(option.value)}
                  className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors ${
                    preset === option.value
                      ? 'bg-blue-50 text-blue-700 font-medium'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {/* 캘린더 (custom 선택 시) */}
            {showCalendar && (
              <div className="p-4">
                <MiniCalendar
                  month={calendarMonth}
                  onMonthChange={setCalendarMonth}
                  onDateSelect={handleDateSelect}
                  startDate={tempStartDate}
                  endDate={tempEndDate}
                  selectingStart={selectingStart}
                  minDate={minDate}
                  maxDate={maxDate}
                />
                <div className="mt-3 pt-3 border-t border-gray-100">
                  <p className="text-xs text-gray-500 text-center">
                    {selectingStart ? '시작일을 선택하세요' : '종료일을 선택하세요'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ========================================
// Mini Calendar Component
// ========================================
interface MiniCalendarProps {
  month: Date;
  onMonthChange: (date: Date) => void;
  onDateSelect: (date: Date) => void;
  startDate: Date;
  endDate: Date;
  selectingStart: boolean;
  minDate?: Date;
  maxDate?: Date;
}

function MiniCalendar({
  month,
  onMonthChange,
  onDateSelect,
  startDate,
  endDate,
  selectingStart,
  minDate,
  maxDate,
}: MiniCalendarProps) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();

  // 이전/다음 달 이동
  const goToPrevMonth = () => {
    onMonthChange(new Date(year, monthIndex - 1, 1));
  };

  const goToNextMonth = () => {
    onMonthChange(new Date(year, monthIndex + 1, 1));
  };

  // 해당 월의 날짜 배열 생성
  const getDaysInMonth = () => {
    const firstDay = new Date(year, monthIndex, 1);
    const lastDay = new Date(year, monthIndex + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startDayOfWeek = firstDay.getDay(); // 0 = Sunday

    const days: (Date | null)[] = [];

    // 앞쪽 빈 칸
    for (let i = 0; i < startDayOfWeek; i++) {
      days.push(null);
    }

    // 실제 날짜
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, monthIndex, day));
    }

    return days;
  };

  const days = getDaysInMonth();
  const weekDays = ['일', '월', '화', '수', '목', '금', '토'];

  // 날짜 비교 (시간 제외)
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const isInRange = (date: Date) => {
    if (!startDate || !endDate) return false;
    const d = date.getTime();
    const s = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()).getTime();
    const e = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()).getTime();
    return d >= s && d <= e;
  };

  const isDisabled = (date: Date) => {
    if (minDate && date < minDate) return true;
    if (maxDate && date > maxDate) return true;
    return false;
  };

  return (
    <div className="w-64">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={goToPrevMonth}
          className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ChevronLeft className="w-5 h-5 text-gray-600" />
        </button>
        <span className="font-semibold text-gray-800">
          {year}년 {monthIndex + 1}월
        </span>
        <button
          onClick={goToNextMonth}
          className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ChevronRight className="w-5 h-5 text-gray-600" />
        </button>
      </div>

      {/* 요일 헤더 */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {weekDays.map((day, idx) => (
          <div
            key={day}
            className={`text-center text-xs font-medium py-1 ${
              idx === 0 ? 'text-red-500' : idx === 6 ? 'text-blue-500' : 'text-gray-500'
            }`}
          >
            {day}
          </div>
        ))}
      </div>

      {/* 날짜 그리드 */}
      <div className="grid grid-cols-7 gap-1">
        {days.map((date, idx) => {
          if (!date) {
            return <div key={`empty-${idx}`} className="h-8" />;
          }

          const isStart = isSameDay(date, startDate);
          const isEnd = isSameDay(date, endDate);
          const inRange = isInRange(date);
          const disabled = isDisabled(date);
          const isToday = isSameDay(date, new Date());
          const dayOfWeek = date.getDay();

          return (
            <button
              key={date.toISOString()}
              onClick={() => !disabled && onDateSelect(date)}
              disabled={disabled}
              className={`
                h-8 text-sm rounded-lg transition-all relative
                ${disabled ? 'text-gray-300 cursor-not-allowed' : 'hover:bg-gray-100'}
                ${isStart || isEnd ? 'bg-blue-600 text-white hover:bg-blue-700' : ''}
                ${inRange && !isStart && !isEnd ? 'bg-blue-50' : ''}
                ${isToday && !isStart && !isEnd ? 'border border-blue-400' : ''}
                ${!disabled && !isStart && !isEnd && dayOfWeek === 0 ? 'text-red-500' : ''}
                ${!disabled && !isStart && !isEnd && dayOfWeek === 6 ? 'text-blue-500' : ''}
              `}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default DateRangePicker;
