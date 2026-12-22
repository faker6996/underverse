"use client";

import { useRenderSync } from "../hooks/useRenderSync";
import { useSmartLocale, useSmartTranslations } from "../hooks/useSmartTranslations";
import { useGlobalI18n } from "../contexts/GlobalI18nContext";
import { cn } from "../utils/cn";
import { formatDateShort, parseDateString } from "../utils/date";
import { useShadCNAnimations } from "../utils/animations";
import { Calendar } from "lucide-react";
import * as React from "react";
import { useId } from "react";
import { Popover } from "./Popover";
import { type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";
import { formControlLabelClass, type FormControlSize } from "../constants/form-control-size";
import {
  CalendarDay,
  CalendarEmptyCells,
  CalendarFooter,
  CalendarHeader,
  CalendarMonthGrid,
  CalendarWeekdays,
  CalendarYearGrid,
  DateInputTrigger,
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

function normalizeToLocalDate(date: Date | undefined | null): Date | null {
  if (!date) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

const isSameTimestamp = (a: Date, b: Date) => a.getTime() === b.getTime();
const getDateTime = (date: Date) => date.getTime();

/** Public props for the `DatePicker` component. */
export interface DatePickerProps {
  id?: string;
  value?: Date;
  onChange: (date: Date | undefined) => void;
  /** Custom date display formatter function */
  formatDate?: (date: Date) => string;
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
  minDate?: Date;
  /** Maximum selectable date (inclusive). Compared by day in local timezone. */
  maxDate?: Date;
  borderMode?: BorderMode;
  /** Render a compact calendar-button trigger instead of the editable date input. */
  iconOnly?: boolean;
  /** Date format displayed above an icon-only trigger. */
  iconOnlyDateFormat?: "locale" | "year-month-day";
  /** Resolve the document element that should receive the calendar portal. */
  getPortalContainer?: () => HTMLElement | null;
}

export const DatePicker: React.FC<DatePickerProps> = ({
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
  iconOnly = false,
  iconOnlyDateFormat = "locale",
  getPortalContainer,
}) => {
  const size = resolvePickerSize(requestedSize);
  const t = useSmartTranslations("DatePicker");
  const tv = useSmartTranslations("ValidationInput");
  const locale = useSmartLocale();
  const [isOpen, setIsOpen] = React.useState(false);
  const [viewDate, setViewDate] = React.useState(value || new Date());
  const [viewMode, setViewMode] = React.useState<CalendarViewMode>("calendar");
  const [localRequiredError, setLocalRequiredError] = React.useState<string | undefined>();
  const triggerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const wheelContainerRef = React.useRef<HTMLDivElement>(null);

  const minDay = React.useMemo(() => normalizeToLocalDate(minDate), [minDate]);
  const maxDay = React.useMemo(() => normalizeToLocalDate(maxDate), [maxDate]);

  const isDateDisabled = React.useCallback(
    (date: Date) => {
      const day = normalizeToLocalDate(date);
      if (!day) return false;

      if (disablePastDates) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (day < today) return true;
      }

      if (minDay && day < minDay) return true;
      if (maxDay && day > maxDay) return true;
      return false;
    },
    [disablePastDates, maxDay, minDay],
  );

  const parseText = React.useCallback((text: string) => parseDateString(text, locale), [locale]);
  const formatText = React.useCallback((date: Date) => formatDateShort(date, locale), [locale]);

  const { isFocused, setIsFocused, inputValue, handleInputChange, handleInputBlur, handleInputKeyDown } = useSingleDateTextInput<Date>({
    value,
    required,
    parse: parseText,
    format: formatText,
    isSame: isSameTimestamp,
    isDisabled: isDateDisabled,
    onChange,
    onNavigate: setViewDate,
    setIsOpen,
    setRequiredError: setLocalRequiredError,
    requiredMessage: () => tv("required"),
  });

  // Inject ShadCN animations
  useShadCNAnimations();

  // Keep calendar month synced with current value or today
  useRenderSync([value], () => {
    if (value) {
      setViewDate(value);
    } else {
      setViewDate(new Date());
    }
  });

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

  const handleDateSelect = (date: Date) => {
    // Create date in local timezone, not UTC
    // Preserve time from existing value if it's not midnight; otherwise use current time
    let selectedDate: Date;
    if (value && (value.getHours() !== 0 || value.getMinutes() !== 0 || value.getSeconds() !== 0)) {
      // Preserve existing time
      selectedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate(), value.getHours(), value.getMinutes(), value.getSeconds());
    } else {
      // Use current time
      const now = new Date();
      selectedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate(), now.getHours(), now.getMinutes(), now.getSeconds());
    }
    onChange(selectedDate);
    setLocalRequiredError(undefined);
    setIsOpen(false);
  };

  const formatDateDisplay = (date: Date): string => {
    if (formatDate) {
      return formatDate(date);
    }
    // Use locale for date formatting
    return date.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const formatIconOnlyDate = (date: Date): string => {
    if (iconOnlyDateFormat === "year-month-day") {
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${date.getFullYear()}/${month}/${day}`;
    }

    return formatDateDisplay(date);
  };

  const navigateMonth = React.useCallback((direction: "prev" | "next") => {
    // Anchor to day 1: setMonth() on the 29th-31st overflows past short months.
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + (direction === "next" ? 1 : -1), 1));
  }, []);

  useCalendarWheelNavigation(wheelContainerRef, isOpen, navigateMonth);

  // Navigate year range for year selector
  const navigateYearRange = (direction: "prev" | "next") => {
    const currentYear = viewDate.getFullYear();
    const offset = direction === "next" ? 12 : -12;
    setViewDate(new Date(currentYear + offset, viewDate.getMonth(), 1));
  };

  const renderCalendar = () => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const todayKey = new Date().toDateString();

    return (
      <>
        <CalendarEmptyCells count={firstDayOfMonth} size={size} />
        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1;
          const date = new Date(year, month, day);
          const isSelected =
            !!value && date.getDate() === value.getDate() && date.getMonth() === value.getMonth() && date.getFullYear() === value.getFullYear();

          return (
            <CalendarDay
              key={day}
              day={day}
              size={size}
              selected={isSelected}
              today={date.toDateString() === todayKey}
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

  const datePickerContent = (
    <div ref={wheelContainerRef} data-datepicker className="w-full">
      <CalendarHeader
        size={size}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onNavigateMonth={navigateMonth}
        onNavigateYearRange={navigateYearRange}
        monthLabel={viewDate.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", { month: "long" })}
        yearLabel={viewDate.getFullYear()}
      />

      {viewMode === "calendar" && (
        <>
          <CalendarWeekdays labels={weekdayLabels || getDefaultWeekdayLabels(locale)} size={size} className="mb-2" />
          <div className="grid grid-cols-7 gap-1 p-1 rounded-xl bg-muted/20">{renderCalendar()}</div>
        </>
      )}

      {viewMode === "month" && (
        <CalendarMonthGrid
          locale={locale}
          selectedIndex={viewDate.getMonth()}
          onSelect={(monthIndex) => {
            setViewDate(new Date(viewDate.getFullYear(), monthIndex, 1));
            setViewMode("calendar");
          }}
        />
      )}
      {viewMode === "year" && (
        <CalendarYearGrid
          year={viewDate.getFullYear()}
          onSelect={(year) => {
            setViewDate(new Date(year, viewDate.getMonth(), 1));
            setViewMode("month");
          }}
        />
      )}

      <CalendarFooter
        size={size}
        todayLabel={todayLabel || t("today")}
        clearLabel={clearLabel || t("clear")}
        todayDisabled={isDateDisabled(new Date())}
        onToday={() => {
          const today = new Date();
          if (isDateDisabled(today)) return;
          handleDateSelect(today);
        }}
        onClear={() => {
          onChange(undefined);
          setIsOpen(false);
          setViewDate(new Date());
        }}
      />
    </div>
  );

  const autoId = useId();
  const resolvedId = id ? String(id) : `datepicker-${autoId}`;
  const labelId = label ? `${resolvedId}-label` : undefined;
  const panelId = `${resolvedId}-panel`;
  const effectiveError = localRequiredError;
  const triggerLabel = value ? formatDateDisplay(value) : placeholder || t("placeholder");

  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.datePicker?.borderMode ?? globalConfig.input?.borderMode ?? globalConfig.borderMode ?? "smooth";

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
        iconOnly ? (
          <button
            type="button"
            aria-label={triggerLabel}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-controls={panelId}
            onMouseDown={(event) => event.preventDefault()}
            className={cn(
              "inline-flex flex-col items-center gap-0.5 rounded px-1 py-0.5 text-sm text-foreground transition-colors",
              disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45",
              className,
            )}
          >
            {value ? <span className="text-[10px] leading-none whitespace-nowrap">{formatIconOnlyDate(value)}</span> : null}
            <Calendar className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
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
                      setViewDate(new Date());
                    },
                  }
                : undefined
            }
            inputProps={{
              id: resolvedId,
              "aria-label": triggerLabel,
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
        )
      }
    >
      {datePickerContent}
    </SingleDatePickerField>
  );
};

/** Public props for the `DateRangePicker` component. */
export interface DateRangePickerProps {
  id?: string;
  startDate?: Date;
  endDate?: Date | null;
  onChange: (start: Date | undefined, end: Date | null | undefined) => void;
  /** Custom date display formatter function applied to both start and end date */
  formatDate?: (date: Date) => string;
  placeholder?: string;
  className?: string;
  label?: string;
  labelClassName?: string;
  required?: boolean;
  /** Disable selecting past dates (before today) */
  disablePastDates?: boolean;
  /** Minimum selectable date (inclusive). Compared by day in local timezone. */
  minDate?: Date;
  /** Maximum selectable date (inclusive). Compared by day in local timezone. */
  maxDate?: Date;
  /** Size variant */
  size?: FormControlSize;
  disabled?: boolean;
  borderMode?: BorderMode;
  /** Resolve the document element that should receive the calendar portal. */
  getPortalContainer?: () => HTMLElement | null;
}

export const DateRangePicker: React.FC<DateRangePickerProps> = ({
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
  const locale = useSmartLocale();
  const t = useSmartTranslations("DatePicker");
  const tv = useSmartTranslations("ValidationInput");
  const gi18n = useGlobalI18n();
  const resolvedPlaceholder = placeholder ?? gi18n.dateRangePlaceholder ?? "Select date range...";
  const [isOpen, setIsOpen] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<CalendarViewMode>("calendar");
  const [localRequiredError, setLocalRequiredError] = React.useState<string | undefined>();
  const wheelContainerRef = React.useRef<HTMLDivElement>(null);

  const triggerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Focus and typing state
  const [isFocused, setIsFocused] = React.useState(false);
  const todayDate = React.useMemo(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), today.getDate());
  }, []);

  const getRangeString = React.useCallback((s: Date | null | undefined, e: Date | null | undefined) => {
    if (!s) return "";
    const startStr = formatDate ? formatDate(s) : formatDateShort(s, locale);
    if (!e) return `${startStr} - `;
    const endStr = formatDate ? formatDate(e) : formatDateShort(e, locale);
    return `${startStr} - ${endStr}`;
  }, [locale, formatDate]);

  const minDay = normalizeToLocalDate(minDate);
  const maxDay = normalizeToLocalDate(maxDate);

  const [inputValue, setInputValue] = React.useState(() => getRangeString(startDate, endDate));

  useRenderSync([endDate, getRangeString, isFocused, locale, startDate], () => {
    setInputValue((currentInput) => {
      if (startDate) {
        const parts = currentInput.split(/\s*-\s*/);
        const inputStart = parts[0] ? parseDateString(parts[0], locale) : null;
        const inputEnd = parts[1] ? parseDateString(parts[1], locale) : null;
        const startSame = inputStart && inputStart.getTime() === startDate.getTime();
        // While the end date is typed, "12/28/2" already reads as a date in 2002. The range rejects it
        // and has no end yet; keep the text so the year can be completed.
        const isRejectedEnd = isFocused && inputEnd && (
          inputEnd < startDate || (disablePastDates && inputEnd < todayDate) || (!!minDay && inputEnd < minDay) || (!!maxDay && inputEnd > maxDay)
        );
        const endSame = endDate ? inputEnd?.getTime() === endDate.getTime() : !inputEnd || isRejectedEnd;

        return startSame && endSame
          ? currentInput
          : getRangeString(startDate, endDate);
      }

      return isFocused ? currentInput : "";
    });
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setInputValue(text);
    
    const parts = text.split(/\s*-\s*/);
    if (parts.length === 2) {
      const s = parseDateString(parts[0], locale);
      const eVal = parseDateString(parts[1], locale);
      if (s) {
        const isStartDisabled = (disablePastDates && s < todayDate) || (!!minDay && s < minDay) || (!!maxDay && s > maxDay);
        if (!isStartDisabled) {
          setTempStart(s);
          if (eVal) {
            const isEndDisabled = (disablePastDates && eVal < todayDate) || (!!minDay && eVal < minDay) || (!!maxDay && eVal > maxDay);
            if (!isEndDisabled && s <= eVal) {
              setTempEnd(eVal);
              onChange(s, eVal);
              setViewDate(s);
              setLocalRequiredError(undefined);
            } else {
              setTempEnd(null);
              onChange(s, null);
            }
          } else {
            setTempEnd(null);
            onChange(s, null);
          }
        }
      }
    } else if (parts.length === 1 && parts[0].trim()) {
      const s = parseDateString(parts[0], locale);
      if (s) {
        const isStartDisabled = (disablePastDates && s < todayDate) || (!!minDay && s < minDay) || (!!maxDay && s > maxDay);
        if (!isStartDisabled) {
          setTempStart(s);
          setTempEnd(null);
          onChange(s, null);
        }
      }
    }
  };

  const handleInputBlur = () => {
    setIsFocused(false);
    if (!inputValue.trim()) {
      if (required) {
        setLocalRequiredError(tv("required"));
      } else {
        setTempStart(null);
        setTempEnd(null);
        if (startDate || endDate) onChange(undefined, undefined);
        setLocalRequiredError(undefined);
      }
    } else {
      const parts = inputValue.split(/\s*-\s*/);
      const s = parts[0] ? parseDateString(parts[0], locale) : null;
      const eVal = parts[1] ? parseDateString(parts[1], locale) : null;
      
      if (s) {
        const isStartDisabled = (disablePastDates && s < todayDate) || (!!minDay && s < minDay) || (!!maxDay && s > maxDay);
        if (!isStartDisabled) {
          if (eVal) {
            const isEndDisabled = (disablePastDates && eVal < todayDate) || (!!minDay && eVal < minDay) || (!!maxDay && eVal > maxDay);
            if (!isEndDisabled && s <= eVal) {
              setTempStart(s);
              setTempEnd(eVal);
              onChange(s, eVal);
              setInputValue(getRangeString(s, eVal));
              setLocalRequiredError(undefined);
              return;
            }
          } else {
            setTempStart(s);
            setTempEnd(null);
            onChange(s, null);
            setInputValue(getRangeString(s, null));
            setLocalRequiredError(undefined);
            return;
          }
        }
      }
      
      if (startDate) {
        setTempStart(normalizeToLocalDate(startDate));
        setTempEnd(normalizeToLocalDate(endDate));
        setInputValue(getRangeString(startDate, endDate));
        setLocalRequiredError(undefined);
      } else {
        setTempStart(null);
        setTempEnd(null);
        setInputValue("");
        if (required) {
          setLocalRequiredError(tv("required"));
        }
      }
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const parts = inputValue.split(/\s*-\s*/);
      const s = parts[0] ? parseDateString(parts[0], locale) : null;
      const eVal = parts[1] ? parseDateString(parts[1], locale) : null;
      
      if (s) {
        const isStartDisabled = (disablePastDates && s < todayDate) || (!!minDay && s < minDay) || (!!maxDay && s > maxDay);
        if (!isStartDisabled) {
          if (eVal) {
            const isEndDisabled = (disablePastDates && eVal < todayDate) || (!!minDay && eVal < minDay) || (!!maxDay && eVal > maxDay);
            if (!isEndDisabled && s <= eVal) {
              setTempStart(s);
              setTempEnd(eVal);
              onChange(s, eVal);
              setInputValue(getRangeString(s, eVal));
              setViewDate(s);
              setIsOpen(false);
              setLocalRequiredError(undefined);
              return;
            }
          } else {
            setTempStart(s);
            setTempEnd(null);
            onChange(s, null);
            setInputValue(getRangeString(s, null));
            setViewDate(s);
            setIsOpen(false);
            setLocalRequiredError(undefined);
            return;
          }
        }
      }
      setIsOpen(false);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  // Use passed-in props as the source of truth, but manage a temporary state for selection.
  const [viewDate, setViewDate] = React.useState<Date>(startDate || new Date());
  const [tempStart, setTempStart] = React.useState<Date | null>(normalizeToLocalDate(startDate));
  const [tempEnd, setTempEnd] = React.useState<Date | null>(normalizeToLocalDate(endDate));
  const [hoveredDate, setHoveredDate] = React.useState<Date | null>(null);

  // Sync temp state with props (normalize to avoid timezone issues)
  useRenderSync([startDate], () => {
    setTempStart(normalizeToLocalDate(startDate));
  });

  useRenderSync([endDate], () => {
    setTempEnd(normalizeToLocalDate(endDate));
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

  const isSameDay = (a: Date | null, b: Date | null) => {
    if (!a || !b) return false;
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  };
  const navigateMonth = (direction: "prev" | "next") => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + (direction === "next" ? 1 : -1), 1));
  };

  const navigateYearRange = (direction: "prev" | "next") => {
    setViewDate((prev) => new Date(prev.getFullYear() + (direction === "next" ? 12 : -12), prev.getMonth(), 1));
  };

  useCalendarWheelNavigation(wheelContainerRef, isOpen, navigateMonth);

  const handleSelect = (date: Date) => {
    // Create date object with local timezone to avoid UTC offset issues
    const localDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    if (!tempStart || (tempStart && tempEnd)) {
      setTempStart(localDate);
      setTempEnd(null);
      setHoveredDate(null);
      onChange(localDate, null);
    } else if (tempStart && !tempEnd) {
      if (localDate < tempStart) {
        setTempStart(localDate);
        onChange(localDate, null);
      } else {
        setTempEnd(localDate);
        setLocalRequiredError(undefined);
        onChange(tempStart, localDate);
        setIsOpen(false);
      }
    }
  };

  const handleSelectToday = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const localToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const isPastDate = disablePastDates && localToday < today;
    const isOutOfRange = (!!minDay && localToday < minDay) || (!!maxDay && localToday > maxDay);
    if (isPastDate || isOutOfRange) return;

    setTempStart(localToday);
    setTempEnd(localToday);
    setHoveredDate(null);
    setLocalRequiredError(undefined);
    onChange(localToday, localToday);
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
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return (
      <>
        <CalendarEmptyCells count={firstDay} size={size} />
        {Array.from({ length: daysInMonth }, (_, index) => {
          const d = index + 1;
          const date = new Date(year, month, d);

          // Check if date is in the past (before today)
          const isPastDate = disablePastDates && date < today;
          const isOutOfRange = (!!minDay && date < minDay) || (!!maxDay && date > maxDay);
          const isDisabled = isPastDate || isOutOfRange;
          const flags = getRangeDayFlags(date, { start: tempStart, end: tempEnd, hovered: hoveredDate }, isSameDay, getDateTime);

          return (
            <RangeCalendarDay
              key={d}
              day={d}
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

  const isTodayUnavailable = (!!minDay && todayDate < minDay) || (!!maxDay && todayDate > maxDay);

  const panel = (
    <div ref={wheelContainerRef} className="w-full">
      <CalendarHeader
        size={size}
        scaled
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onNavigateMonth={navigateMonth}
        onNavigateYearRange={navigateYearRange}
        monthLabel={viewDate.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", { month: "long" })}
        yearLabel={viewDate.getFullYear()}
      />
      {viewMode === "calendar" && (
        <>
          <CalendarWeekdays labels={getDefaultWeekdayLabels(locale)} size={size} className={size === "sm" ? "mb-1" : size === "lg" ? "mb-3" : "mb-2"} />
          <div className="grid grid-cols-7 gap-0.5 p-1 rounded-xl bg-muted/20">{renderGrid()}</div>
        </>
      )}
      {viewMode === "month" && (
        <CalendarMonthGrid
          locale={locale}
          selectedIndex={viewDate.getMonth()}
          onSelect={(monthIndex) => {
            setViewDate(new Date(viewDate.getFullYear(), monthIndex, 1));
            setViewMode("calendar");
          }}
        />
      )}
      {viewMode === "year" && (
        <CalendarYearGrid
          year={viewDate.getFullYear()}
          onSelect={(year) => {
            setViewDate(new Date(year, viewDate.getMonth(), 1));
            setViewMode("month");
          }}
        />
      )}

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

  const displayFormat = (date: Date) => formatDate ? formatDate(date) : formatDateShort(date);

  const displayLabel =
    tempStart && tempEnd ? `${displayFormat(tempStart)} - ${displayFormat(tempEnd)}` : tempStart ? `${displayFormat(tempStart)} - ...` : resolvedPlaceholder;
  const effectiveError = localRequiredError;
  const autoId = useId();
  const resolvedId = id ? String(id) : `daterangepicker-${autoId}`;
  const labelId = label ? `${resolvedId}-label` : undefined;
  const panelId = `${resolvedId}-panel`;

  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.datePicker?.borderMode ?? globalConfig.input?.borderMode ?? globalConfig.borderMode ?? "smooth";

  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label
          id={labelId}
          htmlFor={resolvedId}
          onClick={() => inputRef.current?.focus()}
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
        contentWidth={datePickerSizeStyles[size].contentWidth}
        borderMode={resolvedBorderMode}
        contentClassName={getPickerPopoverClassName(size)}
        trigger={
          <DateInputTrigger
            variant="range"
            ref={triggerRef}
            inputRef={inputRef}
            size={size}
            requestedSize={requestedSize}
            borderMode={resolvedBorderMode}
            disabled={disabled}
            isOpen={isOpen}
            error={effectiveError}
            inputProps={{
              id: resolvedId,
              "aria-label": tempStart ? displayLabel : resolvedPlaceholder,
              "aria-labelledby": labelId,
              "aria-controls": panelId,
              "aria-required": required,
              placeholder: resolvedPlaceholder,
              value: isFocused ? inputValue : tempStart ? displayLabel : "",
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
        {panel}
      </Popover>
      {effectiveError && <div className="text-xs text-destructive">{effectiveError}</div>}
    </div>
  );
};

export const CompactDatePicker: React.FC<{
  value?: Date;
  onChange: (date?: Date) => void;
  className?: string;
  getPortalContainer?: () => HTMLElement | null;
}> = ({ value, onChange, className, getPortalContainer }) => {
  return (
    <DatePicker
      value={value}
      onChange={onChange as (d: Date | undefined) => void}
      size="sm"
      className={cn("max-w-56", className)}
      placeholder="Date"
      getPortalContainer={getPortalContainer}
    />
  );
};
