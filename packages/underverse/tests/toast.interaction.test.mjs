import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { cleanup, render } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(() => cleanup());

const toastModulePath = path.resolve(import.meta.dirname, "../src/components/Toast.tsx");

function TestToastConsumer({ addToast, toastOptions }) {
  React.useEffect(() => {
    addToast(toastOptions);
  }, [addToast, toastOptions]);
  return null;
}

test("Toast renders countdown progress bar by default", async () => {
  const { ToastProvider, useToast } = await importTsModule(toastModulePath);

  function Wrapper({ options }) {
    const { addToast } = useToast();
    return React.createElement(TestToastConsumer, { addToast, toastOptions: options });
  }

  const { container } = render(
    React.createElement(
      ToastProvider,
      null,
      React.createElement(Wrapper, { options: { type: "info", message: "Default toast" } })
    )
  );

  const progressBar = container.querySelector('[data-testid="toast-progress-bar"]');
  assert.ok(progressBar);
});

test("Toast hides countdown progress bar when showProgress: false is set per toast", async () => {
  const { ToastProvider, useToast } = await importTsModule(toastModulePath);

  function Wrapper({ options }) {
    const { addToast } = useToast();
    return React.createElement(TestToastConsumer, { addToast, toastOptions: options });
  }

  const { container } = render(
    React.createElement(
      ToastProvider,
      null,
      React.createElement(Wrapper, { options: { type: "info", message: "No progress bar", showProgress: false } })
    )
  );

  const progressBar = container.querySelector('[data-testid="toast-progress-bar"]');
  assert.equal(progressBar, null);
});

test("ToastProvider showProgress={false} hides countdown progress bar by default for all toasts", async () => {
  const { ToastProvider, useToast } = await importTsModule(toastModulePath);

  function Wrapper({ options }) {
    const { addToast } = useToast();
    return React.createElement(TestToastConsumer, { addToast, toastOptions: options });
  }

  const { container } = render(
    React.createElement(
      ToastProvider,
      { showProgress: false },
      React.createElement(Wrapper, { options: { type: "info", message: "Provider disabled progress" } })
    )
  );

  const progressBar = container.querySelector('[data-testid="toast-progress-bar"]');
  assert.equal(progressBar, null);
});

test("Per-toast showProgress: true overrides ToastProvider showProgress={false}", async () => {
  const { ToastProvider, useToast } = await importTsModule(toastModulePath);

  function Wrapper({ options }) {
    const { addToast } = useToast();
    return React.createElement(TestToastConsumer, { addToast, toastOptions: options });
  }

  const { container } = render(
    React.createElement(
      ToastProvider,
      { showProgress: false },
      React.createElement(Wrapper, { options: { type: "info", message: "Overridden toast", showProgress: true } })
    )
  );

  const progressBar = container.querySelector('[data-testid="toast-progress-bar"]');
  assert.ok(progressBar);
});

test("Toast respects time prop for countdown duration and progress bar", async () => {
  const { ToastProvider, useToast } = await importTsModule(toastModulePath);

  function Wrapper({ options }) {
    const { addToast } = useToast();
    return React.createElement(TestToastConsumer, { addToast, toastOptions: options });
  }

  const { container } = render(
    React.createElement(
      ToastProvider,
      null,
      React.createElement(Wrapper, { options: { type: "success", message: "Time prop toast", time: 3000 } })
    )
  );

  const toastEl = container.querySelector('[role="status"]');
  assert.ok(toastEl);
  assert.equal(toastEl.getAttribute("data-duration"), "3000");

  const progressBar = container.querySelector('[data-testid="toast-progress-bar"]');
  assert.ok(progressBar);
});

test("Toast with time: 0 is persistent and hides progress bar", async () => {
  const { ToastProvider, useToast } = await importTsModule(toastModulePath);

  function Wrapper({ options }) {
    const { addToast } = useToast();
    return React.createElement(TestToastConsumer, { addToast, toastOptions: options });
  }

  const { container } = render(
    React.createElement(
      ToastProvider,
      null,
      React.createElement(Wrapper, { options: { type: "info", message: "Persistent toast", time: 0 } })
    )
  );

  const toastEl = container.querySelector('[role="status"]');
  assert.ok(toastEl);
  assert.equal(toastEl.getAttribute("data-duration"), "0");

  const progressBar = container.querySelector('[data-testid="toast-progress-bar"]');
  assert.equal(progressBar, null);
});

test("ToastProvider time prop sets default countdown duration", async () => {
  const { ToastProvider, useToast } = await importTsModule(toastModulePath);

  function Wrapper({ options }) {
    const { addToast } = useToast();
    return React.createElement(TestToastConsumer, { addToast, toastOptions: options });
  }

  const { container } = render(
    React.createElement(
      ToastProvider,
      { time: 4000 },
      React.createElement(Wrapper, { options: { type: "info", message: "Inherited time toast" } })
    )
  );

  const toastEl = container.querySelector('[role="status"]');
  assert.ok(toastEl);
  assert.equal(toastEl.getAttribute("data-duration"), "4000");
});

test("Standalone Toast component renders with time prop and progress bar", async () => {
  const { Toast } = await importTsModule(toastModulePath);

  const { container } = render(
    React.createElement(Toast, {
      type: "success",
      message: "Standalone toast",
      time: 2500,
    })
  );

  const toastEl = container.querySelector('[role="status"]');
  assert.ok(toastEl);
  assert.equal(toastEl.getAttribute("data-duration"), "2500");

  const progressBar = container.querySelector('[data-testid="toast-progress-bar"]');
  assert.ok(progressBar);
});

