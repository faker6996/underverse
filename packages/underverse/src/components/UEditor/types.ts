import type { Editor, Extension } from "@tiptap/core";
import type { BorderMode } from "../../utils/radius";

export type UEditorUploadImageForSaveResult = string | ({ url: string } & Record<string, unknown>);

export type UEditorUploadImageForSave = (file: File) => Promise<UEditorUploadImageForSaveResult>;

export type UEditorPrepareContentUploadMeta = Record<string, unknown>;

export type UEditorInlineUploadedItem = {
  index: number;
  url: string;
  file?: File;
  meta?: UEditorPrepareContentUploadMeta;
};

export type UEditorPrepareContentForSaveResult = {
  html: string;
  uploaded: Array<{ url: string; file?: File; meta?: UEditorPrepareContentUploadMeta }>;
  inlineImageUrls: string[];
  inlineUploaded: UEditorInlineUploadedItem[];
  errors: Array<{ index: number; reason: string }>;
};

export type UEditorPrepareContentForSaveOptions = {
  throwOnError?: boolean;
};

export interface UEditorRef {
  editor?: Editor | null;
  prepareContentForSave: (options?: UEditorPrepareContentForSaveOptions) => Promise<UEditorPrepareContentForSaveResult>;
}

export type UEditorBuiltinFontFamily =
  | "Inter"
  | "Roboto"
  | "Lexend"
  | "Montserrat"
  | "Lora"
  | "Playfair Display"
  | "Georgia"
  | "Times New Roman"
  | "System UI"
  | "JetBrains Mono"
  | (string & {});

export type UEditorFontFamilyOption = {
  /** Stable identifier for tenant configuration. IDs are never inferred from labels. */
  id?: string;
  label: string;
  value: string;
  /** Alternative primary-family names accepted when matching pasted HTML. */
  aliases?: string[];
};

export type UEditorFontFamilyPolicy = "toolbar-only" | "sanitize-paste";
export type UEditorDisallowedFontFamilyBehavior = "preserve" | "remove" | "replace-default";
export type UEditorDisallowedFontFamilyEvent = {
  fontFamily: string;
  source: "paste" | "drop" | "set-content" | "command";
};

export type UEditorFontSizeOption = {
  label: string;
  value: string;
};

export type UEditorLineHeightOption = {
  label: string;
  value: string;
};

export type UEditorLetterSpacingOption = {
  label: string;
  value: string;
};

export type UEditorBubbleMenuPlacement = "auto" | "top" | "bottom";

/** Public props for the `UEditor` component. */
export interface UEditorProps {
  /** Returns the per-editor container used by menus and other portalled overlays. */
  getPortalContainer?: () => HTMLElement | null;
  /** Initial or controlled HTML content for the editor. */
  content?: string;
  /** Called with the current HTML after editor updates. Kept for backward compatibility with `onHtmlChange`. */
  onChange?: (content: string) => void;
  /** Called with the current HTML after editor updates. Prefer this when the consumer stores HTML. */
  onHtmlChange?: (html: string) => void;
  /** Called with the current TipTap JSON document after editor updates. */
  onJsonChange?: (json: object) => void;
  /**
   * Debounces HTML/JSON output callbacks by the given number of milliseconds.
   * Defaults to `0` for backward-compatible immediate updates. Values around
   * `100-200` are recommended for large controlled documents.
   */
  outputDebounceMs?: number;
  /** Uploads images immediately when they are inserted in `imageInsertMode="upload"`. */
  uploadImage?: (file: File) => Promise<string> | string;
  /** Uploads embedded/base64 images during `prepareContentForSave`; use this for save-time normalization. */
  uploadImageForSave?: UEditorUploadImageForSave;
  /** Maximum number of concurrent save-time image/file uploads. */
  uploadImageConcurrency?: number;
  /** Whether inserted images are kept as base64 in editor state or uploaded immediately. */
  imageInsertMode?: "base64" | "upload";
  maxImageFileSize?: number;
  allowedImageMimeTypes?: string[];
  fallbackToDataUrl?: boolean;
  /** Reports rejected files and immediate image upload/read failures. */
  onImageUploadError?: (error: Error, file: File) => void;
  placeholder?: string;
  /** Accessible name for the editable surface. */
  ariaLabel?: string;
  /** ID of an external element that labels the editable surface. */
  ariaLabelledBy?: string;
  /** ID of an external element that describes the editable surface. */
  ariaDescribedBy?: string;
  className?: string;
  editable?: boolean;
  autofocus?: boolean;
  showToolbar?: boolean;
  showBubbleMenu?: boolean;
  /** Preferred side for the selection bubble menu. Defaults to `"auto"`. */
  bubbleMenuPlacement?: UEditorBubbleMenuPlacement;
  showFloatingMenu?: boolean;
  /** Enables typed Markdown-style autocomplete such as headings, lists, quotes, dividers, and to-do lists. Defaults to `true`. */
  enableAutocomplete?: boolean;
  showCharacterCount?: boolean;
  /** Whether to show the editor footer. Defaults to `true`. */
  showFooter?: boolean;
  maxCharacters?: number;
  minHeight?: number | string;
  maxHeight?: number | string;
  /** Horizontal padding for table cells in pixels. Defaults to `8`. */
  tableCellHorizontalPadding?: number;
  /** Let wide tables overflow through the editor content scrollbar rather than a scrollbar inside each table. Defaults to `true`. */
  expandWideTables?: boolean;
  /** Date delimiter used for table cell date formatting. Defaults to `"/"`. */
  tableDateFormatSeparator?: "/" | "-";
  /** Date format pattern for table cell date formatting. Supported: `"DD/MM/YYYY"`, `"DD-MM-YYYY"`, `"YYYY-MM-DD"`. */
  tableDateFormat?: "YYYY/MM/DD" | "YYYY-MM-DD" | "DD/MM/YYYY" | "DD-MM-YYYY";
  /** Currency symbol used for table cell currency formatting. Defaults to `"$"` or locale currency. */
  tableCurrencySymbol?: string;
  variant?: "default" | "minimal" | "medium" | "medium-full" | "full" | "notion";
  /** Whether the editor has rounded corners. Defaults to `true`. */
  rounded?: boolean;
  /** Border radius mode override for the editor shell and toolbar controls. */
  borderMode?: BorderMode;
  fontFamilies?: UEditorFontFamilyOption[];
  /** Show the font selector even when the resolved catalog has one font. */
  showFontFamilyControl?: boolean;
  /** Show the font selector as read-only; users cannot open or change it. */
  disableFontFamilyControl?: boolean;
  /** Restricts the supplied catalog by stable IDs (after `fontFamilies` is resolved). */
  allowedFontFamilyIds?: string[];
  /** `toolbar-only` preserves all imported markup; `sanitize-paste` filters pasted HTML only. */
  fontFamilyPolicy?: UEditorFontFamilyPolicy;
  /** How disallowed pasted font families are handled. Defaults to `preserve`. */
  disallowedFontFamilyBehavior?: UEditorDisallowedFontFamilyBehavior;
  onDisallowedFontFamily?: (event: UEditorDisallowedFontFamilyEvent) => void;
  /** Default font family for the editor. Defaults to `"Inter"`. */
  defaultFontFamily?: UEditorBuiltinFontFamily;
  fontSizes?: UEditorFontSizeOption[];
  /** Default font size for the editor. Defaults to `"13"` ("13px"). */
  defaultFontSize?: string | number;
  lineHeights?: UEditorLineHeightOption[];
  letterSpacings?: UEditorLetterSpacingOption[];
  fetchMetadata?: (url: string) => Promise<{ title?: string; description?: string; image?: string; publisher?: string }>;
  /** Uploads file cards immediately after insertion when available. */
  uploadFile?: (file: File) => Promise<string> | string;
  /** Uploads embedded/base64 file cards during `prepareContentForSave`; falls back to `uploadImageForSave` if omitted. */
  uploadFileForSave?: (file: File) => Promise<string | ({ url: string } & Record<string, unknown>)>;
  /** Additional TipTap extensions appended after the built-in UEditor extensions. */
  extraExtensions?: Extension[];
  showMenuBar?: boolean;
  /** Whether to show the preview button at the end of the menu bar. Defaults to `true`. */
  showPreviewButton?: boolean;
  onSave?: () => void;
  onExport?: () => void;
  onSourceCode?: () => void;
  /**
   * Fires when View > Preview or the eye button is clicked.
   * Return false to prevent the built-in preview dialog.
   */
  onPreview?: (html: string) => void | false;
}

export type UEditorVariant = NonNullable<UEditorProps["variant"]>;
