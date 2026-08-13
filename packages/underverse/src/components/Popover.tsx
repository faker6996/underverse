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

function getScrollAncestors(trigger: HTMLElement, ownerWindow: Window) {
  const ancestors: HTMLElement[] = [];
  let current = trigger.parentElement;

  while (current) {
    try {
      const style = ownerWindow.getComputedStyle(current);
      const overflow = `${style.overflow} ${style.overflowX} ${style.overflowY}`;
      // Include hidden because those elements can still be scrolled programmatically.
      if (/(auto|scroll|overlay|hidden)/.test(overflow)) ancestors.push(current);
    } catch {
      // A detached/cross-realm node will be handled by the guarded position update.
    }
    current = current.parentElement;
  }

  return ancestors;
}

function isFiniteRect(rect: DOMRect) {
  return [rect.top, rect.right, rect.bottom, rect.left, rect.width, rect.height].every(Number.isFinite);
}

function isFullyOutsideViewport(rect: DOMRect, viewportWidth: number, viewportHeight: number) {
  return rect.bottom < 0 || rect.right < 0 || rect.top > viewportHeight || rect.left > viewportWidth;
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
  const [triggerDocument, setTriggerDocument] = React.useState<Document | null>(null);
  const positionerRef = React.useRef<HTMLDivElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const pendingFrameRef = React.useRef<{ ownerWindow: Window; frameId: number } | null>(null);
  const closeRequestedRef = React.useRef(false);
  const lastAppliedRef = React.useRef<{
    positioner: HTMLDivElement;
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
  const requestedPortalContainer = isOpen && triggerDocument
    ? resolveUEditorPortalContainer(getPortalContainer, contextGetPortalContainer, triggerDocument)
    : null;
  // Fixed-position coordinates only share a coordinate system inside the trigger's document.
  // If a stale getter points at the opener document, fall back to the trigger document instead.
  const portalContainer = requestedPortalContainer?.ownerDocument === triggerDocument
    ? requestedPortalContainer
    : triggerDocument?.body ?? null;

  // Inject animations into the document that actually renders the overlay.
  useShadCNAnimations(isOpen ? triggerDocument : null);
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

  const cancelScheduledPositionUpdate = React.useCallback(() => {
    const pending = pendingFrameRef.current;
    if (!pending) return;
    pendingFrameRef.current = null;
    try {
      pending.ownerWindow.cancelAnimationFrame(pending.frameId);
    } catch {
      // The popup window may have closed before React cleanup ran.
    }
  }, []);

  const closeWhenPositioningIsUnsafe = React.useCallback(() => {
    const positionerEl = positionerRef.current;
    if (positionerEl) {
      positionerEl.style.visibility = "hidden";
      positionerEl.style.pointerEvents = "none";
    }
    if (closeRequestedRef.current) return;
    closeRequestedRef.current = true;
    setIsOpen(false);
  }, [setIsOpen]);

  const updatePosition = React.useCallback(() => {
    const triggerEl = triggerRef.current;
    const positionerEl = positionerRef.current;
    const panelEl = panelRef.current;
    if (!triggerEl || !positionerEl || !panelEl) return;

    const ownerDocument = triggerEl.ownerDocument;
    const ownerWindow = ownerDocument.defaultView;
    if (
      !ownerWindow ||
      ownerWindow.closed ||
      !triggerEl.isConnected ||
      !positionerEl.isConnected ||
      positionerEl.ownerDocument !== ownerDocument ||
      panelEl.ownerDocument !== ownerDocument
    ) {
      closeWhenPositioningIsUnsafe();
      return;
    }

    const contentEl = panelEl.firstElementChild as HTMLElement | null;
    if (!contentEl) {
      closeWhenPositioningIsUnsafe();
      return;
    }

    try {
      // For position: fixed, getBoundingClientRect() is already in viewport coordinates.
      // Do not add pageXOffset/pageYOffset; doing so breaks nested scrolling and CSS zoom.
      const triggerRect = triggerEl.getBoundingClientRect();
      const viewportWidth = ownerWindow.innerWidth;
      const viewportHeight = ownerWindow.innerHeight;
      if (
        !isFiniteRect(triggerRect) ||
        !Number.isFinite(viewportWidth) ||
        !Number.isFinite(viewportHeight) ||
        viewportWidth <= 0 ||
        viewportHeight <= 0 ||
        isFullyOutsideViewport(triggerRect, viewportWidth, viewportHeight)
      ) {
        closeWhenPositioningIsUnsafe();
        return;
      }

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
          width: viewportWidth,
          height: viewportHeight,
        },
        constrainToAvailableHeight,
      });

      const top = Math.round(next.top);
      const left = Math.round(next.left);

      const applied =
        prevApplied &&
        prevApplied.positioner === positionerEl &&
        Math.abs(prevApplied.top - top) < 0.5 &&
        Math.abs(prevApplied.left - left) < 0.5 &&
        prevApplied.side === next.side &&
        prevApplied.align === next.align &&
        prevApplied.width === widthPx &&
        prevApplied.availableHeight === next.availableHeight;
      if (applied) return;

      lastAppliedRef.current = {
        positioner: positionerEl,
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
    } catch {
      closeWhenPositioningIsUnsafe();
    }
  }, [placement, matchTriggerWidth, contentWidth, constrainToAvailableHeight, closeWhenPositioningIsUnsafe]);

  const schedulePositionUpdate = React.useCallback(() => {
    if (pendingFrameRef.current) return;
    const triggerEl = triggerRef.current;
    const ownerWindow = triggerEl?.ownerDocument.defaultView;
    if (!triggerEl || !ownerWindow || ownerWindow.closed) {
      closeWhenPositioningIsUnsafe();
      return;
    }

    try {
      const frameId = ownerWindow.requestAnimationFrame(() => {
        pendingFrameRef.current = null;
        updatePosition();
      });
      pendingFrameRef.current = { ownerWindow, frameId };
    } catch {
      closeWhenPositioningIsUnsafe();
    }
  }, [closeWhenPositioningIsUnsafe, updatePosition]);

  // Reset transient positioning state before open effects subscribe.
  React.useLayoutEffect(() => {
    if (isOpen) {
      closeRequestedRef.current = false;
      return;
    }
    lastAppliedRef.current = null;
    cancelScheduledPositionUpdate();
  }, [cancelScheduledPositionUpdate, isOpen]);

  // Compute a stable position before the first paint when opening.
  React.useLayoutEffect(() => {
    if (!isOpen || !portalContainer) return;
    updatePosition();
    schedulePositionUpdate();
    return cancelScheduledPositionUpdate;
  }, [cancelScheduledPositionUpdate, isOpen, portalContainer, schedulePositionUpdate, updatePosition]);

  // Use one owner-window RAF for every scroll/resize/observer notification.
  React.useEffect(() => {
    const triggerEl = triggerRef.current;
    const positionerEl = positionerRef.current;
    if (!isOpen || !triggerEl || !positionerEl || !portalContainer) return;

    const ownerDocument = triggerEl.ownerDocument;
    const ownerWindow = ownerDocument.defaultView;
    if (!ownerWindow || ownerWindow.closed || portalContainer.ownerDocument !== ownerDocument) {
      closeWhenPositioningIsUnsafe();
      return;
    }

    const scrollAncestors = getScrollAncestors(triggerEl, ownerWindow);
    const passiveOptions: AddEventListenerOptions = { passive: true };
    for (const ancestor of scrollAncestors) {
      ancestor.addEventListener("scroll", schedulePositionUpdate, passiveOptions);
    }
    ownerWindow.addEventListener("scroll", schedulePositionUpdate, passiveOptions);
    ownerWindow.addEventListener("resize", schedulePositionUpdate);
    // Capture is a safety net for scrollable ancestors whose overflow changes while open.
    ownerDocument.addEventListener("scroll", schedulePositionUpdate, { capture: true, passive: true });

    const visualViewport = ownerWindow.visualViewport;
    visualViewport?.addEventListener("scroll", schedulePositionUpdate, passiveOptions);
    visualViewport?.addEventListener("resize", schedulePositionUpdate);

    const ResizeObserverCtor = ownerWindow.ResizeObserver;
    const resizeObserver = ResizeObserverCtor
      ? new ResizeObserverCtor(schedulePositionUpdate)
      : null;
    resizeObserver?.observe(triggerEl);
    resizeObserver?.observe(positionerEl);
    const contentEl = panelRef.current?.firstElementChild;
    if (contentEl) resizeObserver?.observe(contentEl);

    const MutationObserverCtor = ownerWindow.MutationObserver;
    const mutationObserver = MutationObserverCtor
      ? new MutationObserverCtor(() => {
          const currentTrigger = triggerRef.current;
          if (!currentTrigger || !currentTrigger.isConnected || currentTrigger.ownerDocument !== ownerDocument) {
            closeWhenPositioningIsUnsafe();
          }
        })
      : null;
    if (mutationObserver && ownerDocument.documentElement) {
      mutationObserver.observe(ownerDocument.documentElement, { childList: true, subtree: true });
    }

    schedulePositionUpdate();

    return () => {
      for (const ancestor of scrollAncestors) {
        ancestor.removeEventListener("scroll", schedulePositionUpdate);
      }
      ownerWindow.removeEventListener("scroll", schedulePositionUpdate);
      ownerWindow.removeEventListener("resize", schedulePositionUpdate);
      ownerDocument.removeEventListener("scroll", schedulePositionUpdate, true);
      visualViewport?.removeEventListener("scroll", schedulePositionUpdate);
      visualViewport?.removeEventListener("resize", schedulePositionUpdate);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      cancelScheduledPositionUpdate();
    };
  }, [
    cancelScheduledPositionUpdate,
    closeWhenPositioningIsUnsafe,
    isOpen,
    portalContainer,
    schedulePositionUpdate,
  ]);

  // Handle clicks outside
  React.useEffect(() => {
    const triggerEl = triggerRef.current;
    if (!isOpen || !triggerEl || !portalContainer) return;
    const ownerDocument = triggerEl.ownerDocument;
    const ownerWindow = ownerDocument.defaultView;
    if (!ownerWindow || portalContainer.ownerDocument !== ownerDocument) {
      closeWhenPositioningIsUnsafe();
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const currentTrigger = triggerRef.current;
      const popoverEl = positionerRef.current;
      if (!currentTrigger || !popoverEl) return;
      if (currentTrigger.contains(target)) return;
      if (popoverEl.contains(target)) return;
      if (target instanceof ownerWindow.Element && target.closest("[data-popover]")) return;
      setIsOpen(false);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    ownerDocument.addEventListener("mousedown", handleClickOutside);
    ownerDocument.addEventListener("keydown", handleEscape);

    return () => {
      ownerDocument.removeEventListener("mousedown", handleClickOutside);
      ownerDocument.removeEventListener("keydown", handleEscape);
    };
  }, [closeWhenPositioningIsUnsafe, isOpen, portalContainer, setIsOpen]);

  const handleTriggerClick = () => {
    if (!disabled) {
      setIsOpen(!isOpen);
    }
  };

  const triggerProps = trigger.props as React.HTMLAttributes<HTMLElement> & {
    ref?: React.Ref<HTMLElement>;
    "aria-haspopup"?: React.AriaAttributes["aria-haspopup"];
  };
  const childRef = triggerProps.ref;
  const setTriggerNode = React.useCallback((node: HTMLElement | null) => {
    triggerRef.current = node;
    if (node) {
      setTriggerDocument((currentDocument) => currentDocument === node.ownerDocument ? currentDocument : node.ownerDocument);
    }
  }, []);
  const composedTriggerRef = React.useMemo(
    () => mergeRefs<HTMLElement>(childRef, setTriggerNode),
    [childRef, setTriggerNode],
  );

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
        return React.cloneElement(trigger as React.ReactElement<any>, {
          ...triggerProps,
          ref: composedTriggerRef,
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
