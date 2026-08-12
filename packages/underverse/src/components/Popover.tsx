"use client";

/* eslint-disable react-hooks/refs -- Popover composes child refs and updates them only from ref/event callbacks; the compiler cannot prove that cloneElement defers those callbacks. */

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn";
import { useShadCNAnimations } from "../utils/animations";
import { chainEventHandlers, mergeRefs } from "../utils/react-compose";
import { getBorderRadiusClass, getPanelBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";
import { resolveUEditorPortalContainer, useUEditorPortalContainerGetter } from "./UEditor/portal-context";

export type PopoverPlacement = "top" | "bottom" | "left" | "right" | "top-start" | "bottom-start" | "top-end" | "bottom-end";

/** Public props for the `Popover` component. */
export interface PopoverProps {
  trigger: React.ReactElement;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  contentProps?: React.HTMLAttributes<HTMLDivElement>;
  contentScrollable?: boolean;
  placement?: PopoverPlacement;
  modal?: boolean;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  matchTriggerWidth?: boolean;
  contentWidth?: number; // optional fixed width
  borderMode?: BorderMode;
  /** Resolve the document element that should receive the portal. */
  getPortalContainer?: () => HTMLElement | null;
  /** Constrain vertical placement and height to the largest available viewport side. */
  constrainToAvailableHeight?: boolean;
}

type Side = "top" | "bottom" | "left" | "right";
type Align = "start" | "end";

function getTransformOrigin(side: Side, align: Align) {
  if (side === "top") return `${align === "end" ? "right" : "left"} bottom`;
  if (side === "bottom") return `${align === "end" ? "right" : "left"} top`;
  if (side === "left") return "right top";
  return "left top";
}

function normalizePlacement(placement: PopoverPlacement): { side: Side; align: Align } {
  switch (placement) {
    case "top":
      return { side: "top", align: "start" };
    case "bottom":
      return { side: "bottom", align: "start" };
    case "left":
      return { side: "left", align: "start" };
    case "right":
      return { side: "right", align: "start" };
    default: {
      const [side, align] = placement.split("-") as [Side, Align];
      return { side, align };
    }
  }
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function overflowAmount(left: number, width: number, viewportWidth: number, padding: number) {
  const min = padding;
  const max = viewportWidth - padding;
  const overflowLeft = Math.max(0, min - left);
  const overflowRight = Math.max(0, left + width - max);
  return overflowLeft + overflowRight;
}

function computePopoverPosition(args: {
  triggerRect: DOMRect;
  contentSize: { width: number; height: number };
  placement: PopoverPlacement;
  offset: number;
  padding: number;
  viewport: { width: number; height: number };
  constrainToAvailableHeight: boolean;
}): { top: number; left: number; side: Side; align: Align; availableHeight: number } {
  const { triggerRect, contentSize, placement, offset, padding, viewport, constrainToAvailableHeight } = args;
  let { side, align } = normalizePlacement(placement);

  const availableBelow = Math.max(0, viewport.height - padding - triggerRect.bottom - offset);
  const availableAbove = Math.max(0, triggerRect.top - padding - offset);

  // Keep the preferred vertical side whenever its full content fits. If neither
  // side fits, choose the side with more usable popup-window viewport space.
  if (side === "bottom") {
    if (constrainToAvailableHeight) {
      if (contentSize.height > availableBelow && availableAbove > availableBelow) side = "top";
    } else {
      const bottomTop = triggerRect.bottom + offset;
      const overflowsBottom = bottomTop + contentSize.height > viewport.height - padding;
      const topTop = triggerRect.top - offset - contentSize.height;
      const fitsTop = topTop >= padding;
      if (overflowsBottom && fitsTop) side = "top";
    }
  } else if (side === "top") {
    if (constrainToAvailableHeight) {
      if (contentSize.height > availableAbove && availableBelow > availableAbove) side = "bottom";
    } else {
      const topTop = triggerRect.top - offset - contentSize.height;
      const overflowsTop = topTop < padding;
      const bottomTop = triggerRect.bottom + offset;
      const fitsBottom = bottomTop + contentSize.height <= viewport.height - padding;
      if (overflowsTop && fitsBottom) side = "bottom";
    }
  } else if (side === "right") {
    const rightLeft = triggerRect.right + offset;
    const overflowsRight = rightLeft + contentSize.width > viewport.width - padding;
    const leftLeft = triggerRect.left - offset - contentSize.width;
    const fitsLeft = leftLeft >= padding;
    if (overflowsRight && fitsLeft) side = "left";
  } else if (side === "left") {
    const leftLeft = triggerRect.left - offset - contentSize.width;
    const overflowsLeft = leftLeft < padding;
    const rightLeft = triggerRect.right + offset;
    const fitsRight = rightLeft + contentSize.width <= viewport.width - padding;
    if (overflowsLeft && fitsRight) side = "right";
  }

  let top = 0;
  let left = 0;

  if (side === "top" || side === "bottom") {
    const leftStart = triggerRect.left;
    const leftEnd = triggerRect.right - contentSize.width;

    // If requested align overflows, choose the alternative align if it fits better.
    const startOverflow = overflowAmount(leftStart, contentSize.width, viewport.width, padding);
    const endOverflow = overflowAmount(leftEnd, contentSize.width, viewport.width, padding);
    if (align === "start" && startOverflow > 0 && endOverflow < startOverflow) align = "end";
    if (align === "end" && endOverflow > 0 && startOverflow < endOverflow) align = "start";

    left = align === "end" ? leftEnd : leftStart;
    const availableHeight = side === "top" ? availableAbove : availableBelow;
    const renderedHeight = constrainToAvailableHeight
      ? Math.min(contentSize.height, availableHeight)
      : contentSize.height;
    top = side === "top" ? triggerRect.top - offset - renderedHeight : triggerRect.bottom + offset;

    left = clamp(left, padding, viewport.width - contentSize.width - padding);
    top = clamp(top, padding, viewport.height - renderedHeight - padding);

    return { top, left, side, align, availableHeight };
  }

  // Left/right placements: align to trigger top by default and clamp to viewport.
  top = triggerRect.top;
  left = side === "left" ? triggerRect.left - offset - contentSize.width : triggerRect.right + offset;
  left = clamp(left, padding, viewport.width - contentSize.width - padding);
  top = clamp(top, padding, viewport.height - contentSize.height - padding);

  return { top, left, side, align, availableHeight: Math.max(0, viewport.height - padding * 2) };
}

export const Popover: React.FC<PopoverProps> = ({
  trigger,
  children,
  className,
  contentClassName,
  contentProps,
  contentScrollable = false,
  placement = "bottom",
  modal = false,
  disabled = false,
  open,
  onOpenChange,
  matchTriggerWidth = false,
  contentWidth,
  borderMode,
  getPortalContainer,
  constrainToAvailableHeight = false,
}) => {
  const isControlled = open !== undefined;
  const [internalOpen, setInternalOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLElement>(null);
  const positionerRef = React.useRef<HTMLDivElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const lastAppliedRef = React.useRef<{
    top: number;
    left: number;
    side: Side;
    align: Align;
    width?: number;
    availableHeight: number;
  } | null>(null);
  
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.popover?.borderMode ?? globalConfig.borderMode;

  const isOpen = isControlled ? (open as boolean) : internalOpen;
  const contextGetPortalContainer = useUEditorPortalContainerGetter();
  const portalContainer = isOpen
    ? resolveUEditorPortalContainer(getPortalContainer, contextGetPortalContainer)
    : null;
  const portalDocument = portalContainer?.ownerDocument ?? null;
  const portalWindow = portalDocument?.defaultView ?? null;

  // Inject animations into the document that actually renders the overlay.
  useShadCNAnimations(portalDocument);
  const setIsOpen = React.useCallback(
    (next: boolean) => {
      if (!isControlled) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const offset = 4;
  const padding = 8;
  const initialPlacement = React.useMemo(() => normalizePlacement(placement), [placement]);

  const updatePosition = React.useCallback(() => {
    const triggerEl = triggerRef.current;
    const positionerEl = positionerRef.current;
    const panelEl = panelRef.current;
    if (!triggerEl || !positionerEl || !panelEl || !portalWindow) return;
    const contentEl = panelEl.firstElementChild as HTMLElement | null;
    if (!contentEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();

    const widthWanted = matchTriggerWidth ? triggerRect.width : contentWidth;
    const widthPx = widthWanted == null ? undefined : Math.max(0, Math.round(widthWanted));

    if (widthPx == null) {
      if (positionerEl.style.width) positionerEl.style.width = "";
    } else if (positionerEl.style.width !== `${widthPx}px`) {
      positionerEl.style.width = `${widthPx}px`;
    }

    // Use offset sizes to avoid transform-based measurement jitter during open animations.
    const prevApplied = lastAppliedRef.current;
    const measuredWidth = positionerEl.offsetWidth;
    const measuredHeight = positionerEl.offsetHeight;
    const contentRect = positionerEl.getBoundingClientRect();
    const contentBoxWidth = measuredWidth || contentRect.width;
    const contentBoxHeight = Math.max(measuredHeight, contentRect.height, contentEl.scrollHeight);

    const next = computePopoverPosition({
      triggerRect,
      contentSize: { width: contentBoxWidth, height: contentBoxHeight },
      placement,
      offset,
      padding,
      viewport: {
        width: portalWindow.innerWidth,
        height: portalWindow.innerHeight,
      },
      constrainToAvailableHeight,
    });

    const top = Math.round(next.top);
    const left = Math.round(next.left);

    const applied =
      prevApplied &&
      Math.abs(prevApplied.top - top) < 0.5 &&
      Math.abs(prevApplied.left - left) < 0.5 &&
      prevApplied.side === next.side &&
      prevApplied.align === next.align &&
      prevApplied.width === widthPx &&
      prevApplied.availableHeight === next.availableHeight;
    if (applied) return;

    lastAppliedRef.current = {
      top,
      left,
      side: next.side,
      align: next.align,
      width: widthPx,
      availableHeight: next.availableHeight,
    };

    positionerEl.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    positionerEl.style.setProperty("--underverse-popover-available-height", `${next.availableHeight}px`);
    positionerEl.dataset.side = next.side;
    positionerEl.dataset.align = next.align;
    panelEl.style.transformOrigin = getTransformOrigin(next.side, next.align);
    if (positionerEl.style.visibility !== "visible") positionerEl.style.visibility = "visible";
    if (positionerEl.style.pointerEvents !== "auto") positionerEl.style.pointerEvents = "auto";
  }, [placement, matchTriggerWidth, contentWidth, portalWindow, constrainToAvailableHeight]);

  // Compute a stable position before the first paint when opening.
  React.useLayoutEffect(() => {
    if (!isOpen || !portalWindow) return;
    updatePosition();
    let raf1 = 0;
    let raf2 = 0;
    raf1 = portalWindow.requestAnimationFrame(() => {
      updatePosition();
      raf2 = portalWindow.requestAnimationFrame(() => updatePosition());
    });
    return () => {
      portalWindow.cancelAnimationFrame(raf1);
      portalWindow.cancelAnimationFrame(raf2);
    };
  }, [isOpen, portalWindow, updatePosition]);

  // Follow trigger movement even when the page uses transform-based scrolling (no scroll events).
  React.useEffect(() => {
    if (!isOpen || !portalWindow) return;
    let raf = 0;
    const tick = () => {
      updatePosition();
      raf = portalWindow.requestAnimationFrame(tick);
    };
    raf = portalWindow.requestAnimationFrame(tick);
    return () => portalWindow.cancelAnimationFrame(raf);
  }, [isOpen, portalWindow, updatePosition]);

  // Reposition on resize/scroll while open
  React.useEffect(() => {
    if (!isOpen || !portalDocument || !portalWindow) return;
    let raf = 0;
    const handler = () => {
      portalWindow.cancelAnimationFrame(raf);
      raf = portalWindow.requestAnimationFrame(() => updatePosition());
    };
    handler();
    portalWindow.addEventListener("resize", handler);
    // Listen to scroll in capture phase to support both window scrolling and nested scrolling containers.
    portalWindow.addEventListener("scroll", handler, true);
    portalDocument.addEventListener("scroll", handler, true);
    return () => {
      portalWindow.cancelAnimationFrame(raf);
      portalWindow.removeEventListener("resize", handler);
      portalWindow.removeEventListener("scroll", handler, true);
      portalDocument.removeEventListener("scroll", handler, true);
    };
  }, [isOpen, portalDocument, portalWindow, updatePosition]);

  // Track content size changes to avoid late "jump" after first render.
  React.useEffect(() => {
    if (!isOpen || !portalWindow) return;
    const ResizeObserverCtor = portalWindow.ResizeObserver;
    if (!ResizeObserverCtor) return;
    const ro = new ResizeObserverCtor(() => updatePosition());
    if (positionerRef.current) ro.observe(positionerRef.current);
    if (triggerRef.current) ro.observe(triggerRef.current);
    return () => ro.disconnect();
  }, [isOpen, portalWindow, updatePosition]);

  // Reset last applied state on open/close.
  React.useLayoutEffect(() => {
    if (!isOpen) {
      lastAppliedRef.current = null;
      return;
    }
  }, [isOpen]);

  // Handle clicks outside
  React.useEffect(() => {
    if (!isOpen || !portalDocument || !portalWindow) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const triggerEl = triggerRef.current;
      const popoverEl = positionerRef.current;
      if (!triggerEl || !popoverEl) return;
      if (triggerEl.contains(target)) return;
      if (popoverEl.contains(target)) return;
      if (target instanceof portalWindow.Element && target.closest("[data-popover]")) return;
      setIsOpen(false);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    portalDocument.addEventListener("mousedown", handleClickOutside);
    portalDocument.addEventListener("keydown", handleEscape);

    return () => {
      portalDocument.removeEventListener("mousedown", handleClickOutside);
      portalDocument.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, portalDocument, portalWindow, setIsOpen]);

  const handleTriggerClick = () => {
    if (!disabled) {
      setIsOpen(!isOpen);
    }
  };

  const popoverContent =
    isOpen && portalContainer
      ? createPortal(
          <div
            ref={positionerRef}
            data-popover
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              transform: "translate3d(0, 0, 0)",
              zIndex: 99999,
              visibility: "hidden",
              pointerEvents: "none",
              willChange: "transform",
            }}
            className="z-[99999]"
          >
            <div
              ref={panelRef}
              data-state="open"
              role={modal ? "dialog" : undefined}
              aria-modal={modal || undefined}
              style={{
                transformOrigin: getTransformOrigin(initialPlacement.side, initialPlacement.align),
              }}
              className={cn(
                // shadcn-like enter animation
                "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
                className,
              )}
            >
              <div
                {...contentProps}
               
                className={cn(
                  resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-2xl md:rounded-3xl",
                  "border bg-popover text-popover-foreground shadow-md",
                  "backdrop-blur-sm bg-popover/95 border-border/60 p-4",
                  contentProps?.className,
                  contentClassName,
                )}
                tabIndex={contentProps?.tabIndex ?? -1}
              >
                {children}
              </div>
            </div>
          </div>,
          portalContainer,
        )
      : null;

  return (
    <>
      {(() => {
        const triggerProps = trigger.props as React.HTMLAttributes<HTMLElement> & {
          ref?: React.Ref<HTMLElement>;
          "aria-haspopup"?: React.AriaAttributes["aria-haspopup"];
        };
        const childRef = triggerProps.ref;

        return React.cloneElement(trigger as React.ReactElement<any>, {
          ...triggerProps,
          ref: mergeRefs<HTMLElement>(childRef, (node) => {
            triggerRef.current = node;
          }),
          onClick: chainEventHandlers<React.MouseEvent<HTMLElement>>(
            (e) => {
              triggerRef.current = e.currentTarget as HTMLElement;
              e.preventDefault();
              e.stopPropagation();
              handleTriggerClick();
            },
            triggerProps.onClick,
          ),
          onFocus: chainEventHandlers<React.FocusEvent<HTMLElement>>(
            (e) => {
              triggerRef.current = e.currentTarget as HTMLElement;
            },
            triggerProps.onFocus,
          ),
          "aria-expanded": isOpen,
          "aria-haspopup": triggerProps["aria-haspopup"] ?? "dialog",
        });
      })()}
      {popoverContent}
    </>
  );
};
