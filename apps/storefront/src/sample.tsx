import { useState } from "react";
import {
  listExperimentalPresets,
  previewRoutes,
  resolveThemeV3,
} from "../../api/src/registry/theme-v3.ts";
import { Storefront } from "./storefront.tsx";
import type { Mode, StorefrontModel } from "./model.ts";

const presets = listExperimentalPresets();
const labels = [
  "Pure Minimal",
  "Floating Glass",
  "Editorial Premium",
  "Compact",
  "Showcase",
];
const images = import.meta.glob<string>("./sample-assets/*.png", {
  eager: true,
  import: "default",
  query: "?url",
});
const assets = new Map(
  Object.entries(images).map(([path, url]) => [
    path.split("/").at(-1)!.replace(".png", ""),
    url,
  ]),
);
const params = new URLSearchParams(location.search);
const testRoutes = new Map(
  ["test-fourth", "test-fifth"]
    .slice(
      0,
      params.get("test-navigation") === "5"
        ? 2
        : params.get("test-navigation") === "4"
          ? 1
          : 0,
    )
    .map((id) => [
      id,
      <section key={id} aria-label={id}>
        مسیر آزمایشی {id}
      </section>,
    ]),
);
const physicalCatalog: StorefrontModel["catalog"] = {
  banner: {
    title: "دفترها برای ایده‌های تازه",
    action: "مشاهده",
    categoryId: "notebooks",
    asset: "banner",
  },
  categories: [
    { id: "notebooks", name: "دفتر", asset: "notebooks" },
    { id: "writing", name: "نوشت‌افزار", asset: "writing" },
    { id: "desk", name: "رومیزی", asset: "desk" },
    { id: "accessories", name: "ملزومات", asset: "accessories" },
  ],
  items: [
    {
      id: "green",
      categoryId: "notebooks",
      name: "دفتر سیمی سبز",
      asset: "green",
      priceLabel: "۱۶۵٬۰۰۰ تومان",
    },
    {
      id: "beige",
      categoryId: "notebooks",
      name: "دفتر یادداشت بژ",
      asset: "beige",
      priceLabel: "۱۳۸٬۰۰۰ تومان",
    },
    {
      id: "holder",
      categoryId: "desk",
      name: "جامدادی رومیزی کرم",
      asset: "holder",
      priceLabel: "۱۹۹٬۰۰۰ تومان",
    },
    {
      id: "pen",
      categoryId: "writing",
      name: "خودنویس مشکی کلاسیک",
      asset: "pen",
      priceLabel: "۳۴۰٬۰۰۰ تومان",
    },
  ],
};

function sampleModel(presetId: string, mode: Mode | "auto"): StorefrontModel {
  const classic = presetId === "classic";
  const preset = presets.find(({ id }) => id === presetId) ?? presets[1]!;
  const intensity = params.get("glass");
  const glassIntensity =
    intensity === null
      ? undefined
      : Math.min(100, Math.max(0, Math.round(Number(intensity) || 0)));
  const { snapshot } = resolveThemeV3(
    {
      sourcePreset: { id: preset.id, version: preset.version },
      globalOverrides: {
        appearanceMode: mode,
        light: {
          surface: classic ? "#EEF6F3" : "#F6F3EA",
          text: classic ? "#152A56" : "#272921",
          accent: classic ? "#152A56" : "#365B32",
          onAccent: "#FFFFFF",
        },
        dark: {
          surface: classic ? "#111D31" : "#232524",
          text: classic ? "#EAF2FF" : "#F4F1E7",
          accent: classic ? "#BDD7FD" : "#B7D89F",
          onAccent: "#20271D",
        },
      },
      components: {
        banner: classic
          ? { presentation: "free", layout: "wide" }
          : {
              colors: {
                surface: { light: "#E9DFCF", dark: "#E9DFCF" },
                text: { light: "#25251D", dark: "#25251D" },
                accent: { light: "#365B32", dark: "#365B32" },
                onAccent: { light: "#FFFFFF", dark: "#FFFFFF" },
              },
            },
        buttons: classic
          ? { presentation: "free" }
          : {
              colors: {
                surface: { light: "#E9DFCF", dark: "#E9DFCF" },
                text: { light: "#25251D", dark: "#25251D" },
                accent: { light: "#365B32", dark: "#365B32" },
                onAccent: { light: "#FFFFFF", dark: "#FFFFFF" },
              },
              presentation: "free",
            },
        card: {
          ...(glassIntensity === undefined
            ? {}
            : { surface: "glass", glassIntensity }),
          ...(classic ||
          params.has("test-horizontal") ||
          params.has("test-card-layout")
            ? { layout: "horizontal" }
            : {}),
          ...(params.has("test-divider")
            ? { presentation: "divider", border: "strong" }
            : {}),
          ...(params.has("test-color")
            ? { colors: { accent: { light: "#483377", dark: "#EAC4FC" } } }
            : {}),
        },
        categories: {
          ...(classic
            ? { layout: "list", presentation: "free" }
            : preset.id === "floating-glass"
              ? { radius: "medium" }
              : {}),
          ...(params.has("test-horizontal") ? { layout: "horizontal" } : {}),
        },
        ...(preset.id === "floating-glass"
          ? {
              header: { presentation: "free", layout: "standard" },
            }
          : {}),
        ...(preset.id === "floating-glass" || params.has("test-nav-layout")
          ? {
              navigation: {
                ...(preset.id === "floating-glass"
                  ? { radius: "large", surface: "glass" }
                  : {}),
                ...(params.has("test-nav-layout")
                  ? { layout: "flexible" }
                  : {}),
              },
            }
          : {}),
      },
    },
    "physical",
    previewRoutes,
  );
  if (!snapshot) throw new Error("Invalid stationery preview fixture");
  const { resolved, navigation } = snapshot;
  return {
    modelVersion: 3,
    rendererRef: { id: "telegram-storefront", version: "1.2.0" },
    storefront: {
      ...resolved,
      components:
        resolved.components as StorefrontModel["storefront"]["components"],
      themeSchemaVersion: 3,
      displayName: "نوشتار",
      description: "",
      logoAsset: "sample-logo",
      navigationStatus: "ready",
      navigation: [
        ...navigation,
        ...(classic && !testRoutes.size
          ? [
              { routeId: "products", label: "محصولات", icon: "shopping-bag" },
              { routeId: "account", label: "حساب", icon: "user-round" },
            ]
          : []),
        ...Array.from(testRoutes.keys(), (routeId) => ({
          routeId,
          label: routeId,
          icon: "list",
        })),
      ],
    },
    catalog: params.has("empty")
      ? { categories: [], items: [] }
      : physicalCatalog,
  };
}

export function Sample() {
  const [preset, setPreset] = useState(
    params.get("preset") ?? "floating-glass",
  );
  const [mode, setMode] = useState<Mode | "auto">("auto");
  return (
    <>
      {!params.has("clean") && (
        <aside className="sample-controls" dir="rtl" aria-label="تنظیمات نمونه">
          <label>
            ظاهر{" "}
            <select
              value={preset}
              onChange={(event) => setPreset(event.target.value)}
            >
              <option value="classic">کلاسیک</option>
              {presets.map(({ id }, index) => (
                <option key={id} value={id}>
                  {labels[index]}
                </option>
              ))}
            </select>
          </label>
          <label>
            حالت{" "}
            <select
              value={mode}
              onChange={(event) => setMode(event.target.value as Mode | "auto")}
            >
              <option value="auto">خودکار</option>
              <option value="light">روز</option>
              <option value="dark">شب</option>
            </select>
          </label>
        </aside>
      )}
      <Storefront
        key={`${mode}-${preset === "classic"}`}
        model={sampleModel(preset, mode)}
        assets={assets}
        classicHome={
          preset === "classic"
            ? {
                attribution: {
                  canRemove: params.has("test-purchased"),
                  hidden: params.has("test-hide-attribution"),
                  href: params.get("test-attribution-link") ?? undefined,
                },
              }
            : undefined
        }
        extraRoutes={testRoutes}
      />
    </>
  );
}
