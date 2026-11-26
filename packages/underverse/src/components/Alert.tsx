import { cn } from "../utils/cn";
import { ReactNode, useState } from "react";
import { Info, AlertTriangle, CheckCircle, XCircle, X } from "lucide-react";
import { useSmartTranslations } from "../hooks/useSmartTranslations";
import { getDirectionalBorderRadiusClass, getItemBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

type AlertVariant = "default" | "info" | "success" | "warning" | "error";

const variantConfig: Record<
  AlertVariant,
  {
    icon: typeof Info;
    containerClassName: string;
    iconClassName: string;
    iconBgClassName: string;
    accentBarClassName: string;
  }
> = {
  default: {
    icon: Info,
    containerClassName: "bg-muted/50 border-border/50",
    iconClassName: "text-muted-foreground",
    iconBgClassName: "bg-muted",
    accentBarClassName: "bg-muted-foreground",
  },
  info: {
    icon: Info,
    containerClassName: "bg-info/5 border-info/30",
    iconClassName: "text-info",
    iconBgClassName: "bg-info/15",
    accentBarClassName: "bg-info",
  },
  success: {
    icon: CheckCircle,
    containerClassName: "bg-success/5 border-success/30",
    iconClassName: "text-success",
    iconBgClassName: "bg-success/15",
    accentBarClassName: "bg-success",
  },
  warning: {
    icon: AlertTriangle,
    containerClassName: "bg-warning/5 border-warning/30",
    iconClassName: "text-warning",
    iconBgClassName: "bg-warning/15",
    accentBarClassName: "bg-warning",
  },
  error: {
    icon: XCircle,
    containerClassName: "bg-destructive/5 border-destructive/30",
    iconClassName: "text-destructive",
    iconBgClassName: "bg-destructive/15",
    accentBarClassName: "bg-destructive",
  },
};

/** Public props for the `Alert` component. */
interface AlertProps {
  title?: string;
  description?: ReactNode;
  variant?: AlertVariant;
  className?: string;
  icon?: ReactNode;
  dismissible?: boolean;
  onClose?: () => void;
  actions?: ReactNode;
  closeAriaLabel?: string;
  overflowHidden?: boolean;
  borderMode?: BorderMode;
}

const Alert = ({
  title,
  description,
  variant = "default",
  className,
  icon,
  dismissible = false,
  onClose,
  actions,
  closeAriaLabel,
  overflowHidden = true,
  borderMode,
}: AlertProps) => {
  const [open, setOpen] = useState(true);
  const t = useSmartTranslations("Common");
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.alert?.borderMode ?? globalConfig.borderMode;
  const containerRadiusClass = resolvedBorderMode ? getDirectionalBorderRadiusClass("r", resolvedBorderMode, { panel: true }) : "rounded-r-xl";
  const closeBtnRadiusClass = resolvedBorderMode ? getItemBorderRadiusClass(resolvedBorderMode) : "rounded-lg";

  if (!open) return null;

  const handleClose = () => {
    setOpen(false);
    onClose?.();
  };

  const config = variantConfig[variant];
  const Icon = config.icon;

  return (
    <div
      className={cn(
        "relative w-full border border-l-0",
        containerRadiusClass,
        "flex items-start gap-3 p-4 pl-5",
        "backdrop-blur-md",
        overflowHidden && "overflow-hidden",
        config.containerClassName,
        className,
      )}
      role="alert"
      aria-live={variant === "error" ? "assertive" : "polite"}
    >
      {/* Accent bar - straight edge, not affected by rounded corners */}
      <div className={cn("absolute left-0 top-0 bottom-0 w-1", config.accentBarClassName)} />

      <div className={cn("flex items-center justify-center w-8 h-8 rounded-full shrink-0", config.iconBgClassName)}>
        {icon ?? <Icon className={cn("h-4 w-4", config.iconClassName)} />}
      </div>

      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold text-sm leading-none mb-1 text-foreground">{title}</p>}
        {description &&
          (typeof description === "string" ? (
            <p className="text-sm text-muted-foreground leading-relaxed wrap-break-word">{description}</p>
          ) : (
            <div className="text-sm text-muted-foreground leading-relaxed wrap-break-word">{description}</div>
          ))}
        {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
      </div>

      {dismissible && (
        <button
          onClick={handleClose}
          className={cn("p-1 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", closeBtnRadiusClass)}
          aria-label={closeAriaLabel || t("closeAlert")}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

export default Alert;
