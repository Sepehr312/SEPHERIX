import assert from "node:assert/strict";
import { test } from "node:test";
import { Ajv } from "ajv";
import {
  coreRef,
  initialCatalog,
  rendererRef,
  templateId,
} from "../src/registry/catalog.ts";
import {
  consoleCatalogSchema,
  readConsoleCatalog,
} from "../src/registry/console-catalog.ts";
import { createRegistry } from "../src/registry/registry.ts";

test("Console Registry catalog has an exact, limited DTO for the three independent projects", () => {
  const catalog = readConsoleCatalog();
  const labels = {
    physical: "فروشگاه محصولات فیزیکی",
    digital: "فروشگاه محصولات دیجیتال",
    services: "فروشگاه خدمات",
  };
  assert.deepEqual(catalog, {
    templates: (["physical", "digital", "services"] as const).map((type) => ({
      templateRef: { id: templateId(type), version: "1.0.0" },
      projectType: type,
      channel: "telegram",
      displayName: labels[type],
      options: [
        {
          coreRef,
          rendererRef,
          moduleRef: { id: type, version: "1.0.0" },
          themeRef: { id: "store-default", version: "1.0.0" },
          settingsSchemaVersions: { template: 1, module: 1, theme: 1 },
        },
      ],
    })),
  });
  const validate = new Ajv().compile(consoleCatalogSchema);
  assert.ok(validate(catalog), JSON.stringify(validate.errors));
  const first = catalog.templates[0];
  assert.ok(first);
  assert.equal(validate({ templates: [{ ...first, defaults: {} }] }), false);
  assert.equal(validate({ templates: [{ ...first, options: [] }] }), false);
});

test("Console Registry catalog omits templates whose release or required dependencies are retired or blocked", () => {
  for (const kind of ["template", "module", "theme"] as const) {
    for (const availability of ["retired", "blocked"] as const) {
      const entries = initialCatalog();
      const dependency = entries.find(({ manifest }) => manifest.kind === kind);
      assert.ok(dependency);
      dependency.availability = availability;
      const catalog = readConsoleCatalog(createRegistry(entries));
      assert.deepEqual(
        catalog.templates.map(({ projectType }) => projectType),
        kind === "theme" ? [] : ["digital", "services"],
        `${kind} ${availability}`,
      );
    }
  }
});

test("Console Registry catalog advertises only complete compatible version combinations", () => {
  const entries = initialCatalog();
  const template = entries.find(
    ({ manifest }) => manifest.kind === "template",
  )?.manifest;
  const domain = entries.find(
    ({ manifest }) => manifest.kind === "module",
  )?.manifest;
  const theme = entries.find(
    ({ manifest }) => manifest.kind === "theme",
  )?.manifest;
  assert.ok(
    template?.kind === "template" &&
      domain?.kind === "module" &&
      theme?.kind === "theme",
  );

  const withVersions = createRegistry([
    ...entries,
    {
      manifest: {
        ...template,
        version: "1.1.0",
        coreRef: { ...coreRef, version: "2.0.0" },
      },
    },
    { manifest: { ...template, version: "1.2.0", rendererRange: ">=2.0.0" } },
    { manifest: { ...domain, version: "1.1.0", settingsSchemaVersion: 2 } },
    { manifest: { ...domain, version: "1.2.0", coreRange: ">=2.0.0" } },
    { manifest: { ...domain, version: "1.3.0", rendererRange: ">=2.0.0" } },
    { manifest: { ...domain, version: "1.4.0", templateRange: ">=2.0.0" } },
    { manifest: { ...domain, version: "2.0.0" } },
    { manifest: { ...domain, version: "1.5.0" }, availability: "retired" },
    { manifest: { ...theme, version: "1.1.0" }, availability: "blocked" },
    { manifest: { ...theme, version: "1.2.0", templateRange: ">=2.0.0" } },
    { manifest: { ...theme, version: "1.3.0", rendererRange: ">=2.0.0" } },
    { manifest: { ...theme, version: "1.4.0", settingsSchemaVersion: 3 } },
  ]);
  const { templates } = readConsoleCatalog(withVersions);
  assert.equal(templates.length, 3);
  const physical = templates.find(
    ({ projectType }) => projectType === "physical",
  );
  assert.ok(physical);
  assert.equal(physical.templateRef.version, "1.0.0");
  assert.deepEqual(
    physical.options.map(({ moduleRef, themeRef, settingsSchemaVersions }) => [
      moduleRef.version,
      themeRef.version,
      settingsSchemaVersions.module,
      settingsSchemaVersions.theme,
    ]),
    [
      ["1.0.0", "1.0.0", 1, 1],
      ["1.0.0", "1.4.0", 1, 3],
      ["1.1.0", "1.0.0", 2, 1],
      ["1.1.0", "1.4.0", 2, 3],
    ],
  );
  for (const { templateRef, options } of templates) {
    for (const option of options) {
      assert.doesNotThrow(() =>
        withVersions.resolve({
          templateRef,
          moduleRefs: [option.moduleRef],
          themeRef: option.themeRef,
          rendererRef: option.rendererRef,
        }),
      );
    }
  }
});
