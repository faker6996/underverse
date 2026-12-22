"use client";

import FallingIcons from "@/components/ui/FallingIcons";
import { Leaf } from "lucide-react";
import { useFallingIconsEnabled } from "@/lib/utils/fallingIconsPreference";

export default function GlobalFallingIcons() {
  const enabled = useFallingIconsEnabled();

  if (!enabled) return null;
  return (
    <FallingIcons fullScreen icon={Leaf} count={48} speedRange={[6, 14]} sizeRange={[14, 28]} horizontalDrift={28} colorClassName="text-warning" zIndex={1200} />
  );
}
