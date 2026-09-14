"use client";

import React from "react";
import { useTranslations } from "next-intl";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import CodeBlock from "../_components/CodeBlock";
import { Tabs } from "@/components/ui/Tab";
import { PropsDocsTable, type PropsRow } from "./PropsDocsTabPattern";

export default function ToastExample() {
  const t = useTranslations("DocsUnderverse");
  const { addToast } = useToast();

  const code =
    `import { Button, ToastProvider, useToast } from '@underverse-ui/underverse'\n\n` +
    `function Demo() {\n` +
    `  const { addToast } = useToast()\n\n` +
    `  // Toast Types\n` +
    `  addToast({ type: 'success', message: 'Success!' })\n` +
    `  addToast({ type: 'error', message: 'Error occurred' })\n` +
    `  addToast({ type: 'warning', message: 'Warning!' })\n` +
    `  addToast({ type: 'info', message: 'Info message' })\n\n` +
    `  // With Title\n` +
    `  addToast({ type: 'success', title: 'Success', message: 'Operation completed' })\n\n` +
    `  // With Action\n` +
    `  addToast({\n` +
    `    type: 'info',\n` +
    `    message: 'New update available',\n` +
    `    action: { label: 'Update', onClick: () => console.log('Updating...') }\n` +
    `  })\n\n` +
    `  // Custom Duration / Time (Progress Countdown)\n` +
    `  addToast({ type: 'success', message: 'Tự tắt sau 3s (đếm ngược progress)', time: 3000 })\n` +
    `  addToast({ type: 'info', message: 'Short toast', duration: 2000 })\n` +
    `  addToast({ type: 'info', message: 'Persistent toast', time: 0 }) // 0 = no auto-dismiss\n\n` +
    `  // Non-dismissible\n` +
    `  addToast({ type: 'warning', message: 'Cannot dismiss', dismissible: false })\n\n` +
    `  // Disable toast clipping when needed\n` +
    `  addToast({ type: 'info', message: 'Unclipped toast', overflowHidden: false })\n` +
    `}\n\n` +
    `// Wrap app with ToastProvider\n` +
    `<ToastProvider position="top-right" maxToasts={5} viewportClassName={styles.toastViewport}>\n` +
    `  <Demo />\n` +
    `</ToastProvider>`;

  const demo = (
    <div className="space-y-6">
      {/* Toast Types */}
      <div className="space-y-2">
        <p className="text-sm font-medium">Toast Types</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => addToast({ type: "success", message: "Success!" })} variant="success" size="sm">
            Success
          </Button>
          <Button onClick={() => addToast({ type: "error", message: "Error occurred" })} variant="danger" size="sm">
            Error
          </Button>
          <Button onClick={() => addToast({ type: "warning", message: "Warning!" })} variant="warning" size="sm">
            Warning
          </Button>
          <Button onClick={() => addToast({ type: "info", message: "Info message" })} variant="primary" size="sm">
            Info
          </Button>
        </div>
      </div>

      {/* With Title */}
      <div className="space-y-2">
        <p className="text-sm font-medium">With Title</p>
        <Button
          onClick={() => addToast({ type: "success", title: "Success", message: "Operation completed successfully" })}
          variant="success"
          size="sm"
        >
          Show Toast with Title
        </Button>
      </div>

      {/* With Action */}
      <div className="space-y-2">
        <p className="text-sm font-medium">With Action</p>
        <Button
          onClick={() =>
            addToast({
              type: "info",
              message: "New update available",
              action: { label: "Update Now", onClick: () => alert("Updating...") },
            })
          }
          variant="primary"
          size="sm"
        >
          Toast with Action
        </Button>
      </div>

      {/* Custom Duration / Time */}
      <div className="space-y-2">
        <p className="text-sm font-medium">Custom Duration / Time (Progress Countdown)</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => addToast({ type: "success", message: "Đếm ngược tắt sau 3s", time: 3000 })} variant="success" size="sm">
            Time 3s (Progress)
          </Button>
          <Button onClick={() => addToast({ type: "success", message: "Short toast (2s)", duration: 2000 })} variant="outline" size="sm">
            Duration (2s)
          </Button>
          <Button onClick={() => addToast({ type: "info", message: "Đếm ngược tắt sau 6s", time: 6000 })} variant="outline" size="sm">
            Time 6s
          </Button>
          <Button onClick={() => addToast({ type: "warning", message: "Long toast (10s)", duration: 10000 })} variant="outline" size="sm">
            Long (10s)
          </Button>
          <Button onClick={() => addToast({ type: "error", message: "Persistent (click to close)", time: 0 })} variant="outline" size="sm">
            Persistent (time: 0)
          </Button>
        </div>
      </div>

      {/* Non-dismissible */}
      <div className="space-y-2">
        <p className="text-sm font-medium">Non-dismissible</p>
        <Button
          onClick={() => addToast({ type: "warning", message: "Cannot manually dismiss this toast", dismissible: false, duration: 3000 })}
          variant="warning"
          size="sm"
        >
          Non-dismissible Toast
        </Button>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Overflow Hidden Off</p>
        <Button
          onClick={() =>
            addToast({
              type: "info",
              title: "Unclipped",
              message: "Disable clipping when focus rings or hover shadows should escape the toast edge.",
              overflowHidden: false,
              action: { label: "Action", onClick: () => alert("Action") },
            })
          }
          variant="outline"
          size="sm"
        >
          Toast without clipping
        </Button>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Progress Bar Off</p>
        <Button
          onClick={() =>
            addToast({
              type: "info",
              title: "No Progress Bar",
              message: "Hide the countdown progress bar.",
              showProgress: false,
            })
          }
          variant="outline"
          size="sm"
        >
          Toast without progress bar
        </Button>
      </div>
    </div>
  );

  const rows: PropsRow[] = [
    { property: "ToastProvider", description: t("props.toast.ToastProvider"), type: "Component", default: "—" },
    { property: "useToast", description: t("props.toast.useToast"), type: "() => { addToast: (opts) => void }", default: "—" },
    { property: "Toast", description: t("props.toast.Toast"), type: "React.FC<ToastProps>", default: "—" },
    { property: "position", description: t("props.toast.position"), type: '"top-left" | "top-right" | "bottom-left" | "bottom-right"', default: '"top-right"' },
    { property: "maxToasts", description: t("props.toast.maxToasts"), type: "number", default: "5" },
    { property: "viewportClassName", description: "Additional className for the fixed toast viewport", type: "string", default: "—" },
    { property: "showProgress", description: t("props.toast.showProgress"), type: "boolean", default: "true" },
    { property: "time", description: t("props.toast.time"), type: "number", default: "5000" },
    { property: "duration", description: t("props.toast.duration"), type: "number", default: "5000" },
    { property: "addToast(...).overflowHidden", description: t("props.toast.overflowHidden"), type: "boolean", default: "true" },
    { property: "addToast(...).showProgress", description: t("props.toast.showProgress"), type: "boolean", default: "true" },
  ];
  const order = [
    "ToastProvider",
    "useToast",
    "Toast",
    "position",
    "maxToasts",
    "viewportClassName",
    "showProgress",
    "time",
    "duration",
    "addToast(...).overflowHidden",
    "addToast(...).showProgress",
  ];
  const docs = <PropsDocsTable rows={rows} order={order} markdownFile="Toast.md" />;

  return (
    <Tabs id="toast-tabs"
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
