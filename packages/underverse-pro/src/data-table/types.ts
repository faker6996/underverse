import type { ReactNode } from "react";

export type ProDataTableSorter = {
  key: string;
  order: "asc" | "desc";
} | null;

export type ProDataTableQuery = {
  filters: Record<string, unknown>;
  sort?: ProDataTableSorter;
  page: number;
  pageSize: number;
};

export type ProDataTablePage<T> = {
  rows: T[];
  total: number;
};

export type ProDataTableSource<T> = (
  query: ProDataTableQuery,
  context: { signal: AbortSignal },
) => Promise<ProDataTablePage<T>>;

export type ProDataTableGroupDescriptor<T> = {
  key: string;
  getValue: (row: T) => unknown;
  getLabel?: (value: unknown, rows: readonly T[]) => ReactNode;
};

export type ProDataTableGroup<T> = {
  id: string;
  key: string;
  value: unknown;
  label: ReactNode;
  depth: number;
  rows: T[];
  children: ProDataTableGroup<T>[];
};

export type ProDataTableExportColumn<T> = {
  key: string;
  header: string;
  getValue: (row: T) => unknown;
  serialize?: (value: unknown, row: T) => string;
};

export type ProDataTableCsvOptions = {
  delimiter?: "," | ";" | "\t";
  includeBom?: boolean;
  preventFormulaInjection?: boolean;
};

export type ProDataTableStatus = "loading" | "ready" | "error";

export type ProDataTableState<T> = {
  rows: T[];
  total: number;
  query: ProDataTableQuery;
  groups: ProDataTableGroup<T>[];
  status: ProDataTableStatus;
};

export type ProDataTableActions<T> = {
  setQuery: (query: ProDataTableQuery) => void;
  refresh: () => void;
  toCsv: (columns: readonly ProDataTableExportColumn<T>[], options?: ProDataTableCsvOptions) => string;
  downloadCsv: (
    filename: string,
    columns: readonly ProDataTableExportColumn<T>[],
    options?: ProDataTableCsvOptions,
  ) => void;
};

export type ProDataTableMeta = {
  error: Error | null;
};

export type ProDataTableContextValue<T> = {
  state: ProDataTableState<T>;
  actions: ProDataTableActions<T>;
  meta: ProDataTableMeta;
};

export type ProDataTableProviderProps<T> = {
  children: ReactNode;
  dataSource: ProDataTableSource<T>;
  initialQuery?: Partial<ProDataTableQuery>;
  groupBy?: readonly ProDataTableGroupDescriptor<T>[];
};
