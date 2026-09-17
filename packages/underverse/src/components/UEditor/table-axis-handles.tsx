import { GripHorizontal, GripVertical } from "lucide-react";
import type React from "react";
import { cn } from "../../utils/cn";
import { DropdownMenu } from "../DropdownMenu";
import { Tooltip } from "../Tooltip";
import type { TableAxisHandle } from "./table-layout-model";

const IDLE_HANDLE_SCALE = "0.78";

type DropdownItems = React.ComponentProps<typeof DropdownMenu>["items"];

export function TableRowHandles({
  activeRowIndex,
  controlsVisible,
  getMenuItems,
  renderMenu,
  hoverRowHandleIndex,
  onOpenMenuChange,
  onMove,
  onStartDrag,
  openMenuKey,
  rowDragLabel,
  rowHandleLeft,
  rowHandles,
}: {
  activeRowIndex: number;
  controlsVisible: boolean;
  getMenuItems?: (rowHandle: TableAxisHandle) => DropdownItems;
  renderMenu?: (rowHandle: TableAxisHandle) => React.ReactNode;
  hoverRowHandleIndex: number | null;
  onOpenMenuChange: (menuKey: string, open: boolean) => void;
  onMove: (rowHandle: TableAxisHandle, direction: -1 | 1) => void;
  onStartDrag: (event: React.PointerEvent<HTMLButtonElement>, rowHandle: TableAxisHandle) => void;
  openMenuKey: string | null;
  rowDragLabel: string;
  rowHandleLeft: number;
  rowHandles: TableAxisHandle[];
}) {
  return (
    <>
      {rowHandles.map((rowHandle) => {
        const menuKey = `row:${rowHandle.index}`;
        const isActive = rowHandle.index === activeRowIndex;
        const visible = controlsVisible || hoverRowHandleIndex === rowHandle.index || openMenuKey === menuKey;
        const isShown = visible || isActive;

        return (
          <div
            key={`row-handle-${rowHandle.index}`}
            className="absolute z-30"
            data-row-handle-index={rowHandle.index}
            style={{
              top: Math.max(8, rowHandle.center - 12),
              left: rowHandleLeft,
              pointerEvents: visible ? "auto" : "none",
            }}
          >
            <Tooltip
              placement="right"
              disabled={openMenuKey === menuKey || (!visible && isActive)}
              content={<span className="text-xs font-medium">{`${rowDragLabel} ${rowHandle.index + 1}`}</span>}
            >
              <span className="inline-flex">
                <DropdownMenu
                  placement="right"
                  isOpen={openMenuKey === menuKey}
                  onOpenChange={(open) => onOpenMenuChange(menuKey, open)}
                  contentClassName="p-1.5 min-w-[200px]"
                  items={renderMenu ? undefined : getMenuItems?.(rowHandle)}
                  trigger={(
                    <button
                      type="button"
                      aria-label={`${rowDragLabel} ${rowHandle.index + 1}`}
                      tabIndex={visible ? 0 : -1}
                      onPointerDown={(event) => onStartDrag(event, rowHandle)}
                      onKeyDown={(event) => {
                        if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
                        event.preventDefault();
                        event.stopPropagation();
                        onMove(rowHandle, event.key === "ArrowUp" ? -1 : 1);
                      }}
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-full transition-[opacity,transform,color,border-color,background-color] duration-200 delay-100 ease-out motion-reduce:transition-none",
                        visible
                          ? "border border-border/70 bg-background/95 text-muted-foreground shadow-sm backdrop-blur hover:bg-accent hover:text-foreground cursor-grab active:cursor-grabbing"
                          : "border-transparent bg-transparent cursor-pointer",
                      )}
                      style={{
                        opacity: isShown ? 1 : 0,
                        transform: isShown ? "scale(1)" : `scale(${IDLE_HANDLE_SCALE})`,
                        // The idle marker is only a location hint. Keeping it
                        // pointer-transparent prevents it from stealing a text
                        // selection near the first character of a table cell.
                        pointerEvents: visible ? "auto" : "none",
                      }}
                    >
                      {visible ? (
                        <GripVertical aria-hidden="true" className="h-3.5 w-3.5" />
                      ) : (
                        <div className="h-3 w-1 rounded-full bg-muted-foreground/50 hover:bg-muted-foreground" />
                      )}
                    </button>
                  )}
                >
                  {renderMenu ? renderMenu(rowHandle) : null}
                </DropdownMenu>
              </span>
            </Tooltip>
          </div>
        );
      })}
    </>
  );
}

export function TableColumnHandles({
  activeColumnIndex,
  columnDragLabel,
  columnHandleTop,
  columnHandles,
  controlsVisible,
  getMenuItems,
  renderMenu,
  hoverColumnHandleIndex,
  onOpenMenuChange,
  onMove,
  onStartDrag,
  openMenuKey,
}: {
  activeColumnIndex: number;
  columnDragLabel: string;
  columnHandleTop: number;
  columnHandles: TableAxisHandle[];
  controlsVisible: boolean;
  getMenuItems?: (columnHandle: TableAxisHandle) => DropdownItems;
  renderMenu?: (columnHandle: TableAxisHandle) => React.ReactNode;
  hoverColumnHandleIndex: number | null;
  onOpenMenuChange: (menuKey: string, open: boolean) => void;
  onMove: (columnHandle: TableAxisHandle, direction: -1 | 1) => void;
  onStartDrag: (event: React.PointerEvent<HTMLButtonElement>, columnHandle: TableAxisHandle) => void;
  openMenuKey: string | null;
}) {
  return (
    <>
      {columnHandles.map((columnHandle) => {
        const menuKey = `column:${columnHandle.index}`;
        const isActive = columnHandle.index === activeColumnIndex;
        const visible = controlsVisible || hoverColumnHandleIndex === columnHandle.index || openMenuKey === menuKey;
        const isShown = visible || isActive;

        return (
          <div
            key={`column-handle-${columnHandle.index}`}
            className="absolute z-30"
            data-column-handle-index={columnHandle.index}
            style={{
              top: columnHandleTop,
              left: Math.max(8, columnHandle.center - 12),
              pointerEvents: visible ? "auto" : "none",
            }}
          >
            <Tooltip
              placement="top"
              disabled={openMenuKey === menuKey || (!visible && isActive)}
              content={<span className="text-xs font-medium">{`${columnDragLabel} ${columnHandle.index + 1}`}</span>}
            >
              <span className="inline-flex">
                <DropdownMenu
                  placement="bottom-start"
                  isOpen={openMenuKey === menuKey}
                  onOpenChange={(open) => onOpenMenuChange(menuKey, open)}
                  contentClassName="p-1.5 min-w-[200px]"
                  items={renderMenu ? undefined : getMenuItems?.(columnHandle)}
                  trigger={(
                    <button
                      type="button"
                      aria-label={`${columnDragLabel} ${columnHandle.index + 1}`}
                      tabIndex={visible ? 0 : -1}
                      onPointerDown={(event) => onStartDrag(event, columnHandle)}
                      onKeyDown={(event) => {
                        if (!event.altKey || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
                        event.preventDefault();
                        event.stopPropagation();
                        onMove(columnHandle, event.key === "ArrowLeft" ? -1 : 1);
                      }}
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-full transition-[opacity,transform,color,border-color,background-color] duration-200 delay-100 ease-out motion-reduce:transition-none",
                        visible
                          ? "border border-border/70 bg-background/95 text-muted-foreground shadow-sm backdrop-blur hover:bg-accent hover:text-foreground cursor-grab active:cursor-grabbing"
                          : "border-transparent bg-transparent cursor-pointer",
                      )}
                      style={{
                        opacity: isShown ? 1 : 0,
                        transform: isShown ? "scale(1)" : `scale(${IDLE_HANDLE_SCALE})`,
                        pointerEvents: visible ? "auto" : "none",
                      }}
                    >
                      {visible ? (
                        <GripHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
                      ) : (
                        <div className="h-1 w-3 rounded-full bg-muted-foreground/50 hover:bg-muted-foreground" />
                      )}
                    </button>
                  )}
                >
                  {renderMenu ? renderMenu(columnHandle) : null}
                </DropdownMenu>
              </span>
            </Tooltip>
          </div>
        );
      })}
    </>
  );
}
