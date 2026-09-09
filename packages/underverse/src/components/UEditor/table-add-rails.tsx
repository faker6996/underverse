import type React from "react";
import { cn } from "../../utils/cn";
import { Tooltip } from "../Tooltip";
import { getVisibleTableBounds, type TableControlLayout } from "./table-layout-model";

const ADD_COLUMN_RAIL_GAP = 4;
const ADD_ROW_RAIL_GAP = 4;
const BUTTON_LONG_SIZE = 36;
const BUTTON_SHORT_SIZE = 14;

export function TableAddRails({
  addColumnVisible,
  addRowVisible,
  canExpandTable,
  controlsVisible,
  layout,
  onStartAddColumn,
  onStartAddRow,
  onAddColumn,
  onAddRow,
  quickAddColumnLabel,
  quickAddRowLabel,
}: {
  addColumnVisible: boolean;
  addRowVisible: boolean;
  canExpandTable: boolean;
  controlsVisible: boolean;
  layout: TableControlLayout;
  onStartAddColumn: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onStartAddRow: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onAddColumn: () => void;
  onAddRow: () => void;
  quickAddColumnLabel: string;
  quickAddRowLabel: string;
}) {
  const visibleBounds = getVisibleTableBounds(layout);
  const columnRailTop = visibleBounds.top + Math.max(0, (visibleBounds.height - BUTTON_LONG_SIZE) / 2);
  const columnRailLeft = visibleBounds.right + ADD_COLUMN_RAIL_GAP;
  const rowRailTop = layout.wrapperTop + layout.wrapperHeight + ADD_ROW_RAIL_GAP;
  const rowRailLeft = visibleBounds.left + Math.max(0, (visibleBounds.width - BUTTON_LONG_SIZE) / 2);
  const showColumnRail = controlsVisible || addColumnVisible;
  const showRowRail = controlsVisible || addRowVisible;

  return (
    <>
      <Tooltip
        placement="right"
        content={<span className="text-xs font-medium">{quickAddColumnLabel}</span>}
      >
        <button
          type="button"
          data-table-control="add-column"
          aria-label={quickAddColumnLabel}
          tabIndex={showColumnRail ? 0 : -1}
          onPointerDown={onStartAddColumn}
          onClick={(event) => {
            if (event.detail === 0 && canExpandTable) onAddColumn();
          }}
          disabled={!canExpandTable}
          className={cn(
            "absolute z-30 inline-flex items-center justify-center rounded-md",
            "border border-border/70 bg-muted/40 text-muted-foreground shadow-sm backdrop-blur",
            "transition-[opacity,transform,color,border-color,background-color] duration-200 delay-100 ease-out motion-reduce:transition-none cursor-pointer hover:bg-accent hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed",
          )}
          style={{
            top: columnRailTop,
            // An invisible rail must not sit outside the table: even at
            // opacity 0 its box would otherwise create a horizontal scrollbar.
            left: showColumnRail ? columnRailLeft : Math.max(visibleBounds.left, visibleBounds.right - BUTTON_SHORT_SIZE),
            width: BUTTON_SHORT_SIZE,
            height: BUTTON_LONG_SIZE,
            opacity: showColumnRail ? 1 : 0,
            transform: showColumnRail ? "scale(1)" : "scale(0.85)",
            pointerEvents: showColumnRail ? "auto" : "none",
          }}
        >
          <span className="text-sm font-medium leading-none">+</span>
        </button>
      </Tooltip>

      <Tooltip
        placement="bottom"
        content={<span className="text-xs font-medium">{quickAddRowLabel}</span>}
      >
        <button
          type="button"
          data-table-control="add-row"
          aria-label={quickAddRowLabel}
          tabIndex={showRowRail ? 0 : -1}
          onPointerDown={onStartAddRow}
          onClick={(event) => {
            if (event.detail === 0 && canExpandTable) onAddRow();
          }}
          disabled={!canExpandTable}
          className={cn(
            "absolute z-30 inline-flex items-center justify-center rounded-md",
            "border border-border/70 bg-muted/40 text-muted-foreground shadow-sm backdrop-blur",
            "transition-[opacity,transform,color,border-color,background-color] duration-200 delay-100 ease-out motion-reduce:transition-none cursor-pointer hover:bg-accent hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed",
          )}
          style={{
            top: rowRailTop,
            left: rowRailLeft,
            width: BUTTON_LONG_SIZE,
            height: BUTTON_SHORT_SIZE,
            opacity: showRowRail ? 1 : 0,
            transform: showRowRail ? "scale(1)" : "scale(0.85)",
            pointerEvents: showRowRail ? "auto" : "none",
          }}
        >
          <span className="text-sm font-medium leading-none">+</span>
        </button>
      </Tooltip>
    </>
  );
}
