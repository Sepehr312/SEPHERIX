import assert from "node:assert/strict";
import test from "node:test";
import { projectTypes, templateId } from "../src/registry/catalog.ts";
import {
  createVisualBuilderRegistry,
  rendererV3Ref,
} from "../src/registry/experimental.ts";
import { registry, RegistryError } from "../src/registry/registry.ts";
import {
  effectiveNavigation,
  listExperimentalPresets,
  listPhysicalHomePresets,
  physicalHomeDestinations,
  type ThemeV3Snapshot,
} from "../src/registry/theme-v3.ts";

const staged = createVisualBuilderRegistry();
const sourcePreset = { id: "floating-glass", version: "1.0.0" };
function selection(
  type: (typeof projectTypes)[number] = "physical",
  edits: Record<string, unknown> = { sourcePreset },
) {
  return {
    templateRef: {
      id: templateId(type),
      version: "1.2.0",
    },
    moduleRefs: [{ id: type, version: "1.0.0" }],
    rendererRef: rendererV3Ref,
    themeRef: { id: "store-default", version: "3.0.0" },
    settings: { theme: edits },
  };
}

function resolve(edits: Record<string, unknown>, previous?: ThemeV3Snapshot) {
  return staged.resolve(selection("physical", edits), {
    storedThemeV3: previous,
  }).settings.theme as ThemeV3Snapshot;
}

test("redesigned physical presets pin advanced appearance while preserving saved legacy overrides", () => {
  const legacy = resolve({
    sourcePreset,
    components: { card: { radius: "none" } },
  });
  for (const { id, version, base } of listPhysicalHomePresets()) {
    const historical = resolve({ sourcePreset: { id, version: "1.0.0" } });
    assert.equal(historical.sourcePreset.version, "1.0.0");
    assert.deepEqual(
      resolve({ sourcePreset: historical.sourcePreset }, historical),
      historical,
    );
    assert.notDeepEqual(historical.resolved.light, base.light);
    const navigation = [...historical.navigation, ...physicalHomeDestinations];
    assert.deepEqual(
      resolve({ sourcePreset: { id, version }, navigation }).navigation,
      navigation,
    );
    assert.throws(
      () => resolve({ sourcePreset: historical.sourcePreset, navigation }),
      RegistryError,
    );
    const ref = { id, version };
    const edits = {
      sourcePreset: ref,
      globalOverrides: { appearanceMode: "dark" },
    };
    const updated = resolve(edits, legacy);
    assert.deepEqual(updated.base, base);
    assert.deepEqual(updated.components, {});
    assert.equal(updated.resolved.appearanceMode, "dark");
    assert.throws(
      () => staged.resolve(selection("digital", edits)),
      RegistryError,
    );
    assert.throws(
      () =>
        resolve({ ...edits, components: { header: { layout: "standard" } } }),
      RegistryError,
    );
    assert.throws(
      () => resolve({ ...edits, globalOverrides: { glassIntensity: 50 } }),
      RegistryError,
    );
    assert.deepEqual(
      resolve({ sourcePreset, components: legacy.components }, legacy),
      legacy,
    );
  }
});

test("five exact experimental presets resolve independently of the three store types", () => {
  const presets = listExperimentalPresets();
  assert.equal(presets.length, 5);
  assert.equal(
    registry.list().some((manifest) => manifest.settingsSchemaVersion === 3),
    false,
  );
  for (const type of projectTypes) {
    for (const { id, version, base } of presets) {
      const input = selection(type, { sourcePreset: { id, version } });
      assert.throws(() => registry.resolve(input), RegistryError);
      const result = staged.resolve(input);
      const theme = result.settings.theme as ThemeV3Snapshot;
      assert.equal(result.projectType, type);
      assert.equal(result.settingsSchemaVersions.theme, 3);
      assert.deepEqual(theme.base, base);
      assert.deepEqual(
        theme.navigation.map(({ routeId }) => routeId),
        ["catalog", "categories", "cart"],
      );
      assert.equal(
        theme.navigation[2]?.label,
        type === "services" ? "انتخاب‌های خدمات" : "سبد خرید",
      );
      assert.equal(Object.keys(theme.resolved.components).length, 6);
    }
  }
});

test("visual overrides resolve independently and reset against the pinned preset", () => {
  const edits = {
    sourcePreset,
    globalOverrides: { glassIntensity: 100, light: { accent: "#102040" } },
    components: {
      card: {
        layout: "horizontal",
        presentation: "free",
        surface: "glass",
        glassIntensity: 0,
        colors: { accent: { light: "#006633", dark: "#b1ffcc" } },
      },
      header: { surface: "normal" },
      banner: { radius: "large", border: "strong", shadow: "medium" },
      buttons: { layout: "full-width" },
      categories: { layout: "list" },
      navigation: { layout: "flexible" },
    },
  };
  const theme = resolve(edits);
  const card = theme.resolved.components.card;
  assert.ok(card);
  assert.equal(card.layout, "horizontal");
  assert.equal(card.presentation, "free");
  assert.equal(card.surface, "glass");
  assert.equal(card.effectiveGlassIntensity, 0);
  assert.equal(card.light.accent, "#006633");
  assert.equal(card.dark.accent, "#B1FFCC");
  assert.equal(theme.resolved.components.header?.effectiveGlassIntensity, 0);
  assert.equal(theme.resolved.components.header?.glassIntensity, 100);
  assert.equal(
    theme.resolved.components.navigation?.effectiveGlassIntensity,
    100,
  );
  const reset = resolve(
    {
      globalOverrides: edits.globalOverrides,
      components: {
        card: { layout: "horizontal", presentation: "free", surface: "glass" },
      },
    },
    theme,
  );
  assert.equal(reset.resolved.components.card?.effectiveGlassIntensity, 100);
  assert.equal(reset.resolved.components.card?.light.accent, "#102040");
  assert.equal(reset.resolved.components.header?.surface, "glass");
  assert.deepEqual(reset.base, theme.base);
  const switched = resolve(
    { sourcePreset: { id: "compact", version: "1.0.0" } },
    reset,
  );
  assert.deepEqual(switched.navigation, reset.navigation);
  assert.deepEqual(switched.components, {});
  assert.deepEqual(switched.globalOverrides, {});
});

test("rejects forged snapshots, unknown values and contrast failures in both modes", () => {
  for (const edits of [
    { base: {} },
    { resolved: {} },
    { css: "body {}" },
    { sourcePreset: { id: "floating-glass", version: "9.0.0" } },
    { components: { header: { layout: "grid" } } },
    { components: { header: { glassIntensity: 101 } } },
    { components: { header: { glassIntensity: 2.5 } } },
    { components: { header: { glassIntensity: -1 } } },
    { components: { card: { surface: "blur" } } },
    { globalOverrides: { light: { accent: "#FFFFFF" } } },
    {
      components: {
        buttons: { colors: { text: { light: "#181818", dark: "#181818" } } },
      },
    },
  ]) {
    assert.throws(() => resolve({ sourcePreset, ...edits }), RegistryError);
  }
});

test("navigation checks size, normalized labels, unique routes and available capability", () => {
  const theme = resolve({ sourcePreset });
  const [home, categories, cart] = theme.navigation;
  assert.ok(home && categories && cart);
  const reordered = resolve(
    { navigation: [cart, { ...home, label: "  خانه  " }, categories] },
    theme,
  );
  assert.deepEqual(reordered.navigation, [cart, home, categories]);
  const wallet = { routeId: "wallet", label: "Wallet", icon: "list" };
  const orders = { routeId: "orders", label: "Orders", icon: "list" };
  for (const navigation of [
    [home, cart],
    [home, categories, cart, wallet],
    [home, categories, cart, wallet, orders],
    [home, categories, cart, wallet, orders, home],
    [home, categories, home],
    [home, cart, { ...categories, label: home.label }],
    [home, cart, { ...categories, label: "＜b＞" }],
    [home, cart, { ...categories, label: "x".repeat(25) }],
    [home, cart, { ...categories, icon: "script" }],
    [home, cart, { ...categories, url: "https://example.invalid" }],
  ]) {
    assert.throws(() => resolve({ navigation }, theme), RegistryError);
  }
  assert.deepEqual(
    effectiveNavigation(reordered.navigation, ["catalog", "cart"]),
    {
      status: "fallback",
      items: [],
    },
  );
  assert.deepEqual(
    effectiveNavigation(reordered.navigation, ["catalog", "categories"]),
    {
      status: "unavailable",
      items: [],
    },
  );
});
