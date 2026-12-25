import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
});
after(() => server.close());
const ui = await server.ssrLoadModule("/src/ui/components.tsx");
const render = (component, props, children) =>
  renderToStaticMarkup(createElement(component, props, children));

test("buttons have native action, selection, and loading semantics", () => {
  const button = render(
    ui.PrimaryButton,
    { loading: true, "aria-pressed": true },
    "Save",
  );
  assert.match(button, /type="button"/);
  assert.match(button, /disabled=""/);
  assert.match(button, /aria-busy="true"/);
  assert.match(button, /aria-pressed="true"/);
  assert.match(button, /Save/);
  assert.match(
    render(ui.IconButton, { "aria-label": "Close" }),
    /aria-label="Close"/,
  );
  assert.match(render(ui.SecondaryButton, { type: "submit" }), /type="submit"/);
});

test("fields associate distinct labels and messages", () => {
  const markup = render(Fragment, {}, [
    createElement(ui.TextInput, {
      key: "a",
      label: "Name",
      error: "Required",
      "aria-describedby": "help",
    }),
    createElement(ui.SearchInput, {
      key: "b",
      label: "Search",
      hint: "Find a template",
    }),
    createElement(
      ui.Select,
      { key: "c", label: "Type" },
      createElement("option", null, "Shop"),
    ),
  ]);
  const ids = [...markup.matchAll(/<label for="([^"]+)"/g)].map(
    (match) => match[1],
  );
  assert.equal(new Set(ids).size, 3);
  assert.match(markup, /aria-invalid="true"/);
  assert.ok(markup.includes(`aria-describedby="help ${ids[0]}-message"`));
  assert.ok(markup.includes(`id="${ids[1]}-message"`));
  assert.match(markup, /type="search"/);
});

test("choices, feedback and progress expose their native or ARIA semantics", () => {
  assert.match(
    render(ui.Switch, { label: "Alerts", defaultChecked: true }),
    /role="switch"/,
  );
  assert.match(
    render(ui.Radio, { label: "Grid", name: "layout" }),
    /type="radio"/,
  );
  assert.match(
    render(ui.Checkbox, { label: "Preview", disabled: true }),
    /disabled=""/,
  );
  assert.match(render(ui.Toast, { message: "Saved" }), /role="status">Saved/);
  assert.match(
    render(ui.ErrorState, { title: "Retry" }, "Failed"),
    /role="alert"/,
  );
  assert.match(
    render(ui.ProgressIndicator, { label: "Build", value: 40 }),
    /value="40"/,
  );
  assert.doesNotMatch(
    render(ui.ProgressIndicator, { label: "Build" }),
    /value=/,
  );
  assert.match(render(ui.Skeleton), /aria-hidden="true"/);
});
