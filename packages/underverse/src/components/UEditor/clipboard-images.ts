import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { isInTable } from "@tiptap/pm/tables";
import { getClipboardTableContent, getClipboardTsvTableContent, hasClipboardHtmlTable } from "./clipboard-tables";
import { trackEditorInsertionPosition } from "./async-insertion-position";
import { resolveUEditorImageFiles } from "./image-file-upload";

export type ClipboardImagesOptions = {
  maxFileSize: number;
  allowedMimeTypes: string[];
  upload?: (file: File) => Promise<string> | string;
  fallbackToDataUrl: boolean;
  insertMode: "base64" | "upload";
  onError?: (error: Error, file: File) => void;
};

export const DEFAULT_UEDITOR_IMAGE_MAX_FILE_SIZE = 10 * 1024 * 1024;
export const DEFAULT_UEDITOR_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"];

function getImageFiles(dataTransfer: DataTransfer | null): File[] {
  if (!dataTransfer) return [];

  // Some browsers expose the *same* pasted/dropped image both in `items` and `files`.
  // Prefer `items` when available to avoid duplicate inserts.
  const itemFiles: File[] = [];
  const byKey = new Map<string, File>();

  for (const item of Array.from(dataTransfer.items ?? [])) {
    if (item.kind !== "file") continue;
    if (!item.type.startsWith("image/")) continue;
    const file = item.getAsFile();
    if (!file) continue;
    byKey.set(`${file.name}:${file.size}:${file.lastModified}`, file);
  }

  itemFiles.push(...Array.from(byKey.values()));
  if (itemFiles.length > 0) return itemFiles;

  for (const file of Array.from(dataTransfer.files ?? [])) {
    if (!file.type.startsWith("image/")) continue;
    byKey.set(`${file.name}:${file.size}:${file.lastModified}`, file);
  }

  return Array.from(byKey.values());
}

export const ClipboardImages = Extension.create<ClipboardImagesOptions>({
  name: "clipboardImages",

  addOptions() {
    return {
      maxFileSize: DEFAULT_UEDITOR_IMAGE_MAX_FILE_SIZE,
      allowedMimeTypes: DEFAULT_UEDITOR_IMAGE_MIME_TYPES,
      upload: undefined,
      fallbackToDataUrl: true,
      insertMode: "base64",
      onError: undefined,
    };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    const options = this.options;

    const insertFiles = async (files: File[], selectionPos?: number) => {
      const trackedPosition = trackEditorInsertionPosition(editor, selectionPos);
      try {
        const { images } = await resolveUEditorImageFiles(files, {
          maxFileSize: options.maxFileSize,
          allowedMimeTypes: options.allowedMimeTypes,
          upload: options.upload,
          fallbackToDataUrl: options.fallbackToDataUrl,
          insertMode: options.insertMode,
          onError: options.onError,
        });
        if (editor.isDestroyed || images.length === 0) return;

        const content = images.map((image) => ({
          type: "image",
          attrs: { src: image.src, alt: image.file.name },
        }));
        editor.commands.insertContentAt(trackedPosition.current, content, { updateSelection: false });
      } finally {
        trackedPosition.stop();
      }
    };

    return [
      new Plugin({
        props: {
          handlePaste: (_view, event) => {
            if (!event || !event.clipboardData) return false;

            if (!isInTable(editor.state)) {
              const tableContent = getClipboardTableContent(event.clipboardData);
              if (tableContent) {
                event.preventDefault();
                editor.chain().focus().insertContent(tableContent).run();
                return true;
              }

              // Let ProseMirror preserve surrounding rich text and multiple tables.
              if (hasClipboardHtmlTable(event.clipboardData)) return false;

              const tsvTableContent = getClipboardTsvTableContent(event.clipboardData);
              if (tsvTableContent) {
                event.preventDefault();
                editor.chain().focus().insertContent(tsvTableContent).run();
                return true;
              }
            }

            const files = getImageFiles(event.clipboardData);
            if (files.length === 0) return false;

            event.preventDefault();
            void insertFiles(files);
            return true;
          },
          handleDrop: (view, event, _slice, moved) => {
            if (moved) return false;
            const DragEventCtor = view.dom.ownerDocument.defaultView?.DragEvent;
            if (!DragEventCtor || !(event instanceof DragEventCtor)) return false;
            const files = getImageFiles(event.dataTransfer);
            if (files.length === 0) return false;

            const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
            event.preventDefault();
            void insertFiles(files, pos);
            return true;
          },
        },
      }),
    ];
  },
});
