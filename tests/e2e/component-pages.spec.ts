import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { DOCS_REGISTRY } from "../../app/[locale]/(pages)/docs/underverse/_data/docs-registry";

// Smoke test for every component page, in both themes: the page renders without script
// errors, blocked or missing same-origin assets, broken images, horizontal overflow, or
// API rows that fall back to the "no description" text.

const LOCALE = "vi";
const viMessages = JSON.parse(fs.readFileSync(path.join(process.cwd(), "i18n/locales/vi.json"), "utf8"));
const NO_DESCRIPTION: string = viMessages.DocsUnderverse.docs.apiNoDescription;
const LOADING_DEMO: string = viMessages.DocsUnderverse.docs.loadingDemo;

// Demos that load a missing image on purpose to show their error fallback.
const INTENTIONAL_404 = /does-not-exist/;

// Dev-server chatter that is not a page defect.
const IGNORED_CONSOLE = [/Download the React DevTools/, /\[Fast Refresh\]/, /\[HMR\]/, /webpack-hmr/];

function trackProblems(page: Page, origin: string) {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (IGNORED_CONSOLE.some((pattern) => pattern.test(text))) return;
    // A blocked response (e.g. by COEP) is a site defect even for third-party assets.
    if (/ERR_BLOCKED_BY_RESPONSE/.test(text)) problems.push(`blocked resource: ${text}`);
  });
  page.on("response", (response) => {
    if (response.url().startsWith(origin) && response.status() >= 400 && !INTENTIONAL_404.test(decodeURIComponent(response.url()))) {
      problems.push(`HTTP ${response.status()}: ${response.url().slice(origin.length)}`);
    }
  });
  page.on("requestfailed", (request) => {
    const failure = request.failure()?.errorText ?? "";
    if (/ERR_BLOCKED_BY_RESPONSE/.test(failure)) problems.push(`blocked resource: ${request.url()}`);
  });
  return problems;
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`component pages (${theme})`, () => {
    test.use({ colorScheme: theme });

    for (const doc of DOCS_REGISTRY) {
      test(`${doc.slug} renders cleanly`, async ({ page, baseURL }) => {
        await page.addInitScript((value) => window.localStorage.setItem("theme", value), theme);
        const problems = trackProblems(page, baseURL ?? "");

        await page.goto(`/${LOCALE}/docs/underverse/${doc.slug}`);
        await expect(page.locator("#examples")).toBeVisible();
        // Demos load lazily; wait until the loading placeholder is gone, then scroll through.
        // The first dev-server compile of a demo chunk can take well over the default 15s.
        await expect(page.getByText(LOADING_DEMO, { exact: true })).toHaveCount(0, { timeout: 60_000 });
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 800) {
            window.scrollTo(0, y);
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForLoadState("networkidle");

        if (theme === "dark") await expect(page.locator("html")).toHaveClass(/\bdark\b/);

        const pageState = await page.evaluate((noDescription) => {
          const root = document.querySelector("#docs-content") ?? document.body;
          const brokenImages = [...root.querySelectorAll("img")]
            .filter((img) => img.complete && img.naturalWidth === 0 && img.src.startsWith(location.origin))
            .map((img) => img.src);
          return {
            brokenImages,
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            missingDescriptions: [...root.querySelectorAll("td")].filter((cell) => cell.textContent?.trim() === noDescription).length,
          };
        }, NO_DESCRIPTION);

        expect(problems, "runtime and network problems").toEqual([]);
        expect(pageState.brokenImages, "broken same-origin images").toEqual([]);
        expect(pageState.overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
        expect(pageState.missingDescriptions, "API rows without a description").toBe(0);
      });
    }
  });
}
