"use client";

import * as React from "react";
import { cn } from "../utils/cn";
import { useSmartLocale, useSmartTranslations } from "../hooks/useSmartTranslations";
import { useGlobalI18n } from "../contexts/GlobalI18nContext";
import { Popover } from "./Popover";
import { Calendar, ChevronDown } from "lucide-react";
import { getBorderRadiusClass, getPanelBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";
import { WHEEL_ITEM_HEIGHT, WheelColumn } from "./wheel-column";
import {
  formControlFixedClass,
  formControlOutlineClass,
  formControlLabelClass,
  formControlSizeStyles,
  formControlValueClass,
  type FormControlSize,
} from "../constants/form-control-size";

type MonthYearPickerVariant = "default" | "compact" | "inline";
type PickerSize = "sm" | "md" | "lg";

/** Public props for the `MonthYearPicker` component. */
export interface MonthYearPickerProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "value" | "defaultValue"> {
  /** Current value as Date or {month, year} */
  value?: Date | { month: number; year: number };
  /** Default value */
  defaultValue?: Date | { month: number; year: number };
  /** Change handler */
  onChange?: (value: { month: number; year: number; date: Date } | undefined) => void;
  /** Placeholder text */
  placeholder?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Size variant */
  size?: FormControlSize;
  /** Label text */
  label?: string;
  /** Custom class for label */
  labelClassName?: string;
  /** Required field */
  required?: boolean;
  /** Show clear button */
  clearable?: boolean;
  /** Visual variant */
  variant?: MonthYearPickerVariant;
  /** Match dropdown width to trigger */
  matchTriggerWidth?: boolean;
  /** Custom month names */
  monthNames?: string[];
  /** Custom short month names for display */
  shortMonthNames?: string[];
  /** Minimum year in range */
  minYear?: number;
  /** Maximum year in range */
  maxYear?: number;
  /** Minimum selectable date */
  minDate?: Date;
  /** Maximum selectable date */
  maxDate?: Date;
  /** Show validation error */
  error?: string;
  /** Success state */
  success?: boolean;
  /** Helper text */
  helperText?: string;
  /** Enable smooth animations */
  animate?: boolean;
  /** Callback when popover opens */
  onOpen?: () => void;
  /** Callback when popover closes */
  onClose?: () => void;
  /** Show "This Month" button */
  showThisMonth?: boolean;
  /** Column labels */
  columnLabels?: { month?: string; year?: string };
  borderMode?: BorderMode;
  /** Resolve the document element that should receive the picker portal. */
  getPortalContainer?: () => HTMLElement | null;
}

const DEFAULT_MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const DEFAULT_SHORT_MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type WheelColumnKind = "month" | "year";

const MONTH_YEAR_COLUMN_WIDTH: Record<PickerSize, Record<WheelColumnKind, string>> = {
  sm: { month: "min-w-24 max-w-32", year: "min-w-16 max-w-20" },
  md: { month: "min-w-28 max-w-36", year: "min-w-18 max-w-22" },
  lg: { month: "min-w-32 max-w-40", year: "min-w-20 max-w-24" },
};

export default function MonthYearPicker({
  value,
  defaultValue,
  onChange,
  placeholder,
  disabled = false,
  size: requestedSize = "md",
  label,
  labelClassName,
  required,
  clearable = true,
  variant = "default",
  matchTriggerWidth = false,
  monthNames,
  shortMonthNames,
  minYear,
  maxYear,
  minDate,
  maxDate,
  error,
  success,
  helperText,
  animate = true,
  onOpen,
  onClose,
  showThisMonth = true,
  columnLabels,
  className,
  borderMode,
  getPortalContainer,
  ...rest
}: MonthYearPickerProps) {
  const size: PickerSize = requestedSize === "xs" ? "sm" : requestedSize === "xl" ? "lg" : requestedSize;
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.input?.borderMode ?? globalConfig.borderMode ?? "smooth";
  const gi18n = useGlobalI18n();
  const tv = useSmartTranslations("ValidationInput");
  const t = useSmartTranslations("MonthYearPicker");
  const locale = useSmartLocale();
  const localizedMonthNames = React.useMemo(() => {
    if (locale === "en") return DEFAULT_MONTH_NAMES;
    const format = new Intl.DateTimeFormat(locale, { month: "long" });
    return Array.from({ length: 12 }, (_, month) => {
      const name = format.format(new Date(2000, month, 1));
      return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
    });
  }, [locale]);
  const tr = React.useCallback(
    (key: string, fallback: string) => {
      const value = t(key);
      return value && value !== key && value !== `MonthYearPicker.${key}` ? value : fallback;
    },
    [t],
  );
  const resolvedPlaceholder = placeholder ?? gi18n.selectMonthYear ?? tr("selectMonthYear", "Select month/year");
  const resolvedMonthNames = monthNames ?? gi18n.monthNames ?? localizedMonthNames;
  const resolvedMonthLabel = columnLabels?.month ?? gi18n.monthLabel ?? tr("monthLabel", "Month");
  const resolvedYearLabel = columnLabels?.year ?? gi18n.yearLabel ?? tr("yearLabel", "Year");
  const resolvedThisMonth = gi18n.thisMonth ?? tr("thisMonth", "This Month");
  const resolvedClear = gi18n.clear ?? tr("clear", "Clear");
  const resolvedDone = gi18n.done ?? tr("done", "Done");
  const autoId = React.useId();
  const triggerId = `month-year-picker-trigger-${autoId}`;
  const panelId = `${triggerId}-panel`;
  const now = new Date();
  const currentYear = now.getFullYear();

  const resolvedMinYear = minYear ?? minDate?.getFullYear() ?? currentYear - 50;
  const resolvedMaxYear = maxYear ?? maxDate?.getFullYear() ?? currentYear + 10;

  const parseValue = (v: Date | { month: number; year: number } | undefined): { month: number; year: number } | null => {
    if (!v) return null;
    if (v instanceof Date) {
      return { month: v.getMonth(), year: v.getFullYear() };
    }
    return v;
  };

  const isControlled = value !== undefined;
  const initial = parseValue(isControlled ? value : defaultValue) ?? { month: now.getMonth(), year: currentYear };

  const [open, setOpen] = React.useState(false);
  const [parts, setParts] = React.useState(initial);
  const [focusedColumn, setFocusedColumn] = React.useState<WheelColumnKind | null>(null);
  const [localRequiredError, setLocalRequiredError] = React.useState<string | undefined>();
  const [hasCommittedValue, setHasCommittedValue] = React.useState<boolean>(Boolean(parseValue(isControlled ? value : defaultValue)));

  const monthScrollRef = React.useRef<HTMLDivElement>(null);
  const yearScrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (isControlled) {
      const parsed = parseValue(value);
      if (parsed) setParts(parsed);
    }
  }, [value, isControlled]);

  React.useEffect(() => {
    if (isControlled) {
      setHasCommittedValue(Boolean(parseValue(value)));
    }
  }, [isControlled, value]);

  const hasValue = hasCommittedValue;
  const effectiveError = error ?? localRequiredError;

  React.useEffect(() => {
    if (disabled || !required || hasValue) {
      setLocalRequiredError(undefined);
    }
  }, [disabled, hasValue, required]);

  const years = React.useMemo(() => {
    return Array.from({ length: resolvedMaxYear - resolvedMinYear + 1 }, (_, i) => resolvedMinYear + i);
  }, [resolvedMinYear, resolvedMaxYear]);

  const months = React.useMemo(() => Array.from({ length: 12 }, (_, i) => i), []);

  const isDateInRange = React.useCallback(
    (month: number, year: number): boolean => {
      if (minDate) {
        const minMonth = minDate.getMonth();
        const minYear = minDate.getFullYear();
        if (year < minYear || (year === minYear && month < minMonth)) return false;
      }
      if (maxDate) {
        const maxMonth = maxDate.getMonth();
        const maxYear = maxDate.getFullYear();
        if (year > maxYear || (year === maxYear && month > maxMonth)) return false;
      }
      return true;
    },
    [minDate, maxDate],
  );

  const emit = React.useCallback(
    (next: { month: number; year: number } | undefined) => {
      if (!next) {
        setLocalRequiredError(undefined);
        if (!isControlled) setHasCommittedValue(false);
        onChange?.(undefined);
        return;
      }
      if (!isDateInRange(next.month, next.year)) return;
      const date = new Date(next.year, next.month, 1);
      setLocalRequiredError(undefined);
      if (!isControlled) setHasCommittedValue(true);
      onChange?.({ ...next, date });
    },
    [isControlled, isDateInRange, onChange],
  );

  const tryUpdate = React.useCallback(
    (next: { month: number; year: number }) => {
      if (!isDateInRange(next.month, next.year)) return false;
      setParts(next);
      emit(next);
      return true;
    },
    [emit, isDateInRange],
  );

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (newOpen) {
      onOpen?.();
    } else {
      onClose?.();
      setFocusedColumn(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, column: WheelColumnKind) => {
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(e.key)) return;
    e.preventDefault();

    let newParts = { ...parts };

    switch (column) {
      case "month":
        if (e.key === "ArrowUp") newParts.month = (parts.month - 1 + 12) % 12;
        if (e.key === "ArrowDown") newParts.month = (parts.month + 1) % 12;
        if (e.key === "Home") newParts.month = 0;
        if (e.key === "End") newParts.month = 11;
        if (e.key === "PageUp") newParts.month = (parts.month - 3 + 12) % 12;
        if (e.key === "PageDown") newParts.month = (parts.month + 3) % 12;
        if (e.key === "ArrowRight") setFocusedColumn("year");
        break;
      case "year":
        if (e.key === "ArrowUp") newParts.year = Math.max(resolvedMinYear, parts.year - 1);
        if (e.key === "ArrowDown") newParts.year = Math.min(resolvedMaxYear, parts.year + 1);
        if (e.key === "Home") newParts.year = resolvedMinYear;
        if (e.key === "End") newParts.year = resolvedMaxYear;
        if (e.key === "PageUp") newParts.year = Math.max(resolvedMinYear, parts.year - 5);
        if (e.key === "PageDown") newParts.year = Math.min(resolvedMaxYear, parts.year + 5);
        if (e.key === "ArrowLeft") setFocusedColumn("month");
        break;
    }

    tryUpdate(newParts);
  };

  const setThisMonth = () => {
    const now = new Date();
    tryUpdate({ month: now.getMonth(), year: now.getFullYear() });
  };

  const handleClear = () => {
    emit(undefined);
    setOpen(false);
  };

  const sizeClasses = {
    sm: { label: formControlSizeStyles.sm.label, control: formControlSizeStyles.sm.compactControl, icon: formControlSizeStyles.sm.icon },
    md: { label: formControlSizeStyles.md.label, control: formControlSizeStyles.md.control, icon: formControlSizeStyles.md.icon },
    lg: { label: formControlSizeStyles.lg.label, control: formControlSizeStyles.lg.control, icon: formControlSizeStyles.lg.icon },
  };

  const panelSizeClasses = {
    sm: { contentPadding: "p-4", stackGap: "space-y-3", displayText: "text-lg", actionText: "text-[11px]", actionPadding: "px-3 py-2" },
    md: { contentPadding: "p-5", stackGap: "space-y-4", displayText: "text-xl", actionText: "text-xs", actionPadding: "px-4 py-2.5" },
    lg: { contentPadding: "p-6", stackGap: "space-y-5", displayText: "text-2xl", actionText: "text-sm", actionPadding: "px-5 py-3" },
  };

  const sz = sizeClasses[size];
  const effectivePanelSize: PickerSize = variant === "compact" ? (size === "lg" ? "md" : "sm") : size;
  const panelSz = panelSizeClasses[effectivePanelSize];
  const compactPanel = variant === "compact";
  const itemHeight = WHEEL_ITEM_HEIGHT[effectivePanelSize];

  const monthIndex = parts.month;
  const yearIndex = years.indexOf(parts.year);

  const display = shortMonthNames
    ? `${shortMonthNames[parts.month]} ${parts.year}`
    : locale === "en"
      ? `${DEFAULT_SHORT_MONTH_NAMES[parts.month]} ${parts.year}`
      : (() => {
          const text = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(parts.year, parts.month, 1));
          return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
        })();

  const trigger =
    variant === "inline" ? null : (
      <button
        id={triggerId}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-label={gi18n.selectMonthYear ?? tr("selectMonthAndYear", "Select month and year")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-required={required}
        aria-invalid={!!effectiveError}
        className={cn(
          "group flex w-full items-center justify-between bg-background/80 backdrop-blur-sm",
          getBorderRadiusClass(resolvedBorderMode),
          sz.control,
          formControlSizeStyles[requestedSize].control,
          formControlFixedClass,
          formControlOutlineClass,
          "disabled:opacity-50 disabled:cursor-not-allowed",
          "transition-all duration-300 ease-out",
          effectiveError && "border-destructive/60 bg-destructive/5",
          success && !effectiveError && "border-success/60 bg-success/5",
          !effectiveError && !success && "hover:bg-accent/10",
          open && "border-ring shadow-lg",
          className,
        )}
      >
        <div className="flex min-h-0 min-w-0 flex-1 items-center gap-2.5 overflow-hidden">
          <div
            className={cn(
              "flex shrink-0 items-center justify-center transition-colors duration-300",
              effectiveError ? "text-destructive" : success ? "text-success" : open ? "text-primary" : "text-muted-foreground group-hover:text-primary",
            )}
          >
            <Calendar className={cn(sz.icon, "transition-transform duration-300", open && "rotate-12")} />
          </div>
          <span
            className={cn(formControlValueClass, "font-medium transition-colors duration-200", !hasValue && "text-muted-foreground", hasValue && "text-foreground")}
          >
            {hasValue ? display : resolvedPlaceholder}
          </span>
        </div>
        <span className={cn("ml-2 shrink-0 transition-all duration-300 text-muted-foreground group-hover:text-foreground", open && "rotate-180 text-primary")}>
          <ChevronDown className={sz.icon} />
        </span>
      </button>
    );

  const contentWidth = variant === "compact" ? 252 : 340;

  const pickerContent = (
    <div className={cn(panelSz.stackGap, compactPanel && "space-y-2.5")}>
      {/* Current Display */}
      <div className={cn("flex items-center justify-center py-1", compactPanel && "py-0.5")}>
        <span
          className={cn(
            panelSz.displayText,
            "font-bold tabular-nums tracking-wide text-foreground underline underline-offset-8 decoration-primary/60",
          )}
        >
          {resolvedMonthNames[parts.month]} {parts.year}
        </span>
      </div>

      {/* Wheel Columns */}
      <div className={cn("flex gap-3", compactPanel && "gap-2")}>
        <WheelColumn
          labelText={resolvedMonthLabel}
          column="month"
          items={months}
          formatItem={(m) => resolvedMonthNames[m] ?? String(m)}
          columnWidth={MONTH_YEAR_COLUMN_WIDTH[effectivePanelSize].month}
          valueIndex={monthIndex}
          onSelect={(m) => tryUpdate({ ...parts, month: m })}
          scrollRef={monthScrollRef}
          itemHeight={itemHeight}
          size={effectivePanelSize}
          animate={animate}
          focused={focusedColumn === "month"}
          setFocusedColumn={setFocusedColumn}
          onKeyDown={handleKeyDown}
          loop={true}
        />
        <WheelColumn
          labelText={resolvedYearLabel}
          column="year"
          items={years}
          formatItem={String}
          columnWidth={MONTH_YEAR_COLUMN_WIDTH[effectivePanelSize].year}
          valueIndex={yearIndex >= 0 ? yearIndex : 0}
          onSelect={(y) => tryUpdate({ ...parts, year: y })}
          scrollRef={yearScrollRef}
          itemHeight={itemHeight}
          size={effectivePanelSize}
          animate={animate}
          focused={focusedColumn === "year"}
          setFocusedColumn={setFocusedColumn}
          onKeyDown={handleKeyDown}
          loop={false}
        />
      </div>

      {/* Actions */}
      <div className={cn("flex items-center gap-2 pt-2 border-t border-border/40", compactPanel && "gap-1.5 pt-2.5")}>
        {showThisMonth && (
          <button
            type="button"
            onClick={setThisMonth}
            className={cn(
              "inline-flex items-center justify-center rounded-md font-medium text-primary transition-colors hover:bg-primary/10",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              panelSz.actionText,
              panelSz.actionPadding,
            )}
          >
            {resolvedThisMonth}
          </button>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {clearable && hasValue && (
            <button
              type="button"
              onClick={handleClear}
              className={cn(
                "inline-flex items-center justify-center rounded-md font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                panelSz.actionText,
                panelSz.actionPadding,
              )}
            >
              {resolvedClear}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            className={cn(
              "inline-flex items-center justify-center rounded-md bg-primary font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              panelSz.actionText,
              panelSz.actionPadding,
            )}
          >
            {resolvedDone}
          </button>
        </div>
      </div>
    </div>
  );

  if (variant === "inline") {
    return (
      <div className={cn("w-full", className)} {...rest}>
        {label && (
          <label className={cn(sz.label, "block mb-1.5 text-foreground/80", formControlLabelClass, effectiveError && "text-destructive", labelClassName)}>
            {label}
            {required && <span className="text-destructive ml-0.5">*</span>}
          </label>
        )}
        <input
          tabIndex={-1}
          aria-hidden="true"
          value={hasValue ? "selected" : ""}
          onChange={() => {}}
          required={required}
          disabled={disabled}
          onInvalid={(e) => {
            e.preventDefault();
            setLocalRequiredError(tv("required"));
          }}
          className="pointer-events-none absolute h-0 w-0 opacity-0"
        />
        <div
          className={cn(
            panelSz.contentPadding,
            resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-2xl md:rounded-3xl",
            "border bg-background/80 backdrop-blur-sm",
            effectiveError ? "border-destructive/60 bg-destructive/5" : "border-border/50",
          )}
        >
          {pickerContent}
        </div>
        {(helperText || effectiveError) && (
          <div className={cn("mt-1.5 text-xs", effectiveError ? "text-destructive" : "text-muted-foreground")}>{effectiveError || helperText}</div>
        )}
      </div>
    );
  }

  return (
    <div className={cn("w-full", className)} {...rest}>
      {label && (
        <label className={cn(sz.label, "block mb-1.5 text-foreground/80", formControlLabelClass, open && "text-primary", effectiveError && "text-destructive", labelClassName)}>
          {label}
          {required && <span className="text-destructive ml-0.5">*</span>}
        </label>
      )}
      <input
        tabIndex={-1}
        aria-hidden="true"
        value={hasValue ? "selected" : ""}
        onChange={() => {}}
        required={required}
        disabled={disabled}
        onInvalid={(e) => {
          e.preventDefault();
          setLocalRequiredError(tv("required"));
        }}
        className="pointer-events-none absolute h-0 w-0 opacity-0"
      />
      <Popover
        getPortalContainer={getPortalContainer}
        trigger={trigger!}
        open={open}
        onOpenChange={handleOpenChange}
        contentProps={{ id: panelId }}
        placement="bottom"
        contentWidth={contentWidth}
        matchTriggerWidth={matchTriggerWidth}
        disabled={disabled}
        borderMode={resolvedBorderMode}
        contentClassName={cn(panelSz.contentPadding, compactPanel && "max-w-[calc(100vw-2rem)] p-4")}
      >
        {pickerContent}
      </Popover>
      {(helperText || effectiveError) && (
        <div className={cn("mt-1.5 text-xs", effectiveError ? "text-destructive" : "text-muted-foreground")}>{effectiveError || helperText}</div>
      )}
    </div>
  );
}

export { MonthYearPicker };
