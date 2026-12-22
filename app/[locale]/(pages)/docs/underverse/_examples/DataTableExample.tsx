"use client";

import React from "react";
import DataTable, { type DataTableColumn, type DataTableQuery } from "@/components/ui/DataTable";
import { Checkbox } from "@/components/ui/CheckBox";
import Button from "@/components/ui/Button";
import CodeBlock from "../_components/CodeBlock";
import IntlDemoProvider from "../_components/IntlDemoProvider";
import { Tabs } from "@/components/ui/Tab";
import { useTranslations } from "next-intl";
import { PropsDocsTable, type PropsRow } from "./PropsDocsTabPattern";

type Row = { id: number; name: string; email: string; role: string; department: string; amount: number; status: string; created_at: string };

const ALL: Row[] = Array.from({ length: 500 }).map((_, i) => ({
  id: i + 1,
  name: `User ${i + 1}`,
  email: `user${i + 1}.platform.audit+review@example-enterprise.com`,
  role: i % 3 === 0 ? "Admin" : i % 2 === 0 ? "Editor" : "User",
  department: ["Engineering", "Marketing", "Sales", "HR", "Finance"][i % 5],
  amount: Math.floor(Math.random() * 2000) + 500,
  status: i % 4 === 0 ? "Active" : i % 4 === 1 ? "Inactive" : i % 4 === 2 ? "Pending" : "Suspended",
  created_at: new Date(2024, i % 12, (i % 28) + 1).toISOString().slice(0, 10),
}));

const createColumns = (rows: Row[], selected: Set<number>, setSelected: (s: Set<number>) => void): DataTableColumn<Row>[] => {
  const allPageSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  return [
    {
      key: "select",
      title: (
        <Checkbox
          checked={allPageSelected}
          onChange={(e) => {
            const next = new Set(selected);
            if (e.target.checked) rows.forEach((r) => next.add(r.id));
            else rows.forEach((r) => next.delete(r.id));
            setSelected(next);
          }}
          aria-label="Select all"
        />
      ),
      width: 48,
      fixed: "left",
      colorTag: "#19386e",
      render: (_value: unknown, record: Row) => (
        <Checkbox
          checked={selected.has(record.id)}
          onChange={(e) => {
            const next = new Set(selected);
            if (e.target.checked) next.add(record.id);
            else next.delete(record.id);
            setSelected(next);
          }}
        />
      ),
    },
    { key: "name", title: "Name", dataIndex: "name", sortable: true, filter: { type: "text" }, width: 150, colorTag: "#19386e", iconPosition: "end" },
    { key: "email", title: "Email", dataIndex: "email", sortable: true, filter: { type: "text" }, width: 160, colorTag: "#0f766e", iconPosition: "end" },
    { key: "role", title: "Role", dataIndex: "role", filter: { type: "select", options: ["Admin", "Editor", "User"] }, width: 100, colorTag: "#315a8fff" },
    {
      key: "department",
      title: "Department",
      dataIndex: "department",
      filter: { type: "select", options: ["Engineering", "Marketing", "Sales", "HR", "Finance"] },
      width: 130,
      colorTag: "#315a8fff"
    },
    { key: "amount", title: "Amount", dataIndex: "amount", sortable: true, width: 100, colorTag: "#a16207" },
    { key: "status", title: "Status", dataIndex: "status", width: 100 },
    { key: "created_at", title: "Created", dataIndex: "created_at", filter: { type: "date" }, width: 120, visible: false },
    {
      key: "actions",
      title: "Actions",
      width: 140,
      fixed: "right",
      render: (_value: unknown, record: Row) => (
        <div className="flex gap-1 justify-center">
          <Button size="smx" variant="outline" onClick={() => alert(`View ${record.name}`)}>
            View
          </Button>
          <Button size="smx" variant="ghost" onClick={() => alert(`Edit ${record.name}`)}>
            Edit
          </Button>
        </div>
      ),
    },
  ];
};

const createGroupedColumns = (rows: Row[], selected: Set<number>, setSelected: (s: Set<number>) => void): DataTableColumn<Row>[] => {
  const allPageSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  return [
    {
      key: "select",
      title: (
        <Checkbox
          checked={allPageSelected}
          onChange={(e) => {
            const next = new Set(selected);
            if (e.target.checked) rows.forEach((r) => next.add(r.id));
            else rows.forEach((r) => next.delete(r.id));
            setSelected(next);
          }}
          aria-label="Select all"
        />
      ),
      width: 48,
      fixed: "left",
      render: (_: unknown, record: Row) => (
        <Checkbox
          checked={selected.has(record.id)}
          onChange={(e) => {
            const next = new Set(selected);
            if (e.target.checked) next.add(record.id);
            else next.delete(record.id);
            setSelected(next);
          }}
        />
      ),
    },
    {
      key: "personal-info",
      title: "Personal Information",
      children: [
        { key: "name", title: "Name", dataIndex: "name", sortable: true, filter: { type: "text" }, width: 150 },
        { key: "email", title: "Email", dataIndex: "email", width: 160 },
      ],
    },
    {
      key: "work-info",
      title: "Work Information",
      children: [
        { key: "role", title: "Role", dataIndex: "role", filter: { type: "select", options: ["Admin", "Editor", "User"] }, width: 100 },
        {
          key: "department",
          title: "Department",
          dataIndex: "department",
          filter: { type: "select", options: ["Engineering", "Marketing", "Sales", "HR", "Finance"] },
          width: 130,
        },
      ],
    },
    {
      key: "metrics",
      title: "Metrics",
      children: [
        { key: "amount", title: "Amount", dataIndex: "amount", sortable: true, width: 100 },
        { key: "status", title: "Status", dataIndex: "status", width: 100 },
        { key: "created_at", title: "Created", dataIndex: "created_at", filter: { type: "date" }, width: 120 },
      ],
    },
    {
      key: "actions",
      title: "Actions",
      width: 140,
      fixed: "right",
      render: (_value: unknown, record: Row) => (
        <div className="flex gap-1 justify-center">
          <Button size="smx" variant="outline" onClick={() => alert(`View ${record.name}`)}>
            View
          </Button>
          <Button size="smx" variant="ghost" onClick={() => alert(`Edit ${record.name}`)}>
            Edit
          </Button>
        </div>
      ),
    },
  ];
};

const INITIAL_QUERY: DataTableQuery = { filters: {}, page: 1, pageSize: 20 };

type ColumnFactory = (rows: Row[], selected: Set<number>, setSelected: (s: Set<number>) => void) => DataTableColumn<Row>[];

interface DemoTableProps {
  columnFactory: ColumnFactory;
  title?: string;
  description?: React.ReactNode;
  tableProps?: Partial<React.ComponentProps<typeof DataTable<Row>>>;
}

function DemoTable({ columnFactory, title, description, tableProps }: DemoTableProps) {
  const t = useTranslations("Common");
  const [rows, setRows] = React.useState<Row[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [query, setQuery] = React.useState<DataTableQuery>(INITIAL_QUERY);
  const [selected, setSelected] = React.useState<Set<number>>(new Set());

  // Stands in for a server request.
  const loadRows = React.useCallback((q: DataTableQuery) => {
    return setTimeout(() => {
      let data = [...ALL];
      if (q.filters?.name) data = data.filter((d) => d.name.toLowerCase().includes(String(q.filters.name).toLowerCase()));
      if (q.filters?.role) data = data.filter((d) => d.role === q.filters.role);
      if (q.sort) {
        const sortList = Array.isArray(q.sort) ? q.sort : [q.sort];
        data.sort((a: any, b: any) => {
          for (const item of sortList) {
            const { key, order } = item;
            const va = a[key];
            const vb = b[key];
            if (va === vb) continue;
            return (va > vb ? 1 : va < vb ? -1 : 0) * (order === "asc" ? 1 : -1);
          }
          return 0;
        });
      }
      const start = (q.page - 1) * q.pageSize;
      setRows(data.slice(start, start + q.pageSize));
      setTotal(data.length);
      setLoading(false);
    }, 300);
  }, []);

  const fetchData = React.useCallback(
    (q: DataTableQuery) => {
      setLoading(true);
      setQuery(q);
      loadRows(q);
    },
    [loadRows],
  );

  React.useEffect(() => {
    const timer = loadRows(INITIAL_QUERY);
    return () => clearTimeout(timer);
  }, [loadRows]);

  const toolbar = (
    <Button
      variant="destructive"
      size="sm"
      disabled={selected.size === 0}
      onClick={() => {
        alert(`Delete ${selected.size} items`);
        setSelected(new Set());
      }}
    >
      Delete ({selected.size})
    </Button>
  );

  const activeColumns = React.useMemo(() => columnFactory(rows, selected, setSelected), [rows, selected, columnFactory]);

  return (
    <div className="space-y-4">
      {(title || description) && (
        <div className="rounded-lg border border-border/50 bg-muted/40 p-4">
          {title && <h3 className="text-sm font-semibold">{title}</h3>}
          {description && <div className="mt-1 text-xs text-muted-foreground">{description}</div>}
        </div>
      )}
      <DataTable<Row>
        columns={activeColumns}
        data={rows}
        rowKey="id"
        loading={loading}
        total={total}
        page={query.page}
        pageSize={query.pageSize}
        pageSizeOptions={[5, 10, 20, 50]}
        onQueryChange={fetchData}
        toolbar={toolbar}
        striped
        columnDividers
        stickyHeader
        maxHeight={400}
        useOverlayScrollbar
        labels={{
          density: t("density"),
          columns: t("columns"),
          compact: t("compact"),
          normal: t("normal"),
          comfortable: t("comfortable"),
          headerAlign: t("headerAlign"),
          alignLeft: t("alignLeft"),
          alignCenter: t("alignCenter"),
          alignRight: t("alignRight"),
        }}
        columnColorGroups={{
          "#19386e": { label: "Personal", headerTextColor: "white" },
          "#315a8fff": { label: "Work", headerTextColor: "white" },
          "#0f766e": { label: "Contact", headerTextColor: "white" },
          "#a16207": { label: "Finance", headerTextColor: "white" }
        }}
        {...tableProps}
      />
    </div>
  );
}

export default function DataTableExample() {
  const t = useTranslations("Common");
  const td = useTranslations("DocsUnderverse");

  const demo = (
    <DemoTable
      columnFactory={createColumns}
      tableProps={{
        enableHeaderAlignToggle: true,
        storageKey: "example-table"
      }}
    />
  );

  const demoClassic = (
    <DemoTable
      columnFactory={createColumns}
      title="Classic Pagination Variant"
      description={
        <p>
          Sử dụng <code className="mx-1 rounded bg-background px-1 py-0.5">paginationVariant=&quot;classic&quot;</code>
          để hiển thị phân trang theo khối 10 trang thay vì dạng rút gọn với dấu <code className="mx-1 rounded bg-background px-1 py-0.5">...</code>. 
          Các nút điều hướng ở chế độ này bao gồm: Next/Prev block 10 trang và nút nhảy đến trang Đầu/Cuối.
        </p>
      }
      tableProps={{
        storageKey: "example-table-classic",
        paginationVariant: "classic"
      }}
    />
  );

  const demoGrouped = (
    <DemoTable
      columnFactory={createGroupedColumns}
      description={
        <p>
          Group related columns with the{" "}
          <code className="rounded bg-background px-1 py-0.5">children</code>{" "}
          property. Leaf columns retain sorting and filtering.
        </p>
      }
      tableProps={{
        horizontalMode: "scroll",
        storageKey: "example-table-grouped"
      }}
    />
  );

  const code = `import { DataTable, Checkbox, Button } from '@underverse-ui/underverse'

// Server-side Data
const columns = [
  { key: 'select', title: <Checkbox />, render: (_, r) => <Checkbox /> },
  { key: 'name', title: 'Name', dataIndex: 'name', sortable: true, filter: { type: 'text' } },
  { key: 'email', title: 'Email', dataIndex: 'email', width: 160 }, // hover/click to inspect overflow text
  { key: 'role', title: 'Role', dataIndex: 'role', filter: { type: 'select', options: [...] } },
  { key: 'amount', title: 'Amount', dataIndex: 'amount', sortable: true },
  { key: 'created_at', title: 'Created', filter: { type: 'date' } },
  { key: 'actions', title: 'Actions', render: (_, r) => <Button>...</Button> },
];

<DataTable<Row>
  columns={columns}
  data={rows}
  rowKey="id"
  size="md" // sm | md | lg
  loading={loading}
  total={total}
  page={page}
  pageSize={pageSize}
  pageSizeOptions={[5, 10, 20]}
  onQueryChange={fetchData}
  toolbar={toolbar}
  striped
  columnDividers
  horizontalMode="auto" // default: do not force minWidth; scroll only when actual overflow happens
  enableHeaderAlignToggle  // New: toggle header alignment
  storageKey="example-table"  // Lưu pageSize vào localStorage
  useOverlayScrollbar // bật OverlayScrollbars cho viewport bảng
  labels={{ density: '...', columns: '...', headerAlign: '...' }}
  columnColorGroups={{
    "#19386e": { label: "Personal", headerTextColor: "white" },
    "#315a8fff": { label: "Work", headerTextColor: "white" },
    "#0f766e": { label: "Contact", headerTextColor: "white" },
    "#a16207": { label: "Finance", headerTextColor: "white" }
  }}
/>`;


  const verticalOnlyColumns: DataTableColumn<Row>[] = [
    { key: "name", title: "Name", dataIndex: "name", sortable: true },
    { key: "role", title: "Role", dataIndex: "role" },
    { key: "status", title: "Status", dataIndex: "status" },
    { key: "created_at", title: "Created", dataIndex: "created_at" },
  ];

  const demoVerticalOnly = (
    <div className="space-y-4">
      <div className="rounded-lg border border-border/50 bg-muted/40 p-4">
        <h3 className="text-sm font-semibold">Vertical Scroll Without Horizontal Scroll</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          This example keeps sticky header and vertical scrolling, but uses a compact column set with
          <code className="mx-1 rounded bg-background px-1 py-0.5">
            horizontalMode=&quot;fit&quot;
          </code>
          to lock horizontal scrolling. OverlayScrollbars is still enabled here for the vertical axis only.
        </p>
      </div>
      <DataTable<Row>
        columns={verticalOnlyColumns}
        data={ALL.slice(0, 20)}
        rowKey="id"
        page={1}
        pageSize={20}
        stickyHeader
        maxHeight={260}
        horizontalMode="fit"
        useOverlayScrollbar
        labels={{
          density: t("density"),
          columns: t("columns"),
          compact: t("compact"),
          normal: t("normal"),
          comfortable: t("comfortable"),
        }}
      />
    </div>
  );

  const verticalOnlyCode = `// Vertical Only
const compactColumns = [
  { key: 'name', title: 'Name', dataIndex: 'name', sortable: true },
  { key: 'role', title: 'Role', dataIndex: 'role' },
  { key: 'status', title: 'Status', dataIndex: 'status' },
  { key: 'created_at', title: 'Created', dataIndex: 'created_at' },
]

<DataTable
  columns={compactColumns}
  data={rows}
  rowKey="id"
  stickyHeader
  maxHeight={260}
  horizontalMode="fit"
  useOverlayScrollbar
/>`;

  const groupedCode = `// Multi-Row Headers
const groupedColumns: DataTableColumn<User>[] = [
  { key: 'select', title: <Checkbox />, fixed: 'left', render: ... },
  {
    key: 'personal-info',
    title: 'Personal Information',
    children: [
      { key: 'name', title: 'Name', dataIndex: 'name', sortable: true },
      { key: 'email', title: 'Email', dataIndex: 'email' },
    ],
  },
  {
    key: 'work-info',
    title: 'Work Information',
    children: [
      { key: 'role', title: 'Role', dataIndex: 'role', filter: {...} },
      { key: 'department', title: 'Department', dataIndex: 'department' },
    ],
  },
  {
    key: 'metrics',
    title: 'Metrics',
    children: [
      { key: 'amount', title: 'Amount', dataIndex: 'amount', sortable: true },
      { key: 'status', title: 'Status', dataIndex: 'status' },
      { key: 'created_at', title: 'Created', dataIndex: 'created_at' },
    ],
  },
  { key: 'actions', title: 'Actions', fixed: 'right', render: ... },
];

// Renders:
// ┌──────┬─────────────────────────────┬─────────────────────────┬────────────────────────────────┬─────────┐
// │      │   Personal Information      │    Work Information     │          Metrics               │ Actions │
// │      ├──────────────┬──────────────┼───────────┬─────────────┼──────────┬─────────┬───────────┤         │
// │      │ Name         │ Email        │ Role      │ Department  │ Amount   │ Status  │ Created   │         │
// └──────┴──────────────┴──────────────┴───────────┴─────────────┴──────────┴─────────┴───────────┴─────────┘

<DataTable columns={groupedColumns} ... />`;

  const examplesCode = [code, verticalOnlyCode, groupedCode].join("\n\n");

  return (
    <IntlDemoProvider>
      <Tabs id="data-table-tabs"
        tabs={[
          {
            value: "preview",
            label: td("tabs.preview"),
            content: (
              <div className="space-y-10">
                <div className="space-y-3" data-doc-preview="plain">
                  <h3 className="text-sm font-semibold">Default Pagination</h3>
                  {demo}
                </div>
                <div className="space-y-3" data-doc-preview="plain">
                  {demoClassic}
                </div>
                <div className="space-y-3" data-doc-preview="plain">
                  <h3 className="text-sm font-semibold">Vertical Only</h3>
                  {demoVerticalOnly}
                </div>
                <div className="space-y-3" data-doc-preview="plain">
                  <h3 className="text-sm font-semibold">Multi-Row Headers</h3>
                  <div className="rounded-lg border border-border/50 bg-muted/40 p-4">
                    <p className="text-xs text-muted-foreground">
                      Group related columns with the{" "}
                      <code className="rounded bg-background px-1 py-0.5">children</code>{" "}
                      property. Leaf columns retain sorting and filtering.
                    </p>
                  </div>
                  {demoGrouped}
                </div>
              </div>
            ),
          },
          { value: "code", label: td("tabs.code"), content: <CodeBlock code={examplesCode} /> },
          {
            value: "docs",
            label: td("tabs.document"),
            content: (
              <div className="p-1">
                {(() => {
                  const propsRows: PropsRow[] = [
                    { property: "columns", description: td("props.dataTable.columns"), type: "DataTableColumn<T>[]", default: "[]" },
                    { property: "data", description: td("props.dataTable.data"), type: "T[]", default: "[]" },
                    { property: "rowKey", description: td("props.dataTable.rowKey"), type: "(row: T) => string | number", default: "-" },
                    { property: "loading", description: td("props.dataTable.loading"), type: "boolean", default: "false" },
                    { property: "page", description: td("props.dataTable.page"), type: "number", default: "1" },
                    { property: "pageSize", description: td("props.dataTable.pageSize"), type: "number", default: "20" },
                    { property: "pageSizeOptions", description: td("props.dataTable.pageSizeOptions"), type: "number[]", default: "-" },
                    { property: "total", description: td("props.dataTable.total"), type: "number", default: "0" },
                    {
                      property: "onQueryChange",
                      description: td("props.dataTable.onQueryChange"),
                      type: "(q: DataTableQuery) => void",
                      default: "-",
                    },
                    { property: "caption", description: td("props.dataTable.caption"), type: "React.ReactNode", default: "-" },
                    { property: "toolbar", description: td("props.dataTable.toolbar"), type: "React.ReactNode", default: "-" },
                    { property: "size", description: td("props.dataTable.size"), type: '"sm" | "md" | "lg"', default: '"md"' },
                    { property: "striped", description: td("props.dataTable.striped"), type: "boolean", default: "true" },
                    { property: "columnDividers", description: td("props.dataTable.columnDividers"), type: "boolean", default: "false" },
                    { property: "paginationAlign", description: "Căn vị trí cụm nút chuyển trang", type: '"left" | "center" | "right"', default: '"right"' },
                    { property: "paginationRange", description: "Số trang hiển thị ở mỗi đầu phân trang", type: "number", default: "3 (<14 trang), 5 (còn lại)" },
                    { property: "horizontalMode", description: 'Chiến lược layout ngang của bảng: "auto" = fit trước rồi mới overflow, "scroll" = ép cuộn ngang, "fit" = khóa cuộn ngang', type: '"auto" | "scroll" | "fit"', default: '"auto"' },
                    { property: "paginationVariant", description: 'Kiểu hiển thị phân trang: "default" (rút gọn với dấu ...) hoặc "classic" (hiển thị khối 10 trang kèm các nút next/prev block).', type: '"default" | "classic"', default: '"default"' },
                    { property: "useOverlayScrollbar", description: "Enable OverlayScrollbars for table viewport", type: "boolean", default: "false" },
                    { property: "enableDensityToggle", description: td("props.dataTable.enableDensityToggle"), type: "boolean", default: "true" },
                    {
                      property: "enableColumnVisibilityToggle",
                      description: td("props.dataTable.enableColumnVisibilityToggle"),
                      type: "boolean",
                      default: "true",
                    },
                    { property: "enableHeaderAlignToggle", description: "Bật nút căn header", type: "boolean", default: "false" },
                    {
                      property: "stickyHeader",
                      description: "Cố định header khi cuộn dọc",
                      type: "boolean",
                      default: "true",
                    },
                    {
                      property: "maxHeight",
                      description: "Chiều cao tối đa của bảng khi bật stickyHeader",
                      type: "number | string",
                      default: "500",
                    },
                    {
                      property: "overflowHidden",
                      description: "Clip overflow của outer wrapper; tắt nếu cần cho shadow/focus ring tràn ra ngoài",
                      type: "boolean",
                      default: "true",
                    },
                    {
                      property: "storageKey",
                      description: "Key để lưu pageSize vào localStorage. Nếu không cung cấp, pageSize sẽ không được persist",
                      type: "string",
                      default: "-",
                    },
                    {
                      property: "columnColorGroups",
                      description:
                        "Định nghĩa nhóm màu (color group legend) cho menu chọn cột. " +
                        "Key là hex color (phải khớp với `colorTag` ở column). " +
                        "Mỗi group có `label` (hiển thị trong dropdown) và `headerTextColor` tuỳ chọn " +
                        "(override màu chữ ở header cell — text + icon đều inherit theo CSS cascade, " +
                        "nhận mọi CSS color: hex, rgb, var(--token), color-mix, ...). " +
                        "Nếu bỏ trống, lib tự pick black/white theo luminance của `colorTag` (WCAG). " +
                        "Set `headerTextColor` khi: bg saturated (navy/blue-700) cần text trắng cố định ở cả 2 mode, " +
                        "hoặc muốn text follow theme token như `var(--foreground)`.",
                      type: "Record<string, { label: string; headerTextColor?: string }>",
                      default: "-",
                    },
                    { property: "labels", description: td("props.dataTable.labels"), type: "{ density; columns; headerAlign; ... }", default: "-" },
                    { property: "className", description: td("props.dataTable.className"), type: "string", default: "-" },
                  ];
                  return <PropsDocsTable rows={propsRows} order={propsRows.map((r) => r.property)} />;
                })()}
              </div>
            ),
          },
        ]}
        variant="underline"
        size="sm"
      />
    </IntlDemoProvider>
  );
}
