"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { cn } from "../utils/cn";
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from "lucide-react";
import { useGlobalI18n } from "../contexts/GlobalI18nContext";
import { getItemBorderRadiusClass, getPanelBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

export type ToastType = "success" | "error" | "warning" | "info";
export type ToastPosition = "top-right" | "top-left" | "bottom-right" | "bottom-left" | "top-center" | "bottom-center";

export interface ToastOptions {
  type: ToastType;
  title?: string;
  message: string;
  /** Duration in milliseconds before auto-dismissal. 0 = persistent. */
  duration?: number;
  /** Time in milliseconds before auto-dismissal (alias for duration). 0 = persistent. */
  time?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
  dismissible?: boolean;
  overflowHidden?: boolean;
  showProgress?: boolean;
  borderMode?: BorderMode;
}

export interface Toast extends ToastOptions {
  id: string;
}

export interface ToastContextType {
  addToast: (toast: ToastOptions) => void;
  removeToast: (id: string) => void;
  toasts: Toast[];
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
};

/** Public props for the `ToastProvider` component. */
export interface ToastProviderProps {
  children: React.ReactNode;
  position?: ToastPosition;
  maxToasts?: number;
  viewportClassName?: string;
  showProgress?: boolean;
  /** Default duration in milliseconds for toasts before auto-dismissing. Defaults to 5000. */
  duration?: number;
  /** Alias for duration in milliseconds. Defaults to 5000. */
  time?: number;
}

export const ToastProvider: React.FC<ToastProviderProps> = ({
  children,
  position = "top-right",
  maxToasts = 5,
  viewportClassName,
  showProgress = true,
  duration,
  time,
}) => {
  const defaultDuration = time ?? duration ?? 5000;
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: ToastOptions) => {
      const id = `toast-${++idRef.current}`;
      const newToast: Toast = { ...toast, id };

      setToasts((prev) => {
        const updated = [newToast, ...prev];
        return updated.slice(0, maxToasts);
      });

      // Auto-dismiss handled by ToastComponent so pause-on-hover works consistently.
    },
    [maxToasts],
  );

  const positionClasses = {
    "top-right": "top-4 right-4",
    "top-left": "top-4 left-4",
    "bottom-right": "bottom-4 right-4",
    "bottom-left": "bottom-4 left-4",
    "top-center": "top-4 left-1/2 transform -translate-x-1/2",
    "bottom-center": "bottom-4 left-1/2 transform -translate-x-1/2",
  };

  return (
    <ToastContext.Provider value={{ addToast, removeToast, toasts }}>
      {children}
      <div
        className={cn("fixed z-99999 flex flex-col gap-2 pointer-events-none", positionClasses[position], viewportClassName)}
        aria-live="polite"
        aria-atomic
      >
        {toasts.map((toast) => (
          <ToastComponent
            key={toast.id}
            toast={toast}
            onRemove={removeToast}
            defaultShowProgress={showProgress}
            defaultDuration={defaultDuration}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

/** Public props for the `ToastComponent` / `Toast` component. */
export interface ToastProps extends ToastOptions {
  id?: string;
  onRemove?: (id: string) => void;
  onClose?: () => void;
  defaultShowProgress?: boolean;
  defaultDuration?: number;
  className?: string;
}

interface ToastComponentProps {
  toast: Toast;
  onRemove: (id: string) => void;
  onClose?: () => void;
  defaultShowProgress?: boolean;
  defaultDuration?: number;
  className?: string;
}

const ToastComponent: React.FC<ToastComponentProps> = ({
  toast,
  onRemove,
  onClose,
  defaultShowProgress = true,
  defaultDuration = 5000,
  className,
}) => {
  const gi18n = useGlobalI18n();
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = toast.borderMode ?? globalConfig.toast?.borderMode ?? globalConfig.borderMode;
  const panelRadiusClass = resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-xl";
  const closeBtnRadiusClass = resolvedBorderMode ? getItemBorderRadiusClass(resolvedBorderMode) : "rounded-lg";
  const [isVisible, setIsVisible] = useState(true);
  const [progress, setProgress] = useState(100);
  const [paused, setPaused] = useState(false);

  const isPersistent = toast.time === 0 || toast.duration === 0;
  const configuredTime = toast.time ?? toast.duration ?? defaultDuration;
  const total = isPersistent ? 0 : (configuredTime > 0 ? configuredTime : 5000);

  const endTsRef = useRef<number>(0);
  const remainingRef = useRef<number>(total);
  const pausedRef = useRef(false);

  const handleRemove = useCallback(() => {
    setIsVisible(false);
    setTimeout(() => {
      onRemove(toast.id);
      onClose?.();
    }, 150);
  }, [onRemove, onClose, toast.id]);

  useEffect(() => {
    if (isPersistent || total <= 0) return;
    remainingRef.current = total;
    endTsRef.current = Date.now() + total;
    const intervalId = window.setInterval(() => {
      if (!pausedRef.current) {
        const remain = Math.max(endTsRef.current - Date.now(), 0);
        remainingRef.current = remain;
        setProgress((remain / total) * 100);
        if (remain === 0) {
          handleRemove();
        }
      }
    }, 50);
    return () => window.clearInterval(intervalId);
  }, [handleRemove, isPersistent, total]);

  const typeConfig = {
    success: {
      icon: CheckCircle,
      containerClassName: "bg-success/5 border-success/30",
      iconClassName: "text-success",
      iconBgClassName: "bg-success/15",
    },
    error: {
      icon: AlertCircle,
      containerClassName: "bg-destructive/5 border-destructive/30",
      iconClassName: "text-destructive",
      iconBgClassName: "bg-destructive/15",
    },
    warning: {
      icon: AlertTriangle,
      containerClassName: "bg-warning/5 border-warning/30",
      iconClassName: "text-warning",
      iconBgClassName: "bg-warning/15",
    },
    info: {
      icon: Info,
      containerClassName: "bg-info/5 border-info/30",
      iconClassName: "text-info",
      iconBgClassName: "bg-info/15",
    },
  };

  const config = typeConfig[toast.type];
  const Icon = config.icon;

  const shouldShowProgress = (toast.showProgress ?? defaultShowProgress) && !isPersistent && total > 0;

  return (
    <div
      className={cn(
        "relative w-80 border backdrop-blur-md transition-all duration-300 pointer-events-auto",
        panelRadiusClass,
        "bg-card shadow-xl",
        "animate-in slide-in-from-right-full",
        toast.overflowHidden !== false && "overflow-hidden",
        config.containerClassName,
        isVisible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-full",
        className,
      )}
      role="status"
      data-variant={toast.type}
      data-duration={total}
      aria-live={toast.type === "error" ? "assertive" : "polite"}
      onMouseEnter={() => {
        if (isPersistent || total <= 0) return;
        pausedRef.current = true;
        remainingRef.current = Math.max(endTsRef.current - Date.now(), 0);
        setPaused(true);
      }}
      onMouseLeave={() => {
        if (isPersistent || total <= 0) return;
        pausedRef.current = false;
        endTsRef.current = Date.now() + remainingRef.current;
        setPaused(false);
      }}
    >
      <div className="flex items-start gap-3 p-4">
        <div className={cn("flex items-center justify-center w-8 h-8 rounded-full shrink-0", config.iconBgClassName)}>
          <Icon className={cn("h-4 w-4", config.iconClassName)} />
        </div>

        <div className="flex-1 space-y-1">
          {toast.title && <h4 className="font-medium text-sm leading-none">{toast.title}</h4>}
          <p className="text-sm text-muted-foreground leading-relaxed">{toast.message}</p>
          {toast.action && (
            <button
              onClick={() => {
                toast.action!.onClick();
                handleRemove();
              }}
              className="text-sm font-medium hover:underline focus:outline-none"
            >
              {toast.action.label}
            </button>
          )}
        </div>

        {(toast.dismissible ?? true) && (
          <button
            onClick={handleRemove}
            className={cn(
              "p-1 hover:bg-accent hover:text-accent-foreground",
              closeBtnRadiusClass,
              "transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
            )}
            aria-label={gi18n.closeToast ?? "Close toast"}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {/* Progress bar */}
      {shouldShowProgress && (
        <div className="absolute left-0 right-0 bottom-0 h-1 bg-transparent" data-testid="toast-progress-bar">
          <div
            className={cn(
              "h-full bg-current/30",
              toast.type === "success" && "bg-success",
              toast.type === "error" && "bg-destructive",
              toast.type === "warning" && "bg-warning",
              toast.type === "info" && "bg-info",
            )}
            style={{ width: `${progress}%`, transition: paused ? "none" : "width 100ms linear" }}
          />
        </div>
      )}
    </div>
  );
};

/**
 * Standalone Toast component for rendering an individual toast notification.
 */
export const Toast: React.FC<ToastProps> = ({
  id = "toast-standalone",
  onRemove,
  onClose,
  defaultShowProgress = true,
  defaultDuration,
  className,
  ...options
}) => {
  const toast: Toast = { id, ...options };
  return (
    <ToastComponent
      toast={toast}
      onRemove={onRemove ?? (() => {})}
      onClose={onClose}
      defaultShowProgress={defaultShowProgress}
      defaultDuration={defaultDuration}
      className={className}
    />
  );
};

export default ToastProvider;
