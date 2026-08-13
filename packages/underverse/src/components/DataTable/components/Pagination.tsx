"use client";

import React from "react";
import Button from "../../Button";
import { Combobox } from "../../Combobox";
import { cn } from "../../../utils/cn";
import { getBorderRadiusClass, type BorderMode } from "../../../utils/radius";
import type { DataTablePaginationAlign, DataTableSize } from "../types";

export function DataTablePagination({
  totalItems,
  curPage,
  curPageSize,
  setCurPage,
  pageSizeOptions,
  setCurPageSize,
  size,
  align,
  paginationRange,
  borderMode,
  variant = "default",
}: {
  totalItems: number;
  curPage: number;
  curPageSize: number;
  setCurPage: React.Dispatch<React.SetStateAction<number>>;
  pageSizeOptions?: number[];
  setCurPageSize: React.Dispatch<React.SetStateAction<number>>;
  size: DataTableSize;
  align: DataTablePaginationAlign;
  paginationRange?: number;
  borderMode?: BorderMode;
  variant?: "default" | "classic";
}) {
  const totalPages = Math.ceil(totalItems / curPageSize);
  const isClassic = variant === "classic";
  const classicBlockSize = 10;

  const pages = React.useMemo(() => {
    if (isClassic) {
      const blockIndex = Math.floor((curPage - 1) / classicBlockSize);
      const startPage = blockIndex * classicBlockSize + 1;
      const endPage = Math.min(startPage + classicBlockSize - 1, totalPages);
      return Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i);
    }

    const edgeCount = Math.max(1, Math.floor(paginationRange ?? (totalPages < 14 ? 3 : 5)));
    if (totalPages <= edgeCount * 2 + 3) return Array.from({ length: totalPages }, (_, index) => index + 1);

    
    const pageNumbers = new Set<number>();
    for (let page = 1; page <= edgeCount; page += 1) pageNumbers.add(page);
    for (let page = totalPages - edgeCount + 1; page <= totalPages; page += 1) pageNumbers.add(page);
    for (let page = Math.max(1, curPage - 1); page <= Math.min(totalPages, curPage + 1); page += 1) pageNumbers.add(page);

    return Array.from(pageNumbers)
      .sort((a, b) => a - b)
      .flatMap<number | "...">((page, index, sortedPages) => (index > 0 && page - sortedPages[index - 1] > 1 ? ["...", page] : [page]));
  }, [curPage, paginationRange, totalPages, isClassic]);

  if (totalItems === 0) return null;

  const controlButtonSize = size === "lg" ? "md" : "sm";
  const navBtnClass = size === "sm" ? "h-6 w-6 p-0 rounded-full" : size === "lg" ? "h-8 w-8 p-0 rounded-full" : "h-7 w-7 p-0 rounded-full";
  const navIconClass = size === "sm" ? "h-3.5 w-3.5" : size === "lg" ? "h-5 w-5" : "h-4 w-4";
  // Border-radius for page buttons follows borderMode (e.g. "rounded-full", "rounded-md", etc.)
  const pageBtnRadiusClass = getBorderRadiusClass(borderMode);
  const pageBtnClass =
    size === "sm" ? "h-6 min-w-6 px-1.5 text-[11px] font-medium transition-colors" : size === "lg"
      ? "h-8 min-w-8 px-2.5 text-sm font-medium transition-colors"
      : "h-7 min-w-7 px-2 text-xs font-medium transition-colors";
  const containerTextClass = size === "sm" ? "text-[11px]" : size === "lg" ? "text-sm" : "text-xs";
  const pageSizeClass = size === "sm" ? "w-16" : size === "lg" ? "w-24" : "w-20";

  const showClassicNav = isClassic && totalPages > classicBlockSize;
  const showArrowNav = !isClassic || showClassicNav;

  return (
    <div className={cn("relative flex items-center gap-2 px-1 pt-3 text-muted-foreground", containerTextClass)}>
      <div className="flex items-center gap-2">
        <div className="tabular-nums">
          {(curPage - 1) * curPageSize + 1}-{Math.min(curPage * curPageSize, totalItems)}/{totalItems}
        </div>

        {pageSizeOptions && pageSizeOptions.length > 0 && (
          <Combobox
            options={pageSizeOptions.map(String)}
            value={String(curPageSize)}
            onChange={(v) => {
              setCurPage(1);
              setCurPageSize(Number(v));
            }}
            size={size}
            className={pageSizeClass}
          />
        )}
      </div>

      {/* gap-3 = 12px between arrow buttons and page buttons group */}
      <div
        className={cn(
          "flex items-center gap-3",
          align === "center" && "absolute left-1/2 -translate-x-1/2",
          align === "right" && "ml-auto",
        )}
      >
        {showClassicNav && (
          <Button
            variant="ghost"
            size={controlButtonSize}
            className={navBtnClass}
            onClick={() => setCurPage(1)}
            disabled={curPage === 1}
          >
            <svg className={navIconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </Button>
        )}
        {showArrowNav && (
          <Button
            variant="ghost"
            size={controlButtonSize}
            className={navBtnClass}
            onClick={() => {
              if (isClassic) {
                const startPage = Math.floor((curPage - 1) / classicBlockSize) * classicBlockSize + 1;
                setCurPage(Math.max(1, startPage - classicBlockSize));
              } else {
                setCurPage(Math.max(1, curPage - 1));
              }
            }}
            disabled={isClassic ? Math.floor((curPage - 1) / classicBlockSize) === 0 : curPage === 1}
          >
            <svg className={navIconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Button>
        )}

        {/* gap-2 = 8px between page buttons */}
        <div className="flex items-center gap-2">
          {pages.map((p, i) =>
            p === "..." ? (
              <span key={`dots-${i}`} className="px-1 text-muted-foreground/60">
                …
              </span>
            ) : (
              <button
                key={p}
                onClick={() => setCurPage(p as number)}
                className={cn(pageBtnClass, pageBtnRadiusClass, curPage === p ? "bg-primary text-primary-foreground" : "hover:bg-accent hover:text-accent-foreground")}
              >
                {p}
              </button>
            ),
          )}
        </div>

        {showArrowNav && (
          <Button
            variant="ghost"
            size={controlButtonSize}
            className={navBtnClass}
            onClick={() => {
              if (isClassic) {
                const startPage = Math.floor((curPage - 1) / classicBlockSize) * classicBlockSize + 1;
                setCurPage(Math.min(totalPages, startPage + classicBlockSize));
              } else {
                setCurPage(Math.min(totalPages, curPage + 1));
              }
            }}
            disabled={isClassic ? Math.floor((curPage - 1) / classicBlockSize) === Math.floor((totalPages - 1) / classicBlockSize) : curPage === totalPages}
          >
            <svg className={navIconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Button>
        )}
        {showClassicNav && (
          <Button
            variant="ghost"
            size={controlButtonSize}
            className={navBtnClass}
            onClick={() => setCurPage(totalPages)}
            disabled={curPage === totalPages}
          >
            <svg className={navIconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
            </svg>
          </Button>
        )}
      </div>

    </div>
  );
}
