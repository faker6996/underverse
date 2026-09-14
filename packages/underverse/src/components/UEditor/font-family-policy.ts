import type { UEditorDisallowedFontFamilyBehavior, UEditorFontFamilyOption } from "./types";
import { fontFamilyOptionMatches } from "./typography-options";

/**
 * Filters only `font-family` declarations through a DOM, before ProseMirror
 * parses pasted content. This intentionally does not touch existing documents.
 */
export function sanitizePastedFontFamilies(
  html: string,
  document: Document,
  allowedFonts: readonly UEditorFontFamilyOption[],
  behavior: UEditorDisallowedFontFamilyBehavior,
  defaultFontFamily: string,
  onDisallowed?: (fontFamily: string) => void,
) {
  const container = document.createElement("div");
  container.innerHTML = html;
  for (const element of Array.from(container.querySelectorAll<HTMLElement>("[style]"))) {
    const fontFamily = element.style.fontFamily;
    if (!fontFamily || allowedFonts.some((font) => fontFamilyOptionMatches(font, fontFamily))) continue;
    onDisallowed?.(fontFamily);
    if (behavior === "replace-default") element.style.fontFamily = defaultFontFamily;
    else if (behavior === "remove") element.style.removeProperty("font-family");
  }
  return container.innerHTML;
}
