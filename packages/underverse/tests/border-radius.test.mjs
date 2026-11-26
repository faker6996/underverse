import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import React, { renderToStaticMarkup } from "./helpers/workspace-react.mjs";
import { importTsModule } from "./helpers/import-ts-module.mjs";

const radiusPath = path.resolve(import.meta.dirname, "../src/utils/radius.ts");
const configPath = path.resolve(import.meta.dirname, "../src/contexts/UnderverseConfigContext.tsx");
const buttonPath = path.resolve(import.meta.dirname, "../src/components/Button.tsx");
const inputPath = path.resolve(import.meta.dirname, "../src/components/Input.tsx");
const monthYearPickerPath = path.resolve(import.meta.dirname, "../src/components/MonthYearPicker.tsx");
const checkboxPath = path.resolve(import.meta.dirname, "../src/components/CheckBox.tsx");
const switchPath = path.resolve(import.meta.dirname, "../src/components/Switch.tsx");
const alertPath = path.resolve(import.meta.dirname, "../src/components/Alert.tsx");
const badgePath = path.resolve(import.meta.dirname, "../src/components/Badge.tsx");
const progressPath = path.resolve(import.meta.dirname, "../src/components/Progress.tsx");
const sliderPath = path.resolve(import.meta.dirname, "../src/components/Slider.tsx");
const tabPath = path.resolve(import.meta.dirname, "../src/components/Tab.tsx");
const paginationPath = path.resolve(import.meta.dirname, "../src/components/Pagination.tsx");
const breadcrumbPath = path.resolve(import.meta.dirname, "../src/components/Breadcrumb.tsx");
const sectionPath = path.resolve(import.meta.dirname, "../src/components/Section.tsx");
const gridPath = path.resolve(import.meta.dirname, "../src/components/Grid.tsx");
const listPath = path.resolve(import.meta.dirname, "../src/components/List.tsx");
const timelinePath = path.resolve(import.meta.dirname, "../src/components/Timeline.tsx");
const skeletonPath = path.resolve(import.meta.dirname, "../src/components/Skeleton.tsx");
const accessDeniedPath = path.resolve(import.meta.dirname, "../src/components/AccessDenied.tsx");
const calendarPath = path.resolve(import.meta.dirname, "../src/components/Calendar.tsx");
const toastPath = path.resolve(import.meta.dirname, "../src/components/Toast.tsx");
const emojiPickerPath = path.resolve(import.meta.dirname, "../src/components/EmojiPicker.tsx");
const stickerPickerPath = path.resolve(import.meta.dirname, "../src/components/StickerPicker.tsx");
const musicPlayerPath = path.resolve(import.meta.dirname, "../src/components/MusicPlayer.tsx");
const carouselPath = path.resolve(import.meta.dirname, "../src/components/Carousel.tsx");

test("border radius preset modes and role helpers resolve correctly", async () => {
  const {
    getBorderRadiusClass,
    getPanelBorderRadiusClass,
    getItemBorderRadiusClass,
    getBadgeBorderRadiusClass,
    getCheckboxBorderRadiusClass,
    getSwitchBorderRadiusClass,
    getDirectionalBorderRadiusClass,
    CUSTOM_BORDER_MAP,
    BORDER_MODE_PRESETS,
  } = await importTsModule(radiusPath);

  assert.deepEqual([...BORDER_MODE_PRESETS], ["none", "sharp", "smooth", "pill"]);

  // Verify custom preset mapping
  assert.equal(CUSTOM_BORDER_MAP.sharp, "rounded");
  assert.equal(CUSTOM_BORDER_MAP.smooth, "rounded-lg");
  assert.equal(CUSTOM_BORDER_MAP.pill, "rounded-full");
  assert.equal(CUSTOM_BORDER_MAP.daewoo, "rounded");
  assert.equal(CUSTOM_BORDER_MAP.infiniq, "rounded-full");

  // Control role
  assert.equal(getBorderRadiusClass("sharp"), "rounded");
  assert.equal(getBorderRadiusClass("smooth"), "rounded-lg");
  assert.equal(getBorderRadiusClass("pill"), "rounded-full");
  assert.equal(getBorderRadiusClass("daewoo"), "rounded");
  assert.equal(getBorderRadiusClass("infiniq"), "rounded-full");
  assert.equal(getBorderRadiusClass("none"), "rounded-none");
  assert.equal(getBorderRadiusClass("sm"), "rounded-sm");
  assert.equal(getBorderRadiusClass("md"), "rounded-md");
  assert.equal(getBorderRadiusClass("lg"), "rounded-lg");
  assert.equal(getBorderRadiusClass("full"), "rounded-full");

  // Panel safe radius (caps pill/full/infiniq to rounded-2xl)
  assert.equal(getPanelBorderRadiusClass("pill"), "rounded-2xl");
  assert.equal(getPanelBorderRadiusClass("full"), "rounded-2xl");
  assert.equal(getPanelBorderRadiusClass("infiniq"), "rounded-2xl");
  assert.equal(getPanelBorderRadiusClass("sharp"), "rounded");
  assert.equal(getPanelBorderRadiusClass("smooth"), "rounded-lg");
  assert.equal(getPanelBorderRadiusClass("none"), "rounded-none");
  assert.equal(getPanelBorderRadiusClass("md"), "rounded-md");

  // Inner item role
  assert.equal(getItemBorderRadiusClass("none"), "rounded-none");
  assert.equal(getItemBorderRadiusClass("sharp"), "rounded-sm");
  assert.equal(getItemBorderRadiusClass("smooth"), "rounded-md");
  assert.equal(getItemBorderRadiusClass("pill"), "rounded-xl");

  // Badge role
  assert.equal(getBadgeBorderRadiusClass("none"), "rounded-none");
  assert.equal(getBadgeBorderRadiusClass("sharp"), "rounded-sm");
  assert.equal(getBadgeBorderRadiusClass("smooth"), "rounded-md");
  assert.equal(getBadgeBorderRadiusClass("pill"), "rounded-full");

  // Checkbox & Switch roles
  assert.equal(getCheckboxBorderRadiusClass("none"), "rounded-none");
  assert.equal(getCheckboxBorderRadiusClass("sharp"), "rounded-xs");
  assert.equal(getCheckboxBorderRadiusClass("smooth"), "rounded-md");
  assert.equal(getCheckboxBorderRadiusClass("pill"), "rounded-md");
  assert.equal(getSwitchBorderRadiusClass("none"), "rounded-none");
  assert.equal(getSwitchBorderRadiusClass("sharp"), "rounded");
  assert.equal(getSwitchBorderRadiusClass("smooth"), "rounded-full");
  assert.equal(getSwitchBorderRadiusClass("pill"), "rounded-full");

  // Directional radius
  assert.equal(getDirectionalBorderRadiusClass("t", "none", { panel: true }), "rounded-t-none");
  assert.equal(getDirectionalBorderRadiusClass("t", "sharp", { panel: true }), "rounded-t");
  assert.equal(getDirectionalBorderRadiusClass("t", "pill", { panel: true }), "rounded-t-2xl");
  assert.equal(getDirectionalBorderRadiusClass("r", "pill", { panel: true }), "rounded-r-2xl");
  assert.equal(getDirectionalBorderRadiusClass("r", "pill"), "rounded-r-full");
});

test("Button component applies 3 borderMode tiers correctly", async () => {
  const Button = (await importTsModule(buttonPath)).default;

  const sharpHtml = renderToStaticMarkup(React.createElement(Button, { borderMode: "sharp" }, "Click"));
  assert.match(sharpHtml, /\brounded\b/);

  const smoothHtml = renderToStaticMarkup(React.createElement(Button, { borderMode: "smooth" }, "Click"));
  assert.match(smoothHtml, /\brounded-lg\b/);

  const pillHtml = renderToStaticMarkup(React.createElement(Button, { borderMode: "pill" }, "Click"));
  assert.match(pillHtml, /\brounded-full\b/);
});

test("SearchInput applies directional radius for 3 tiers", async () => {
  const { SearchInput } = await importTsModule(inputPath);

  const sharpHtml = renderToStaticMarkup(React.createElement(SearchInput, { mode: "button", borderMode: "sharp" }));
  assert.match(sharpHtml, /\brounded-r\b/);

  const smoothHtml = renderToStaticMarkup(React.createElement(SearchInput, { mode: "button", borderMode: "smooth" }));
  assert.match(smoothHtml, /\brounded-r-lg\b/);

  const pillHtml = renderToStaticMarkup(React.createElement(SearchInput, { mode: "button", borderMode: "pill" }));
  assert.match(pillHtml, /\brounded-r-full\b/);
});

test("MonthYearPicker inline panel safely caps pill borderMode", async () => {
  const MonthYearPicker = (await importTsModule(monthYearPickerPath)).default;

  const pillHtml = renderToStaticMarkup(React.createElement(MonthYearPicker, { variant: "inline", borderMode: "pill" }));
  assert.match(pillHtml, /\brounded-2xl\b/);
});

test("UnderverseConfigProvider propagates global borderMode='none' across all component families", async () => {
  const { UnderverseConfigProvider } = await importTsModule(configPath);
  const { Checkbox } = await importTsModule(checkboxPath);
  const { Switch } = await importTsModule(switchPath);
  const Alert = (await importTsModule(alertPath)).default;
  const { Badge } = await importTsModule(badgePath);
  const { Progress } = await importTsModule(progressPath);
  const { Slider } = await importTsModule(sliderPath);
  const { Tabs } = await importTsModule(tabPath);
  const { Pagination } = await importTsModule(paginationPath);
  const { Breadcrumb } = await importTsModule(breadcrumbPath);
  const Section = (await importTsModule(sectionPath)).default;
  const Grid = (await importTsModule(gridPath)).default;
  const List = (await importTsModule(listPath)).default;
  const Timeline = (await importTsModule(timelinePath)).default;
  const { Skeleton } = await importTsModule(skeletonPath);
  const AccessDenied = (await importTsModule(accessDeniedPath)).default;
  const Calendar = (await importTsModule(calendarPath)).default;
  const { Toast } = await importTsModule(toastPath);
  const { EmojiPicker } = await importTsModule(emojiPickerPath);
  const { StickerPicker } = await importTsModule(stickerPickerPath);
  const { MusicPlayer } = await importTsModule(musicPlayerPath);
  const { Carousel } = await importTsModule(carouselPath);

  const renderWithNone = (el) =>
    renderToStaticMarkup(React.createElement(UnderverseConfigProvider, { config: { borderMode: "none" } }, el));

  assert.match(renderWithNone(React.createElement(Checkbox, { label: "Accept" })), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(Switch, { checked: true, onCheckedChange: () => {} })), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(Alert, { title: "Notice", description: "Body" })), /\brounded-r-none\b/);
  assert.match(renderWithNone(React.createElement(Badge, {}, "Tag")), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(Progress, { value: 50 })), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(Slider, { value: 50 })), /\brounded-none\b/);
  assert.match(
    renderWithNone(React.createElement(Tabs, { tabs: [{ label: "A", value: "a", content: "Content A" }] })),
    /\brounded-none\b/,
  );
  assert.match(
    renderWithNone(React.createElement(Pagination, { page: 1, totalPages: 3, onChange: () => {} })),
    /\brounded-none\b/,
  );
  assert.match(
    renderWithNone(
      React.createElement(Breadcrumb, {
        variant: "pill",
        items: [
          { label: "Home", href: "/" },
          { label: "Docs" },
        ],
      }),
    ),
    /\brounded-none\b/,
  );
  assert.match(renderWithNone(React.createElement(Section, { outlined: true }, "Section")), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(Grid, { variant: "card" }, "Grid")), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(List, { variant: "card" }, React.createElement("li", {}, "Item"))), /\brounded-none\b/);
  assert.match(
    renderWithNone(React.createElement(Timeline, { variant: "card", items: [{ title: "Step 1" }] })),
    /\brounded-none\b/,
  );
  assert.match(renderWithNone(React.createElement(Skeleton, { width: 100, height: 20 })), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(AccessDenied, { title: "Denied" })), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(Calendar, { defaultMonth: new Date(2026, 0, 1) })), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(Toast, { type: "info", message: "Saved" })), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(EmojiPicker, { onEmojiSelect: () => {} })), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(StickerPicker, { onStickerSelect: () => {} })), /\brounded-none\b/);
  assert.match(renderWithNone(React.createElement(MusicPlayer, { showPlaylist: false })), /\brounded-none\b/);
  assert.match(
    renderWithNone(React.createElement(Carousel, {}, React.createElement("div", {}, "Slide 1"))),
    /\brounded-none\b/,
  );
});

test("Nested UnderverseConfigProvider merges parent borderMode with child overrides", async () => {
  const { UnderverseConfigProvider } = await importTsModule(configPath);
  const Button = (await importTsModule(buttonPath)).default;
  const { Badge } = await importTsModule(badgePath);

  const html = renderToStaticMarkup(
    React.createElement(
      UnderverseConfigProvider,
      { config: { borderMode: "none" } },
      React.createElement(
        UnderverseConfigProvider,
        { config: { button: { borderMode: "pill" } } },
        React.createElement(Button, {}, "PillBtn"),
        React.createElement(Badge, {}, "NoneBadge"),
      ),
    ),
  );

  assert.match(html, /\brounded-full\b/);
  assert.match(html, /\brounded-none\b/);
});
