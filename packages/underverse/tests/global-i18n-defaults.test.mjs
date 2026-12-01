import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React, { renderToStaticMarkup } from "./helpers/workspace-react.mjs";
import { cleanup, render, within } from "@testing-library/react";
import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(() => cleanup());

const srcDir = path.resolve(import.meta.dirname, "../src");
const load = (rel) => importTsModule(path.join(srcDir, rel));

test("components resolve default labels via GlobalI18nConfig, locale translations, English fallback, and prop override", async () => {
  const { TranslationProvider } = await load("contexts/TranslationContext.tsx");
  const { DateRangePicker } = await load("components/DatePicker.tsx");
  const { LunarDateRangePicker } = await load("components/LunarDatePicker.tsx");
  const { default: TimePicker } = await load("components/TimePicker.tsx");
  const { default: MonthYearPicker } = await load("components/MonthYearPicker.tsx");
  const { SelectDropdown } = await load("components/DropdownMenu.tsx");
  const { SearchInput } = await load("components/Input.tsx");
  const { default: AccessDenied } = await load("components/AccessDenied.tsx");

  // 1. Default English fallback (no provider)
  const enHtml = renderToStaticMarkup(
    React.createElement(
      React.Fragment,
      null,
      React.createElement(DateRangePicker, { onChange: () => {} }),
      React.createElement(LunarDateRangePicker, { onChange: () => {} }),
      React.createElement(TimePicker, { variant: "inline", showPresets: true, showNow: true, success: true }),
      React.createElement(TimePicker, {}),
      React.createElement(MonthYearPicker, { variant: "inline" }),
      React.createElement(MonthYearPicker, {}),
      React.createElement(SelectDropdown, { options: ["A"], onChange: () => {} }),
      React.createElement(SearchInput, { mode: "button" }),
      React.createElement(AccessDenied, {}),
    ),
  );

  assert.match(enHtml, /placeholder="Select date range\.\.\."/);
  assert.match(enHtml, /Select lunar date range\.\.\./);
  assert.match(enHtml, /Select time/);
  assert.match(enHtml, /Morning/);
  assert.match(enHtml, /Afternoon/);
  assert.match(enHtml, /Evening/);
  assert.match(enHtml, /Night/);
  assert.match(enHtml, /Select month\/year/);
  assert.match(enHtml, /Select\.\.\./);
  assert.match(enHtml, /placeholder="Search…"/);
  assert.match(enHtml, /Access Restricted/);

  // 2. GlobalI18nConfig overrides take precedence over English fallbacks
  const customI18n = {
    dateRangePlaceholder: "Chọn khoảng ngày...",
    lunarDateRangePlaceholder: "Chọn khoảng ngày âm lịch...",
    selectTime: "Chọn thời gian",
    timePresetMorning: "Sáng",
    timePresetAfternoon: "Chiều",
    timePresetEvening: "Tối",
    timePresetNight: "Đêm",
    timeNow: "Hiện tại",
    clear: "Xóa",
    periodLabel: "Buổi",
    validTimeSelected: "Thời gian hợp lệ",
    selectMonthYear: "Chọn tháng/năm",
    monthLabel: "Tháng",
    yearLabel: "Năm",
    thisMonth: "Tháng này",
    done: "Xong",
    selectPlaceholder: "Chọn...",
    searchPlaceholder: "Tìm kiếm…",
    search: "Tìm kiếm",
    accessDeniedTitle: "Quyền truy cập bị hạn chế",
    accessDeniedDescription: "Bạn không có quyền truy cập khu vực này.",
  };

  render(
    React.createElement(
      TranslationProvider,
      { locale: "vi", i18n: customI18n },
      React.createElement(DateRangePicker, { onChange: () => {} }),
      React.createElement(LunarDateRangePicker, { onChange: () => {} }),
      React.createElement(TimePicker, { variant: "inline", showPresets: true, showNow: true, format: "12" }),
      React.createElement(TimePicker, { success: true }),
      React.createElement(MonthYearPicker, { variant: "inline" }),
      React.createElement(MonthYearPicker, {}),
      React.createElement(SelectDropdown, { options: ["A"], onChange: () => {} }),
      React.createElement(SearchInput, { mode: "button" }),
      React.createElement(AccessDenied, {}),
    ),
  );

  const body = within(window.document.body);
  assert.ok(body.getByPlaceholderText("Chọn khoảng ngày..."));
  assert.ok(body.getByText("Chọn khoảng ngày âm lịch..."));
  assert.ok(body.getByText("Chọn thời gian"));
  assert.ok(body.getByText("Sáng"));
  assert.ok(body.getByText("Chiều"));
  assert.ok(body.getByText("Tối"));
  assert.ok(body.getByText("Đêm"));
  assert.ok(body.getByText("Hiện tại"));
  assert.ok(body.getByText("Buổi"));
  assert.ok(body.getByText("Thời gian hợp lệ"));
  assert.ok(body.getByText("Chọn tháng/năm"));
  assert.ok(body.getByText("Tháng này"));
  assert.ok(body.getByText("Xong"));
  assert.ok(body.getByText("Chọn..."));
  assert.ok(body.getByPlaceholderText("Tìm kiếm…"));
  assert.ok(body.getByRole("button", { name: "Tìm kiếm" }));
  assert.ok(body.getByText("Quyền truy cập bị hạn chế"));
  assert.ok(body.getByText("Bạn không có quyền truy cập khu vực này."));

  cleanup();

  // 3. Explicit component props always take precedence over GlobalI18nConfig
  render(
    React.createElement(
      TranslationProvider,
      { locale: "vi", i18n: customI18n },
      React.createElement(DateRangePicker, { onChange: () => {}, placeholder: "Prop Date Range" }),
      React.createElement(LunarDateRangePicker, { onChange: () => {}, placeholder: "Prop Lunar Range" }),
      React.createElement(TimePicker, { placeholder: "Prop Time" }),
      React.createElement(MonthYearPicker, { placeholder: "Prop Month Year" }),
      React.createElement(SelectDropdown, { options: ["A"], onChange: () => {}, placeholder: "Prop Select" }),
      React.createElement(SearchInput, { placeholder: "Prop Search" }),
      React.createElement(AccessDenied, { title: "Prop Title", description: "Prop Desc" }),
    ),
  );

  assert.ok(body.getByPlaceholderText("Prop Date Range"));
  assert.ok(body.getByText("Prop Lunar Range"));
  assert.ok(body.getByText("Prop Time"));
  assert.ok(body.getByText("Prop Month Year"));
  assert.ok(body.getByText("Prop Select"));
  assert.ok(body.getByPlaceholderText("Prop Search"));
  assert.ok(body.getByText("Prop Title"));
  assert.ok(body.getByText("Prop Desc"));
});
