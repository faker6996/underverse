import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "calendar-timeline": "src/calendar-timeline/index.ts",
    "data-table": "src/data-table/index.ts",
    license: "src/license.ts",
    ueditor: "src/ueditor/index.ts",
  },
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  clean: true,
  external: ["react", "react-dom", "@underverse-ui/underverse"],
  esbuildOptions(options) {
    options.jsx = "automatic";
    options.jsxImportSource = "react";
  },
});
