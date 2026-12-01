"use client";

import * as React from "react";
import { cn } from "../utils/cn";
import SmartImage from "./SmartImage";
import { getSwitchBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

type StatusType = "online" | "offline" | "busy" | "away" | "none";

/** Public props for the `Avatar` component. */
interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  fallback?: string;
  size?: "sm" | "md" | "lg" | "xl";
  /** Show status indicator dot */
  showStatus?: boolean;
  /** Status type: online, offline, busy, away, none */
  status?: StatusType;
  /** Hide status dot on hover */
  hideStatusOnHover?: boolean;
  onClick?: () => void;
  /**
   * Image rendering strategy.
   * - "img": native <img> (default) — stable in dense lists, no Next.js pipeline overhead.
   * - "next-image": uses SmartImage/next/image for CDN optimization.
   */
  imageStrategy?: "img" | "next-image";
  /** Native img `loading` attribute. Default "lazy". Use "eager" for above-the-fold avatars. */
  imageLoading?: "lazy" | "eager";
  /** Native img `fetchpriority` attribute. Useful for hero/header avatars. */
  imageFetchPriority?: "high" | "low" | "auto";
  /** Border radius mode override. Keeps circular in `smooth`/`pill`, adapts crisply in `none`/`sharp`. */
  borderMode?: BorderMode;
}

const sizeClasses: Record<NonNullable<AvatarProps["size"]>, string> = {
  sm: "h-8 w-8 text-sm",
  md: "h-10 w-10 text-base",
  lg: "h-14 w-14 text-lg",
  xl: "h-20 w-20 text-xl",
};

const statusColors: Record<StatusType, string> = {
  online: "bg-success",
  offline: "bg-muted-foreground",
  busy: "bg-destructive",
  away: "bg-warning",
  none: "bg-transparent",
};

const statusDotSizes: Record<NonNullable<AvatarProps["size"]>, string> = {
  sm: "w-2 h-2 border",
  md: "w-3 h-3 border-2",
  lg: "w-4 h-4 border-2",
  xl: "w-5 h-5 border-[3px]",
};

export const Avatar = React.memo(function Avatar({
  src,
  alt = "avatar",
  fallback = "?",
  size = "md",
  showStatus = true,
  status = "online",
  hideStatusOnHover = true,
  imageStrategy = "img",
  imageLoading = "lazy",
  imageFetchPriority,
  borderMode,
  className,
  onClick,
  ...props
}: AvatarProps) {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.avatar?.borderMode ?? globalConfig.borderMode;
  const avatarRadiusClass = resolvedBorderMode ? getSwitchBorderRadiusClass(resolvedBorderMode) : "rounded-full";
  const [imageFailed, setImageFailed] = React.useState(false);
  React.useEffect(() => setImageFailed(false), [src]);
  const hasValidSrc = !!(src && src.trim().length > 0) && !imageFailed;
  const fallbackText = (fallback || "?").trim().charAt(0).toUpperCase() || "?";

  return (
    <div
      className={cn(
        "group relative inline-flex items-center justify-center overflow-visible bg-muted text-foreground select-none transition-all duration-200 ease-soft",
        avatarRadiusClass,
        onClick && "cursor-pointer hover:ring-2 hover:ring-primary/50 hover:ring-offset-2 hover:shadow-lg active:scale-95",
        sizeClasses[size],
        className,
      )}
      onClick={onClick}
      {...props}
    >
      {/* Avatar image container - needs overflow-hidden separately */}
      <div className={cn("absolute inset-0 overflow-hidden", avatarRadiusClass)}>
        {hasValidSrc && imageStrategy === "img" && (
          <img
            src={src}
            alt={alt}
            loading={imageLoading}
            decoding="async"
            draggable={false}
            fetchPriority={imageFetchPriority}
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover"
          />
        )}

        {hasValidSrc && imageStrategy === "next-image" && (
          <SmartImage
            src={src!}
            alt={alt}
            fill
            ratioClass={undefined}
            className="h-full w-full"
            roundedClass={avatarRadiusClass}
            fit="cover"
            objectPosition="center"
            quality={80}
            imageClassName="transition-none"
          />
        )}

        {/* Fallback text with better styling */}
        {!hasValidSrc && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              className={cn(
                "font-bold uppercase bg-linear-to-br from-primary to-primary/80 bg-clip-text text-transparent",
                "transition-all duration-200 animate-fade-in",
              )}
            >
              {fallbackText}
            </span>
          </div>
        )}
      </div>

      {/* Status indicator dot - positioned outside overflow-hidden to appear on top */}
      {showStatus && status !== "none" && (
        <div
          className={cn(
            "absolute bottom-0 right-0 rounded-full border-background z-10",
            statusColors[status],
            statusDotSizes[size],
            "transition-opacity duration-200",
            hideStatusOnHover ? "opacity-100 group-hover:opacity-50" : "opacity-100",
          )}
        />
      )}
    </div>
  );
});

export default Avatar;
