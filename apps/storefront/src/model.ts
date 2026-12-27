import type {
  physicalHomePreset,
  ThemeV3Snapshot,
} from "../../api/src/registry/theme-v3.ts";

type ResolvedTheme = ThemeV3Snapshot["resolved"];
export type Mode = "light" | "dark";

export type StorefrontModel = {
  modelVersion: 3;
  rendererRef: { id: string; version: string };
  storefront: ResolvedTheme & {
    themeSchemaVersion: 3;
    displayName: string;
    description: string;
    logoAsset: string;
    homePreset?: NonNullable<ReturnType<typeof physicalHomePreset>>;
    homePresetEdition?: "2.0.0";
    navigationStatus: "ready" | "fallback" | "unavailable";
    navigation: { routeId: string; label: string; icon: string }[];
  };
  catalog: {
    categories: { id: string; name: string; asset?: string }[];
    notice?: string;
    feature?: {
      title: string;
      description: string;
      asset: string;
      categoryId: string;
    };
    campaign?: { badge: string; endsAt: number };
    items: {
      id: string;
      categoryId: string;
      name: string;
      description?: string;
      asset: string;
      priceLabel?: string;
    }[];
    banner?: {
      title: string;
      description?: string;
      asset: string;
      action: string;
      categoryId: string;
    };
  };
};

export function resolveNavigation(
  theme: Pick<StorefrontModel["storefront"], "navigation" | "navigationStatus">,
  extraRoutes: Iterable<string>,
) {
  const known = new Set(["catalog", "categories", "cart", ...extraRoutes]);
  const items = theme.navigation.filter(({ routeId }) => known.has(routeId));
  const unique = new Set(items.map(({ routeId }) => routeId));
  if (
    theme.navigationStatus === "unavailable" ||
    (theme.navigationStatus === "ready" &&
      (!unique.has("catalog") || !unique.has("cart")))
  )
    return { status: "unavailable", items } as const;
  if (
    theme.navigationStatus === "fallback" ||
    unique.size !== items.length ||
    items.length < 3 ||
    items.length > 5
  )
    return { status: "fallback", items } as const;
  return { status: "ready", items } as const;
}
