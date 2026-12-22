"use client";

import Switch from "@/components/ui/Switch";
import { Leaf } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { setFallingIconsEnabled, useFallingIconsEnabled } from "@/lib/utils/fallingIconsPreference";

export default function FallingIconsToggle() {
  const enabled = useFallingIconsEnabled();

  return (
    <div className="flex items-center gap-2" title={enabled ? "Disable falling icons" : "Enable falling icons"}>
      <Leaf className={cn("w-4 h-4", enabled ? "text-warning" : "text-muted-foreground")} />
      <Switch checked={enabled} onCheckedChange={setFallingIconsEnabled} />
    </div>
  );
}
