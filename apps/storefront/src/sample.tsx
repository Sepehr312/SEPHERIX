import { useState } from "react";
import {
  listExperimentalPresets,
  listPhysicalHomePresets,
  previewRoutes,
  resolveThemeV3,
} from "../../api/src/registry/theme-v3.ts";
import { Storefront } from "./storefront.tsx";
import type { Mode, StorefrontModel } from "./model.ts";

const historicalPresets = listExperimentalPresets();
const presets = listPhysicalHomePresets();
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
const campaignEndsAt = Date.now() + (16 * 3600 + 43 * 60 + 58) * 1000;

function sampleModel(presetId: string, mode: Mode | "auto"): StorefrontModel {
  const preset =
    historicalPresets.find(({ id }) => id === presetId) ??
    historicalPresets[1]!;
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
          surface: "#F6F3EA",
          text: "#272921",
          accent: "#365B32",
          onAccent: "#FFFFFF",
        },
        dark: {
          surface: "#232524",
          text: "#F4F1E7",
          accent: "#B7D89F",
          onAccent: "#20271D",
        },
      },
      components: {
        banner: {
          colors: {
            surface: { light: "#E9DFCF", dark: "#E9DFCF" },
            text: { light: "#25251D", dark: "#25251D" },
            accent: { light: "#365B32", dark: "#365B32" },
            onAccent: { light: "#FFFFFF", dark: "#FFFFFF" },
          },
        },
        buttons: {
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
          ...(params.has("test-horizontal") || params.has("test-card-layout")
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
          ...(preset.id === "floating-glass" ? { radius: "medium" } : {}),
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

const titles = {
  essential: [
    "دفترهای با کیفیت",
    "برای مطالعه، برنامه‌ریزی و یادداشت روزانه",
    "مشاهده",
  ],
  premium: [
    "لوازم تحریر با کیفیت",
    "همراه مطمئن در مطالعه و کار",
    "خرید از مجموعه",
  ],
  marketplace: ["", "", ""],
  campaign: [
    "جشنواره تابستانه نوشتار",
    "منتخب لوازم تحریر برای شروعی تازه",
    "مشاهده پیشنهادها",
  ],
  boutique: ["مجموعه دفترها", "طراحی ساده برای هر سبک نوشتن", "مشاهده مجموعه"],
};

const palettes = {
  olive: {
    light: {
      surface: "#F9F7F2",
      text: "#1D2118",
      accent: "#444D23",
      onAccent: "#FFFFFF",
    },
    dark: {
      surface: "#211F19",
      text: "#FAF4E8",
      accent: "#D3D99B",
      onAccent: "#232615",
    },
  },
  slate: {
    light: {
      surface: "#F4F6F9",
      text: "#1E2834",
      accent: "#344E68",
      onAccent: "#FFFFFF",
    },
    dark: {
      surface: "#1B242F",
      text: "#F0F6FF",
      accent: "#B7D7F9",
      onAccent: "#162637",
    },
  },
};

const navigationOrders = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 1, 0],
  [2, 0, 1],
];

function homeModel(
  preset: (typeof presets)[number],
  mode: Mode | "auto",
  displayName: string,
  palette: keyof typeof palettes,
  order: number,
): StorefrontModel {
  const { snapshot } = resolveThemeV3(
    {
      sourcePreset: { id: preset.id, version: preset.version },
      globalOverrides: { ...palettes[palette], appearanceMode: mode },
    },
    "physical",
    previewRoutes,
  );
  if (!snapshot) throw new Error("Invalid physical home preview");
  const [title, description, action] = titles[preset.id];
  const catalog = {
    ...physicalCatalog,
    banner: {
      title: title!,
      description,
      action: action!,
      categoryId: "notebooks",
      asset: preset.id === "boutique" ? "green" : "banner",
    },
    notice: "ارسال به سراسر کشور",
    ...(preset.id === "campaign"
      ? { campaign: { badge: "تا ۳۰٪ تخفیف", endsAt: campaignEndsAt } }
      : {}),
  };
  return {
    modelVersion: 3,
    rendererRef: { id: "telegram-storefront", version: "1.2.0" },
    storefront: {
      ...snapshot.resolved,
      themeSchemaVersion: 3,
      homePreset: preset.id,
      displayName,
      description: "فروشگاه لوازم تحریر",
      logoAsset: "sample-logo",
      navigationStatus: "ready",
      navigation: navigationOrders[order]!.map(
        (index) => snapshot.navigation[index]!,
      ),
    },
    catalog: params.has("empty") ? { categories: [], items: [] } : catalog,
  };
}

export function Sample() {
  const initialPreset = params.get("preset");
  const historical = historicalPresets.find(({ id }) => id === initialPreset);
  const [preset, setPreset] = useState(initialPreset ?? "essential");
  const [mode, setMode] = useState<Mode | "auto">("auto");
  const [name, setName] = useState("نوشتار");
  const [palette, setPalette] = useState<keyof typeof palettes>("olive");
  const [order, setOrder] = useState(0);
  const selected = presets.find(({ id }) => id === preset) ?? presets[0]!;
  const model =
    historical && preset === historical.id
      ? sampleModel(historical.id, mode)
      : homeModel(selected, mode, name.trim() || "نوشتار", palette, order);
  if (!historical) {
    model.storefront.navigation.push(
      ...Array.from(testRoutes.keys(), (routeId) => ({
        routeId,
        label: routeId,
        icon: "list",
      })),
    );
  }
  return (
    <>
      {!params.has("clean") && !historical && (
        <aside className="sample-controls" dir="rtl" aria-label="تنظیمات نمونه">
          <label>
            ظاهر{" "}
            <select
              value={selected.id}
              onChange={(event) => setPreset(event.target.value)}
            >
              {presets.map(({ id }) => (
                <option key={id} value={id}>
                  {id[0]!.toUpperCase() + id.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label>
            نام فروشگاه{" "}
            <input
              value={name}
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label>
            رنگ‌بندی{" "}
            <select
              value={palette}
              onChange={(event) =>
                setPalette(event.target.value === "slate" ? "slate" : "olive")
              }
            >
              <option value="olive">زیتونی</option>
              <option value="slate">آبی خاکستری</option>
            </select>
          </label>
          <label>
            ترتیب ناوبری پایین{" "}
            <select
              value={order}
              onChange={(event) => setOrder(Number(event.target.value))}
            >
              {navigationOrders.map((indices, index) => (
                <option key={index} value={index}>
                  {indices
                    .map(
                      (position) => ["خانه", "دسته‌بندی", "سبد خرید"][position],
                    )
                    .join("، ")}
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
        key={`${preset}-${mode}`}
        model={model}
        assets={assets}
        extraRoutes={testRoutes}
      />
    </>
  );
}
