"use client";

import React from "react";
import { Calendar } from "lucide-react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";

const LazyDatePicker = React.lazy(async () => {
  const { DatePicker } = await import("../DatePicker");
  return { default: DatePicker };
});

function isDateValue(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function parseDateValue(value: string): Date | undefined {
  if (!isDateValue(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDateValue(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const DatePickerNodeView: React.FC<NodeViewProps> = ({ node, updateAttributes, editor, selected }) => {
  const date = isDateValue(node.attrs.date) ? node.attrs.date : "";
  const isEditable = editor.isEditable;

  return (
    <NodeViewWrapper
      as="span"
      data-type="date-picker"
      data-date={date || undefined}
      data-ueditor-date-picker="true"
      className={selected ? "inline-flex items-center align-middle mx-1 rounded ring-2 ring-primary/30" : "inline-flex items-center align-middle mx-1"}
    >
      <span contentEditable={false}>
        <React.Suspense fallback={<Calendar className="h-4 w-4" aria-hidden="true" />}>
          <LazyDatePicker
            iconOnly
            iconOnlyDateFormat="year-month-day"
            value={parseDateValue(date)}
            disabled={!isEditable}
            getPortalContainer={() => editor.view.dom.ownerDocument.body}
            onChange={(value) => updateAttributes({ date: value ? formatDateValue(value) : "" })}
          />
        </React.Suspense>
      </span>
    </NodeViewWrapper>
  );
};
