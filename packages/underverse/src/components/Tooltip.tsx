"use client";

/* eslint-disable react-hooks/refs -- Tooltip composes child refs and updates them only from ref/event callbacks; the compiler cannot prove that cloneElement defers those callbacks. */

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn";
import { useHydrated } from "../hooks/useHydrated";
import { chainEventHandlers, mergeRefs } from "../utils/react-compose";
import { resolveUEditorPortalContainer, useUEditorPortalContainerGetter } from "./overlay-portal-context";
import { getItemBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

type Side = "top" | "right" | "bottom" | "left";
type TooltipPlacement = Side;

/** Public props for the `Tooltip` component. */
type TooltipProps = Omit<React.HTMLAttributes<HTMLElement>, "children" | "content"> & {
  children: React.ReactElement;
  content: React.ReactNode;
  placement?: TooltipPlacement;
  delay?: number | { open?: number; close?: number };
  className?: string;
  disabled?: boolean;
  variant?: "default" | "info" | "warning" | "error" | "success";
  /** When true, augment the child directly instead of adding a wrapper. Default: true */
  asChild?: boolean;
  borderMode?: BorderMode;
};

const variantStyles = {
  default: "bg-popover text-popover-foreground border-border/50",
  info: "bg-info text-info-foreground border-info/20",
  warning: "bg-warning text-warning-foreground border-warning/20",
  error: "bg-destructive text-destructive-foreground border-destructive/20",
  success: "bg-success text-success-foreground border-success/20",
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function getTransformOrigin(side: Side) {
  switch (side) {
    case "top":
      return "center bottom";
    case "bottom":
      return "center top";
    case "left":
      return "right center";
    case "right":
      return "left center";
  }
}

function computeTooltipPosition(args: {
  triggerRect: DOMRect;
  contentSize: { width: number; height: number };
  placement: TooltipPlacement;
  offset: number;
  padding: number;
  viewport: { width: number; height: number };
}): { top: number; left: number; side: Side } {
  const { triggerRect, contentSize, placement, offset, padding, viewport } = args;
  let side: Side = placement;

  const fitsTop = triggerRect.top - offset - contentSize.height >= padding;
  const fitsBottom = triggerRect.bottom + offset + contentSize.height <= viewport.height - padding;
  const fitsLeft = triggerRect.left - offset - contentSize.width >= padding;
  const fitsRight = triggerRect.right + offset + contentSize.width <= viewport.width - padding;

  if (side === "top" && !fitsTop && fitsBottom) side = "bottom";
  if (side === "bottom" && !fitsBottom && fitsTop) side = "top";
  if (side === "left" && !fitsLeft && fitsRight) side = "right";
  if (side === "right" && !fitsRight && fitsLeft) side = "left";

  const centerX = triggerRect.left + triggerRect.width / 2;
  const centerY = triggerRect.top + triggerRect.height / 2;

  let left = 0;
  let top = 0;

  if (side === "top") {
    top = triggerRect.top - offset - contentSize.height;
    left = centerX - contentSize.width / 2;
  } else if (side === "bottom") {
    top = triggerRect.bottom + offset;
    left = centerX - contentSize.width / 2;
  } else if (side === "left") {
    top = centerY - contentSize.height / 2;
    left = triggerRect.left - offset - contentSize.width;
  } else {
    top = centerY - contentSize.height / 2;
    left = triggerRect.right + offset;
  }

  left = clamp(left, padding, viewport.width - contentSize.width - padding);
  top = clamp(top, padding, viewport.height - contentSize.height - padding);

  return { top, left, side };
}

export const Tooltip = React.forwardRef<HTMLElement, TooltipProps>(({
  children,
  content,
  placement = "top",
  delay = { open: 200, close: 300 },
  className,
  disabled = false,
  variant = "default",
  asChild = true,
  borderMode,
  ...triggerPassthroughProps
}, forwardedRef) => {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.tooltip?.borderMode ?? globalConfig.borderMode;
  const tooltipRadiusClass = resolvedBorderMode ? getItemBorderRadiusClass(resolvedBorderMode) : "rounded-xl";
  const [isOpen, setIsOpen] = React.useState(false);
  const isMounted = useHydrated();
  const triggerRef = React.useRef<HTMLElement>(null);
  const positionerRef = React.useRef<HTMLDivElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const timeoutRef = React.useRef<NodeJS.Timeout | undefined>(undefined);
  const lastAppliedRef = React.useRef<{ top: number; left: number; side: Side } | null>(null);
  const openedByPointerRef = React.useRef(false);
  const triggerSelector = React.useId();
  const tooltipId = React.useId();
  const getPortalContainer = useUEditorPortalContainerGetter();
  const portalContainer = isOpen ? resolveUEditorPortalContainer(getPortalContainer) : null;
  const portalDocument = portalContainer?.ownerDocument ?? null;
  const portalWindow = portalDocument?.defaultView ?? null;

  const delayOpen = typeof delay === "object" ? delay.open || 700 : delay;
  const delayClose = typeof delay === "object" ? delay.close || 300 : delay;

  const offset = 8;
  const padding = 8;

  const updatePosition = React.useCallback(() => {
    const triggerEl = triggerRef.current;
    const positionerEl = positionerRef.current;
    const panelEl = panelRef.current;
    if (!triggerEl || !positionerEl || !panelEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const measuredWidth = panelEl.offsetWidth;
    const measuredHeight = panelEl.offsetHeight;
    const rect = panelEl.getBoundingClientRect();

    const contentWidth = measuredWidth || rect.width;
    const contentHeight = measuredHeight || rect.height;

    const next = computeTooltipPosition({
      triggerRect,
      contentSize: { width: contentWidth, height: contentHeight },
      placement,
      offset,
      padding,
      viewport: {
        width: portalWindow?.innerWidth ?? window.innerWidth,
        height: portalWindow?.innerHeight ?? window.innerHeight,
      },
    });

    const top = Math.round(next.top);
    const left = Math.round(next.left);

    const prev = lastAppliedRef.current;
    const same = prev && Math.abs(prev.top - top) < 0.5 && Math.abs(prev.left - left) < 0.5 && prev.side === next.side;
    if (same) return;

    lastAppliedRef.current = { top, left, side: next.side };
    positionerEl.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    panelEl.style.transformOrigin = getTransformOrigin(next.side);
    if (positionerEl.style.visibility !== "visible") positionerEl.style.visibility = "visible";
  }, [placement, portalWindow]);

  const handleMouseEnter = () => {
    if (disabled) return;
    openedByPointerRef.current = true;
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setIsOpen(true);
    }, delayOpen);
  };

  const handleMouseLeave = () => {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, delayClose);
  };

  const closeNow = React.useCallback(() => {
    clearTimeout(timeoutRef.current);
    openedByPointerRef.current = false;
    setIsOpen(false);
  }, []);

  const handleFocus = () => {
    if (disabled) return;
    openedByPointerRef.current = false;
    setIsOpen(true);
  };

  const handleBlur = () => {
    openedByPointerRef.current = false;
    setIsOpen(false);
  };

  React.useEffect(() => {
    return () => clearTimeout(timeoutRef.current);
  }, []);

  React.useEffect(() => {
    if (isOpen) return;
    clearTimeout(timeoutRef.current);
  }, [isOpen]);

  // Compute a stable position right after opening (before paint), then re-check a couple frames later.
  React.useLayoutEffect(() => {
    if (!isOpen || !portalWindow) {
      lastAppliedRef.current = null;
      return;
    }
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

  React.useEffect(() => {
    if (!isOpen || !portalDocument || !portalWindow) return;
    let raf = 0;
    const handler = () => {
      portalWindow.cancelAnimationFrame(raf);
      raf = portalWindow.requestAnimationFrame(() => updatePosition());
    };
    handler();
    portalWindow.addEventListener("resize", handler);
    portalWindow.addEventListener("scroll", handler, true);
    portalDocument.addEventListener("scroll", handler, true);
    return () => {
      portalWindow.cancelAnimationFrame(raf);
      portalWindow.removeEventListener("resize", handler);
      portalWindow.removeEventListener("scroll", handler, true);
      portalDocument.removeEventListener("scroll", handler, true);
    };
  }, [isOpen, portalDocument, portalWindow, updatePosition]);

  React.useEffect(() => {
    if (!isOpen || !portalWindow) return;
    const ResizeObserverCtor = portalWindow.ResizeObserver;
    if (!ResizeObserverCtor) return;
    const ro = new ResizeObserverCtor(() => updatePosition());
    if (triggerRef.current) ro.observe(triggerRef.current);
    if (panelRef.current) ro.observe(panelRef.current);
    return () => ro.disconnect();
  }, [isOpen, portalWindow, updatePosition]);

  React.useEffect(() => {
    if (!isOpen || !portalDocument) return;

    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeNow();
    };

    const handleDocumentPointerMove = (event: PointerEvent) => {
      if (!openedByPointerRef.current) return;

      const triggerEl = triggerRef.current;
      if (!triggerEl) {
        closeNow();
        return;
      }

      const rect = triggerEl.getBoundingClientRect();
      const tolerance = 2;
      const insideTrigger =
        event.clientX >= rect.left - tolerance &&
        event.clientX <= rect.right + tolerance &&
        event.clientY >= rect.top - tolerance &&
        event.clientY <= rect.bottom + tolerance;

      if (!insideTrigger) closeNow();
    };

    portalDocument.addEventListener("pointerdown", closeNow, true);
    portalDocument.addEventListener("keydown", handleDocumentKeyDown);
    portalDocument.addEventListener("pointermove", handleDocumentPointerMove, true);

    return () => {
      portalDocument.removeEventListener("pointerdown", closeNow, true);
      portalDocument.removeEventListener("keydown", handleDocumentKeyDown);
      portalDocument.removeEventListener("pointermove", handleDocumentPointerMove, true);
    };
  }, [closeNow, isOpen, portalDocument]);

  const childProps = children.props as React.HTMLAttributes<HTMLElement> & { ref?: React.Ref<HTMLElement> };
  const childRef = childProps.ref;
  const passthroughRef = mergeRefs<HTMLElement>(forwardedRef, childRef, (node) => {
    triggerRef.current = node;
  });

  if (disabled || !content) {
    if (!asChild) return children;
    return React.cloneElement(children as React.ReactElement<any>, {
      ...triggerPassthroughProps,
      ref: passthroughRef,
    });
  }

  const triggerProps = {
    ...triggerPassthroughProps,
    ref: passthroughRef,
    "data-underverse-tooltip-trigger": triggerSelector,
    "aria-describedby": isOpen
      ? [childProps["aria-describedby"], triggerPassthroughProps["aria-describedby"], tooltipId].filter(Boolean).join(" ")
      : childProps["aria-describedby"] ?? triggerPassthroughProps["aria-describedby"],
    onMouseEnter: chainEventHandlers<React.MouseEvent<HTMLElement>>(
      triggerPassthroughProps.onMouseEnter,
      childProps.onMouseEnter,
      (e) => {
        triggerRef.current = e.currentTarget as HTMLElement;
        handleMouseEnter();
      },
    ),
    onMouseLeave: chainEventHandlers<React.MouseEvent<HTMLElement>>(
      triggerPassthroughProps.onMouseLeave,
      childProps.onMouseLeave,
      (e) => {
        triggerRef.current = e.currentTarget as HTMLElement;
        handleMouseLeave();
      },
    ),
    onPointerDown: chainEventHandlers<React.PointerEvent<HTMLElement>>(
      triggerPassthroughProps.onPointerDown,
      childProps.onPointerDown,
      (e) => {
        triggerRef.current = e.currentTarget as HTMLElement;
        closeNow();
      },
    ),
    onClick: chainEventHandlers<React.MouseEvent<HTMLElement>>(
      triggerPassthroughProps.onClick,
      childProps.onClick,
      (e) => {
        triggerRef.current = e.currentTarget as HTMLElement;
        closeNow();
      },
    ),
    onFocus: chainEventHandlers<React.FocusEvent<HTMLElement>>(
      triggerPassthroughProps.onFocus,
      childProps.onFocus,
      (e) => {
        triggerRef.current = e.currentTarget as HTMLElement;
        handleFocus();
      },
    ),
    onBlur: chainEventHandlers<React.FocusEvent<HTMLElement>>(
      triggerPassthroughProps.onBlur,
      childProps.onBlur,
      () => {
        handleBlur();
      },
    ),
  } satisfies React.HTMLAttributes<HTMLElement> & {
    ref: React.Ref<HTMLElement>;
    "data-underverse-tooltip-trigger": string;
  };

  const trigger = asChild ? (
    React.cloneElement(children, triggerProps)
  ) : (
    <span {...triggerProps}>{children}</span>
  );

  return (
    <>
      {trigger}
      {isMounted &&
        isOpen &&
        portalContainer &&
        createPortal(
          <div
            ref={positionerRef}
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
          >
            <div
              ref={panelRef}
              id={tooltipId}
              role="tooltip"
              style={{
                opacity: 1,
                transition: "opacity 150ms",
                transformOrigin: getTransformOrigin(placement),
              }}
              className={cn(
                "px-3 py-2 text-sm font-medium shadow-lg border",
                tooltipRadiusClass,
                "max-w-xs wrap-break-word backdrop-blur-sm",
                variantStyles[variant],
                className,
              )}
            >
              {content}
            </div>
          </div>,
          portalContainer,
        )}
    </>
  );
});

Tooltip.displayName = "Tooltip";
