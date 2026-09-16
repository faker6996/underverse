"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import UEditor from "@/components/ui/UEditor";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import CodeBlock from "../_components/CodeBlock";
import { Tabs } from "@/components/ui/Tab";
import { PropsDocsTable, type PropsRow } from "./PropsDocsTabPattern";

function BrowserWindowPopup({
  isOpen,
  onClose,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const popupWindow = window.open("", "_blank", "width=960,height=680,left=150,top=150");
    if (!popupWindow) {
      alert("Trình duyệt đã chặn cửa sổ Popup. Vui lòng cho phép Popup cho trang này.");
      onClose();
      return undefined;
    }

    popupWindow.document.title = "UEditor Popup Window Test";

    Array.from(document.querySelectorAll("style, link[rel='stylesheet']")).forEach((node) => {
      popupWindow.document.head.appendChild(node.cloneNode(true));
    });

    const rootElement = popupWindow.document.createElement("div");
    rootElement.className = "p-6 bg-background text-foreground min-h-screen";
    popupWindow.document.body.appendChild(rootElement);
    popupWindow.document.body.style.margin = "0";
    queueMicrotask(() => {
      setContainer(rootElement);
    });

    const checkClosedInterval = setInterval(() => {
      if (popupWindow.closed) {
        clearInterval(checkClosedInterval);
        onClose();
      }
    }, 500);

    return () => {
      clearInterval(checkClosedInterval);
      if (!popupWindow.closed) {
        popupWindow.close();
      }
      setContainer(null);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !container) return null;
  return createPortal(children, container);
}

export default function UEditorExample() {
  const t = useTranslations("DocsUnderverse");
  const initialContent = `
    <h2>${t("examples.ueditor.samples.documentTitle")}</h2>
    <p>${t("examples.ueditor.samples.documentDescription")}</p>
    <ul>
      <li>${t("examples.ueditor.samples.reviewRelease")}</li>
      <li>${t("examples.ueditor.samples.confirmMilestone")}</li>
    </ul>
  `;
  const readOnlyContent = `
    <h3>${t("examples.ueditor.samples.readOnlyTitle")}</h3>
    <p>${t("examples.ueditor.samples.readOnlyDescription")}</p>
    <blockquote><p>${t("examples.ueditor.samples.readOnlyQuote")}</p></blockquote>
  `;
  const [content, setContent] = useState(initialContent);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPopupOpen, setIsPopupOpen] = useState(false);

  const tableTestContent = `
    <p>Di chuột vào viền dưới hàng (bottom border) hoặc viền phải cột để kiểm thử resize trên Popup Window:</p>
    <table data-table-width-mode="fixed" style="width: 500px;">
      <tbody>
        <tr>
          <th><p>Hạng mục</p></th>
          <th><p>Số lượng</p></th>
          <th><p>Trạng thái</p></th>
        </tr>
        <tr>
          <td><p>Hàng 1 - Thiết kế UI</p></td>
          <td><p>1250</p></td>
          <td><p>Hoàn thành</p></td>
        </tr>
        <tr>
          <td><p>Hàng 2 - Code Component</p></td>
          <td><p>2400</p></td>
          <td><p>Đang thực hiện</p></td>
        </tr>
      </tbody>
    </table>
  `;

  const code =
    `import { useState } from 'react'\n` +
    `import { UEditor } from '@underverse-ui/underverse'\n\n` +
    `const [content, setContent] = useState('<p>Start writing…</p>')\n\n` +
    `// Basic editor\n` +
    `<UEditor\n` +
    `  content={content}\n` +
    `  onChange={setContent}\n` +
    `  placeholder="Type '/' for commands..."\n` +
    `  variant="notion"\n` +
    `  showMenuBar\n` +
    `  showCharacterCount\n` +
    `  minHeight={220}\n` +
    `/>\n\n` +
    `// Minimal toolbar\n` +
    `<UEditor\n` +
    `  content={content}\n` +
    `  onChange={setContent}\n` +
    `  variant="minimal"\n` +
    `  showBubbleMenu={false}\n` +
    `  showCharacterCount\n` +
    `  maxCharacters={200}\n` +
    `  minHeight={120}\n` +
    `/>\n\n` +
    `// Read-only\n` +
    `<UEditor content={content} editable={false} />`;

  const demo = (
    <div className="space-y-10">
      <div className="space-y-4" data-doc-preview="plain">
        <p className="text-sm font-medium">{t("examples.ueditor.basic.title")}</p>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          {t("examples.ueditor.basic.description")}
        </p>
        <UEditor
          content={content}
          onChange={setContent}
          placeholder={t("examples.ueditor.samples.placeholder")}
          variant="notion"
          showMenuBar
          showCharacterCount
          showBubbleMenu
          showFloatingMenu={false}
          minHeight={220}
        />
      </div>

      <div className="space-y-4" data-doc-preview="plain">
        <p className="text-sm font-medium">Popup & Modal Window Test (Kiểm thử Cửa sổ Popup)</p>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Mở UEditor bên trong Dialog Modal hoặc Cửa sổ Popup riêng biệt (window.open) để kiểm tra tính năng resize hàng & cột trên Cross-Realm DOM.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setIsModalOpen(true)} variant="outline">
            Mở Editor trong Modal Dialog
          </Button>
          <Button onClick={() => setIsPopupOpen(true)} variant="default">
            Mở Editor trong Cửa sổ Popup (window.open)
          </Button>
        </div>

        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title="UEditor Modal Test"
          size="xl"
        >
          <div className="p-2 space-y-3">
            <p className="text-xs text-muted-foreground">
              Thử nghiệm UEditor trong Modal. Rê chuột vào viền hàng hoặc cột của bảng bên dưới:
            </p>
            <UEditor
              content={tableTestContent}
              variant="notion"
              showMenuBar
              showCharacterCount
              minHeight={250}
            />
          </div>
        </Modal>

        <BrowserWindowPopup isOpen={isPopupOpen} onClose={() => setIsPopupOpen(false)}>
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h2 className="text-lg font-semibold">UEditor Popup Window Test (window.open)</h2>
              <Button onClick={() => setIsPopupOpen(false)} variant="outline" size="sm">
                Đóng Cửa sổ
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Editor bên dưới được render trong document của cửa sổ Popup mới thông qua React Portal.
              Rê chuột vào viền hàng (bottom border) hoặc viền cột (right border) để kiểm tra resize:
            </p>
            <UEditor
              content={tableTestContent}
              variant="notion"
              showMenuBar
              showCharacterCount
              minHeight={320}
            />
          </div>
        </BrowserWindowPopup>
      </div>

      <div className="space-y-4" data-doc-preview="plain">
        <p className="text-sm font-medium">{t("examples.ueditor.minimal.title")}</p>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          {t("examples.ueditor.minimal.description")}
        </p>
        <UEditor
          content={`<p>${t("examples.ueditor.samples.minimalContent")}</p>`}
          variant="minimal"
          showBubbleMenu={false}
          showCharacterCount
          maxCharacters={200}
          showFloatingMenu={false}
          minHeight={120}
        />
      </div>

      <div className="space-y-4" data-doc-preview="plain">
        <p className="text-sm font-medium">{t("examples.ueditor.readOnly.title")}</p>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          {t("examples.ueditor.readOnly.description")}
        </p>
        <UEditor content={readOnlyContent} editable={false} />
      </div>
    </div>
  );

  const rows: PropsRow[] = [
    {
      property: "content",
      description: "HTML content rendered by the editor.",
      type: "string",
      default: '""',
      category: "Content",
    },
    {
      property: "onChange",
      description: "Called whenever the HTML content changes.",
      type: "(content: string) => void",
      default: "—",
      category: "Content",
    },
    {
      property: "onHtmlChange",
      description: "Alias for onChange.",
      type: "(html: string) => void",
      default: "—",
      category: "Content",
    },
    {
      property: "onJsonChange",
      description: "Called with the editor JSON document.",
      type: "(json: object) => void",
      default: "—",
      category: "Content",
    },
    {
      property: "placeholder",
      description: "Hint displayed when the document is empty.",
      type: "string",
      default: `"Type '/' for commands..."`,
      category: "Content",
    },
    {
      property: "editable",
      description: "Enables or disables document editing.",
      type: "boolean",
      default: "true",
      category: "Behavior",
    },
    {
      property: "autofocus",
      description: "Focuses the editor when it mounts.",
      type: "boolean",
      default: "false",
      category: "Behavior",
    },
    {
      property: "variant",
      description: "Selects the editor presentation.",
      type: '"default" | "minimal" | "notion"',
      default: '"default"',
      category: "Appearance",
    },
    {
      property: "showMenuBar",
      description: "Shows the document-style menu bar.",
      type: "boolean",
      default: "false",
      category: "Appearance",
    },
    {
      property: "showPreviewButton",
      description: "Shows the preview button at the end of the menu bar.",
      type: "boolean",
      default: "true",
      category: "Appearance",
    },
    {
      property: "showToolbar",
      description: "Shows the primary formatting toolbar.",
      type: "boolean",
      default: "true",
      category: "Appearance",
    },
    {
      property: "showBubbleMenu",
      description: "Shows contextual formatting controls for selected content.",
      type: "boolean",
      default: "true",
      category: "Appearance",
    },
    {
      property: "showFloatingMenu",
      description: "Shows the block menu on an empty line.",
      type: "boolean",
      default: "false",
      category: "Appearance",
    },
    {
      property: "showFooter",
      description: "Shows the footer below the editing surface.",
      type: "boolean",
      default: "true",
      category: "Appearance",
    },
    {
      property: "showCharacterCount",
      description: "Shows word and character totals.",
      type: "boolean",
      default: "true",
      category: "Validation",
    },
    {
      property: "maxCharacters",
      description: "Sets the maximum allowed character count.",
      type: "number",
      default: "undefined",
      category: "Validation",
    },
    {
      property: "minHeight",
      description: "Sets the minimum editing-surface height.",
      type: "number | string",
      default: '"200px"',
      category: "Layout",
    },
    {
      property: "maxHeight",
      description: "Sets the maximum height before content scrolls.",
      type: "number | string",
      default: '"auto"',
      category: "Layout",
    },
    {
      property: "rounded",
      description: "Enables rounded outer corners.",
      type: "boolean",
      default: "true",
      category: "Layout",
    },
    {
      property: "className",
      description: "Adds classes to the editor container.",
      type: "string",
      default: "undefined",
      category: "Layout",
    },
    {
      property: "imageInsertMode",
      description: "Keeps inserted images as base64 or uploads them immediately.",
      type: '"base64" | "upload"',
      default: '"base64"',
      category: "Media",
    },
    {
      property: "uploadImage",
      description: "Uploads images when imageInsertMode is upload.",
      type: "(file: File) => Promise<string> | string",
      default: "—",
      category: "Media",
    },
    {
      property: "uploadImageForSave",
      description: "Replaces inline base64 images while preparing content for save.",
      type: "(file: File) => Promise<string | { url: string }>",
      default: "—",
      category: "Media",
    },
    {
      property: "uploadImageConcurrency",
      description: "Limits concurrent image uploads during save preparation.",
      type: "number",
      default: "3",
      category: "Media",
    },
    {
      property: "maxImageFileSize",
      description: "Sets the maximum accepted image size in bytes.",
      type: "number",
      default: "10485760",
      category: "Media",
    },
    {
      property: "allowedImageMimeTypes",
      description: "Limits accepted image MIME types.",
      type: "string[]",
      default: "common web images",
      category: "Media",
    },
    {
      property: "fallbackToDataUrl",
      description: "Falls back to base64 when a paste or drop upload fails.",
      type: "boolean",
      default: "true",
      category: "Media",
    },
    {
      property: "uploadFile",
      description: "Uploads file attachments inserted from the slash menu.",
      type: "(file: File) => Promise<string> | string",
      default: "—",
      category: "Media",
    },
    {
      property: "fontFamilies",
      description: "Overrides font family choices in the toolbar.",
      type: "{ label: string; value: string }[]",
      default: "built-in presets",
      category: "Typography",
    },
    {
      property: "fontSizes",
      description: "Overrides font size choices in the toolbar.",
      type: "{ label: string; value: string }[]",
      default: "built-in presets",
      category: "Typography",
    },
    {
      property: "lineHeights",
      description: "Overrides line-height choices in the toolbar.",
      type: "{ label: string; value: string }[]",
      default: "built-in presets",
      category: "Typography",
    },
    {
      property: "letterSpacings",
      description: "Overrides letter-spacing choices in the toolbar.",
      type: "{ label: string; value: string }[]",
      default: "built-in presets",
      category: "Typography",
    },
    {
      property: "onPreview",
      description: "Handles the menu bar preview action.",
      type: "(html: string) => void | false",
      default: "—",
      category: "Menu bar",
    },
    {
      property: "onExport",
      description: "Handles the menu bar export action.",
      type: "() => void",
      default: "—",
      category: "Menu bar",
    },
    {
      property: "onSourceCode",
      description: "Handles the menu bar source-code action.",
      type: "() => void",
      default: "—",
      category: "Menu bar",
    },
    {
      property: "extraExtensions",
      description: "Adds custom Tiptap extensions after the built-in extensions.",
      type: "any[]",
      default: "[]",
      category: "Advanced",
    },
  ];

  const docs = <PropsDocsTable rows={rows} markdownFile="UEditor.md" />;

  return (
    <Tabs
      id="ueditor-tabs"
      tabs={[
        {
          value: "preview",
          label: t("tabs.preview"),
          content: <div className="p-1">{demo}</div>,
        },
        {
          value: "code",
          label: t("tabs.code"),
          content: <CodeBlock code={code} language="tsx" />,
        },
        {
          value: "docs",
          label: t("tabs.document"),
          content: <div className="p-1">{docs}</div>,
        },
      ]}
      variant="underline"
      size="sm"
    />
  );
}
