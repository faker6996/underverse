"use client";

// Building blocks shared by DatePicker, DateRangePicker, LunarDatePicker and
// LunarDateRangePicker. Internal to the package: not exported from index.ts.

import * as React from "react";
import { Calendar, ChevronLeft, ChevronRight, Sparkles, X as XIcon } from "lucide-react";
import { cn } from "../utils/cn";
import { Popover } from "./Popover";
import { getBorderRadiusClass, type BorderMode } from "../utils/radius";
import {
  formControlFixedClass,
  formControlGroupOutlineClass,
  formControlLabelClass,
  formControlSizeStyles,
  type FormControlSize,
} from "../constants/form-control-size";

export type PickerSize = "sm" | "md" | "lg";
export type CalendarViewMode = "calendar" | "month" | "year";
export type NavDirection = "prev" | "next";

export function resolvePickerSize(size: FormControlSize): PickerSize {
  return size === "xs" ? "sm" : size === "xl" ? "lg" : size;
}

export const datePickerSizeStyles = {
  sm: {
    trigger: formControlSizeStyles.sm.compactControl,
    dayCell: "w-7 h-7 text-xs",
    monthCell: "w-6 h-6 text-xs",
    navButton: "p-1.5",
    navIcon: "h-3 w-3",
    calendarIcon: "h-3.5 w-3.5",
    clearIcon: "w-2.5 h-2.5",
    actionButton: "px-2 py-1 text-[10px] gap-1",
    actionIcon: "w-2.5 h-2.5",
    contentWidth: 240,
    contentPadding: "p-4",
    label: formControlSizeStyles.sm.label,
    weekdayLabel: "text-[9px] py-1",
    headerMargin: "mb-2",
    footerMargin: "mt-3 pt-2 gap-1.5",
  },
  md: {
    trigger: formControlSizeStyles.md.control,
    dayCell: "w-8 h-8 text-sm",
    monthCell: "w-8 h-8 text-sm",
    navButton: "p-2",
    navIcon: "h-4 w-4",
    calendarIcon: "h-4 w-4",
    clearIcon: "w-3.5 h-3.5",
    actionButton: "px-3 py-2 text-xs gap-2",
    actionIcon: "w-3.5 h-3.5",
    contentWidth: 280,
    contentPadding: "p-5",
    label: formControlSizeStyles.md.label,
    weekdayLabel: "text-[10px] py-1.5",
    headerMargin: "mb-4",
    footerMargin: "mt-4 pt-3 gap-2",
  },
  lg: {
    trigger: formControlSizeStyles.lg.control,
    dayCell: "w-10 h-10 text-base",
    monthCell: "w-10 h-10 text-base",
    navButton: "p-2.5",
    navIcon: "h-5 w-5",
    calendarIcon: "h-5 w-5",
    clearIcon: "w-4 h-4",
    actionButton: "px-4 py-2.5 text-sm gap-2",
    actionIcon: "w-4 h-4",
    contentWidth: 340,
    contentPadding: "p-6",
    label: formControlSizeStyles.lg.label,
    weekdayLabel: "text-xs py-2",
    headerMargin: "mb-5",
    footerMargin: "mt-5 pt-4 gap-2.5",
  },
} as const;

/** text-xs / text-sm / text-base for sm / md / lg. */
export function pickerTextSize(size: PickerSize) {
  return size === "sm" ? "text-xs" : size === "lg" ? "text-base" : "text-sm";
}

export function getPickerPopoverClassName(size: PickerSize, extraClassName?: string) {
  return cn(
    "p-0",
    "backdrop-blur-xl bg-popover/95 border-border/40 shadow-2xl",
    extraClassName,
    // Keep usable on small viewports (wheel scroll should stay within the popover if it overflows)
    "max-w-[calc(100vw-1rem)] max-h-[calc(100vh-6rem)] overflow-auto overscroll-contain",
    datePickerSizeStyles[size].contentPadding,
    "animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-300",
  );
}

export function getDefaultWeekdayLabels(locale: string) {
  return locale === "vi" ? ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
}

function getShortMonthLabels(locale: string) {
  return locale === "vi"
    ? ["Th1", "Th2", "Th3", "Th4", "Th5", "Th6", "Th7", "Th8", "Th9", "Th10", "Th11", "Th12"]
    : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
}

// ---------------------------------------------------------------------------
// Mouse wheel month navigation

function isElementVerticallyScrollable(el: Element) {
  const style = window.getComputedStyle(el);
  const overflowY = style.overflowY;
  if (overflowY !== "auto" && overflowY !== "scroll") return false;
  const node = el as HTMLElement;
  return node.scrollHeight > node.clientHeight + 1;
}

/** Wheel over the open calendar moves one month per 70px of delta, unless an inner element can scroll. */
export function useCalendarWheelNavigation(
  containerRef: React.RefObject<HTMLElement | null>,
  enabled: boolean,
  onStep: (direction: NavDirection) => void,
) {
  const deltaRef = React.useRef(0);
  const onStepRef = React.useRef(onStep);
  React.useEffect(() => {
    onStepRef.current = onStep;
  });

  React.useEffect(() => {
    if (!enabled) return;
    const container = containerRef.current;
    if (!container) return;

    const onWheel = (event: WheelEvent) => {
      if (!container.contains(event.target as Node)) return;
      if (event.ctrlKey) return;

      let node: Element | null = event.target as Element | null;
      while (node && node !== container) {
        if (isElementVerticallyScrollable(node)) return;
        node = node.parentElement;
      }
      if (isElementVerticallyScrollable(container)) return;

      event.preventDefault();
      event.stopPropagation();

      deltaRef.current += event.deltaY;
      const threshold = 70;
      if (Math.abs(deltaRef.current) < threshold) return;

      const steps = Math.trunc(deltaRef.current / threshold);
      deltaRef.current -= steps * threshold;

      const direction: NavDirection = steps > 0 ? "next" : "prev";
      for (let i = 0; i < Math.abs(steps); i++) onStepRef.current(direction);
    };

    container.addEventListener("wheel", onWheel, { passive: false });
    return () => container.removeEventListener("wheel", onWheel);
  }, [containerRef, enabled]);
}

// ---------------------------------------------------------------------------
// Panel pieces

const navButtonBaseClass = [
  "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground",
  "hover:scale-110 active:scale-95 hover:shadow-md",
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
];

export interface CalendarHeaderProps {
  size: PickerSize;
  /** Scale header paddings, icons and text with `size` (range pickers). Single pickers keep a fixed header. */
  scaled?: boolean;
  viewMode: CalendarViewMode;
  onViewModeChange: (mode: CalendarViewMode) => void;
  onNavigateMonth: (direction: NavDirection) => void;
  onNavigateYearRange: (direction: NavDirection) => void;
  monthLabel: React.ReactNode;
  yearLabel: React.ReactNode;
  /** Rendered after the year button (e.g. the lunar leap-month toggle). */
  extra?: React.ReactNode;
}

export function CalendarHeader({
  size,
  scaled = false,
  viewMode,
  onViewModeChange,
  onNavigateMonth,
  onNavigateYearRange,
  monthLabel,
  yearLabel,
  extra,
}: CalendarHeaderProps) {
  const s = datePickerSizeStyles[size];
  const navigate = (direction: NavDirection) => (viewMode === "year" ? onNavigateYearRange(direction) : onNavigateMonth(direction));
  const navClassName = scaled
    ? cn("rounded-xl transition-all duration-200", s.navButton, navButtonBaseClass)
    : cn("p-2 rounded-xl transition-all duration-200", navButtonBaseClass);
  const navIconClassName = scaled ? s.navIcon : "h-4 w-4";
  const titleClassName = (active: boolean) =>
    cn(
      scaled ? cn("rounded-lg px-2 py-0.5 font-bold transition-colors duration-200", pickerTextSize(size)) : "text-sm font-bold transition-all duration-200 px-2 py-1 rounded-lg",
      active ? "bg-primary/15 text-primary" : "text-foreground hover:bg-accent/50",
    );

  return (
    <div className={cn("flex items-center justify-between px-1", scaled ? s.headerMargin : "mb-4")}>
      <button type="button" onClick={() => navigate("prev")} className={navClassName}>
        <ChevronLeft className={navIconClassName} />
      </button>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onViewModeChange(viewMode === "month" ? "calendar" : "month")} className={titleClassName(viewMode === "month")}>
          {monthLabel}
        </button>
        <button type="button" onClick={() => onViewModeChange(viewMode === "year" ? "calendar" : "year")} className={titleClassName(viewMode === "year")}>
          {yearLabel}
        </button>
        {extra}
      </div>
      <button type="button" onClick={() => navigate("next")} className={navClassName}>
        <ChevronRight className={navIconClassName} />
      </button>
    </div>
  );
}

export function CalendarWeekdays({ labels, size, className }: { labels: string[]; size: PickerSize; className?: string }) {
  return (
    <div className={cn("grid grid-cols-7 gap-1 px-0.5", className)}>
      {labels.map((day, idx) => (
        <div
          key={day}
          className={cn(
            "text-center font-bold uppercase tracking-wide",
            datePickerSizeStyles[size].weekdayLabel,
            idx === 0 || idx === 6 ? "text-primary/70" : "text-muted-foreground/60",
          )}
        >
          {day}
        </div>
      ))}
    </div>
  );
}

const quickSelectButtonClass =
  "py-2 px-3 rounded-lg text-sm font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-95";

/** 3x4 month grid. `selectedIndex` and `onSelect` use 0-based month indexes. */
export function CalendarMonthGrid({ locale, selectedIndex, onSelect }: { locale: string; selectedIndex: number; onSelect: (monthIndex: number) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2 p-2">
      {getShortMonthLabels(locale).map((month, idx) => (
        <button
          key={month}
          type="button"
          onClick={() => onSelect(idx)}
          className={cn(
            quickSelectButtonClass,
            selectedIndex === idx ? "bg-primary text-primary-foreground shadow-md" : "hover:bg-accent/80 text-foreground hover:scale-105",
          )}
        >
          {month}
        </button>
      ))}
    </div>
  );
}

/** 12-year page containing `year`. */
export function CalendarYearGrid({ year, onSelect }: { year: number; onSelect: (year: number) => void }) {
  const startYear = Math.floor(year / 12) * 12;
  const years = Array.from({ length: 12 }, (_, i) => startYear + i);
  return (
    <div className="grid grid-cols-3 gap-2 p-2">
      {years.map((y) => (
        <button
          key={y}
          type="button"
          onClick={() => onSelect(y)}
          className={cn(quickSelectButtonClass, year === y ? "bg-primary text-primary-foreground shadow-md" : "hover:bg-accent/80 text-foreground hover:scale-105")}
        >
          {y}
        </button>
      ))}
    </div>
  );
}

export function CalendarEmptyCells({ count, size }: { count: number; size: PickerSize }) {
  const className = datePickerSizeStyles[size].dayCell.split(" ").slice(0, 2).join(" ");
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={`empty-${i}`} className={className} />
      ))}
    </>
  );
}

export interface CalendarDayProps {
  day: number;
  size: PickerSize;
  selected: boolean;
  today: boolean;
  disabled: boolean;
  /** Row index used to stagger the open animation. */
  rowIndex: number;
  animate: boolean;
  onSelect: () => void;
}

/** Day cell for single-date pickers. */
export function CalendarDay({ day, size, selected, today, disabled, rowIndex, animate, onSelect }: CalendarDayProps) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onSelect()}
      disabled={disabled}
      style={{ animationDelay: animate ? `${rowIndex * 40}ms` : "0ms" }}
      className={cn(
        datePickerSizeStyles[size].dayCell,
        "datepicker-day rounded-lg relative cursor-pointer",
        "transition-all duration-200 font-medium active:scale-95",
        disabled && "opacity-30 cursor-not-allowed text-muted-foreground active:scale-100",
        selected
          ? "bg-linear-to-br from-primary to-primary/80 text-primary-foreground font-bold shadow-lg shadow-primary/30 scale-110 z-10 hover:from-primary hover:to-primary/70 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus:outline-none"
          : !disabled &&
              "hover:bg-accent/80 hover:text-accent-foreground hover:scale-105 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus:outline-none focus:bg-accent/90",
        today && !selected && "bg-primary/15 text-primary font-bold ring-2 ring-primary/30",
      )}
    >
      {day}
      {today && !selected && <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />}
    </button>
  );
}

export interface RangeDayFlags {
  isInRange: boolean;
  isRangeStart: boolean;
  isRangeEnd: boolean;
}

/**
 * Range highlight for one day. While only a start is picked, the hovered day acts as a preview end
 * (or start, when hovering before the start).
 */
export function getRangeDayFlags<T>(
  date: T,
  range: { start: T | null; end: T | null; hovered: T | null },
  isSameDay: (a: T, b: T) => boolean,
  toTime: (value: T) => number,
): RangeDayFlags {
  const { start, end, hovered } = range;
  const between = (d: T, s: T, e: T) => toTime(d) > toTime(s) && toTime(d) < toTime(e);
  const flags: RangeDayFlags = { isInRange: false, isRangeStart: false, isRangeEnd: false };

  if (start && end) {
    flags.isRangeStart = isSameDay(date, start);
    flags.isRangeEnd = isSameDay(date, end);
    flags.isInRange = between(date, start, end);
  } else if (start && hovered) {
    const [from, to] = toTime(hovered) > toTime(start) ? [start, hovered] : [hovered, start];
    flags.isRangeStart = isSameDay(date, from);
    flags.isRangeEnd = isSameDay(date, to);
    flags.isInRange = between(date, from, to);
  }
  return flags;
}

export interface RangeCalendarDayProps extends RangeDayFlags {
  day: number;
  size: PickerSize;
  disabled: boolean;
  onSelect: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

/** Day cell for range pickers. */
export function RangeCalendarDay({ day, size, disabled, isInRange, isRangeStart, isRangeEnd, onSelect, onMouseEnter, onMouseLeave }: RangeCalendarDayProps) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onSelect()}
      disabled={disabled}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={cn(
        "transition-all duration-200 focus:outline-none relative font-medium cursor-pointer",
        datePickerSizeStyles[size].dayCell,
        disabled && "opacity-30 cursor-not-allowed text-muted-foreground",
        !disabled && !isInRange && !isRangeStart && !isRangeEnd && "hover:bg-accent/80 hover:text-accent-foreground hover:scale-105 rounded-lg",
        // Range selection styling - smooth continuous background with gradient
        isInRange && "bg-primary/15 text-foreground",
        (isRangeStart || isRangeEnd) &&
          "bg-linear-to-br from-primary to-primary/80 text-primary-foreground hover:from-primary hover:to-primary/70 shadow-lg shadow-primary/25",
        // Only round the actual start and end of the range
        isRangeStart && !isRangeEnd && "rounded-l-lg rounded-r-none",
        isRangeEnd && !isRangeStart && "rounded-r-lg rounded-l-none",
        isRangeStart && isRangeEnd && "rounded-lg",
        isInRange && !disabled && "hover:bg-primary/25",
        !disabled && "focus:bg-accent focus:text-accent-foreground focus:z-10 focus:shadow-md",
      )}
    >
      {day}
    </button>
  );
}

export interface CalendarFooterProps {
  size: PickerSize;
  todayLabel: React.ReactNode;
  clearLabel: React.ReactNode;
  todayDisabled: boolean;
  onToday: () => void;
  onClear: () => void;
}

export function CalendarFooter({ size, todayLabel, clearLabel, todayDisabled, onToday, onClear }: CalendarFooterProps) {
  const s = datePickerSizeStyles[size];
  return (
    <div className={cn("flex items-center border-t border-border/50", s.footerMargin)}>
      <button
        type="button"
        onClick={onToday}
        disabled={todayDisabled}
        className={cn(
          "flex-1 font-semibold rounded-xl",
          "bg-linear-to-r from-primary/10 to-primary/5 border border-primary/30",
          "text-primary hover:from-primary/20 hover:to-primary/10 hover:border-primary/50",
          "transition-all duration-300 flex items-center justify-center",
          "hover:scale-[1.02] active:scale-[0.98] hover:shadow-md hover:shadow-primary/10",
          s.actionButton,
          todayDisabled && "opacity-50 cursor-not-allowed hover:scale-100 active:scale-100",
        )}
      >
        <Sparkles className={s.actionIcon} />
        {todayLabel}
      </button>
      <button
        type="button"
        onClick={onClear}
        className={cn(
          "flex-1 font-semibold rounded-xl",
          "bg-linear-to-r from-destructive/10 to-destructive/5 border border-destructive/30",
          "text-destructive hover:from-destructive/20 hover:to-destructive/10 hover:border-destructive/50",
          "transition-all duration-300 flex items-center justify-center",
          "hover:scale-[1.02] active:scale-[0.98] hover:shadow-md hover:shadow-destructive/10",
          s.actionButton,
        )}
      >
        <XIcon className={s.actionIcon} />
        {clearLabel}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Field pieces

/** Invisible input that lets native form validation report `required` for the picker. */
export function RequiredProxyInput({ hasValue, required, disabled, onInvalid }: { hasValue: boolean; required?: boolean; disabled?: boolean; onInvalid: () => void }) {
  return (
    <input
      tabIndex={-1}
      aria-hidden="true"
      value={hasValue ? "selected" : ""}
      onChange={() => {}}
      required={required}
      disabled={disabled}
      onInvalid={(e) => {
        e.preventDefault();
        onInvalid();
      }}
      className="pointer-events-none absolute h-0 w-0 opacity-0"
    />
  );
}

export function PickerChevron({ className, iconClassName, isOpen }: { className?: string; iconClassName: string; isOpen: boolean }) {
  return (
    <span className={cn(className, "transition-all duration-300 text-muted-foreground group-hover:text-foreground", isOpen && "rotate-180 text-primary")}>
      <svg className={iconClassName} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
      </svg>
    </span>
  );
}

/** Label, required proxy, popover and error message shared by the single-date pickers. */
export interface SingleDatePickerFieldProps {
  size: PickerSize;
  resolvedId: string;
  labelId?: string;
  panelId: string;
  label?: string;
  labelClassName?: string;
  required?: boolean;
  disabled?: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  error?: string;
  hasValue: boolean;
  onRequiredInvalid: () => void;
  onLabelClick: () => void;
  borderMode: BorderMode;
  getPortalContainer?: () => HTMLElement | null;
  trigger: React.ReactElement;
  children: React.ReactNode;
}

export function SingleDatePickerField({
  size,
  resolvedId,
  labelId,
  panelId,
  label,
  labelClassName,
  required,
  disabled,
  isOpen,
  onOpenChange,
  error,
  hasValue,
  onRequiredInvalid,
  onLabelClick,
  borderMode,
  getPortalContainer,
  trigger,
  children,
}: SingleDatePickerFieldProps) {
  const verticalGap = size === "sm" ? "space-y-1.5" : size === "lg" ? "space-y-2.5" : "space-y-2";

  return (
    <div className={cn("w-full group", verticalGap)}>
      {label && (
        <div className="flex items-center justify-between mb-2">
          <label
            id={labelId}
            htmlFor={resolvedId}
            onClick={onLabelClick}
            className={cn(
              datePickerSizeStyles[size].label,
              formControlLabelClass,
              "transition-colors duration-300 cursor-pointer",
              disabled ? "text-muted-foreground" : "text-foreground group-focus-within:text-primary hover:text-primary",
              isOpen && "text-primary",
              error && "text-destructive",
              labelClassName,
            )}
          >
            {label}
            {required && <span className="text-destructive ml-1 animate-pulse">*</span>}
          </label>
        </div>
      )}
      <RequiredProxyInput hasValue={hasValue} required={required} disabled={disabled} onInvalid={onRequiredInvalid} />
      <Popover
        getPortalContainer={getPortalContainer}
        open={isOpen}
        onOpenChange={onOpenChange}
        contentProps={{ id: panelId }}
        placement="bottom-start"
        disabled={disabled}
        contentWidth={datePickerSizeStyles[size].contentWidth}
        borderMode={borderMode}
        contentClassName={getPickerPopoverClassName(size)}
        trigger={trigger}
      >
        {children}
      </Popover>
      {error && <div className="text-xs text-destructive">{error}</div>}
    </div>
  );
}

export interface DateInputTriggerProps {
  /** "single": clear button + calendar-sized chevron. "range": no clear button, error-colored icon, compact gap on sm. */
  variant: "single" | "range";
  inputRef: React.Ref<HTMLInputElement>;
  inputProps: React.InputHTMLAttributes<HTMLInputElement>;
  size: PickerSize;
  requestedSize: FormControlSize;
  borderMode: BorderMode;
  disabled?: boolean;
  isOpen: boolean;
  error?: string;
  className?: string;
  /** Single variant only: renders the inline clear button when set. */
  clear?: { label: string; onClear: (source: "click" | "keyboard") => void };
}

/**
 * Editable text trigger: calendar icon, combobox input, optional clear button and chevron.
 * Extra root props and the ref go to the outer div, because Popover clones its trigger to attach
 * its ref, click/focus handlers and aria attributes.
 */
export const DateInputTrigger = React.forwardRef<HTMLDivElement, DateInputTriggerProps & Omit<React.HTMLAttributes<HTMLDivElement>, "className">>(
  function DateInputTrigger({ variant, inputRef, inputProps, size, requestedSize, borderMode, disabled, isOpen, error, className, clear, ...rootProps }, ref) {
  const s = datePickerSizeStyles[size];
  const isRange = variant === "range";
  return (
    <div
      ref={ref}
      {...rootProps}
      className={cn(
        "group flex w-full items-center justify-between bg-background/80 backdrop-blur-sm",
        formControlFixedClass,
        formControlGroupOutlineClass,
        getBorderRadiusClass(borderMode),
        s.trigger,
        formControlSizeStyles[requestedSize].control,
        disabled ? "border-border/40 opacity-50 cursor-not-allowed" : ["focus-within:border-ring", "hover:bg-accent/10"],
        "transition-all duration-300 ease-out",
        isOpen && "border-ring shadow-lg shadow-primary/10",
        error && "border-destructive/60 bg-destructive/5",
        className,
      )}
    >
      <div className={cn("flex min-h-0 min-w-0 flex-1 items-center overflow-hidden", isRange && size === "sm" ? "gap-1.5" : "gap-2.5")}>
        <div
          className={cn(
            "flex items-center justify-center transition-colors duration-300",
            isRange && error ? "text-destructive" : isOpen ? "text-primary" : "text-muted-foreground group-hover:text-primary",
          )}
        >
          <Calendar className={cn(s.calendarIcon, "transition-transform duration-300", isOpen && "scale-110")} />
        </div>
        <input
          {...inputProps}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-controls={inputProps["aria-controls"]}
          aria-invalid={!!error}
          disabled={disabled}
          className="h-full min-w-0 flex-1 truncate bg-transparent border-none outline-none focus:outline-none p-0 text-foreground font-medium placeholder-muted-foreground/60"
        />
      </div>
      {isRange ? (
        <PickerChevron className="shrink-0" iconClassName={s.navIcon} isOpen={isOpen} />
      ) : (
        <div className="flex items-center gap-1 shrink-0">
          {clear && (
            <span
              role="button"
              aria-label={clear.label}
              tabIndex={0}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                clear.onClear("click");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  clear.onClear("keyboard");
                }
              }}
              className={cn(
                "inline-flex items-center justify-center rounded-lg p-1",
                "text-muted-foreground hover:text-destructive hover:bg-destructive/10",
                "transition-all duration-200 cursor-pointer hover:scale-110",
              )}
            >
              <XIcon className="h-3.5 w-3.5" />
            </span>
          )}
          <PickerChevron iconClassName={s.calendarIcon} isOpen={isOpen} />
        </div>
      )}
    </div>
  );
  },
);

// ---------------------------------------------------------------------------
// Typed input for single-date pickers

export interface UseSingleDateTextInputOptions<T> {
  value: T | undefined;
  required?: boolean;
  /** `parse`, `format` and `isSame` must be stable (module-level or memoized): changing them re-syncs the text. */
  parse: (text: string) => T | null | undefined;
  format: (value: T) => string;
  isSame: (a: T, b: T) => boolean;
  isDisabled: (value: T) => boolean;
  onChange: (value: T | undefined) => void;
  /** Move the calendar view to a typed date. */
  onNavigate: (value: T) => void;
  setIsOpen: (open: boolean) => void;
  setRequiredError: (error: string | undefined) => void;
  requiredMessage: () => string;
}

/**
 * Text editing for single-date pickers: commits valid typed dates as you type,
 * normalizes or reverts on blur, Enter commits and closes, Escape closes.
 */
export function useSingleDateTextInput<T>({
  value,
  required,
  parse,
  format,
  isSame,
  isDisabled,
  onChange,
  onNavigate,
  setIsOpen,
  setRequiredError,
  requiredMessage,
}: UseSingleDateTextInputOptions<T>) {
  const [isFocused, setIsFocused] = React.useState(false);
  const [inputValue, setInputValue] = React.useState("");

  // Keep the text in sync with the controlled value without clobbering an equivalent typed string.
  React.useEffect(() => {
    setInputValue((currentInput) => {
      if (value) {
        const parsed = parse(currentInput);
        return parsed && isSame(parsed, value) ? currentInput : format(value);
      }
      return isFocused ? currentInput : "";
    });
  }, [format, isFocused, isSame, parse, value]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setInputValue(text);
    const parsed = parse(text);
    if (parsed && !isDisabled(parsed)) {
      onChange(parsed);
      onNavigate(parsed);
      setRequiredError(undefined);
    }
  };

  const handleInputBlur = () => {
    setIsFocused(false);
    if (!inputValue.trim()) {
      if (required) {
        setRequiredError(requiredMessage());
      } else {
        if (value) onChange(undefined);
        setRequiredError(undefined);
      }
      return;
    }

    const parsed = parse(inputValue);
    if (parsed && !isDisabled(parsed)) {
      onChange(parsed);
      setInputValue(format(parsed));
      setRequiredError(undefined);
    } else if (value) {
      setInputValue(format(value));
      setRequiredError(undefined);
    } else {
      setInputValue("");
      if (required) setRequiredError(requiredMessage());
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const parsed = parse(inputValue);
      if (parsed && !isDisabled(parsed)) {
        onChange(parsed);
        setInputValue(format(parsed));
        onNavigate(parsed);
        setIsOpen(false);
        setRequiredError(undefined);
      } else if (!inputValue.trim() && !required) {
        onChange(undefined);
        setIsOpen(false);
        setRequiredError(undefined);
      } else {
        setIsOpen(false);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return { isFocused, setIsFocused, inputValue, handleInputChange, handleInputBlur, handleInputKeyDown };
}
