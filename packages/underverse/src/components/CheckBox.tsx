"use client";

import * as React from "react";
import { cn } from "../utils/cn";
import { Check } from "lucide-react";
import { formControlLabelClass } from "../constants/form-control-size";
import { getCheckboxBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

/** Public props for the `Checkbox` component. */
export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode;
  labelClassName?: string;
  containerClassName?: string;
  borderMode?: BorderMode;
}

const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, labelClassName, containerClassName, borderMode, checked, defaultChecked, onChange, ...props }, ref) => {
    const globalConfig = useUnderverseUIConfig();
    const resolvedBorderMode = borderMode ?? globalConfig.checkbox?.borderMode ?? globalConfig.borderMode;
    const radiusClass = resolvedBorderMode ? getCheckboxBorderRadiusClass(resolvedBorderMode) : "rounded-md";
    const [internalChecked, setInternalChecked] = React.useState<boolean>(defaultChecked ?? false);

    const isControlled = checked !== undefined;
    const isChecked = isControlled ? checked : internalChecked;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!isControlled) {
        setInternalChecked(e.target.checked);
      }
      onChange?.(e);
    };

    return (
      <label className={cn("inline-flex items-center gap-2 cursor-pointer select-none", containerClassName)}>
        <input type="checkbox" ref={ref} checked={isChecked} onChange={handleChange} className="hidden" {...props} />
        <div
          className={cn(
            "w-5 h-5 border flex items-center justify-center transition-all duration-200 ease-soft",
            radiusClass,
            "hover:shadow-sm active:scale-95",
            isChecked
              ? "bg-primary border-primary shadow-md text-primary-foreground"
              : "bg-background border-muted-foreground/70 hover:border-foreground/70 hover:bg-accent/10",
            className,
          )}
        >
          {isChecked && <Check className="w-4 h-4" />}
        </div>
        {label && <span className={cn("text-sm text-foreground", formControlLabelClass, labelClassName)}>{label}</span>}
      </label>
    );
  },
);

Checkbox.displayName = "Checkbox";

export { Checkbox };
