import assert from "node:assert/strict";
import { test } from "node:test";

import {
  coreRef,
  initialCatalog,
  projectTypes,
  rendererRef,
  templateId,
} from "../src/registry/catalog.ts";
import type { ProjectType } from "../src/registry/catalog.ts";
import {
  createRegistry,
  RegistryError,
  registry,
} from "../src/registry/registry.ts";

function ref(id: string, version = "1.0.0") {
  return { id, version };
}

function selection(
  type: ProjectType,
  modules: readonly ProjectType[] = [type],
) {
  return {
    templateRef: ref(templateId(type)),
    rendererRef,
    themeRef: ref("store-default"),
    moduleRefs: modules.map((id) => ref(id)),
  };
}

function rejects(
  run: () => unknown,
  code: RegistryError["code"],
  path?: string,
) {
  assert.throws(
    run,
    (error: unknown) =>
      error instanceof RegistryError &&
      error.code === code &&
      (path === undefined || error.path === path),
  );
}

const moduleSets: readonly (readonly ProjectType[])[] = [
  [],
  ...projectTypes.map((type) => [type]),
  ["physical", "digital"],
  ["physical", "services"],
  ["digital", "services"],
  projectTypes,
];

for (const type of projectTypes) {
  test(`Registry enforces all eight module combinations for ${type}`, () => {
    for (const modules of moduleSets) {
      const input = selection(type, modules);
      if (modules.length !== 1) {
        rejects(
          () => registry.resolve(input),
          modules.length ? "PROJECT_TYPE_CONFLICT" : "PROJECT_TYPE_REQUIRED",
        );
      } else if (modules[0] !== type) {
        rejects(() => registry.resolve(input), "PROJECT_TYPE_MISMATCH");
      } else {
        const snapshot = registry.resolve(input, { storedProjectType: type });
        assert.equal(snapshot.projectType, type);
        assert.deepEqual(snapshot.coreRef, coreRef);
        assert.deepEqual(snapshot.moduleRefs, input.moduleRefs);
        assert.deepEqual(snapshot.settingsSchemaVersions, {
          template: 1,
          theme: 1,
          modules: { [type]: 1 },
        });
      }
    }
  });
}

test("Registry derives project type and rejects a different stored type, duplicates and unknown modules", () => {
  const input = selection("services");
  rejects(
    () => registry.resolve(input, { storedProjectType: "physical" }),
    "PROJECT_TYPE_MISMATCH",
    "/templateRef",
  );
  rejects(
    () => registry.resolve({ ...input, projectType: "services" }),
    "INVALID_SELECTION",
  );
  rejects(
    () =>
      registry.resolve({
        ...input,
        moduleRefs: [ref("services"), ref("services", "1.1.0")],
      }),
    "PROJECT_TYPE_CONFLICT",
  );
  rejects(
    () => registry.resolve({ ...input, moduleRefs: [ref("service")] }),
    "VERSION_UNAVAILABLE",
  );
  rejects(
    () => registry.resolve({ ...input, moduleRefs: [ref("other")] }),
    "VERSION_UNAVAILABLE",
  );
  rejects(
    () =>
      registry.resolve({
        ...input,
        moduleRefs: [ref("services")],
        templateRef: ref("telegram-other-store"),
      }),
    "VERSION_UNAVAILABLE",
  );
  rejects(
    () => registry.resolve({ ...input, moduleRefs: "services" }),
    "INVALID_SELECTION",
  );
});

test("Registry applies valid overrides and returns isolated snapshots and manifest copies", () => {
  const fields = [{ key: "subject", label: "موضوع", required: true }];
  const input = {
    ...selection("services"),
    settings: {
      template: { displayName: "نمونه" },
      theme: { appearanceMode: "dark" },
      modules: { services: { requestFields: fields } },
    },
  };
  const result = registry.resolve(input);
  assert.deepEqual(result.settings.template, {
    displayName: "نمونه",
    description: "",
  });
  assert.equal(result.settings.theme.appearanceMode, "dark");
  assert.deepEqual(result.settings.modules.services, { requestFields: fields });
  const manifest = registry
    .list()
    .find(({ kind, id }) => kind === "template" && id === input.templateRef.id);
  assert.ok(manifest);
  manifest.defaults.displayName = "changed";
  result.settings.template.displayName = "changed";
  assert.ok(
    !Object.values(
      registry.resolve(selection("services")).settings.template,
    ).includes("changed"),
  );
  assert.equal(input.settings.template.displayName, "نمونه");
  const field = fields[0];
  assert.ok(field);
  field.label = "عنوان دیگر";
  assert.deepEqual(result.settings.modules.services, {
    requestFields: [{ key: "subject", label: "موضوع", required: true }],
  });
});

test("Registry rejects malformed, unrecognized and executable settings, bad colors and duplicate service keys", () => {
  const field = { key: "subject", label: "موضوع", required: true };
  const cases = [
    { template: { displayName: "   " } },
    { template: { description: "<script>alert(1)</script>" } },
    { template: { displayName: "ا".repeat(81) } },
    { template: { logoAssetId: "https://example.invalid/image.png" } },
    { template: { unknown: true } },
    { template: JSON.parse('{"__proto__":{"displayName":"bad"}}') },
    { theme: { css: "body{}" } },
    { theme: { appearanceMode: "system" } },
    {
      theme: {
        light: {
          surface: "red",
          text: "#000000",
          accent: "#000000",
          onAccent: "#FFFFFF",
        },
      },
    },
    {
      theme: {
        light: {
          surface: "#FFFFFF",
          text: "#EEEEEE",
          accent: "#000000",
          onAccent: "#FFFFFF",
        },
      },
    },
    {
      theme: {
        dark: {
          surface: "#000000",
          text: "#FFFFFF",
          accent: "#000000",
          onAccent: "#222222",
        },
      },
    },
    {
      modules: {
        services: { requestFields: [field, { ...field, label: "دوم" }] },
      },
    },
    {
      modules: {
        services: { requestFields: [{ ...field, required: "true" }] },
      },
    },
    {
      modules: { services: { requestFields: [{ ...field, key: "0invalid" }] } },
    },
    { modules: { digital: { deliveryHelpText: "wrong module" } } },
  ];
  for (const settings of cases) {
    rejects(
      () => registry.resolve({ ...selection("services"), settings }),
      "INVALID_SETTING",
    );
  }
  rejects(
    () =>
      registry.resolve({ ...selection("services"), settings: { theme: [] } }),
    "INVALID_SELECTION",
  );
  rejects(
    () =>
      registry.resolve({
        ...selection("physical"),
        settings: { modules: { physical: { shippingFields: ["unknown"] } } },
      }),
    "INVALID_SETTING",
  );
  rejects(
    () =>
      registry.resolve({
        ...selection("digital"),
        settings: { modules: { digital: { deliveryHelpText: 12 } } },
      }),
    "INVALID_SETTING",
  );
});

test("Registry preserves exact old versions and clones trusted manifest input", () => {
  const entries = initialCatalog();
  const original = entries.find(
    ({ manifest }) => manifest.kind === "module" && manifest.id === "digital",
  );
  assert.ok(original);
  const updated = structuredClone(original);
  updated.manifest = {
    ...updated.manifest,
    version: "1.1.0",
    settingsSchemaVersion: 2,
    defaults: { deliveryHelpText: "نسخهٔ تازه" },
  };
  const next = createRegistry([...entries, updated]);
  original.manifest.defaults.deliveryHelpText = "changed";
  assert.deepEqual(
    next.resolve(selection("digital")),
    registry.resolve(selection("digital")),
  );
  const result = next.resolve({
    ...selection("digital"),
    moduleRefs: [ref("digital", "1.1.0")],
  });
  assert.equal(result.settingsSchemaVersions.modules.digital, 2);
  assert.deepEqual(result.settings.modules.digital, {
    deliveryHelpText: "نسخهٔ تازه",
  });
  for (const version of ["1.2.0", "1.1.0-rc.1", "latest"]) {
    const code =
      version === "1.2.0" ? "VERSION_UNAVAILABLE" : "INVALID_SELECTION";
    rejects(
      () =>
        next.resolve({
          ...selection("digital"),
          moduleRefs: [ref("digital", version)],
        }),
      code,
    );
  }
});

test("Registry enforces both sides of compatibility and the pinned renderer and Commerce versions", () => {
  const entries = initialCatalog();
  const template = entries.find(
    ({ manifest }) =>
      manifest.kind === "template" && manifest.projectType === "physical",
  )?.manifest;
  const module = entries.find(
    ({ manifest }) => manifest.kind === "module" && manifest.id === "physical",
  )?.manifest;
  const theme = entries.find(
    ({ manifest }) => manifest.kind === "theme",
  )?.manifest;
  assert.ok(
    template?.kind === "template" &&
      module?.kind === "module" &&
      theme?.kind === "theme",
  );
  const rc = createRegistry([
    ...entries,
    { manifest: { ...module, version: "2.0.0" } },
    { manifest: { ...module, version: "1.1.0", templateRange: ">=2.0.0" } },
    { manifest: { ...module, version: "1.2.0", coreRange: ">=2.0.0" } },
    {
      manifest: {
        ...template,
        version: "1.1.0",
        coreRef: ref(coreRef.id, "2.0.0"),
      },
    },
    { manifest: { ...template, version: "1.2.0", rendererRange: ">=2.0.0" } },
    { manifest: { ...theme, version: "1.1.0", templateRange: ">=2.0.0" } },
  ]);
  const input = selection("physical");
  assert.deepEqual(rc.resolve(input), registry.resolve(input));
  for (const version of ["2.0.0", "1.1.0", "1.2.0"]) {
    rejects(
      () => rc.resolve({ ...input, moduleRefs: [ref("physical", version)] }),
      "INCOMPATIBLE_VERSION",
      "/moduleRefs/0",
    );
  }
  rejects(
    () => rc.resolve({ ...input, rendererRef: ref(rendererRef.id, "2.0.0") }),
    "INCOMPATIBLE_VERSION",
    "/rendererRef",
  );
  rejects(
    () =>
      rc.resolve({ ...input, templateRef: ref(input.templateRef.id, "1.2.0") }),
    "INCOMPATIBLE_VERSION",
    "/rendererRef",
  );
  rejects(
    () =>
      rc.resolve({ ...input, templateRef: ref(input.templateRef.id, "1.1.0") }),
    "INCOMPATIBLE_VERSION",
    "/coreRef",
  );
  rejects(
    () => rc.resolve({ ...input, themeRef: ref(input.themeRef.id, "1.1.0") }),
    "INCOMPATIBLE_VERSION",
    "/themeRef",
  );
});

test("Registry rejects duplicate releases, invalid manifest schemas, defaults and dangling references at initialization", () => {
  const entries = initialCatalog();
  const template = entries.find(
    ({ manifest }) => manifest.kind === "template",
  )?.manifest;
  assert.ok(template?.kind === "template");
  assert.throws(
    () =>
      createRegistry([
        ...entries,
        {
          manifest: {
            ...template,
            defaults: { ...template.defaults, description: "changed" },
          },
        },
      ]),
    /Duplicate Registry release/,
  );
  const invalidSchemaVersion = structuredClone(entries);
  assert.ok(invalidSchemaVersion[0]);
  Reflect.set(invalidSchemaVersion[0].manifest, "manifestSchemaVersion", 99);
  assert.throws(
    () => createRegistry(invalidSchemaVersion),
    /Invalid Registry release metadata/,
  );
  assert.throws(
    () =>
      createRegistry([
        { manifest: { ...template, settingsSchema: { type: "invalid" } } },
      ]),
    /schema is invalid/,
  );
  rejects(
    () =>
      createRegistry([
        { manifest: { ...template, defaults: { displayName: "" } } },
      ]),
    "INVALID_SETTING",
  );
  assert.throws(
    () =>
      createRegistry([{ manifest: { ...template, projectType: "digital" } }]),
    /Invalid template manifest/,
  );
  assert.throws(
    () => createRegistry([{ manifest: template }]),
    /Missing Registry release reference/,
  );
  const domain = entries.find(
    ({ manifest }) => manifest.kind === "module",
  )?.manifest;
  assert.ok(domain?.kind === "module");
  assert.throws(
    () =>
      createRegistry([
        { manifest: { ...domain, commerceCapability: "service-requests" } },
      ]),
    /Invalid domain module manifest/,
  );
});

test("Registry hides retired releases from new selections and denies blocked releases even for replay", () => {
  const entries = initialCatalog();
  const retired = entries.find(
    ({ manifest }) => manifest.kind === "module" && manifest.id === "physical",
  );
  const blocked = entries.find(
    ({ manifest }) => manifest.kind === "module" && manifest.id === "digital",
  );
  assert.ok(retired && blocked);
  retired.availability = "retired";
  blocked.availability = "blocked";
  const current = createRegistry(entries);
  assert.equal(current.list().length, 5);
  rejects(() => current.resolve(selection("physical")), "VERSION_UNAVAILABLE");
  assert.deepEqual(
    current.resolve(selection("physical"), { purpose: "existing" }),
    registry.resolve(selection("physical")),
  );
  rejects(
    () => current.resolve(selection("digital"), { purpose: "existing" }),
    "VERSION_UNAVAILABLE",
  );
  assert.deepEqual(
    current.resolve(selection("physical"), { purpose: "preview" }),
    registry.resolve(selection("physical")),
  );
  rejects(
    () => current.resolve(selection("digital"), { purpose: "preview" }),
    "VERSION_BLOCKED",
  );
});
