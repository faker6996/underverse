"use client";

import React from "react";
import { Filter as FilterIcon } from "lucide-react";
import { useGlobalI18n } from "../../../contexts/GlobalI18nContext";
import { Combobox } from "../../Combobox";
import { DatePicker } from "../../DatePicker";
import Input from "../../Input";
import { Popover } from "../../Popover";
import { TableHead, TableRow } from "../../Table";
import { Tooltip } from "../../Tooltip";
import { cn } from "../../../utils/cn";
import { getHeaderBgColor, getReadableForeground } from "../utils/colorTag";
import { normalizeSorter, toggleColumnSort } from "../utils/sorter";
import type { ColumnColorGroup, DataTableColumn, HeaderRow, Sorter, SortOrder, DataTableSize } from "../types";

function getColumnLabel(title: React.ReactNode): string {
  if (typeof title === "string" || typeof title === "number") {
    return String(title).replace(/\s+/g, " ").trim();
  }

  if (Array.isArray(title)) {
    return title
      .map((item) => getColumnLabel(item))
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  if (React.isValidElement<{ children?: React.ReactNode }>(title)) {
    return getColumnLabel(title.props.children);
  }

  return "";
}

export function DataTableHeader<T extends Record<string, any>>({
  headerRows,
  headerAlign,
  headerTitleClass,
  headerMinHeightClass,
  sortIconClass,
  size,
  filters,
  sort,
  columnDividers,
  uppercaseHeader,
  setCurPage,
  setFilters,
  setSort,
  onAutoFitColumn,
  enableHeaderAutoFit,
  getStickyHeaderClass,
  getStickyHeaderCellStyle,
  sortByLabel,
  t,
  columnColorGroups,
  getPortalContainer,
  multiSort = true,
}: {
  headerRows: HeaderRow<T>[];
  headerAlign: "left" | "center" | "right";
  headerTitleClass: string;
  headerMinHeightClass: string;
  sortIconClass: string;
  size: DataTableSize;
  filters: Record<string, any>;
  sort: Sorter;
  columnDividers: boolean;
  uppercaseHeader: boolean;
  setCurPage: React.Dispatch<React.SetStateAction<number>>;
  setFilters: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  setSort: React.Dispatch<React.SetStateAction<Sorter>>;
  onAutoFitColumn?: (columnKey: string) => void;
  enableHeaderAutoFit?: boolean;
  getStickyHeaderClass: (col: DataTableColumn<T>) => string;
  getStickyHeaderCellStyle: (headerCell: HeaderRow<T>[number]) => React.CSSProperties;
  sortByLabel?: string;
  t: (key: string) => string;
  columnColorGroups?: Record<string, ColumnColorGroup>;
  getPortalContainer?: () => HTMLElement | null;
  multiSort?: boolean;
}) {
  const gi18n = useGlobalI18n();
  const sortItems = React.useMemo(() => normalizeSorter(sort), [sort]);
  const columnSortMap = React.useMemo(() => {
    const map = new Map<string, { order: SortOrder; priority: number }>();
    sortItems.forEach((item, index) => {
      map.set(item.key, { order: item.order, priority: index + 1 });
    });
    return map;
  }, [sortItems]);
  const renderFilterControl = React.useCallback(
    (col: DataTableColumn<T>) => {
      if (!col.filter) return null;
      const key = col.key;
      const commonProps = { className: "w-full", size } as const;
      const columnLabel = getColumnLabel(col.title) || key;

      if (col.filter.type === "text") {
        return (
          <Input
            {...commonProps}
            placeholder={col.filter.placeholder || `Search ${columnLabel}`}
            value={filters[key] || ""}
            onChange={(e) => {
              setCurPage(1);
              setFilters((prev) => ({ ...prev, [key]: e.target.value }));
            }}
          />
        );
      }

      if (col.filter.type === "select") {
        return (
          <Combobox
            options={["", ...(col.filter.options || [])]}
            size={size}
            className="w-full"
            value={filters[key] ?? ""}
            onChange={(value) => {
              setCurPage(1);
              setFilters((prev) => ({ ...prev, [key]: value || undefined }));
            }}
            placeholder={col.filter.placeholder || `Select ${columnLabel}`}
          />
        );
      }

      if (col.filter.type === "date") {
        return (
          <DatePicker
            getPortalContainer={getPortalContainer}
            size={size}
            placeholder={col.filter.placeholder || `Select ${columnLabel}`}
            value={filters[key] || null}
            onChange={(date) => {
              setCurPage(1);
              setFilters((prev) => ({ ...prev, [key]: date ? (date as any) : undefined }));
            }}
          />
        );
      }

      return null;
    },
    [filters, getPortalContainer, setCurPage, setFilters, size],
  );

  const renderHeaderContent = React.useCallback(
    (col: DataTableColumn<T>, isLeaf: boolean) => {
      if (!isLeaf) {
        return (
          <div
            className={cn(
              "flex items-center gap-1",
              headerMinHeightClass,
              (col.headerAlign ?? headerAlign) === "right" && "justify-end",
              (col.headerAlign ?? headerAlign) === "center" && "justify-center",
              (col.headerAlign ?? headerAlign) === "left" && "justify-start",
            )}
          >
            <span className={cn("font-medium whitespace-nowrap select-text", headerTitleClass)}>{col.title}</span>
          </div>
        );
      }

      const resolvedHeaderAlign = col.headerAlign ?? headerAlign;
      const isRightAlign = resolvedHeaderAlign === "right";
      const isCenterAlign = resolvedHeaderAlign === "center";
      const columnLabel = getColumnLabel(col.title) || col.key;
      const sortByText = sortByLabel ?? gi18n.sortBy ?? (t("sortBy") !== "sortBy" ? t("sortBy") : undefined);
      const sortLabel = sortByText ? `${sortByText} ${columnLabel}` : columnLabel;
      const hasSortTooltip = Boolean(sortByText);
      const useEndIcon = (col.iconPosition ?? "end") === "end";

      const columnSort = columnSortMap.get(col.key);
      const isSorted = Boolean(columnSort);

      const sortButton = (
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-0.5 p-1 rounded-lg transition-all duration-200 hover:bg-foreground/10",
            useEndIcon && isCenterAlign && "col-start-3 justify-self-end",
            isSorted ? "opacity-100 bg-foreground/10" : "opacity-60 hover:opacity-100",
          )}
          onClick={() => {
            setCurPage(1);
            setSort((current) => toggleColumnSort(current, col.key, multiSort));
          }}
          aria-label={sortLabel}
          title={hasSortTooltip ? sortLabel : undefined}
        >
          <svg viewBox="0 0 20 20" fill="none" className={cn("inline-block", sortIconClass)}>
            <path
              d="M5 7.5l5-5 5 5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={columnSort?.order === "asc" ? 1 : 0.4}
            />
            <path
              d="M5 12.5l5 5 5-5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={columnSort?.order === "desc" ? 1 : 0.4}
            />
          </svg>
          {sortItems.length > 1 && columnSort && (
            <span className="text-[10px] font-semibold leading-none text-primary tabular-nums select-none">
              {columnSort.priority}
            </span>
          )}
        </button>
      );

      const titleContent = (
        <div
          data-underverse-datatable-header-content={col.key}
          className={cn(
            "items-center gap-1",
            useEndIcon && isCenterAlign
              ? "grid flex-1 grid-cols-[1fr_auto_1fr]"
              : "flex",
            useEndIcon && !isCenterAlign && "flex-1 justify-between",
          )}
        >
          <span
            className={cn(
              "font-medium whitespace-nowrap select-text",
              useEndIcon && isCenterAlign && "col-start-2",
              headerTitleClass,
            )}
          >
            {col.title}
          </span>
          {col.sortable && (
            hasSortTooltip ? (
              <Tooltip
                placement="top"
                content={<span className="text-xs font-medium">{sortLabel}</span>}
              >
                {sortButton}
              </Tooltip>
            ) : (
              sortButton
            )
          )}
        </div>
      );

      const filterText = gi18n.filterByColumn
        ? gi18n.filterByColumn(columnLabel)
        : (t("filterByColumn") !== "filterByColumn"
            ? t("filterByColumn").replace("{column}", columnLabel)
            : (t("filterBy") !== "filterBy" ? `${t("filterBy")} ${columnLabel}` : undefined));
      const filterLabel = filterText ?? columnLabel;
      const hasFilterTooltip = Boolean(filterText);

      const filterButton = (
        <button
          type="button"
          title={hasFilterTooltip ? filterLabel : undefined}
          className={cn(
            "p-1.5 rounded-lg transition-all duration-200 hover:bg-foreground/10",
            filters[col.key] ? "bg-foreground/10 opacity-100" : "opacity-60 hover:opacity-100",
          )}
          aria-label={filterLabel}
        >
          <FilterIcon className="w-4 h-4" />
        </button>
      );

      const filterContent = col.filter ? (
        <Popover
          getPortalContainer={getPortalContainer}
          placement="bottom-start"
          trigger={
            <span className="inline-flex">
              {hasFilterTooltip ? (
                <Tooltip
                  placement="top"
                  content={<span className="text-xs font-medium">{filterLabel}</span>}
                >
                  {filterButton}
                </Tooltip>
              ) : (
                filterButton
              )}
            </span>
          }
        >
          <div className="p-3 w-64 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">{col.title}</div>
              {filters[col.key] !== undefined && filters[col.key] !== null && filters[col.key] !== "" && (
                <button
                  onClick={() => {
                    setCurPage(1);
                    setFilters((prev) => ({ ...prev, [col.key]: undefined }));
                  }}
                  className="text-xs text-destructive hover:underline"
                >
                  {t("clearFilter")}
                </button>
              )}
            </div>
            {renderFilterControl(col)}
          </div>
        </Popover>
      ) : null;

      return (
        <div
          className={cn(
            "flex items-center gap-2",
            headerMinHeightClass,
            isRightAlign && "justify-end",
            isCenterAlign && "justify-center",
            !isRightAlign && !isCenterAlign && "justify-start",
            useEndIcon && "w-full",
          )}
        >
          {isRightAlign ? (
            <>
              {filterContent}
              {titleContent}
            </>
          ) : (
            <>
              {titleContent}
              {filterContent}
            </>
          )}
        </div>
      );
    },
    [
      columnSortMap,
      filters,
      getPortalContainer,
      gi18n,
      headerAlign,
      headerMinHeightClass,
      headerTitleClass,
      multiSort,
      renderFilterControl,
      setCurPage,
      setFilters,
      setSort,
      sortByLabel,
      sortIconClass,
      sortItems.length,
      t,
    ],
  );

  return (
    <>
      {headerRows.map((row, rowIndex) => (
        <TableRow key={`header-row-${rowIndex}`} className="!border-border/10">
          {row.map((headerCell, cellIndex) => {
            const { column: col, colSpan, rowSpan, isLeaf } = headerCell;
            const prevCell = cellIndex > 0 ? row[cellIndex - 1] : null;
            const prevCol = prevCell?.column;
            const isAfterFixedLeft = prevCol?.fixed === "left";
            const showBorderLeft = columnDividers && cellIndex > 0 && !isAfterFixedLeft && !col.fixed;
            const isLastCell = cellIndex === row.length - 1;
            const headerBackgroundColor = isLeaf && col.colorTag
              ? getHeaderBgColor(col.colorTag)
              : "var(--muted)";
            const headerColor = isLeaf && col.colorTag
              ? columnColorGroups?.[col.colorTag]?.headerTextColor ?? getReadableForeground(col.colorTag)
              : undefined;

            return (
              <TableHead
                key={col.key}
                colSpan={colSpan}
                rowSpan={rowSpan}
                data-underverse-column-key={isLeaf ? col.key : undefined}
                style={{
                  width: col.width,
                  backgroundColor: headerBackgroundColor,
                  color: headerColor,
                  ...getStickyHeaderCellStyle(headerCell),
                }}
                className={cn(
                  "relative",
                  (col.headerAlign ?? headerAlign) === "right" && "text-right",
                  (col.headerAlign ?? headerAlign) === "center" && "text-center",
                  uppercaseHeader && "uppercase",
                  showBorderLeft && "border-l border-border/60",
                  getStickyHeaderClass(col),
                )}
              >
                {renderHeaderContent(col, isLeaf)}
                {isLeaf && enableHeaderAutoFit && (() => {
                  const autoFitTooltipText = t("doubleClickToAutoFit") !== "doubleClickToAutoFit" ? t("doubleClickToAutoFit") : undefined;
                  const autoFitAriaLabel = gi18n.autoFitColumn
                    ? gi18n.autoFitColumn(String(col.title))
                    : (t("autoFitColumn") !== "autoFitColumn"
                        ? t("autoFitColumn").replace("{column}", String(col.title))
                        : (autoFitTooltipText ? `${autoFitTooltipText} ${String(col.title)}` : `Auto fit ${String(col.title)}`));

                  const autoFitButton = (
                    <button
                      type="button"
                      aria-label={autoFitAriaLabel}
                      title={autoFitTooltipText}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                      }}
                      onDoubleClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        onAutoFitColumn?.(col.key);
                      }}
                      className={cn(
                        "absolute inset-y-0 right-0 z-10 w-3",
                        !isLastCell && "-mr-1",
                        "cursor-col-resize select-none bg-transparent",
                        "after:absolute after:inset-y-2 after:right-0.8 after:w-px after:bg-border/0 after:transition-colors",
                        "hover:after:bg-primary/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary",
                      )}
                    />
                  );

                  return autoFitTooltipText ? (
                    <Tooltip
                      placement="top"
                      content={<span className="text-xs font-medium">{autoFitTooltipText}</span>}
                    >
                      {autoFitButton}
                    </Tooltip>
                  ) : (
                    autoFitButton
                  );
                })()}
              </TableHead>
            );
          })}
        </TableRow>
      ))}
    </>
  );
}
