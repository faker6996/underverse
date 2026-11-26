"use client";

import React from "react";
import { cn } from "../utils/cn";
import { getBorderRadiusClass, getItemBorderRadiusClass, getPanelBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

/** Public props for the `Skeleton` component. */
interface SkeletonProps {
  className?: string;
  width?: string | number;
  height?: string | number;
  variant?: "rectangular" | "circular" | "rounded" | "text";
  animation?: "pulse" | "wave" | "none";
  lines?: number;
  borderMode?: BorderMode;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className,
  width,
  height,
  variant = "rectangular",
  animation = "pulse",
  lines = 1,
  borderMode,
}) => {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.skeleton?.borderMode ?? globalConfig.borderMode;
  const panelRadiusClass = resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-2xl md:rounded-3xl";
  const textRadiusClass = resolvedBorderMode ? getItemBorderRadiusClass(resolvedBorderMode) : "rounded-xl";

  const variantClasses = {
    rectangular: panelRadiusClass,
    circular: "rounded-full",
    rounded: panelRadiusClass,
    text: textRadiusClass,
  };

  const animationClasses = {
    pulse: "animate-pulse",
    wave: "animate-shimmer bg-linear-to-r from-muted via-muted/50 to-muted bg-size-[200%_100%]",
    none: "",
  };

  if (variant === "text" && lines > 1) {
    return (
      <div className={cn("space-y-2", className)}>
        {Array.from({ length: lines }).map((_, index) => (
          <div
            key={index}
            className={cn(
              "h-4 bg-muted",
              variantClasses[variant],
              animationClasses[animation],
              index === lines - 1 && "w-3/4", // Last line is shorter
            )}
            style={{
              width: index === lines - 1 ? undefined : width,
              height: height,
            }}
          />
        ))}
      </div>
    );
  }

  return <div className={cn("bg-muted", variantClasses[variant], animationClasses[animation], className)} style={{ width, height }} />;
};

// Pre-built skeleton components for common use cases
export const SkeletonAvatar: React.FC<{ size?: "sm" | "md" | "lg"; className?: string }> = ({ size = "md", className }) => {
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-10 h-10",
    lg: "w-12 h-12",
  };

  return <Skeleton variant="circular" className={cn(sizeClasses[size], className)} />;
};

export const SkeletonButton: React.FC<{ size?: "sm" | "md" | "lg"; className?: string; borderMode?: BorderMode }> = ({
  size = "md",
  className,
  borderMode,
}) => {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.button?.borderMode ?? globalConfig.skeleton?.borderMode ?? globalConfig.borderMode;
  const sizeClasses = {
    sm: "h-8 w-20",
    md: "h-10 w-24",
    lg: "h-12 w-28",
  };

  return (
    <Skeleton
      variant="rounded"
      borderMode={resolvedBorderMode}
      className={cn(sizeClasses[size], resolvedBorderMode && getBorderRadiusClass(resolvedBorderMode), className)}
    />
  );
};

export const SkeletonText: React.FC<{
  lines?: number;
  className?: string;
  width?: string;
  borderMode?: BorderMode;
}> = ({ lines = 3, className, width = "100%", borderMode }) => {
  return <Skeleton variant="text" lines={lines} width={width} borderMode={borderMode} className={className} />;
};

// Complex skeleton layouts
export const SkeletonCard: React.FC<{
  showAvatar?: boolean;
  showImage?: boolean;
  textLines?: number;
  className?: string;
  children?: React.ReactNode;
  borderMode?: BorderMode;
}> = ({ showAvatar = true, showImage = false, textLines = 3, className, children, borderMode }) => {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.card?.borderMode ?? globalConfig.skeleton?.borderMode ?? globalConfig.borderMode;
  const panelRadiusClass = resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-2xl md:rounded-3xl";

  if (children) {
    return <div className={cn("p-4 space-y-4 bg-card outline-none focus:outline-none", panelRadiusClass, className)}>{children}</div>;
  }

  return (
    <div className={cn("p-4 space-y-4 bg-card outline-none focus:outline-none", panelRadiusClass, className)}>
      {/* Header with avatar */}
      {showAvatar && (
        <div className="flex items-center space-x-3">
          <SkeletonAvatar />
          <div className="space-y-2">
            <Skeleton borderMode={resolvedBorderMode} className="h-4 w-24" />
            <Skeleton borderMode={resolvedBorderMode} className="h-3 w-16" />
          </div>
        </div>
      )}

      {/* Image */}
      {showImage && <Skeleton borderMode={resolvedBorderMode} className={cn("h-48 w-full", panelRadiusClass)} />}

      {/* Text content */}
      <SkeletonText lines={textLines} borderMode={resolvedBorderMode} />

      {/* Actions */}
      <div className="flex space-x-2">
        <SkeletonButton size="sm" borderMode={resolvedBorderMode} />
        <SkeletonButton size="sm" borderMode={resolvedBorderMode} />
      </div>
    </div>
  );
};

export const SkeletonPost: React.FC<{ className?: string; borderMode?: BorderMode }> = ({ className, borderMode }) => {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.card?.borderMode ?? globalConfig.skeleton?.borderMode ?? globalConfig.borderMode;
  const panelRadiusClass = resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-2xl md:rounded-3xl";

  return (
    <div className={cn("p-6 space-y-4 bg-card outline-none focus:outline-none", panelRadiusClass, className)}>
      {/* Post header */}
      <div className="flex items-center space-x-3">
        <SkeletonAvatar size="lg" />
        <div className="space-y-2">
          <Skeleton borderMode={resolvedBorderMode} className="h-4 w-32" />
          <Skeleton borderMode={resolvedBorderMode} className="h-3 w-20" />
        </div>
      </div>

      {/* Post content */}
      <SkeletonText lines={2} borderMode={resolvedBorderMode} />

      {/* Post image */}
      <Skeleton borderMode={resolvedBorderMode} className={cn("h-64 w-full", resolvedBorderMode ? panelRadiusClass : "rounded-2xl")} />

      {/* Post stats */}
      <div className="flex items-center space-x-4">
        <Skeleton borderMode={resolvedBorderMode} className="h-3 w-16" />
        <Skeleton borderMode={resolvedBorderMode} className="h-3 w-20" />
        <Skeleton borderMode={resolvedBorderMode} className="h-3 w-12" />
      </div>

      {/* Post actions */}
      <div className="flex items-center justify-between pt-2">
        <div className="flex space-x-4">
          <Skeleton borderMode={resolvedBorderMode} className="h-8 w-16" />
          <Skeleton borderMode={resolvedBorderMode} className="h-8 w-20" />
          <Skeleton borderMode={resolvedBorderMode} className="h-8 w-16" />
        </div>
      </div>
    </div>
  );
};

export const SkeletonMessage: React.FC<{
  own?: boolean;
  showAvatar?: boolean;
  className?: string;
  borderMode?: BorderMode;
}> = ({ own = false, showAvatar = true, className, borderMode }) => {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.skeleton?.borderMode ?? globalConfig.borderMode;
  const bubbleRadiusClass = resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-3xl";

  return (
    <div className={cn("flex items-end space-x-2", own && "flex-row-reverse space-x-reverse", className)}>
      {showAvatar && !own && <SkeletonAvatar size="sm" />}
      <div className={cn("max-w-xs space-y-1", own ? "items-end" : "items-start")}>
        <Skeleton borderMode={resolvedBorderMode} className={cn("h-10", bubbleRadiusClass, own ? "w-32 bg-primary/20" : "w-40 bg-muted")} />
        <Skeleton borderMode={resolvedBorderMode} className="h-3 w-12" />
      </div>
    </div>
  );
};

export const SkeletonList: React.FC<{
  items?: number;
  itemHeight?: number;
  showAvatar?: boolean;
  className?: string;
  borderMode?: BorderMode;
}> = ({ items = 5, itemHeight = 60, showAvatar = true, className, borderMode }) => {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.skeleton?.borderMode ?? globalConfig.borderMode;
  const panelRadiusClass = resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-2xl md:rounded-3xl";

  return (
    <div className={cn("space-y-3", className)}>
      {Array.from({ length: items }).map((_, index) => (
        <div key={index} className={cn("flex items-center space-x-3 p-3", panelRadiusClass)}>
          {showAvatar && <SkeletonAvatar />}
          <div className="flex-1 space-y-2">
            <Skeleton borderMode={resolvedBorderMode} className="h-4 w-3/4" />
            <Skeleton borderMode={resolvedBorderMode} className="h-3 w-1/2" />
          </div>
          <Skeleton borderMode={resolvedBorderMode} className="h-6 w-16" />
        </div>
      ))}
    </div>
  );
};

export const SkeletonTable: React.FC<{
  rows?: number;
  columns?: number;
  className?: string;
  borderMode?: BorderMode;
}> = ({ rows = 5, columns = 4, className, borderMode }) => {
  return (
    <div className={cn("space-y-3", className)}>
      {/* Header */}
      <div className="flex space-x-4 p-3">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} borderMode={borderMode} className="h-4 flex-1" />
        ))}
      </div>

      {/* Rows */}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex space-x-4 p-3">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <Skeleton key={colIndex} borderMode={borderMode} className="h-4 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
};

export default Skeleton;
