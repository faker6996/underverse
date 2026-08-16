"use client";

import React from 'react';
import { ThemeToggleHeadless } from '@underverse-ui/underverse';
import CodeBlock from "../_components/CodeBlock";
import { Tabs } from "@/components/ui/Tab";
import { useTranslations } from "next-intl";
import { PropsDocsTable, type PropsRow } from "./PropsDocsTabPattern";

export default function ThemeToggleHeadlessExample() {
  const t = useTranslations("DocsUnderverse");
  const [theme, setTheme] = React.useState<'light'|'dark'|'system'>('system');

  const code =
    `import { useState } from 'react'\n` +
    `import { ThemeToggleHeadless } from '@underverse-ui/underverse'\n\n` +
    `const [theme, setTheme] = useState<'light'|'dark'|'system'>('system')\n\n` +
    `<div className="flex items-center gap-3">\n` +
    `  <ThemeToggleHeadless theme={theme} onChange={setTheme} />\n` +
    `  <span className="text-sm text-muted-foreground">Current: <strong className="text-foreground">{theme}</strong></span>\n` +
    `</div>`;

  const demo = (
    <div className="flex items-center gap-3">
      <ThemeToggleHeadless theme={theme} onChange={setTheme} />
      <span className="text-sm text-muted-foreground">Current: <strong className="text-foreground">{theme}</strong></span>
    </div>
  );
  const rows: PropsRow[] = [
    { property: "theme", description: "Currently selected theme mode.", type: '"light" | "dark" | "system"', default: "—" },
    { property: "onChange", description: "Called when a theme mode is selected.", type: "(theme: ThemeMode) => void", default: "—" },
    { property: "labels", description: "Accessible and visible labels for the theme menu.", type: "{ heading?: string; light?: string; dark?: string; system?: string }", default: "undefined" },
    { property: "className", description: "Additional classes for the root container.", type: "string", default: "undefined" },
  ];
  const order = ["theme", "onChange", "labels", "className"];
  const docs = <PropsDocsTable rows={rows} order={order} markdownFile="ThemeToggleHeadless.md" />;

  return (
    <Tabs id="theme-toggle-headless-tabs"
      tabs={[
        { value: "preview", label: t("tabs.preview"), content: <div className="p-1">{demo}</div> },
        { value: "code", label: t("tabs.code"), content: <CodeBlock code={code} /> },
        { value: "docs", label: t("tabs.document"), content: <div className="p-1">{docs}</div> },
      ]}
      variant="underline"
      size="sm"
    />
  );
}
