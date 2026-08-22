import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { getClipboardTableContent, getClipboardTsvTableContent, hasClipboardHtmlTable } from "./clipboard-tables";
import { sanitizeUEditorUrl } from "./url-safety";
import { trackEditorInsertionPosition } from "./async-insertion-position";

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

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

async function resolveImageSrc(file: File, options: ClipboardImagesOptions): Promise<string> {
  if (options.insertMode === "upload") {
    if (!options.upload) {
      if (!options.fallbackToDataUrl) throw new Error("Image upload handler is not configured.");
    } else {
      try {
        const result = await options.upload(file);
        const src = typeof result === "string" ? sanitizeUEditorUrl(result, "image") : "";
        if (src) return src;
        if (!options.fallbackToDataUrl) throw new Error("Image upload returned an invalid URL.");
      } catch (err) {
        if (!options.fallbackToDataUrl) throw err;
      }
    }
  }

  return fileToDataUrl(file);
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
      const validFiles = files.filter((file) => {
        if (file.size > options.maxFileSize) {
          options.onError?.(new Error(`Image exceeds the ${options.maxFileSize}-byte size limit.`), file);
          return false;
        }
        if (options.allowedMimeTypes.length > 0 && !options.allowedMimeTypes.includes(file.type)) {
          options.onError?.(new Error(`Unsupported image type: ${file.type || "unknown"}.`), file);
          return false;
        }
        return true;
      });
      if (validFiles.length === 0) return;

      const trackedPosition = trackEditorInsertionPosition(editor, selectionPos);
      let resolvedImages: Array<{ file: File; src: string } | null>;
      try {
        resolvedImages = await Promise.all(validFiles.map(async (file) => {
          try {
            return { file, src: await resolveImageSrc(file, options) };
          } catch (error) {
            const uploadError = error instanceof Error ? error : new Error("Image upload failed.");
            options.onError?.(uploadError, file);
            return null;
          }
        }));
      } finally {
        trackedPosition.stop();
      }
      if (editor.isDestroyed) return;

      const content = resolvedImages.flatMap((image) => image
        ? [{ type: "image", attrs: { src: image.src, alt: image.file.name } }]
        : []);
      if (content.length > 0) {
        editor.commands.insertContentAt(trackedPosition.current, content, { updateSelection: false });
      }
    };

    return [
      new Plugin({
        props: {
          handlePaste: (_view, event) => {
            if (!event || !event.clipboardData) return false;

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
