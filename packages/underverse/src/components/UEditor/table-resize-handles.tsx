import type React from "react";
import { MoveDiagonal2 } from "lucide-react";
import { cn } from "../../utils/cn";
import type { TableControlLayout } from "./table-layout-model";
import { formatBasisPointsAsPercentage, TABLE_WIDTH_BASIS_POINTS, type UEditorTableWidthMode } from "./table-width-model";

const EDGE_HANDLE_CLASS = cn(
  "pointer-events-auto absolute top-0 z-10 h-full w-2 touch-none cursor-col-resize bg-transparent p-0",
  "border-transparent transition-colors duration-150 hover:border-primary",
  "focus-visible:border-primary focus-visible:outline-none",
);

const CORNER_HANDLE_CLASS = cn(
  "pointer-events-auto absolute z-10 inline-flex touch-none items-center justify-center p-0",
  "text-primary/70 transition-[color,transform] duration-150 hover:text-primary active:scale-95",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

export function formatTableResizeDimensionLabel({
  width,
  height,
  widthBp,
  widthMode,
  viewportWidth,
}: {
  width: number;
  height: number;
  widthBp?: number;
  widthMode: UEditorTableWidthMode;
  viewportWidth: number;
}) {
  const widthLabel = widthMode === "responsive"
    ? formatBasisPointsAsPercentage(
      widthBp ?? (Math.max(1, width) / Math.max(1, viewportWidth)) * TABLE_WIDTH_BASIS_POINTS,
    )
    : `${Math.round(width)}px`;
  return `${widthLabel} × ${Math.round(height)}px`;
}

export function TableResizeHandles({
  active,
  ctrlHint,
  frameRef,
  layout,
  onFitWidth,
  onKeyboardResize,
  onStartResize,
  resizeBothLabel,
}: {
  active: boolean;
  ctrlHint: string;
  frameRef: React.RefObject<HTMLDivElement | null>;
  layout: TableControlLayout;
  onFitWidth: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onKeyboardResize: (event: React.KeyboardEvent<HTMLButtonElement>, edge: "both" | "left" | "right") => void;
  onStartResize: (event: React.PointerEvent<HTMLButtonElement>, edge: "both" | "left" | "right") => void;
  resizeBothLabel: string;
}) {
  return (
    <div
      ref={frameRef}
      data-table-resize-frame=""
      data-resizing={active ? "true" : "false"}
      className={cn(
        "pointer-events-none absolute z-[38] box-border border border-transparent",
        active && "border-primary bg-primary/3",
      )}
      style={{
        left: layout.tableLeft,
        top: layout.tableTop,
        width: layout.tableWidth,
        height: layout.tableHeight,
      }}
    >
      {layout.widthMode === "responsive" ? (
        <>
          <button
            type="button"
            aria-label={`${resizeBothLabel} — ←`}
            title={resizeBothLabel}
            data-table-resize-handle="left"
            className={cn(
              EDGE_HANDLE_CLASS,
              "left-0 border-l-2",
            )}
            onPointerDown={(event) => onStartResize(event, "left")}
            onKeyDown={(event) => onKeyboardResize(event, "left")}
          />
          <button
            type="button"
            aria-label={`${resizeBothLabel} — →`}
            title={resizeBothLabel}
            data-table-resize-handle="right"
            className={cn(
              EDGE_HANDLE_CLASS,
              "right-0 border-r-2",
            )}
            onPointerDown={(event) => onStartResize(event, "right")}
            onKeyDown={(event) => onKeyboardResize(event, "right")}
          />
        </>
      ) : null}
      <button
        type="button"
        aria-label={resizeBothLabel}
        title={`${resizeBothLabel}. ${ctrlHint}`}
        data-table-resize-handle="both"
        className={cn(
          CORNER_HANDLE_CLASS,
          "bottom-[-28px] right-0 h-6 w-6 cursor-nwse-resize",
          active && "text-primary",
        )}
        onDoubleClick={onFitWidth}
        onClick={(event) => {
          if (event.detail === 0) onFitWidth(event);
        }}
        onPointerDown={(event) => onStartResize(event, "both")}
        onKeyDown={(event) => onKeyboardResize(event, "both")}
      >
        <MoveDiagonal2 aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.25} />
      </button>
      {active ? (
        <span
          role="status"
          aria-live="polite"
          data-table-resize-dimensions=""
          className="absolute bottom-2 right-2 rounded bg-foreground/85 px-1.5 py-0.5 text-[10px] font-medium text-background shadow-sm"
        >
          {formatTableResizeDimensionLabel({
            width: layout.tableWidth,
            height: layout.tableHeight,
            widthMode: layout.widthMode,
            viewportWidth: layout.viewportWidth,
          })}
        </span>
      ) : null}
    </div>
  );
}
