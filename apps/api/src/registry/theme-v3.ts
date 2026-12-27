import type { AnySchemaObject } from "ajv";
import { closedObject, type ProjectType, type ReleaseRef } from "./catalog.ts";
import { contrast } from "./contrast.ts";

const modes = ["light", "dark"] as const;
const roles = ["surface", "text", "accent", "onAccent"] as const;
type Mode = (typeof modes)[number];
type Role = (typeof roles)[number];
type Palette = Record<Role, string>;
type Color = Role | Record<Mode, string>;

const layouts = {
  header: ["compact", "standard"],
  banner: ["wide", "media"],
  categories: ["grid", "list", "horizontal"],
  card: ["grid", "list", "horizontal"],
  buttons: ["inline", "full-width"],
  navigation: ["equal", "flexible"],
} as const;

type Section = keyof typeof layouts;
type Component = {
  presentation: "boxed" | "divider" | "free";
  surface: "normal" | "glass";
  glassIntensity: number;
  layout: string;
  radius: "none" | "small" | "medium" | "large";
  border: "none" | "subtle" | "strong";
  shadow: "none" | "low" | "medium";
  colors: Record<Role, Color>;
};
type Global = Record<Mode, Palette> & {
  appearanceMode: Mode | "auto";
  glassIntensity: number;
};
type Base = Global & { components: Record<Section, Component> };
type Overrides = {
  [K in keyof Global]?: K extends Mode ? Partial<Palette> : Global[K];
};
type ComponentOverrides = Partial<Omit<Component, "colors">> & {
  colors?: Partial<Component["colors"]>;
};

const destinations = {
  catalog: { icon: "house", label: "خانه" },
  categories: { icon: "layout-grid", label: "دسته‌بندی" },
  cart: { icon: "shopping-cart", label: "سبد خرید" },
  search: { icon: "search", label: "جست‌وجو" },
  products: { icon: "list", label: "محصولات" },
} as const;
type Route = keyof typeof destinations;
export const previewRoutes = Object.freeze([
  "catalog",
  "categories",
  "cart",
] as const);
type Item = { routeId: Route; label: string; icon: string };
export const physicalHomeDestinations = [
  { routeId: "search", ...destinations.search },
  { routeId: "products", ...destinations.products },
] as const satisfies readonly Item[];

export function routesForPhysicalHome(
  routes: readonly Route[],
): readonly Route[] {
  return [...routes, ...physicalHomeDestinations.map(({ routeId }) => routeId)];
}
type Edits = {
  sourcePreset?: ReleaseRef;
  globalOverrides?: Overrides;
  components?: Partial<Record<Section, ComponentOverrides>>;
  navigation?: Item[];
};

const sections = Object.keys(layouts) as Section[];
const hex = { type: "string", pattern: "^#[0-9A-Fa-f]{6}$" };
const intensity = { type: "integer", minimum: 0, maximum: 100 };
const ref = closedObject({
  id: { type: "string", maxLength: 64, pattern: "^[a-z][a-z0-9-]*$" },
  version: {
    type: "string",
    maxLength: 48,
    pattern: "^[0-9]+\\.[0-9]+\\.[0-9]+$",
  },
});
const paletteOverrides = closedObject(
  Object.fromEntries(roles.map((role) => [role, hex])),
  [],
);
const color = {
  anyOf: [{ enum: roles }, closedObject({ light: hex, dark: hex })],
};
const icons = [
  "house",
  "layout-grid",
  "shopping-cart",
  "list",
  "shopping-bag",
  "tags",
  "search",
];

export const themeV3Schema = closedObject(
  {
    sourcePreset: ref,
    globalOverrides: closedObject(
      {
        appearanceMode: { enum: ["auto", ...modes] },
        glassIntensity: intensity,
        light: paletteOverrides,
        dark: paletteOverrides,
      },
      [],
    ),
    components: closedObject(
      Object.fromEntries(
        sections.map((section): [Section, AnySchemaObject] => [
          section,
          closedObject(
            {
              presentation: { enum: ["boxed", "divider", "free"] },
              surface: { enum: ["normal", "glass"] },
              glassIntensity: intensity,
              layout: { enum: layouts[section] },
              radius: { enum: ["none", "small", "medium", "large"] },
              border: { enum: ["none", "subtle", "strong"] },
              shadow: { enum: ["none", "low", "medium"] },
              colors: closedObject(
                Object.fromEntries(roles.map((role) => [role, color])),
                [],
              ),
            },
            [],
          ),
        ]),
      ),
      [],
    ),
    navigation: {
      type: "array",
      minItems: 3,
      maxItems: 5,
      items: closedObject({
        routeId: { enum: Object.keys(destinations) },
        label: {
          type: "string",
          maxLength: 128,
          pattern: "^[^<>\\u0000-\\u001F\\u007F-\\u009F]+$",
        },
        icon: { enum: icons },
      }),
    },
  },
  [],
);

const sharedColors = {
  surface: "surface",
  text: "text",
  accent: "accent",
  onAccent: "onAccent",
} as const;
const global: Global = {
  appearanceMode: "auto",
  glassIntensity: 0,
  light: {
    surface: "#FFFFFF",
    text: "#181818",
    accent: "#15356F",
    onAccent: "#FFFFFF",
  },
  dark: {
    surface: "#181818",
    text: "#FFFFFF",
    accent: "#B8CEFF",
    onAccent: "#181818",
  },
};

function preset<const Id extends string>(
  id: Id,
  overrides: Partial<Record<Section, Partial<Component>>>,
  glassIntensity = 0,
) {
  const components = {} as Record<Section, Component>;
  for (const section of sections) {
    components[section] = {
      presentation: "boxed",
      surface: "normal",
      glassIntensity,
      layout: layouts[section][0],
      radius: "small",
      border: "subtle",
      shadow: "none",
      colors: sharedColors,
      ...overrides[section],
    };
  }
  return {
    id,
    version: "1.0.0",
    manifestSchemaVersion: 1,
    themeSchemaVersion: 3,
    rendererRange: "=1.2.0",
    base: { ...global, glassIntensity, components } satisfies Base,
  };
}

const presets = [
  preset("pure-minimal", { card: { layout: "list", presentation: "divider" } }),
  preset(
    "floating-glass",
    {
      header: { surface: "glass" },
      navigation: { surface: "glass" },
      card: { radius: "large" },
    },
    35,
  ),
  preset("editorial-premium", {
    header: { layout: "standard" },
    banner: { layout: "media", presentation: "free" },
    card: { layout: "horizontal" },
  }),
  preset("compact", {
    categories: { layout: "horizontal" },
    card: { radius: "none" },
  }),
  preset("showcase", {
    banner: { radius: "large", shadow: "medium" },
    navigation: { layout: "flexible" },
    buttons: { layout: "full-width" },
  }),
];

const firstPhysicalHomePresets = [
  preset("essential", { categories: { presentation: "free" } }),
  preset(
    "premium",
    {
      header: { surface: "glass", radius: "large" },
      categories: { surface: "glass", radius: "medium" },
      card: { layout: "horizontal", radius: "medium" },
    },
    45,
  ),
  preset("marketplace", { categories: { layout: "horizontal" } }),
  preset("campaign", { banner: { radius: "medium" } }),
  preset("boutique", { banner: { layout: "media", radius: "medium" } }),
];

export const finalHomePresetVersion = "2.0.0";
const homePalettes = {
  essential: [
    "#FAFAF8",
    "#172016",
    "#355B30",
    "#FFFFFF",
    "#1C211B",
    "#F5F7EC",
    "#B6D69B",
    "#202B18",
  ],
  premium: [
    "#FFF7F9",
    "#2B1720",
    "#87465D",
    "#FFFFFF",
    "#281C26",
    "#FFF1F6",
    "#F1BCD1",
    "#35202D",
  ],
  marketplace: [
    "#FAFBFD",
    "#152138",
    "#0755BF",
    "#FFFFFF",
    "#141E2E",
    "#EFF5FF",
    "#A9CDFF",
    "#111E33",
  ],
  campaign: [
    "#FFFAF8",
    "#241617",
    "#B5222E",
    "#FFFFFF",
    "#271A1D",
    "#FFF2ED",
    "#FFB7B7",
    "#37181B",
  ],
  boutique: [
    "#FDFBF7",
    "#241D13",
    "#785518",
    "#FFFFFF",
    "#231E17",
    "#FAF2DF",
    "#E6C780",
    "#32260F",
  ],
} as const;

const physicalHomePresets = firstPhysicalHomePresets.map((previous) => {
  const [
    surface,
    text,
    accent,
    onAccent,
    night,
    nightText,
    nightAccent,
    nightOnAccent,
  ] = homePalettes[previous.id];
  const components = structuredClone(previous.base.components);
  if (previous.id === "premium") {
    components.card.layout = "grid";
    components.card.surface = "glass";
    components.banner.layout = "media";
  }
  if (previous.id === "boutique") {
    components.card.layout = "horizontal";
    components.categories.layout = "grid";
  }
  return {
    ...previous,
    version: finalHomePresetVersion,
    base: {
      ...previous.base,
      components,
      light: { surface, text, accent, onAccent },
      dark: {
        surface: night,
        text: nightText,
        accent: nightAccent,
        onAccent: nightOnAccent,
      },
    },
  };
});

export function listPhysicalHomePresets() {
  return structuredClone(physicalHomePresets);
}

export function physicalHomePreset(ref: ReleaseRef) {
  return [...physicalHomePresets, ...firstPhysicalHomePresets].find(
    ({ id, version }) => id === ref.id && version === ref.version,
  )?.id;
}

export function listExperimentalPresets() {
  return structuredClone(presets);
}

function normalizedPalette(palette: Palette): Palette {
  return {
    surface: palette.surface.toUpperCase(),
    text: palette.text.toUpperCase(),
    accent: palette.accent.toUpperCase(),
    onAccent: palette.onAccent.toUpperCase(),
  };
}

function palettePasses(palette: Palette) {
  return (
    contrast(palette.surface, palette.text) &&
    contrast(palette.accent, palette.onAccent) &&
    contrast(palette.surface, palette.accent)
  );
}

function defaultNavigation(type: ProjectType): Item[] {
  return previewRoutes.map((routeId) => ({
    routeId,
    ...destinations[routeId],
    ...(routeId === "cart" && type === "services"
      ? { label: "انتخاب‌های خدمات" }
      : {}),
  }));
}

export function effectiveNavigation(
  navigation: Item[],
  routes: readonly Route[],
) {
  const available = navigation.filter(({ routeId }) =>
    routes.includes(routeId),
  );
  const essential =
    available.some(({ routeId }) => routeId === "catalog") &&
    available.some(({ routeId }) => routeId === "cart");
  return {
    status: !essential
      ? "unavailable"
      : available.length < 3
        ? "fallback"
        : "ready",
    items: essential && available.length >= 3 ? available : [],
  };
}

export type ThemeV3Snapshot = NonNullable<
  ReturnType<typeof resolveThemeV3>["snapshot"]
>;

// The caller validates edits with themeV3Schema before resolving.
export function resolveThemeV3(
  edits: Edits,
  type: ProjectType,
  routes: readonly Route[],
  previous?: { sourcePreset: ReleaseRef; base: Base; navigation: Item[] },
) {
  const sourcePreset = edits.sourcePreset ?? previous?.sourcePreset;
  const homePreset = sourcePreset && physicalHomePreset(sourcePreset);
  if (homePreset && type !== "physical") return { error: "/sourcePreset" };
  if (homePreset && Object.keys(edits.components ?? {}).length)
    return { error: "/components" };
  if (homePreset && edits.globalOverrides?.glassIntensity !== undefined)
    return { error: "/globalOverrides/glassIntensity" };
  const samePreset =
    sourcePreset &&
    previous &&
    previous.sourcePreset.id === sourcePreset.id &&
    previous.sourcePreset.version === sourcePreset.version;
  const base = samePreset
    ? previous.base
    : [...presets, ...firstPhysicalHomePresets, ...physicalHomePresets].find(
        ({ id, version }) =>
          id === sourcePreset?.id && version === sourcePreset.version,
      )?.base;
  if (!sourcePreset || !base) return { error: "/sourcePreset" };

  const navigation = (
    edits.navigation ??
    previous?.navigation ??
    defaultNavigation(type)
  ).map((item) => ({ ...item, label: item.label.normalize("NFKC").trim() }));
  const labels = navigation.map(({ label }) =>
    label.replace(/\s+/gu, " ").toLowerCase(),
  );
  const allowedRoutes =
    sourcePreset.version === finalHomePresetVersion
      ? routesForPhysicalHome(routes)
      : routes;
  if (
    effectiveNavigation(navigation, allowedRoutes).status !== "ready" ||
    navigation.some(({ routeId }) => !allowedRoutes.includes(routeId)) ||
    new Set(navigation.map(({ routeId }) => routeId)).size !==
      navigation.length ||
    new Set(labels).size !== navigation.length ||
    navigation.some(
      ({ label }) =>
        !label ||
        [...label].length > 24 ||
        /[<>\p{Cc}\p{Bidi_Control}]/u.test(label),
    )
  ) {
    return { error: "/navigation" };
  }

  const globalOverrides = edits.globalOverrides ?? {};
  const components = edits.components ?? {};
  const light = normalizedPalette({ ...base.light, ...globalOverrides.light });
  const dark = normalizedPalette({ ...base.dark, ...globalOverrides.dark });
  if (!palettePasses(light) || !palettePasses(dark))
    return { error: "/globalOverrides" };
  const resolvedComponents = sections.map((section) => {
    const patch = components[section];
    const original = base.components[section];
    const component = {
      ...original,
      glassIntensity: globalOverrides.glassIntensity ?? original.glassIntensity,
      ...patch,
    };
    const colors = { ...original.colors, ...patch?.colors };
    const resolvePalette = (mode: Mode, palette: Palette) => {
      const resolveColor = (role: Role) => {
        const value = colors[role];
        return typeof value === "string"
          ? palette[value]
          : value[mode].toUpperCase();
      };
      return {
        surface: resolveColor("surface"),
        text: resolveColor("text"),
        accent: resolveColor("accent"),
        onAccent: resolveColor("onAccent"),
      };
    };
    return [
      section,
      {
        ...component,
        colors,
        effectiveGlassIntensity:
          component.surface === "glass" ? component.glassIntensity : 0,
        light: resolvePalette("light", light),
        dark: resolvePalette("dark", dark),
      },
    ] as const;
  });
  for (const [section, component] of resolvedComponents) {
    if (!palettePasses(component.light) || !palettePasses(component.dark))
      return { error: `/components/${section}/colors` };
  }
  return {
    snapshot: structuredClone({
      sourcePreset,
      base,
      globalOverrides,
      components,
      navigation,
      resolved: {
        appearanceMode: globalOverrides.appearanceMode ?? base.appearanceMode,
        glassIntensity: globalOverrides.glassIntensity ?? base.glassIntensity,
        light,
        dark,
        components: Object.fromEntries(resolvedComponents) as Record<
          Section,
          (typeof resolvedComponents)[number][1]
        >,
      },
    }),
  };
}
