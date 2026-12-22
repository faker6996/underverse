import { expect, test, type Page } from "@playwright/test";

async function gotoExamples(page: Page, slug: string) {
  await page.goto(`/en/docs/underverse/${slug}`);
  const examples = page.locator('section[aria-labelledby="examples"]');
  await expect(examples).toBeVisible();
  await examples.scrollIntoViewIfNeeded();
  return examples;
}

test.describe("Docs E2E", () => {
  test("DataTable example paginates", async ({ page }) => {
    const examples = await gotoExamples(page, "data-table");

    const table = examples.locator("table").first();

    await expect(examples.getByText("Delete (0)").first()).toBeVisible();
    await expect(table.getByText("User 1", { exact: true }).first()).toBeVisible();

    await examples.getByRole("button", { name: "2", exact: true }).first().click();

    await expect(table.getByText("User 21", { exact: true }).first()).toBeVisible();
    await expect(table.getByText("User 1", { exact: true })).toHaveCount(0);
  });

  test("CalendarTimeline example opens the built-in create sheet and creates an event", async ({ page }) => {
    const examples = await gotoExamples(page, "calendar-timeline");

    await expect(examples.getByRole("button", { name: "Create: Click (custom)" })).toBeVisible();
    await examples.getByRole("button", { name: "Create: Click (custom)" }).click();
    await examples.getByRole("button", { name: /^New event$/i }).click();

    await expect(page.getByText("Create event")).toBeVisible();
    await page.getByRole("button", { name: "Create", exact: true }).click();

    await expect(page.getByText("Create event")).not.toBeVisible();
    await expect(examples.getByLabel("New event")).toBeVisible();
  });

  test("UEditor example updates editor content", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Initial E2E coverage is chromium-only.");

    const examples = await gotoExamples(page, "ueditor");
    const editor = examples.locator(".ProseMirror").first();
    const uniqueText = "PWCHECK";

    await expect(editor).toBeVisible();
    await editor.click();
    await page.keyboard.type(uniqueText);

    await expect(editor).toContainText(uniqueText);
  });

  test("UEditor table row resize commits the new row height", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Initial E2E coverage is chromium-only.");

    const examples = await gotoExamples(page, "ueditor");
    await examples.getByRole("button", { name: "Mở Editor trong Modal Dialog" }).click();
    const editor = page.getByRole("dialog").locator(".ProseMirror");
    const row = editor.locator("table tr").filter({ has: page.locator("td") }).first();
    const firstCell = row.locator("td").first();

    // A trial click waits for the dialog's opening animation, so the measurements below are final.
    await firstCell.click({ trial: true });

    const before = await row.boundingBox();
    const initialRowHeight = (await row.getAttribute("data-row-height")) ?? "";
    const cell = await firstCell.boundingBox();
    if (!before || !cell) throw new Error("The table row has no layout box.");

    const x = cell.x + cell.width / 2;
    const y = cell.y + cell.height - 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 48, { steps: 8 });
    // Dragging only moves a guide line; the document changes on release.
    await expect(row).toHaveAttribute("data-row-height", initialRowHeight);
    await page.mouse.up();

    await expect.poll(async () => (await row.boundingBox())?.height ?? 0).toBeGreaterThan(before.height + 24);
    await expect.poll(async () => Number(await row.getAttribute("data-row-height"))).toBeGreaterThan(before.height + 24);
  });
});
