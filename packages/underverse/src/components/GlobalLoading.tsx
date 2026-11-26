"use client";

import React, { useEffect, useState } from "react";
import { cn } from "../utils/cn";
import { Activity } from "lucide-react";
import { loading, type LoadingState } from "../utils/loading";
import { useSmartTranslations } from "../hooks/useSmartTranslations";
import { useGlobalI18n } from "../contexts/GlobalI18nContext";
import { getPanelBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

/** Public props for the `GlobalLoading` component. */
interface GlobalLoadingProps {
  className?: string;
  backdrop?: boolean;
  position?: "fixed" | "absolute";
  size?: "sm" | "md" | "lg";
  borderMode?: BorderMode;
}

/**
 * Component GlobalLoading - tự động lắng nghe singleton loading state
 * Chỉ cần gắn 1 lần ở root của app
 */
export const GlobalLoading: React.FC<GlobalLoadingProps> = ({ className, backdrop = true, position = "fixed", size = "lg", borderMode }) => {
  const gi18n = useGlobalI18n();
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.borderMode;
  const panelRadiusClass = resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-lg";
  const [state, setState] = useState<LoadingState>(() => loading.getState());

  useEffect(() => {
    // Subscribe to loading state changes
    const unsubscribe = loading.subscribe(setState);
    return unsubscribe;
  }, []);

  if (!state.isVisible) return null;

  return (
    <div
      className={cn(
        "inset-0 z-100000 flex items-center justify-center",
        position === "fixed" ? "fixed" : "absolute",
        backdrop && "bg-background/90 backdrop-blur-sm",
        className
      )}
      role="dialog"
      aria-modal
      aria-label={gi18n.loading ?? "Loading"}
    >
      <div
        className={cn("flex items-center justify-center space-x-3 backdrop-blur-sm px-6 py-4 shadow-lg", panelRadiusClass)}
        role="status"
        aria-live="assertive"
        aria-busy
      >
        <Activity className="w-6 h-6 animate-spin text-primary-background" aria-hidden />
        {state.text && <span className="text-base font-medium text-foreground">{state.text}</span>}
      </div>
    </div>
  );
};

/** Public props for the `PageLoading` component. */
interface PageLoadingProps {
  message?: string;
  className?: string;
}

export const PageLoading: React.FC<PageLoadingProps> = ({ message, className }) => {
  const t = useSmartTranslations("Loading");
  const defaultMessage = message || t("loadingPage");
  return (
    <div className={cn("min-h-screen flex items-center justify-center bg-background", className)}>
      <div className="text-center space-y-4">
        <Activity className="w-8 h-8 animate-spin text-primary mx-auto" />
        <div>
          <p className="text-lg font-medium text-foreground">{defaultMessage}</p>
          <p className="text-sm text-muted-foreground mt-2">{t("pleaseWait")}</p>
        </div>
      </div>
    </div>
  );
};

// Inline loading component cho buttons hoặc containers nhỏ
/** Public props for the `InlineLoading` component. */
interface InlineLoadingProps {
  isLoading: boolean;
  text?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export const InlineLoading: React.FC<InlineLoadingProps> = ({ isLoading, text, className, size = "md" }) => {
  if (!isLoading) return null;

  const sizeClasses = {
    sm: "w-4 h-4",
    md: "w-6 h-6",
    lg: "w-8 h-8",
  };

  return (
    <div className={cn("flex items-center justify-center space-x-2", className)}>
      <Activity className={cn("animate-spin text-primary", sizeClasses[size])} />
      {text && <span className="text-sm text-muted-foreground animate-pulse">{text}</span>}
    </div>
  );
};

// Button loading wrapper
/** Public props for the `ButtonLoading` component. */
interface ButtonLoadingProps {
  isLoading: boolean;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  loadingText?: string;
}

export const ButtonLoading: React.FC<ButtonLoadingProps> = ({ isLoading, children, className, disabled, loadingText }) => {
  // Avoid nested <button> by wrapping with a div and cloning child to disable it when loading
  const child = React.isValidElement(children)
    ? React.cloneElement(children as any, {
        disabled: ((children as any).props?.disabled ?? false) || disabled || isLoading,
        "aria-busy": isLoading || undefined,
      })
    : children;

  return (
    <div className={cn("relative inline-block", isLoading && "cursor-not-allowed", className)}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Activity className="w-4 h-4 animate-spin text-primary-foreground" />
          {loadingText && <span className="ml-2 text-sm">{loadingText}</span>}
        </div>
      )}

      <div className={cn(isLoading && "opacity-50 pointer-events-none")}>{child}</div>
    </div>
  );
};
