import type { ProDataTableGroup, ProDataTableGroupDescriptor } from "./types";

function serializeGroupValue(value: unknown): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (value instanceof Date) return value.toISOString();
  if (["string", "number", "boolean", "bigint"].includes(typeof value)) return String(value);

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function groupLevel<T>(
  rows: readonly T[],
  descriptors: readonly ProDataTableGroupDescriptor<T>[],
  depth: number,
  parentId: string,
): ProDataTableGroup<T>[] {
  const descriptor = descriptors[depth];
  if (!descriptor) return [];

  const buckets = new Map<unknown, T[]>();
  for (const row of rows) {
    const value = descriptor.getValue(row);
    const bucket = buckets.get(value);
    if (bucket) bucket.push(row);
    else buckets.set(value, [row]);
  }

  return [...buckets].map(([value, groupedRows], index) => {
    const valueId = encodeURIComponent(serializeGroupValue(value));
    const id = `${parentId}${descriptor.key}:${valueId}:${index}`;
    return {
      id,
      key: descriptor.key,
      value,
      label: descriptor.getLabel?.(value, groupedRows) ?? serializeGroupValue(value),
      depth,
      rows: groupedRows,
      children: groupLevel(groupedRows, descriptors, depth + 1, `${id}/`),
    };
  });
}

export function groupDataTableRows<T>(
  rows: readonly T[],
  descriptors: readonly ProDataTableGroupDescriptor<T>[],
): ProDataTableGroup<T>[] {
  return descriptors.length === 0 ? [] : groupLevel(rows, descriptors, 0, "");
}
