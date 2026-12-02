"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn";
import { X } from "lucide-react";
import { useGlobalI18n } from "../contexts/GlobalI18nContext";
import { getItemBorderRadiusClass, getPanelBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

/** Public props for the `Modal` component. */
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  description?: string;
  className?: string;
  contentClassName?: string;
  overlayClassName?: string;
  showCloseButton?: boolean;
  closeOnOverlayClick?: boolean;
  closeOnEsc?: boolean;
  size?: "sm" | "md" | "lg" | "xl" | "full";
  noPadding?: boolean;
  fullWidth?: boolean;
  width?: string | number;
  height?: string | number;
  borderMode?: BorderMode;
  /** Optional portal target, useful for iframe or isolated document realms. */
  portalContainer?: HTMLElement | null;
  ariaLabel?: string;
}

const bodyScrollLocks = new WeakMap<HTMLElement, { count: number; overflow: string }>();

function lockBodyScroll(body: HTMLElement) {
  const current = bodyScrollLocks.get(body);
  if (current) {
    current.count += 1;
    return;
  }
  bodyScrollLocks.set(body, { count: 1, overflow: body.style.overflow });
  body.style.overflow = "hidden";
}

function unlockBodyScroll(body: HTMLElement) {
  const current = bodyScrollLocks.get(body);
  if (!current) return;
  current.count -= 1;
  if (current.count > 0) return;
  body.style.overflow = current.overflow;
  bodyScrollLocks.delete(body);
}

const sizeStyles = {
  sm: "max-w-md",
  md: "max-w-2xl",
  lg: "max-w-4xl",
  xl: "max-w-6xl",
  full: "max-w-full",
};

const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  title,
  description,
  className,
  contentClassName,
  overlayClassName,
  showCloseButton = true,
  closeOnOverlayClick = true,
  closeOnEsc = true,
  size = "md",
  noPadding = false,
  fullWidth = false,
  width,
  height,
  borderMode,
  portalContainer,
  ariaLabel,
}) => {
  const gi18n = useGlobalI18n();
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.modal?.borderMode ?? globalConfig.borderMode;
  const closeBtnRadiusClass = resolvedBorderMode ? getItemBorderRadiusClass(resolvedBorderMode) : "rounded-lg";
  const [isMounted, setIsMounted] = React.useState(false);
  const [isVisible, setIsVisible] = React.useState(false);
  const [isAnimating, setIsAnimating] = React.useState(true);
  // Track if mousedown started outside modal content
  const mouseDownTarget = React.useRef<EventTarget | null>(null);
  const modalContentRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const descriptionId = React.useId();
  const resolvedPortalContainer = portalContainer ?? (typeof document !== "undefined" ? document.body : null);
  const portalDocument = resolvedPortalContainer?.ownerDocument ?? null;
  const portalWindow = portalDocument?.defaultView ?? null;

  React.useEffect(() => {
    setIsMounted(true);
    return () => setIsMounted(false);
  }, []);

  // Ref to prevent double animation trigger in React StrictMode
  const animationRef = React.useRef(false);

  // Animation handling
  React.useEffect(() => {
    if (isOpen) {
      if (animationRef.current) return; // Prevent double animation in StrictMode
      animationRef.current = true;
      setIsVisible(true);
      setIsAnimating(true);
      // Start animation on next frame
      portalWindow?.requestAnimationFrame(() => {
        setIsAnimating(false);
      });
    } else {
      animationRef.current = false;
      if (isVisible) {
        setIsAnimating(true);
        // Hide after animation completes
        const hideTimer = setTimeout(() => {
          setIsVisible(false);
        }, 200);
        return () => clearTimeout(hideTimer);
      }
    }
  }, [isOpen, isVisible, portalWindow]);

  // Handle escape key
  React.useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && closeOnEsc) {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const modal = modalContentRef.current;
      if (!modal) return;
      const focusable = Array.from(modal.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => !element.hasAttribute("hidden"));
      if (focusable.length === 0) {
        event.preventDefault();
        modal.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && portalDocument?.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && portalDocument?.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    portalDocument?.addEventListener("keydown", handleKeyDown);
    return () => portalDocument?.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeOnEsc, onClose, portalDocument]);

  React.useEffect(() => {
    if (!isOpen || !portalDocument) return;
    const previousFocus = portalDocument.activeElement as HTMLElement | null;
    const frameId = portalWindow?.requestAnimationFrame(() => modalContentRef.current?.focus());
    return () => {
      if (frameId !== undefined) portalWindow?.cancelAnimationFrame(frameId);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isOpen, portalDocument, portalWindow]);

  // Prevent body scroll when modal is open
  React.useEffect(() => {
    const body = portalDocument?.body;
    if (!isOpen || !body) return;
    lockBodyScroll(body);
    return () => unlockBodyScroll(body);
  }, [isOpen, portalDocument]);

  // Check if an element is inside a portal (datepicker, popover, dropdown, etc.)
  const isInsidePortal = (element: Node | null): boolean => {
    if (!element) return false;
    let current = element as HTMLElement | null;
    while (current) {
      // Check for common portal indicators (data attributes, z-index patterns)
      if (
        current.hasAttribute?.("data-datepicker") ||
        current.hasAttribute?.("data-popover") ||
        current.hasAttribute?.("data-dropdown") ||
        current.hasAttribute?.("data-dropdown-menu") ||
        current.hasAttribute?.("data-radix-popper-content-wrapper") ||
        current.hasAttribute?.("data-radix-portal") ||
        current.hasAttribute?.("data-tippy-root") ||
        current.getAttribute?.("role") === "listbox" ||
        current.getAttribute?.("role") === "dialog" ||
        current.classList?.contains("datepicker-portal") ||
        current.classList?.contains("popover-portal") ||
        current.classList?.contains("tippy-box") ||
        current.classList?.contains("tippy-content")
      ) {
        return true;
      }
      current = current.parentElement;
    }
    return false;
  };

  const handleOverlayMouseDown = (event: React.MouseEvent) => {
    // Store the mousedown target
    mouseDownTarget.current = event.target;
  };

  const handleOverlayMouseUp = (event: React.MouseEvent) => {
    // Check if both mousedown and mouseup occurred outside modal content
    const modalContent = modalContentRef.current;
    const mouseDownTarget_ = mouseDownTarget.current as Node;
    const mouseUpTarget = event.target as Node;

    // Don't close if clicking inside a portal element (datepicker, popover, etc.)
    if (isInsidePortal(mouseDownTarget_) || isInsidePortal(mouseUpTarget)) {
      mouseDownTarget.current = null;
      return;
    }

    const mouseDownOutside = modalContent && !modalContent.contains(mouseDownTarget_);
    const mouseUpOutside = modalContent && !modalContent.contains(mouseUpTarget);

    if (closeOnOverlayClick && mouseDownOutside && mouseUpOutside) {
      onClose();
    }
    mouseDownTarget.current = null;
  };

  if (!isMounted || (!isOpen && !isVisible)) {
    return null;
  }

  const maxWidthClass = width ? "max-w-none" : fullWidth ? "max-w-full" : sizeStyles[size];

  const modalContent = (
    <div
      className={cn("fixed inset-0 z-9999 flex items-center justify-center p-4 md:p-6", overlayClassName)}
      style={{ overscrollBehavior: "contain" }}
      onMouseDown={handleOverlayMouseDown}
      onMouseUp={handleOverlayMouseUp}
    >
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-background/75 backdrop-blur-[2px] transition-opacity duration-200 ease-out"
        style={{
          opacity: isOpen && !isAnimating ? 1 : 0,
        }}
      />

      {/* Modal */}
      <div
        ref={modalContentRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        aria-label={title ? undefined : ariaLabel ?? "Dialog"}
        tabIndex={-1}
        className={cn(
          "relative w-full border border-border/40 bg-card text-card-foreground shadow-xl",
          resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-2xl md:rounded-3xl",
          "transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none",
          maxWidthClass,
          fullWidth && "mx-0",
          className,
        )}
        style={{
          opacity: isOpen && !isAnimating ? 1 : 0,
          transform: isOpen && !isAnimating ? "scale(1)" : "scale(0.9)",
          width,
          height,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        {(title || description || showCloseButton) && (
          <div className="flex items-start justify-between p-6 pb-0">
            <div className="space-y-1.5">
              {title && <h2 id={titleId} className="text-lg font-semibold leading-none tracking-tight text-balance">{title}</h2>}
              {description && <p id={descriptionId} className="text-sm text-muted-foreground">{description}</p>}
            </div>
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                aria-label={gi18n.closeModal ?? "Close modal"}
                className={cn(
                  "opacity-70 ring-offset-background transition-opacity",
                  closeBtnRadiusClass,
                  "hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  "disabled:pointer-events-none ",
                )}
              >
                <X className="h-4 w-4 cursor-pointer" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Content */}
        <div className={cn("p-6", noPadding && "p-0", contentClassName)}>{children}</div>
      </div>
    </div>
  );

  return resolvedPortalContainer ? createPortal(modalContent, resolvedPortalContainer) : null;
};

export default Modal;
