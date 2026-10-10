import type { Sorter, SortItem, SortOrder } from "../types.ts";

/**
 * Normalizes any Sorter value into an array of SortItem.
 */
export function normalizeSorter(sort: Sorter): SortItem[] {
  if (!sort) return [];
  if (Array.isArray(sort)) {
    return sort.filter((item): item is SortItem => Boolean(item && item.key && item.order));
  }
  if (typeof sort === "object" && sort.key && sort.order) {
    return [{ key: sort.key, order: sort.order }];
  }
  return [];
}

/**
 * Creates a Sorter array that also defines `.key` and `.order` getters
 * for backward compatibility with code that destructures `{ key, order } = sort`.
 */
export function createSorterArray(items: SortItem[]): Sorter {
  if (!items || items.length === 0) return null;
  const arr = [...items] as SortItem[] & { key?: string; order?: SortOrder };
  Object.defineProperty(arr, "key", {
    get() {
      return this[0]?.key;
    },
    enumerable: false,
    configurable: true,
  });
  Object.defineProperty(arr, "order", {
    get() {
      return this[0]?.order;
    },
    enumerable: false,
    configurable: true,
  });
  return arr;
}

/**
 * Computes the next Sorter state when toggling a column key.
 * If multiSort is true:
 * - If key not in list: adds to end with 'asc' (priority = list.length + 1)
 * - If key in list and order is 'asc': changes to 'desc' (keeps its priority position)
 * - If key in list and order is 'desc': removes key from list
 * If multiSort is false:
 * - Toggles single column: not selected -> 'asc' -> 'desc' -> null
 */
export function toggleColumnSort(current: Sorter, key: string, multiSort = true): Sorter {
  const currentList = normalizeSorter(current);
  const existingIndex = currentList.findIndex((item) => item.key === key);

  if (!multiSort) {
    if (existingIndex === -1) {
      return createSorterArray([{ key, order: "asc" }]);
    }
    const item = currentList[existingIndex];
    if (item.order === "asc") {
      return createSorterArray([{ key, order: "desc" }]);
    }
    return null;
  }

  if (existingIndex === -1) {
    return createSorterArray([...currentList, { key, order: "asc" }]);
  }

  const existingItem = currentList[existingIndex];
  if (existingItem.order === "asc") {
    const nextList = [...currentList];
    nextList[existingIndex] = { key, order: "desc" };
    return createSorterArray(nextList);
  }

  const nextList = currentList.filter((_, idx) => idx !== existingIndex);
  return nextList.length > 0 ? createSorterArray(nextList) : null;
}
