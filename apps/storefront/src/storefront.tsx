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
  UserRound,
} from "lucide-react";
import {
  ClassicAccount,
  ClassicCart,
  ClassicDetail,
  ClassicHighlights,
} from "./classic-pages.tsx";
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
  ["user-round", UserRound],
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
  const [product, setProduct] = useState("");
  const [sort, setSort] = useState("featured");
  const [quantities, setQuantities] = useState(new Map<string, number>());
  const classic = Boolean(classicHome);
  const knownRoutes = new Set(extraRoutes.keys());
  if (classic) {
    knownRoutes.add("account");
    knownRoutes.add("products");
  }
  const { status, items: destinations } = resolveNavigation(theme, knownRoutes);
  const available =
    model.modelVersion === 3 &&
    theme.themeSchemaVersion === 3 &&
    status !== "unavailable";
  const ready = status === "ready";
  const active =
    route === "catalog" ||
    (classic && ["products", "detail"].includes(route)) ||
    (ready && destinations.some((item) => item.routeId === route)) ||
    (!ready && route === "cart")
      ? route
      : "catalog";
  const visible = catalog.items.filter(
    (item) =>
      (!category || item.categoryId === category) &&
      item.name.normalize("NFKC").includes(query.trim().normalize("NFKC")),
  );
  const selected = catalog.items.find(({ id }) => id === product);
  const listing =
    sort === "name"
      ? [...visible].sort((a, b) => a.name.localeCompare(b.name, "fa"))
      : visible;
  useEffect(() => {
    if (classic) window.scrollTo(0, 0);
  }, [classic, active, product, category]);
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
    setRoute(classic && id ? "products" : "catalog");
  }

  function showProducts() {
    showCategory("");
    setRoute("products");
  }

  function productCards(items: typeof visible) {
    return items.map((item) => (
      <li key={item.id}>
        {surface(
          "card",
          <article>
            {classic ? (
              <button
                type="button"
                className="classic-product-link"
                onClick={() => {
                  setProduct(item.id);
                  setRoute("detail");
                }}
              >
                {image(item.asset, "product-image")}
                <span className="product-copy">
                  <strong>{item.name}</strong>
                  {item.priceLabel && <span>{item.priceLabel}</span>}
                </span>
              </button>
            ) : (
              <>
                {image(item.asset, "product-image")}
                <div className="product-copy">
                  <h3>{item.name}</h3>
                  {item.priceLabel && <p>{item.priceLabel}</p>}
                </div>
              </>
            )}
          </article>,
        )}
      </li>
    ));
  }

  function navButton({ routeId, label, icon }: Destination) {
    const Icon = icons.get(icon);
    return (
      <button
        key={routeId}
        type="button"
        aria-current={
          active === routeId || (active === "detail" && routeId === "products")
            ? "page"
            : undefined
        }
        onClick={() =>
          routeId === "catalog"
            ? showCategory("")
            : routeId === "products"
              ? showProducts()
              : setRoute(routeId)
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
          {image(
            classic &&
              active === "categories" &&
              catalog.banner?.categoryId === id
              ? catalog.banner.asset
              : asset,
            "category-image",
          )}
          <span>{name}</span>
          {classic && active === "catalog" && <small>مشاهده محصولات</small>}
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
        <button
          type="button"
          onClick={() => (classic ? showProducts() : showCategory(""))}
        >
          همه ‹
        </button>
      </div>
      {visible.length > 0 ? (
        <ul
          ref={productRow}
          className="products"
          data-layout={theme.components.card.layout}
        >
          {productCards(visible)}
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
      className={classic ? "storefront storefront-classic" : "storefront"}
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
                setRoute(classic ? "products" : "catalog");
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
            products={
              <>
                <ClassicHighlights />
                {homeProducts}
              </>
            }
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
        <section className={classic ? "classic-categories" : undefined}>
          <h2>دسته‌بندی‌ها</h2>
          {!classic && <p>بخش آزمایشی پیش‌نمایش</p>}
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
      {classic && active === "products" && (
        <section className="classic-page classic-listing">
          <h2>
            {catalog.categories.find(({ id }) => id === category)?.name ??
              "همهٔ محصولات"}
          </h2>
          <div className="classic-list-toolbar">
            <button type="button" onClick={() => setRoute("categories")}>
              دسته‌بندی‌ها
            </button>
            <span role="status">
              {listing.length.toLocaleString("fa-IR")} کالا
            </span>
            <select
              aria-label="مرتب‌سازی"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="featured">منتخب</option>
              <option value="name">نام کالا</option>
            </select>
          </div>
          {listing.length ? (
            <ul className="products" data-layout="grid">
              {productCards(listing)}
            </ul>
          ) : (
            <p role="status">محصولی پیدا نشد.</p>
          )}
        </section>
      )}
      {classic && active === "detail" && selected && (
        <ClassicDetail
          key={selected.id}
          item={selected}
          category={
            catalog.categories.find(({ id }) => id === selected.categoryId)
              ?.name
          }
          photo={image(selected.asset, "classic-detail-image")}
          onBack={() => showCategory(selected.categoryId)}
          onAdd={(quantity) => {
            setQuantities((current) =>
              new Map(current).set(
                selected.id,
                Math.min(99, (current.get(selected.id) ?? 0) + quantity),
              ),
            );
            setRoute("cart");
          }}
          related={
            catalog.items.some(({ id }) => id !== selected.id) && (
              <section>
                <h3>محصولات مرتبط</h3>
                <ul className="products" data-layout="grid">
                  {productCards(
                    catalog.items.filter(({ id }) => id !== selected.id),
                  )}
                </ul>
              </section>
            )
          }
        />
      )}
      {classic && active === "account" && (
        <ClassicAccount
          photo={image(banner?.asset, "classic-account-image")}
          panel={(content) => surface("card", content)}
        />
      )}
      {classic && active === "cart" && (
        <ClassicCart
          items={catalog.items}
          quantities={quantities}
          continueShopping={showProducts}
          remove={(id) =>
            setQuantities((current) => {
              const next = new Map(current);
              next.delete(id);
              return next;
            })
          }
        />
      )}
      {!classic && active === "cart" && (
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
