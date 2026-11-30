type PastedHtmlNormalizer = (typeof import("./paste-html-normalizer"))["normalizePastedHtml"];

let normalizer: PastedHtmlNormalizer | null = null;
let normalizerPromise: Promise<PastedHtmlNormalizer> | null = null;

/**
 * Loads the clipboard style normalizer outside UEditor's initial bundle. Editable editors start the
 * load on mount, long before a person can paste.
 */
export function preloadPastedHtmlNormalizer() {
  normalizerPromise ??= import("./paste-html-normalizer")
    .then((module) => {
      normalizer = module.normalizePastedHtml;
      return module.normalizePastedHtml;
    })
    .catch((error) => {
      normalizerPromise = null;
      throw error;
    });

  return normalizerPromise;
}

/** Normalizes pasted HTML when the normalizer is loaded; otherwise pastes the HTML as-is. */
export function normalizePastedHtmlIfLoaded(html: string, ownerDocument?: Document | null) {
  if (normalizer) return normalizer(html, ownerDocument);
  preloadPastedHtmlNormalizer().catch(() => undefined);
  return html;
}
