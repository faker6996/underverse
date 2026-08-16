"use client";

import React from "react";
import { ThemeToggle, type ThemeMode } from "@underverse-ui/underverse";
import CodeBlock from "../_components/CodeBlock";
import { Tabs } from "@/components/ui/Tab";
import { PropsDocsTable, type PropsRow } from "./PropsDocsTabPattern";
import { useTranslations } from "next-intl";

export default function ThemeToggleExample() {
  const td = useTranslations("DocsUnderverse");
  const [theme, setTheme] = React.useState<ThemeMode>("system");

  const code =
    `import { useState } from 'react'\n` +
    `import { ThemeToggle, type ThemeMode } from '@underverse-ui/underverse'\n\n` +
    `const [theme, setTheme] = useState<ThemeMode>('system')\n\n` +
    `// 1) Basic\n` +
    `<ThemeToggle theme={theme} onChange={setTheme} />\n\n` +
    `// 2) In a card with label\n` +
    `<div className='flex items-center gap-4 p-6 border rounded-lg bg-card'>\n` +
    `  <span className='text-sm'>Theme:</span>\n` +
    `  <ThemeToggle theme={theme} onChange={setTheme} />\n` +
    `</div>\n\n` +
    `// 3) Show the controlled theme\n` +
    `<div className='flex items-center gap-3'>\n` +
    `  <ThemeToggle theme={theme} onChange={setTheme} />\n` +
    `  <span>Current: {theme}</span>\n` +
    `</div>\n\n` +
    `// 4) In header toolbar\n` +
    `<header className='flex items-center justify-between p-3 border rounded-lg bg-background'>\n` +
    `  <span className='text-sm font-medium'>Toolbar</span>\n` +
    `  <ThemeToggle theme={theme} onChange={setTheme} />\n` +
    `</header>\n\n` +
    `// 5) Multiple controlled toggles\n` +
    `<div className='flex items-center gap-2'>\n` +
    `  <ThemeToggle theme={theme} onChange={setTheme} />\n` +
    `  <ThemeToggle theme={theme} onChange={setTheme} />\n` +
    `</div>`;

  const demo = (
    <div className="space-y-6">
      {/* 1) Basic */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Basic</h3>
        <ThemeToggle theme={theme} onChange={setTheme} />
      </div>

      {/* 2) In card with label */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">In Card</h3>
        <div className="flex items-center gap-4 p-6 border rounded-lg bg-card">
          <span className="text-sm">Theme:</span>
          <ThemeToggle theme={theme} onChange={setTheme} />
        </div>
      </div>

      {/* 3) Show current theme */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Show Current Theme</h3>
        <div className="flex items-center gap-3">
          <ThemeToggle theme={theme} onChange={setTheme} />
          <span className="text-sm text-muted-foreground">Current: <strong className="text-foreground">{theme}</strong></span>
        </div>
      </div>

      {/* 4) In header toolbar */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Header Toolbar</h3>
        <header className="flex items-center justify-between p-3 border rounded-lg bg-background">
          <span className="text-sm font-medium">Toolbar</span>
          <ThemeToggle theme={theme} onChange={setTheme} />
        </header>
      </div>

      {/* 5) Multiple toggles */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Multiple Toggles</h3>
        <div className="flex items-center gap-2">
          <ThemeToggle theme={theme} onChange={setTheme} />
          <ThemeToggle theme={theme} onChange={setTheme} />
        </div>
      </div>

      {/* Features list */}
      <div className="text-sm text-muted-foreground space-y-2">
        <p>Features:</p>
        <ul className="list-disc list-inside space-y-1 ml-2">
          <li>Light/Dark/System options with icons</li>
          <li>Dropdown menu selection with portal</li>
          <li>Controlled light, dark, and system modes</li>
          <li>Customizable accessible labels</li>
        </ul>
      </div>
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
    <Tabs id="theme-toggle-tabs"
      tabs={[
        { value: "preview", label: td("tabs.preview"), content: <div className="p-1">{demo}</div> },
        { value: "code", label: td("tabs.code"), content: <CodeBlock code={code} /> },
        { value: "docs", label: td("tabs.document"), content: <div className="p-1">{docs}</div> },
      ]}
      variant="underline"
      size="sm"
    />
  );
}
