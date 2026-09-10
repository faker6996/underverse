import React from "react";

type TableVerticalAlign = "top" | "middle" | "bottom";

type TableVerticalAlignIconProps = React.SVGProps<SVGSVGElement>;

const linePositions: Record<TableVerticalAlign, readonly [number, number]> = {
  top: [4.5, 7],
  middle: [7, 9.5],
  bottom: [10, 12.5],
};

function TableVerticalAlignIcon({ align, ...props }: TableVerticalAlignIconProps & { align: TableVerticalAlign }) {
  const [shortLine, longLine] = linePositions[align];

  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="2" y="1.5" width="12" height="13" rx="1" opacity="0.55" />
      <path d={`M5 ${shortLine}h6M4 ${longLine}h8`} />
    </svg>
  );
}

export const TableVerticalAlignTopIcon = (props: TableVerticalAlignIconProps) => (
  <TableVerticalAlignIcon align="top" {...props} />
);

export const TableVerticalAlignMiddleIcon = (props: TableVerticalAlignIconProps) => (
  <TableVerticalAlignIcon align="middle" {...props} />
);

export const TableVerticalAlignBottomIcon = (props: TableVerticalAlignIconProps) => (
  <TableVerticalAlignIcon align="bottom" {...props} />
);
