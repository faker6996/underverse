import { sanitizeUEditorUrl } from "./url-safety";

export type UEditorResolvedImageFile = {
  file: File;
  src: string;
};

export type ResolveUEditorImageFilesOptions = {
  maxFileSize: number;
  allowedMimeTypes: string[];
  upload?: (file: File) => Promise<string> | string;
  fallbackToDataUrl: boolean;
  insertMode: "base64" | "upload";
  onError?: (error: Error, file: File) => void;
};

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

async function resolveImageSource(file: File, options: ResolveUEditorImageFilesOptions) {
  if (options.insertMode === "upload") {
    if (!options.upload) {
      if (!options.fallbackToDataUrl) {
        throw new Error("Image upload handler is not configured.");
      }
    } else {
      try {
        const uploadedUrl = await options.upload(file);
        const safeUploadedUrl = sanitizeUEditorUrl(uploadedUrl, "image");
        if (safeUploadedUrl) return safeUploadedUrl;
        if (!options.fallbackToDataUrl) {
          throw new Error("Image upload returned an invalid URL.");
        }
      } catch (error) {
        if (!options.fallbackToDataUrl) throw error;
      }
    }
  }

  const dataUrl = await fileToDataUrl(file);
  const safeDataUrl = sanitizeUEditorUrl(dataUrl, "image");
  if (!safeDataUrl) throw new Error("Image file could not be converted to a safe data URL.");
  return safeDataUrl;
}

export async function resolveUEditorImageFiles(
  files: File[],
  options: ResolveUEditorImageFilesOptions,
) {
  let hadError = false;
  const reportError = (error: Error, file: File) => {
    hadError = true;
    options.onError?.(error, file);
  };

  const validFiles = files.filter((file) => {
    if (!file.type.startsWith("image/") || (options.allowedMimeTypes.length > 0 && !options.allowedMimeTypes.includes(file.type))) {
      reportError(new Error(`Unsupported image type: ${file.type || "unknown"}.`), file);
      return false;
    }
    if (file.size > options.maxFileSize) {
      reportError(new Error(`Image exceeds the ${options.maxFileSize}-byte size limit.`), file);
      return false;
    }
    return true;
  });

  const results = await Promise.all(validFiles.map(async (file): Promise<UEditorResolvedImageFile | null> => {
    try {
      return { file, src: await resolveImageSource(file, options) };
    } catch (error) {
      reportError(error instanceof Error ? error : new Error("Image upload failed."), file);
      return null;
    }
  }));

  return {
    images: results.filter((image): image is UEditorResolvedImageFile => image !== null),
    hadError,
  };
}
