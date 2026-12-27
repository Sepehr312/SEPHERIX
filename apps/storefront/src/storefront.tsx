import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  House,
  LayoutGrid,
  List,
  Moon,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sprout,
  Sun,
  Tags,
} from "lucide-react";
import { resolveNavigation, type Mode, type StorefrontModel } from "./model.ts";
import { contrast } from "../../api/src/registry/contrast.ts";
import { ClassicHome, type ClassicHomeOptions } from "./classic-home.tsx";
import { useHorizontalScroll } from "./use-horizontal-scroll.ts";

type Theme = StorefrontModel["storefront"];
type Section = keyof Theme["components"];
type Palette = Theme[Mode];
type Destination = Theme["navigation"][number];

const icons = new Map([
  ["house", House],
  ["layout-grid", LayoutGrid],
  ["list", List],
  ["shopping-bag", ShoppingBag],
  ["shopping-cart", ShoppingCart],
  ["tags", Tags],
]);
const fallback = [
  { routeId: "catalog", label: "خانه", icon: "house" },
  { routeId: "cart", label: "سبد خرید", icon: "shopping-cart" },
];

function paletteStyle(palette: Palette) {
  return {
    "--surface": palette.surface,
    "--ink": palette.text,
    "--accent": palette.accent,
    "--on-accent": palette.onAccent,
  };
}

function mixColor(base: string, target: string, fraction: number) {
  return (
    "#" +
    [1, 3, 5]
      .map((index) => {
        const from = Number.parseInt(base.slice(index, index + 2), 16);
        const to = Number.parseInt(target.slice(index, index + 2), 16);
        return Math.round(from + (to - from) * fraction)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}

function glassTint(palette: Palette, intensity: number) {
  const { surface, text, accent } = palette;
  const candidates = [
    mixColor(surface, text, intensity * 0.07),
    mixColor(surface, "#000000", intensity * 0.06),
    mixColor(surface, "#FFFFFF", intensity * 0.06),
  ];
  return candidates.every(
    (color) => contrast(color, text) && contrast(color, accent),
  )
    ? intensity
    : 0;
}

function useMode(appearanceMode: Theme["appearanceMode"]) {
  const [system, setSystem] = useState<Mode>(() =>
    matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  );
  const [choice, setChoice] = useState<Mode>();
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystem(media.matches ? "dark" : "light");
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return [
    choice ?? (appearanceMode === "auto" ? system : appearanceMode),
    setChoice,
  ] as const;
}

function Surface({
  theme,
  mode,
  section,
  children,
  className = "",
}: {
  theme: Theme;
  mode: Mode;
  section: Section;
  children: ReactNode;
  className?: string;
}) {
  const component = theme.components[section];
  const glass = component.effectiveGlassIntensity / 100;
  const style = {
    ...paletteStyle(component[mode]),
    "--glass-tint": glassTint(component[mode], glass),
    "--blur": `${glass * 16}px`,
  } as CSSProperties;
  return (
    <div
      className={`surface ${className}`}
      data-section={section}
      data-presentation={component.presentation}
      data-layout={component.layout}
      data-radius={component.radius}
      data-border={component.border}
      data-shadow={component.shadow}
      data-glass={glass > 0}
      style={style}
    >
      {children}
    </div>
  );
}

export function Storefront({
  model,
  assets,
  extraRoutes = new Map(),
  classicHome,
}: {
  model: StorefrontModel;
  assets: ReadonlyMap<string, string>;
  extraRoutes?: ReadonlyMap<string, ReactNode>;
  classicHome?: ClassicHomeOptions;
}) {
  const { storefront: theme, catalog } = model;
  const [mode, setMode] = useMode(theme.appearanceMode);
  const [route, setRoute] = useState("catalog");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const { status, items: destinations } = resolveNavigation(
    theme,
    extraRoutes.keys(),
  );
  const available =
    model.modelVersion === 3 &&
    theme.themeSchemaVersion === 3 &&
    status !== "unavailable";
  const ready = status === "ready";
  const active =
    route === "catalog" ||
    (ready && destinations.some((item) => item.routeId === route)) ||
    (!ready && route === "cart")
      ? route
      : "catalog";
  const visible = catalog.items.filter(
    (item) =>
      (!category || item.categoryId === category) &&
      item.name.normalize("NFKC").includes(query.trim().normalize("NFKC")),
  );
  const categoryRow = useHorizontalScroll<HTMLElement>(
    available &&
      active === "catalog" &&
      catalog.categories.length > 0 &&
      theme.components.categories.layout === "horizontal",
  );
  const productRow = useHorizontalScroll<HTMLUListElement>(
    available &&
      active === "catalog" &&
      visible.length > 0 &&
      theme.components.card.layout === "horizontal",
  );
  const surface = (
    section: Section,
    children: ReactNode,
    className?: string,
  ) => (
    <Surface theme={theme} mode={mode} section={section} className={className}>
      {children}
    </Surface>
  );

  function showCategory(id: string) {
    setCategory(id);
    setQuery("");
    setRoute("catalog");
  }

  function navButton({ routeId, label, icon }: Destination) {
    const Icon = icons.get(icon);
    return (
      <button
        key={routeId}
        type="button"
        aria-current={active === routeId ? "page" : undefined}
        onClick={() =>
          routeId === "catalog" ? showCategory("") : setRoute(routeId)
        }
      >
        {Icon && <Icon aria-hidden="true" />}
        <span>{label}</span>
      </button>
    );
  }

  function image(asset: string | undefined, className: string) {
    const url = asset && (assets.get(`${asset}-${mode}`) ?? assets.get(asset));
    return url ? <img src={url} alt="" className={className} /> : null;
  }

  const categories = catalog.categories.map(({ id, name, asset }) => (
    <button
      key={id}
      type="button"
      aria-pressed={active === "catalog" ? category === id : undefined}
      onClick={() => showCategory(id)}
    >
      {surface(
        "categories",
        <>
          {image(asset, "category-image")}
          <span>{name}</span>
        </>,
      )}
    </button>
  ));
  const { banner } = catalog;

  const homeBanner = banner && (
    <section aria-label={banner.title}>
      {surface(
        "banner",
        <div className="banner">
          <div className="banner-copy">
            <h2>{banner.title}</h2>
            {surface(
              "buttons",
              <button
                className="action"
                type="button"
                onClick={() => showCategory(banner.categoryId)}
              >
                {banner.action}
              </button>,
            )}
          </div>
          {image(banner.asset, "banner-image")}
        </div>,
      )}
    </section>
  );
  const homeCategories = categories.length > 0 && (
    <section
      ref={categoryRow}
      aria-label="دسته‌بندی‌ها"
      className="category-list"
      data-layout={theme.components.categories.layout}
    >
      {categories}
    </section>
  );
  const homeProducts = (
    <section aria-labelledby="products">
      <div className="section-heading">
        <h2 id="products">محصولات</h2>
        <button type="button" onClick={() => showCategory("")}>
          همه ‹
        </button>
      </div>
      {visible.length > 0 ? (
        <ul
          ref={productRow}
          className="products"
          data-layout={theme.components.card.layout}
        >
          {visible.map((item) => (
            <li key={item.id}>
              {surface(
                "card",
                <article>
                  {image(item.asset, "product-image")}
                  <div className="product-copy">
                    <h3>{item.name}</h3>
                    {item.priceLabel && <p>{item.priceLabel}</p>}
                  </div>
                </article>,
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p role="status">
          {catalog.items.length
            ? "محصولی با این فیلتر پیدا نشد."
            : "کاتالوگ خالی است."}
        </p>
      )}
    </section>
  );

  if (!available)
    return (
      <main
        className="storefront"
        dir="rtl"
        style={paletteStyle(theme[mode]) as CSSProperties}
      >
        <p role="status">پیش‌نمایش فروشگاه در دسترس نیست.</p>
      </main>
    );

  return (
    <main
      className={
        classicHome && active === "catalog"
          ? "storefront storefront-classic"
          : "storefront"
      }
      dir="rtl"
      data-mode={mode}
      style={paletteStyle(theme[mode]) as CSSProperties}
    >
      {surface(
        "header",
        <header>
          <div className="store-heading">
            <h1>
              {image(theme.logoAsset, "logo") ?? <Sprout aria-hidden="true" />}
              {theme.displayName}
            </h1>
            <button
              className="mode"
              type="button"
              aria-label={mode === "light" ? "نمایش شب" : "نمایش روز"}
              onClick={() => setMode(mode === "light" ? "dark" : "light")}
            >
              {mode === "light" ? (
                <Moon aria-hidden="true" />
              ) : (
                <Sun aria-hidden="true" />
              )}
            </button>
          </div>
          <label className="search">
            <Search aria-hidden="true" />
            <input
              type="search"
              aria-label="جست‌وجوی محصولات"
              placeholder="جست‌وجوی محصولات"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setCategory("");
                setRoute("catalog");
              }}
            />
          </label>
        </header>,
      )}
      {!ready && (
        <nav className="fallback" aria-label="مسیرهای اصلی">
          {fallback.map(navButton)}
        </nav>
      )}
      {active === "catalog" &&
        (classicHome ? (
          <ClassicHome
            banner={homeBanner}
            categories={homeCategories}
            products={homeProducts}
            options={classicHome}
          />
        ) : (
          <>
            {homeBanner}
            {homeCategories}
            {homeProducts}
          </>
        ))}
      {active === "categories" && (
        <section>
          <h2>دسته‌بندی‌ها</h2>
          <p>بخش آزمایشی پیش‌نمایش</p>
          {categories.length ? (
            <div
              className="category-list"
              data-layout={theme.components.categories.layout}
            >
              {categories}
            </div>
          ) : (
            <p role="status">دسته‌بندی‌ای ثبت نشده است.</p>
          )}
        </section>
      )}
      {active === "cart" && (
        <section>
          <h2>
            {destinations.find(({ routeId }) => routeId === "cart")?.label ??
              "سبد خرید"}
          </h2>
          <p role="status">سبد آزمایشی خالی است.</p>
        </section>
      )}
      {extraRoutes.get(active)}
      {ready &&
        surface(
          "navigation",
          <nav aria-label="ناوبری فروشگاه">{destinations.map(navButton)}</nav>,
        )}
    </main>
  );
}
