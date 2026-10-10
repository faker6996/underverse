"use client";

import React from "react";
import { getColumnWidth } from "../utils/columns";
import { buildHeaderRows, filterVisibleColumns, getLeafColumns, getLeafColumnsWithFixedInheritance } from "../utils/headers";
import { normalizeSorter } from "../utils/sorter";
import type { DataTableColumn, Sorter } from "../types";

export function useDataTableModel<T extends Record<string, any>>({
  columns,
  data,
  visibleCols,
  filters,
  sort,
  curPage,
  curPageSize,
  isServerMode,
  total,
}: {
  columns: DataTableColumn<T>[];
  data: T[];
  visibleCols: string[];
  filters: Record<string, any>;
  sort: Sorter;
  curPage: number;
  curPageSize: number;
  isServerMode: boolean;
  total: number;
}) {
  const visibleColsSet = React.useMemo(() => new Set(visibleCols), [visibleCols]);

  const allLeafColumns = React.useMemo(() => getLeafColumns(columns), [columns]);

  const columnMap = React.useMemo(() => {
    return new Map(allLeafColumns.map((column) => [column.key, column]));
  }, [allLeafColumns]);

  const visibleColumns = React.useMemo(() => {
    return filterVisibleColumns(columns, visibleColsSet);
  }, [columns, visibleColsSet]);

  const leafColumns = React.useMemo(() => {
    return getLeafColumnsWithFixedInheritance(visibleColumns);
  }, [visibleColumns]);

  const headerRows = React.useMemo(() => buildHeaderRows(visibleColumns), [visibleColumns]);

  const totalColumnsWidth = React.useMemo(() => {
    return leafColumns.reduce((sum, column) => sum + getColumnWidth(column), 0);
  }, [leafColumns]);

  const processedData = React.useMemo(() => {
    if (isServerMode) return data;

    let result = [...data];

    if (Object.keys(filters).length > 0) {
      result = result.filter((row) =>
        Object.entries(filters).every(([key, value]) => {
          if (value === undefined || value === null || value === "") return true;

          const column = columnMap.get(key);
          const rowValue = column?.dataIndex ? row[column.dataIndex as keyof T] : row[key];

          if (column?.filter?.type === "date" && value instanceof Date) {
            return new Date(rowValue).toDateString() === value.toDateString();
          }

          return String(rowValue ?? "")
            .toLowerCase()
            .includes(String(value).toLowerCase());
        }),
      );
    }

    const sortList = normalizeSorter(sort);
    if (sortList.length > 0) {
      result.sort((a, b) => {
        for (const item of sortList) {
          const column = columnMap.get(item.key);
          const aValue = column?.dataIndex ? a[column.dataIndex as keyof T] : a[item.key];
          const bValue = column?.dataIndex ? b[column.dataIndex as keyof T] : b[item.key];

          if (aValue === bValue) continue;

          let diff = 0;
          if (typeof aValue === "number" && typeof bValue === "number") {
            diff = aValue - bValue;
          } else if (aValue instanceof Date && bValue instanceof Date) {
            diff = aValue.getTime() - bValue.getTime();
          } else if (aValue == null && bValue != null) {
            diff = -1;
          } else if (aValue != null && bValue == null) {
            diff = 1;
          } else {
            diff = String(aValue ?? "").localeCompare(String(bValue ?? ""));
          }

          if (diff !== 0) {
            return item.order === "asc" ? diff : -diff;
          }
        }
        return 0;
      });
    }

    return result;
  }, [columnMap, data, filters, isServerMode, sort]);

  const totalItems = isServerMode ? total : processedData.length;

  const displayedData = React.useMemo(() => {
    if (isServerMode) return data;
    const start = (curPage - 1) * curPageSize;
    return processedData.slice(start, start + curPageSize);
  }, [curPage, curPageSize, data, isServerMode, processedData]);

  return {
    visibleColumns,
    leafColumns,
    headerRows,
    totalColumnsWidth,
    totalItems,
    displayedData,
  };
}
