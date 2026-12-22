"use client";

import { useRenderSync } from "../hooks/useRenderSync";
import { useSmartLocale, useSmartTranslations } from "../hooks/useSmartTranslations";
import { useGlobalI18n } from "../contexts/GlobalI18nContext";
import { cn } from "../utils/cn";
import { useShadCNAnimations } from "../utils/animations";
import { Calendar } from "lucide-react";
import * as React from "react";
import { useId } from "react";
import { Popover } from "./Popover";
import { lunarToSolar, solarToLunar, type LunarDateValue } from "../utils/lunar";
import { getBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";
import {
  formControlFixedClass,
  formControlGroupOutlineClass,
  formControlLabelClass,
  formControlSizeStyles,
  type FormControlSize,
} from "../constants/form-control-size";
import {
  CalendarDay,
  CalendarEmptyCells,
  CalendarFooter,
  CalendarHeader,
  CalendarMonthGrid,
  CalendarWeekdays,
  CalendarYearGrid,
  DateInputTrigger,
  PickerChevron,
  RangeCalendarDay,
  RequiredProxyInput,
  SingleDatePickerField,
  datePickerSizeStyles,
  getDefaultWeekdayLabels,
  getPickerPopoverClassName,
  getRangeDayFlags,
  pickerTextSize,
  resolvePickerSize,
  useCalendarWheelNavigation,
  useSingleDateTextInput,
  type CalendarViewMode,
} from "./date-picker-shared";

export type LunarPickerValue = LunarDateValue;

export interface LunarDatePickerProps {
  id?: string;
  value?: LunarPickerValue;
  onChange: (date: LunarPickerValue | undefined) => void;
  /** Custom date display formatter function */
  formatDate?: (date: LunarPickerValue) => string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  size?: FormControlSize;
  label?: string;
  /** Custom class for label */
  labelClassName?: string;
  required?: boolean;
  todayLabel?: string;
  clearLabel?: string;
  weekdayLabels?: string[];
  /** Disable selecting past dates (before today) */
  disablePastDates?: boolean;
  /** Minimum selectable date (inclusive). Compared by day in local timezone. */
  minDate?: LunarPickerValue;
  /** Maximum selectable date (inclusive). Compared by day in local timezone. */
  maxDate?: LunarPickerValue;
  borderMode?: BorderMode;
  /** Resolve the document element that should receive the calendar portal. */
  getPortalContainer?: () => HTMLElement | null;
}

function toSolarDate(value: LunarPickerValue | undefined): Date | null {
  if (!value) return null;
  const solar = lunarToSolar({
    day: value.day,
    month: value.month,
    year: value.year,
    is_leap_month: value.is_leap_month,
  });
  if (!solar) return null;
  const date = new Date(solar + "T00:00:00");
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function isValidLunarDate(day: number, month: number, year: number, isLeapMonth: boolean): boolean {
  const solar = lunarToSolar({ day, month, year, is_leap_month: isLeapMonth });
  if (!solar) return false;
  const solarDate = new Date(`${solar}T00:00:00`);
  if (Number.isNaN(solarDate.getTime())) return false;
  const roundTrip = solarToLunar(solarDate);
  return roundTrip.day === day
    && roundTrip.month === month
    && roundTrip.year === year
    && roundTrip.is_leap_month === isLeapMonth;
}

function getValidDays(month: number, year: number, isLeapMonth: boolean): number[] {
  const days: number[] = [];
  for (let day = 1; day <= 30; day += 1) {
    if (isValidLunarDate(day, month, year, isLeapMonth)) {
      days.push(day);
    }
  }
  return days;
}

function getFirstWeekdayOfLunarMonth(month: number, year: number, isLeapMonth: boolean): number {
  const firstSolarDate = lunarToSolar({
    day: 1,
    month,
    year,
    is_leap_month: isLeapMonth,
  });

  if (!firstSolarDate) return 0;

  const solarDate = new Date(firstSolarDate + "T00:00:00");
  if (Number.isNaN(solarDate.getTime())) return 0;

  return solarDate.getDay();
}

function hasLeapVariant(month: number, year: number): boolean {
  return getValidDays(month, year, true).length > 0;
}

function getTodayLunarValue(): LunarDateValue {
  const today = new Date();
  const lunar = solarToLunar(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  return {
    day: lunar.day,
    month: lunar.month,
    year: lunar.year,
    is_leap_month: lunar.is_leap_month,
  };
}

function shiftMonth(month: number, year: number, delta: number) {
  const zeroBased = month - 1 + delta;
  const nextYear = year + Math.floor(zeroBased / 12);
  const normalizedMonth = ((zeroBased % 12) + 12) % 12 + 1;
  return { month: normalizedMonth, year: nextYear };
}

function parseLunarDateString(text: string): LunarPickerValue | undefined {
  if (!text) return undefined;
  const match = text.trim().match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})(?:\s*(L|Nhuận|Leap|윤달|閏月))?$/i);
  if (!match) return undefined;
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);
  const isLeap = !!match[4];

  if (isValidLunarDate(day, month, year, isLeap)) {
    return { day, month, year, is_leap_month: isLeap };
  }
  return undefined;
}

function formatLunarDateShort(value: LunarPickerValue, leapSuffix: string): string {
  if (!value) return "";
  const leapStr = value.is_leap_month ? ` ${leapSuffix}` : "";
  return `${String(value.day).padStart(2, "0")}/${String(value.month).padStart(2, "0")}/${value.year}${leapStr}`;
}

function isSameLunarDay(a: LunarPickerValue | null, b: LunarPickerValue | null) {
  if (!a || !b) return false;
  return a.day === b.day && a.month === b.month && a.year === b.year && a.is_leap_month === b.is_leap_month;
}

/** Local-midnight timestamp of a lunar date (0 when missing or invalid). */
function getLunarTime(d: LunarPickerValue | null | undefined) {
  return toSolarDate(d ?? undefined)?.getTime() ?? 0;
}

/** Lunar month/year/leap view state shared by both lunar pickers. */
function useLunarView(initial: LunarPickerValue) {
  // A single state object lets every update be functional, so several wheel steps
  // dispatched in one event each build on the previous month.
  const [viewState, setViewState] = React.useState({ month: initial.month, year: initial.year, leap: initial.is_leap_month });
  const { month: viewMonth, year: viewYear, leap: viewLeapMonth } = viewState;

  const showDate = React.useCallback((date: LunarPickerValue) => {
    setViewState({ month: date.month, year: date.year, leap: date.is_leap_month });
  }, []);
  const setViewMonth = React.useCallback((month: number) => setViewState((prev) => ({ ...prev, month })), []);
  const setViewYear = React.useCallback((year: number) => setViewState((prev) => ({ ...prev, year })), []);
  const setViewLeapMonth = React.useCallback(
    (leap: boolean | ((prev: boolean) => boolean)) =>
      setViewState((prev) => ({ ...prev, leap: typeof leap === "function" ? leap(prev.leap) : leap })),
    [],
  );

  const navigateMonth = React.useCallback((direction: "prev" | "next") => {
    setViewState((prev) => ({ ...shiftMonth(prev.month, prev.year, direction === "next" ? 1 : -1), leap: false }));
  }, []);

  const navigateYearRange = React.useCallback((direction: "prev" | "next") => {
    setViewState((prev) => ({ ...prev, year: prev.year + (direction === "next" ? 12 : -12) }));
  }, []);

  const canUseLeapMonth = React.useMemo(() => hasLeapVariant(viewMonth, viewYear), [viewMonth, viewYear]);
  const effectiveLeapMonth = canUseLeapMonth ? viewLeapMonth : false;

  return {
    viewMonth,
    setViewMonth,
    viewYear,
    setViewYear,
    setViewLeapMonth,
    showDate,
    navigateMonth,
    navigateYearRange,
    canUseLeapMonth,
    effectiveLeapMonth,
  };
}

type LunarView = ReturnType<typeof useLunarView>;

function LunarLeapToggle({ view, label }: { view: LunarView; label: string }) {
  return (
    <button
      type="button"
      onClick={() => view.setViewLeapMonth((prev) => !prev)}
      className={cn(
        "rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ml-1",
        view.effectiveLeapMonth ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}

/** Month and year quick selectors for the lunar pickers. */
function LunarQuickSelect({
  view,
  viewMode,
  setViewMode,
  locale,
}: {
  view: LunarView;
  viewMode: CalendarViewMode;
  setViewMode: (mode: CalendarViewMode) => void;
  locale: string;
}) {
  if (viewMode === "month") {
    return (
      <CalendarMonthGrid
        locale={locale}
        selectedIndex={view.viewMonth - 1}
        onSelect={(monthIndex) => {
          view.setViewMonth(monthIndex + 1);
          view.setViewLeapMonth(false);
          setViewMode("calendar");
        }}
      />
    );
  }
  if (viewMode === "year") {
    return (
      <CalendarYearGrid
        year={view.viewYear}
        onSelect={(year) => {
          view.setViewYear(year);
          setViewMode("month");
        }}
      />
    );
  }
  return null;
}

export const LunarDatePicker: React.FC<LunarDatePickerProps> = ({
  id,
  value,
  onChange,
  formatDate,
  placeholder,
  className,
  disabled = false,
  size: requestedSize = "md",
  label,
  labelClassName,
  required,
  todayLabel,
  clearLabel,
  weekdayLabels,
  disablePastDates = false,
  minDate,
  maxDate,
  borderMode,
  getPortalContainer,
}) => {
  const size = resolvePickerSize(requestedSize);
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.datePicker?.borderMode ?? globalConfig.input?.borderMode ?? globalConfig.borderMode ?? "smooth";
  const t = useSmartTranslations("DatePicker");
  const tv = useSmartTranslations("ValidationInput");
  const locale = useSmartLocale();
  const [isOpen, setIsOpen] = React.useState(false);

  const todayLunar = React.useMemo(() => getTodayLunarValue(), []);
  const view = useLunarView(value ?? todayLunar);

  const [viewMode, setViewMode] = React.useState<CalendarViewMode>("calendar");
  const [localRequiredError, setLocalRequiredError] = React.useState<string | undefined>();
  const triggerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const wheelContainerRef = React.useRef<HTMLDivElement>(null);

  const isDateDisabled = React.useCallback(
    (lunarDate: LunarPickerValue) => {
      if (!lunarDate) return false;
      const dayDate = toSolarDate(lunarDate);
      if (!dayDate) return false;

      if (disablePastDates) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (dayDate < today) return true;
      }

      const minDay = toSolarDate(minDate);
      if (minDay && dayDate < minDay) return true;
      const maxDay = toSolarDate(maxDate);
      if (maxDay && dayDate > maxDay) return true;
      return false;
    },
    [disablePastDates, maxDate, minDate],
  );

  // The leap suffix must be one parseLunarDateString accepts, so typed text round-trips.
  const leapSuffix = t("lunarLeap");
  const formatText = React.useCallback((date: LunarPickerValue) => formatLunarDateShort(date, leapSuffix), [leapSuffix]);

  const { isFocused, setIsFocused, inputValue, handleInputChange, handleInputBlur, handleInputKeyDown } = useSingleDateTextInput<LunarPickerValue>({
    value,
    required,
    parse: parseLunarDateString,
    format: formatText,
    isSame: isSameLunarDay,
    isDisabled: isDateDisabled,
    onChange,
    onNavigate: view.showDate,
    setIsOpen,
    setRequiredError: setLocalRequiredError,
    requiredMessage: () => tv("required"),
  });

  // Inject ShadCN animations
  useShadCNAnimations();

  // Keep calendar month synced with current value or today
  const { showDate } = view;
  React.useEffect(() => {
    showDate(value ?? getTodayLunarValue());
  }, [showDate, value]);

  useRenderSync([disabled, required, value], () => {
    if (disabled || !required || value) {
      setLocalRequiredError(undefined);
    }
  });

  // Reset view mode when popover closes
  useRenderSync([isOpen], () => {
    if (!isOpen) {
      setViewMode("calendar");
    }
  });

  const handleDateSelect = (date: LunarPickerValue) => {
    if (!date) return;
    onChange(date);
    setLocalRequiredError(undefined);
    setIsOpen(false);
  };

  const formatDateDisplay = (date: LunarPickerValue | undefined): string => {
    if (!date) return "";
    if (formatDate) {
      return formatDate(date);
    }
    const formatStr = date.is_leap_month ? t("lunarLeapFormat") : t("lunarFormat");
    return formatStr.replace("{day}", String(date.day)).replace("{month}", String(date.month)).replace("{year}", String(date.year));
  };

  // Mouse wheel UX similar to Combobox
  useCalendarWheelNavigation(wheelContainerRef, isOpen, view.navigateMonth);

  const renderCalendar = () => {
    const { viewMonth, viewYear, effectiveLeapMonth } = view;
    const validDays = getValidDays(viewMonth, viewYear, effectiveLeapMonth);
    const firstDayOfMonth = getFirstWeekdayOfLunarMonth(viewMonth, viewYear, effectiveLeapMonth);

    return (
      <>
        <CalendarEmptyCells count={firstDayOfMonth} size={size} />
        {validDays.map((day) => {
          const date: LunarPickerValue = { day, month: viewMonth, year: viewYear, is_leap_month: effectiveLeapMonth };
          return (
            <CalendarDay
              key={day}
              day={day}
              size={size}
              selected={isSameLunarDay(date, value ?? null)}
              today={isSameLunarDay(date, todayLunar)}
              disabled={isDateDisabled(date)}
              rowIndex={Math.floor((firstDayOfMonth + day - 1) / 7)}
              animate={isOpen}
              onSelect={() => handleDateSelect(date)}
            />
          );
        })}
      </>
    );
  };

  const resetViewToToday = () => view.showDate(getTodayLunarValue());

  const datePickerContent = (
    <div ref={wheelContainerRef} data-datepicker className="w-full">
      <CalendarHeader
        size={size}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onNavigateMonth={view.navigateMonth}
        onNavigateYearRange={view.navigateYearRange}
        monthLabel={t("lunarMonth").replace("{month}", String(view.viewMonth))}
        yearLabel={view.viewYear}
        extra={view.canUseLeapMonth && viewMode === "calendar" ? <LunarLeapToggle view={view} label={t("lunarLeap")} /> : null}
      />

      {viewMode === "calendar" && (
        <>
          <CalendarWeekdays labels={weekdayLabels || getDefaultWeekdayLabels(locale)} size={size} className="mb-2" />
          <div className="grid grid-cols-7 gap-1 p-1 rounded-xl bg-muted/20">{renderCalendar()}</div>
        </>
      )}

      <LunarQuickSelect view={view} viewMode={viewMode} setViewMode={setViewMode} locale={locale} />

      <CalendarFooter
        size={size}
        todayLabel={todayLabel || t("today")}
        clearLabel={clearLabel || t("clear")}
        todayDisabled={isDateDisabled(todayLunar)}
        onToday={() => {
          const today = getTodayLunarValue();
          if (isDateDisabled(today)) return;
          handleDateSelect(today);
        }}
        onClear={() => {
          onChange(undefined);
          setIsOpen(false);
          resetViewToToday();
        }}
      />
    </div>
  );

  const autoId = useId();
  const resolvedId = id ? String(id) : `lunar-datepicker-${autoId}`;
  const labelId = label ? `${resolvedId}-label` : undefined;
  const panelId = `${resolvedId}-panel`;
  const effectiveError = localRequiredError;

  return (
    <SingleDatePickerField
      size={size}
      resolvedId={resolvedId}
      labelId={labelId}
      panelId={panelId}
      label={label}
      labelClassName={labelClassName}
      required={required}
      disabled={disabled}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      error={effectiveError}
      hasValue={!!value}
      onRequiredInvalid={() => setLocalRequiredError(tv("required"))}
      onLabelClick={() => inputRef.current?.focus()}
      borderMode={resolvedBorderMode}
      getPortalContainer={getPortalContainer}
      trigger={
        <DateInputTrigger
          variant="single"
          ref={triggerRef}
          inputRef={inputRef}
          size={size}
          requestedSize={requestedSize}
          borderMode={resolvedBorderMode}
          disabled={disabled}
          isOpen={isOpen}
          error={effectiveError}
          className={className}
          clear={
            value
              ? {
                  label: clearLabel || t("clear"),
                  onClear: (source) => {
                    onChange(undefined);
                    if (source === "keyboard") setLocalRequiredError(undefined);
                    resetViewToToday();
                  },
                }
              : undefined
          }
          inputProps={{
            id: resolvedId,
            "aria-label": value ? formatDateDisplay(value) : placeholder || t("placeholder"),
            "aria-labelledby": labelId,
            "aria-controls": panelId,
            "aria-required": required,
            placeholder: placeholder || t("placeholder"),
            value: isFocused ? inputValue : value ? formatDateDisplay(value) : "",
            onChange: handleInputChange,
            onFocus: () => {
              setIsFocused(true);
              if (!disabled) setIsOpen(true);
            },
            onBlur: handleInputBlur,
            onKeyDown: handleInputKeyDown,
            onClick: (e) => {
              if (isOpen) {
                e.stopPropagation();
              }
            },
          }}
        />
      }
    >
      {datePickerContent}
    </SingleDatePickerField>
  );
};

export interface LunarDateRangePickerProps {
  id?: string;
  startDate?: LunarPickerValue;
  endDate?: LunarPickerValue | null;
  onChange: (start: LunarPickerValue | undefined, end: LunarPickerValue | null | undefined) => void;
  /** Custom date display formatter function applied to both start and end date */
  formatDate?: (date: LunarPickerValue) => string;
  placeholder?: string;
  className?: string;
  label?: string;
  labelClassName?: string;
  required?: boolean;
  disablePastDates?: boolean;
  minDate?: LunarPickerValue;
  maxDate?: LunarPickerValue;
  size?: FormControlSize;
  disabled?: boolean;
  borderMode?: BorderMode;
  /** Resolve the document element that should receive the calendar portal. */
  getPortalContainer?: () => HTMLElement | null;
}

export const LunarDateRangePicker: React.FC<LunarDateRangePickerProps> = ({
  id,
  startDate,
  endDate,
  onChange,
  formatDate,
  placeholder,
  className,
  label,
  labelClassName,
  required = false,
  disablePastDates = false,
  minDate,
  maxDate,
  size: requestedSize = "md",
  disabled = false,
  borderMode,
  getPortalContainer,
}) => {
  const size = resolvePickerSize(requestedSize);
  const s = datePickerSizeStyles[size];
  const locale = useSmartLocale();
  const t = useSmartTranslations("DatePicker");
  const tv = useSmartTranslations("ValidationInput");
  const gi18n = useGlobalI18n();
  const resolvedPlaceholder = placeholder ?? gi18n.lunarDateRangePlaceholder ?? "Select lunar date range...";
  const [isOpen, setIsOpen] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<CalendarViewMode>("calendar");
  const [localRequiredError, setLocalRequiredError] = React.useState<string | undefined>();
  const wheelContainerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.datePicker?.borderMode ?? globalConfig.input?.borderMode ?? globalConfig.borderMode ?? "smooth";

  const [todayLunar] = React.useState<LunarPickerValue>(() => solarToLunar(new Date()));

  // Internal selection state
  const [tempStart, setTempStart] = React.useState<LunarPickerValue | null>(startDate || null);
  const [tempEnd, setTempEnd] = React.useState<LunarPickerValue | null>(endDate || null);
  const [hoveredDate, setHoveredDate] = React.useState<LunarPickerValue | null>(null);

  const view = useLunarView(startDate ?? todayLunar);

  // Sync state when props change
  useRenderSync([startDate], () => {
    setTempStart(startDate || null);
  });

  useRenderSync([endDate], () => {
    setTempEnd(endDate || null);
  });

  useRenderSync([isOpen], () => {
    if (!isOpen) {
      setViewMode("calendar");
    }
  });

  useRenderSync([endDate, required, startDate], () => {
    if (!required || (startDate && endDate)) {
      setLocalRequiredError(undefined);
    }
  });

  const isDateDisabled = (date: LunarPickerValue) => {
    const dateTime = getLunarTime(date);
    if (disablePastDates) {
      const todayTime = new Date().setHours(0, 0, 0, 0);
      if (dateTime < todayTime) return true;
    }
    if (minDate && dateTime < getLunarTime(minDate)) return true;
    if (maxDate && dateTime > getLunarTime(maxDate)) return true;
    return false;
  };

  useCalendarWheelNavigation(wheelContainerRef, isOpen, view.navigateMonth);

  const handleSelect = (date: LunarPickerValue) => {
    if (!tempStart || (tempStart && tempEnd)) {
      setTempStart(date);
      setTempEnd(null);
      setHoveredDate(null);
      onChange(date, null);
    } else if (tempStart && !tempEnd) {
      if (getLunarTime(date) < getLunarTime(tempStart)) {
        setTempStart(date);
        onChange(date, null);
      } else {
        setTempEnd(date);
        setLocalRequiredError(undefined);
        onChange(tempStart, date);
        setIsOpen(false);
      }
    }
  };

  const handleSelectToday = () => {
    const today = solarToLunar(new Date());
    if (isDateDisabled(today)) return;

    setTempStart(today);
    setTempEnd(today);
    setHoveredDate(null);
    setLocalRequiredError(undefined);
    onChange(today, today);
    setIsOpen(false);
  };

  const handleClear = () => {
    setTempStart(null);
    setTempEnd(null);
    setHoveredDate(null);
    onChange(undefined, undefined);
    setIsOpen(false);
  };

  const renderGrid = () => {
    const { viewMonth, viewYear, effectiveLeapMonth } = view;
    const validDays = getValidDays(viewMonth, viewYear, effectiveLeapMonth);
    const firstDayOfMonth = getFirstWeekdayOfLunarMonth(viewMonth, viewYear, effectiveLeapMonth);

    return (
      <>
        <CalendarEmptyCells count={firstDayOfMonth} size={size} />
        {validDays.map((day) => {
          const date: LunarPickerValue = { day, month: viewMonth, year: viewYear, is_leap_month: effectiveLeapMonth };
          const isDisabled = isDateDisabled(date);
          const flags = getRangeDayFlags(date, { start: tempStart, end: tempEnd, hovered: hoveredDate }, isSameLunarDay, getLunarTime);

          return (
            <RangeCalendarDay
              key={day}
              day={day}
              size={size}
              disabled={isDisabled}
              {...flags}
              onSelect={() => handleSelect(date)}
              onMouseEnter={() => !isDisabled && tempStart && !tempEnd && setHoveredDate(date)}
              onMouseLeave={() => tempStart && !tempEnd && setHoveredDate(null)}
            />
          );
        })}
      </>
    );
  };

  const isTodayUnavailable = isDateDisabled(todayLunar);

  const panel = (
    <div ref={wheelContainerRef} className="w-full">
      <CalendarHeader
        size={size}
        scaled
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onNavigateMonth={view.navigateMonth}
        onNavigateYearRange={view.navigateYearRange}
        monthLabel={t("lunarMonth").replace("{month}", String(view.viewMonth))}
        yearLabel={view.viewYear}
        extra={view.canUseLeapMonth && viewMode === "calendar" ? <LunarLeapToggle view={view} label={t("lunarLeap")} /> : null}
      />
      {viewMode === "calendar" && (
        <>
          <CalendarWeekdays labels={getDefaultWeekdayLabels(locale)} size={size} className={size === "sm" ? "mb-1" : size === "lg" ? "mb-3" : "mb-2"} />
          <div className="grid grid-cols-7 gap-0.5 p-1 rounded-xl bg-muted/20">{renderGrid()}</div>
        </>
      )}
      <LunarQuickSelect view={view} viewMode={viewMode} setViewMode={setViewMode} locale={locale} />

      <CalendarFooter
        size={size}
        todayLabel={t("today")}
        clearLabel={t("clear")}
        todayDisabled={isTodayUnavailable}
        onToday={handleSelectToday}
        onClear={handleClear}
      />
    </div>
  );

  const displayFormat = (date: LunarPickerValue) => {
    if (formatDate) {
      return formatDate(date);
    }
    const formatStr = date.is_leap_month ? t("lunarLeapFormat") : t("lunarFormat");
    return formatStr.replace("{day}", String(date.day)).replace("{month}", String(date.month)).replace("{year}", String(date.year));
  };

  const displayLabel = tempStart && tempEnd
    ? `${displayFormat(tempStart)} - ${displayFormat(tempEnd)}`
    : tempStart ? `${displayFormat(tempStart)} - ...`
      : resolvedPlaceholder;

  const effectiveError = localRequiredError;
  const autoId = useId();
  const resolvedId = id ? String(id) : `lunardaterangepicker-${autoId}`;
  const labelId = label ? `${resolvedId}-label` : undefined;
  const panelId = `${resolvedId}-panel`;

  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label
          id={labelId}
          htmlFor={resolvedId}
          onClick={() => setIsOpen(true)}
          className={cn(
            pickerTextSize(size),
            formControlLabelClass,
            "transition-colors duration-300",
            disabled ? "text-muted-foreground cursor-not-allowed" : "text-foreground group-focus-within:text-primary hover:text-primary cursor-pointer",
            isOpen && "text-primary",
            effectiveError && "text-destructive",
            labelClassName
          )}
        >
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </label>
      )}
      <RequiredProxyInput
        hasValue={!!(startDate && endDate)}
        required={required}
        disabled={disabled}
        onInvalid={() => setLocalRequiredError(tv("required"))}
      />
      <Popover
        getPortalContainer={getPortalContainer}
        open={isOpen}
        onOpenChange={setIsOpen}
        contentProps={{ id: panelId }}
        placement="bottom-start"
        disabled={disabled}
        contentWidth={s.contentWidth}
        borderMode={resolvedBorderMode}
        contentClassName={getPickerPopoverClassName(size)}
        trigger={
          <button
            ref={triggerRef}
            id={resolvedId}
            type="button"
            role="combobox"
            disabled={disabled}
            aria-label={tempStart ? displayLabel : resolvedPlaceholder}
            aria-labelledby={labelId}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-controls={panelId}
            aria-required={required}
            aria-invalid={!!effectiveError}
            className={cn(
              "group flex w-full items-center justify-between bg-background/80 backdrop-blur-sm",
              formControlFixedClass,
              formControlGroupOutlineClass,
              getBorderRadiusClass(resolvedBorderMode),
              s.trigger,
              formControlSizeStyles[requestedSize].control,
              disabled
                ? "border-border/40 opacity-50 cursor-not-allowed"
                : [
                  "focus-within:border-ring",
                  "hover:bg-accent/10",
                ],
              "transition duration-300 ease-out text-left",
              isOpen && "border-ring shadow-lg",
              effectiveError && "border-destructive/60 bg-destructive/5",
            )}
          >
            <div className={cn("flex min-h-0 min-w-0 flex-1 items-center overflow-hidden", size === "sm" ? "gap-1.5" : "gap-2.5")}>
              <div
                className={cn(
                  "flex items-center justify-center transition-colors duration-300",
                  effectiveError ? "text-destructive" : isOpen ? "text-primary" : "text-muted-foreground group-hover:text-primary",
                )}
              >
                <Calendar className={cn("transition-transform duration-300", s.calendarIcon, isOpen && "scale-110")} />
              </div>
              <span className={cn("min-w-0 flex-1 truncate whitespace-nowrap font-medium", !tempStart && "text-muted-foreground/60")}>
                {tempStart ? displayLabel : resolvedPlaceholder}
              </span>
            </div>
            <PickerChevron className="shrink-0" iconClassName={s.navIcon} isOpen={isOpen} />
          </button>
        }
      >
        {panel}
      </Popover>
      {effectiveError && <div className="text-xs text-destructive">{effectiveError}</div>}
    </div>
  );
};
