"use client";

import { useState, useRef, useCallback } from "react";
import { Upload, X, Image as ImageIcon, Loader2, Check } from "lucide-react";
import { cn } from "../utils/cn";
import Button from "./Button";
import { useToast } from "./Toast";
import { useSmartTranslations } from "../hooks/useSmartTranslations";
import { getItemBorderRadiusClass, getPanelBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

// Upload interface for basic setup
export interface UploadedImage {
  id: number;
  path: string;
  url: string;
  originalName: string;
  size: number;
  mimeType: string;
  width?: number;
  height?: number;
  formattedSize?: string;
}

/** Public props for the `ImageUpload` component. */
export interface ImageUploadProps {
  onUpload?: (image: UploadedImage) => void;
  onRemove?: (imageId: string) => void;
  maxSize?: number; // in MB
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  className?: string;
  showPreview?: boolean;
  previewSize?: "sx" | "sm" | "md" | "lg";
  dragDropText?: string;
  browseText?: string;
  supportedFormatsText?: string;
  uploadAreaHeight?: string | number;
  borderMode?: BorderMode;
}

export default function ImageUpload({
  onUpload,
  onRemove,
  maxSize = parseInt(process.env.NEXT_PUBLIC_MAX_FILE_SIZE || "10485760") / (1024 * 1024), // Convert bytes to MB
  accept = "image/*",
  multiple = false,
  disabled = false,
  className,
  showPreview = true,
  previewSize = "md",
  dragDropText,
  browseText,
  supportedFormatsText,
  uploadAreaHeight,
  borderMode,
}: ImageUploadProps) {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.upload?.borderMode ?? globalConfig.borderMode;
  const panelRadiusClass = resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-2xl md:rounded-3xl";
  const previewRadiusClass = resolvedBorderMode ? getItemBorderRadiusClass(resolvedBorderMode) : "rounded-lg";
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { addToast } = useToast();
  const t = useSmartTranslations("OCR.imageUpload");

  const previewSizes = {
    sx: "w-12 h-12",
    sm: "w-16 h-16",
    md: "w-24 h-24",
    lg: "w-32 h-32",
  } as const;

  const compactUploadArea = typeof uploadAreaHeight === "number"
    ? uploadAreaHeight <= 150
    : typeof uploadAreaHeight === "string" && /^\s*\d+(?:\.\d+)?px\s*$/.test(uploadAreaHeight)
      ? parseFloat(uploadAreaHeight) <= 150
      : false;

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (!disabled) {
        setIsDragging(true);
      }
    },
    [disabled],
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;

      // Validate files
      const validFiles = files.filter((file) => {
        // Check file size
        if (file.size > maxSize * 1024 * 1024) {
          addToast({
            type: "error",
            message: `File "${file.name}" is too large. Max size: ${maxSize}MB`,
          });
          return false;
        }

        // Check file type
        if (!file.type.startsWith("image/")) {
          addToast({
            type: "error",
            message: `File "${file.name}" is not a valid image`,
          });
          return false;
        }

        return true;
      });

      if (validFiles.length === 0) return;

      setUploading(true);

      try {
        // Upload files one by one
        let idCount = 0;
        for (const file of validFiles) {
          const formData = new FormData();
          formData.append("file", file);

          // const response = await callApi<UploadedImage>(API_ROUTES.UPLOAD.IMAGE, HTTP_METHOD_ENUM.POST, formData);
          const response = {
            id: Date.now() + idCount,
            path: "",
            url: URL.createObjectURL(file),
            originalName: file.name,
            size: file.size,
            mimeType: file.type,
            width: 0,
            height: 0,
            formattedSize: `${(file.size / 1024).toFixed(1)} KB`,
          };

          const newImage: UploadedImage = {
            id: response.id,
            path: response.path,
            url: response.url,
            originalName: response.originalName,
            size: response.size,
            mimeType: response.mimeType,
            width: response.width,
            height: response.height,
            formattedSize: response.formattedSize,
          };

          setUploadedImages((prev) => [...prev, newImage]);
          onUpload?.(newImage);

          addToast({
            type: "success",
            message: `"${file.name}" uploaded successfully`,
          });
          idCount++;
        }
      } catch (error: any) {
        console.error("Upload error:", error);
        addToast({
          type: "error",
          message: error.message || "Upload failed",
        });
      } finally {
        setUploading(false);
      }
    },
    [maxSize, addToast, onUpload],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      if (disabled) return;

      const files = Array.from(e.dataTransfer.files);
      handleFiles(files);
    },
    [disabled, handleFiles],
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      handleFiles(files);

      // Reset input value so same file can be selected again
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    },
    [handleFiles],
  );

  const handleRemoveImage = (imageId: string | number) => {
    setUploadedImages((prev) => prev.filter((img) => img.id !== Number(imageId)));
    onRemove?.(String(imageId));
  };

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Upload Area */}
      <div
        className={cn(
          "relative border-2 border-dashed text-center transition-all duration-200",
          panelRadiusClass,
          uploadAreaHeight ? "px-4 py-3 sm:px-6 sm:py-4" : "p-8",
          compactUploadArea && "px-3 py-2 sm:px-4 sm:py-3",
          isDragging && !disabled ? "border-primary bg-primary/5 scale-[1.02]" : "border-border/50 hover:border-primary/50",
          disabled && "opacity-50 cursor-not-allowed",
          uploading && "pointer-events-none",
        )}
        style={uploadAreaHeight ? { height: uploadAreaHeight } : undefined}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {uploading && (
          <div className={cn("absolute inset-0 bg-background/80 flex items-center justify-center", panelRadiusClass)}>
            <div className="flex items-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <span className="text-sm font-medium">Uploading...</span>
            </div>
          </div>
        )}

        <div
          className={cn(
            "space-y-4",
            uploadAreaHeight && "flex h-full flex-col items-center justify-center gap-3 space-y-0",
            compactUploadArea && "flex-row items-center justify-between gap-3 text-left",
          )}
        >
          <div className={cn("bg-primary/10 rounded-full flex items-center justify-center shrink-0", compactUploadArea ? "w-9 h-9 mx-0" : "mx-auto w-12 h-12")}>
            <Upload className={cn("text-primary", compactUploadArea ? "w-4 h-4" : "w-6 h-6")} />
          </div>

          <div className={cn("space-y-2", compactUploadArea && "flex min-w-0 flex-1 items-center justify-between gap-3 space-y-0")}>
            <p className={cn("text-muted-foreground", compactUploadArea && "text-sm leading-tight whitespace-nowrap")}>{dragDropText || t("dragDropText")}</p>

            <Button
              type="button"
              variant="outline"
              size="sm"
              borderMode={resolvedBorderMode}
              className={cn(compactUploadArea && "shrink-0")}
              onClick={handleBrowseClick}
              disabled={disabled || uploading}
            >
              {browseText || t("browseFiles")}
            </Button>
          </div>
          {!compactUploadArea && <p className="text-xs text-muted-foreground">{supportedFormatsText || t("supportedFormats")}</p>}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileSelect}
          className="hidden"
          disabled={disabled}
        />
      </div>

      {/* Preview Area */}
      {showPreview && uploadedImages.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium">Uploaded Images</h4>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {uploadedImages.map((image) => (
              <div key={image.id} className={cn("relative group bg-card border border-border/50 p-3", panelRadiusClass)}>
                {/* Remove Button */}
                <Button
                  variant="danger"
                  size="icon"
                  borderMode={resolvedBorderMode}
                  className="absolute -top-2 -right-2 w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity z-10"
                  onClick={() => handleRemoveImage(image.id)}
                >
                  <X className="w-3 h-3" />
                </Button>

                {/* Image Preview */}
                <div className={cn("mx-auto mb-2 overflow-hidden", previewRadiusClass, previewSizes[previewSize])}>
                  <img
                    src={image.url}
                    alt={image.originalName}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      // Fallback to file icon if image fails to load
                      const target = e.target as HTMLImageElement;
                      target.style.display = "none";
                      target.nextElementSibling?.classList.remove("hidden");
                    }}
                  />
                  <div className="hidden w-full h-full bg-muted flex items-center justify-center">
                    <ImageIcon className="w-8 h-8 text-muted-foreground" />
                  </div>
                </div>

                {/* Image Info */}
                <div className="space-y-1">
                  <p className="text-xs font-medium truncate" title={image.originalName}>
                    {image.originalName}
                  </p>
                  <p className="text-xs text-muted-foreground">{image.formattedSize}</p>
                  {image.width && image.height && (
                    <p className="text-xs text-muted-foreground">
                      {image.width} × {image.height}
                    </p>
                  )}
                </div>

                {/* Success Indicator */}
                <div className="absolute top-1 left-1 w-5 h-5 bg-success rounded-full flex items-center justify-center">
                  <Check className="w-3 h-3 text-success-foreground" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
