"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { createDataTableCsv, downloadDataTableCsv } from "./csv";
import { groupDataTableRows } from "./grouping";
import type {
  ProDataTableContextValue,
  ProDataTablePage,
  ProDataTableProviderProps,
  ProDataTableQuery,
} from "./types";

type PageSnapshot<T> = {
  query: ProDataTableQuery;
  refreshVersion: number;
  page: ProDataTablePage<T> | null;
  error: Error | null;
};

const DEFAULT_QUERY: ProDataTableQuery = {
  filters: {},
  sort: null,
  page: 1,
  pageSize: 20,
};
const EMPTY_GROUP_DESCRIPTORS: readonly never[] = [];
const EMPTY_ROWS: never[] = [];

const ProDataTableContext = createContext<ProDataTableContextValue<unknown> | null>(null);

async function loadPage<T>(
  dataSource: ProDataTableProviderProps<T>["dataSource"],
  query: ProDataTableQuery,
  refreshVersion: number,
  signal: AbortSignal,
): Promise<PageSnapshot<T>> {
  try {
    const page = await dataSource(query, { signal });
    if (!Array.isArray(page.rows) || !Number.isInteger(page.total) || page.total < 0) {
      throw new Error("The Pro DataTable data source returned an invalid page.");
    }
    return { query, refreshVersion, page, error: null };
  } catch (error) {
    return {
      query,
      refreshVersion,
      page: null,
      error: error instanceof Error ? error : new Error("The Pro DataTable request failed."),
    };
  }
}

export function ProDataTableProvider<T>({
  children,
  dataSource,
  initialQuery,
  groupBy = EMPTY_GROUP_DESCRIPTORS,
}: ProDataTableProviderProps<T>) {
  const [query, setQueryState] = useState<ProDataTableQuery>(() => ({
    filters: { ...initialQuery?.filters },
    sort: initialQuery?.sort ?? DEFAULT_QUERY.sort,
    page: initialQuery?.page ?? DEFAULT_QUERY.page,
    pageSize: initialQuery?.pageSize ?? DEFAULT_QUERY.pageSize,
  }));
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [snapshot, setSnapshot] = useState<PageSnapshot<T> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void loadPage(dataSource, query, refreshVersion, controller.signal).then((nextSnapshot) => {
      if (!controller.signal.aborted) setSnapshot(nextSnapshot);
    });
    return () => controller.abort();
  }, [dataSource, query, refreshVersion]);

  const isCurrentSnapshot =
    snapshot?.query === query && snapshot.refreshVersion === refreshVersion;
  const rows = isCurrentSnapshot && snapshot.page ? snapshot.page.rows : EMPTY_ROWS;
  const total = isCurrentSnapshot && snapshot.page ? snapshot.page.total : 0;
  const error = isCurrentSnapshot ? snapshot.error : null;
  const groups = useMemo(() => groupDataTableRows(rows, groupBy), [groupBy, rows]);

  const setQuery = useCallback((nextQuery: ProDataTableQuery) => {
    setQueryState({ ...nextQuery, filters: { ...nextQuery.filters } });
  }, []);
  const refresh = useCallback(() => setRefreshVersion((version) => version + 1), []);
  const toCsv = useCallback(
    (...args: Parameters<ProDataTableContextValue<T>["actions"]["toCsv"]>) =>
      createDataTableCsv(rows, ...args),
    [rows],
  );
  const downloadCsv = useCallback(
    (...args: Parameters<ProDataTableContextValue<T>["actions"]["downloadCsv"]>) => {
      const [filename, columns, options] = args;
      downloadDataTableCsv(filename, rows, columns, options);
    },
    [rows],
  );

  const value = useMemo<ProDataTableContextValue<T>>(
    () => ({
      state: {
        rows,
        total,
        query,
        groups,
        status: error ? "error" : isCurrentSnapshot && snapshot.page ? "ready" : "loading",
      },
      actions: { setQuery, refresh, toCsv, downloadCsv },
      meta: { error },
    }),
    [downloadCsv, error, groups, isCurrentSnapshot, query, refresh, rows, setQuery, snapshot, toCsv, total],
  );

  return (
    <ProDataTableContext.Provider value={value as ProDataTableContextValue<unknown>}>
      {children}
    </ProDataTableContext.Provider>
  );
}

export function useProDataTable<T>(): ProDataTableContextValue<T> {
  const value = useContext(ProDataTableContext);
  if (!value) throw new Error("useProDataTable must be used inside ProDataTable.Provider.");
  return value as ProDataTableContextValue<T>;
}

export const ProDataTable = {
  Provider: ProDataTableProvider,
};
