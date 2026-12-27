import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  House,
  LayoutGrid,
  List,
  NotebookPen,
  PenLine,
  Moon,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sprout,
  Sun,
  Tags,
  Truck,
  Zap,
} from "lucide-react";
import { resolveNavigation, type Mode, type StorefrontModel } from "./model.ts";
import { contrast } from "../../api/src/registry/contrast.ts";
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

function CampaignTimer({ endsAt }: { endsAt: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (Date.now() >= endsAt) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= endsAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [endsAt]);
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const parts = [
    ["ساعت", Math.floor(seconds / 3600)],
    ["دقیقه", Math.floor(seconds / 60) % 60],
    ["ثانیه", seconds % 60],
  ] as const;
  return (
    <div className="preset-notice campaign-timer">
      <Zap aria-hidden="true" />
      {seconds > 0 && (
        <div role="timer">
          {parts.map(([label, amount]) => (
            <span key={label}>
              <strong>
                {amount.toLocaleString("fa", { minimumIntegerDigits: 2 })}
              </strong>
              {label}
            </span>
          ))}
        </div>
      )}
      <span>{seconds > 0 ? "تا پایان فرصت ویژه" : "فرصت ویژه پایان یافت"}</span>
    </div>
  );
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
}: {
  model: StorefrontModel;
  assets: ReadonlyMap<string, string>;
  extraRoutes?: ReadonlyMap<string, ReactNode>;
}) {
  const { storefront: theme, catalog } = model;
  const preset = theme.homePreset;
  const [mode, setMode] = useMode(theme.appearanceMode);
  const [route, setRoute] = useState("catalog");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<string[]>([]);
  const [campaignSlide, setCampaignSlide] = useState(0);
  const search = useRef<HTMLInputElement>(null);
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
  const campaignRow = useHorizontalScroll<HTMLDivElement>(
    available &&
      active === "catalog" &&
      preset === "campaign" &&
      !!catalog.banner,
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

  function browseCategory(id: string) {
    showCategory(id);
    requestAnimationFrame(() =>
      document.getElementById("products")?.scrollIntoView({ block: "nearest" }),
    );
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

  const categoryIcons = [NotebookPen, PenLine, Tags, ShoppingBag];
  const categories = catalog.categories.map(({ id, name, asset }, index) => {
    const Icon = categoryIcons[index % categoryIcons.length]!;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={active === "catalog" ? category === id : undefined}
        onClick={() => (preset ? browseCategory(id) : showCategory(id))}
      >
        {surface(
          "categories",
          <>
            {preset === "essential" || preset === "premium" ? (
              <Icon aria-hidden="true" />
            ) : preset !== "marketplace" ? (
              image(asset, "category-image")
            ) : null}
            <span>{name}</span>
          </>,
        )}
      </button>
    );
  });
  const { banner } = catalog;
  const campaignCategories =
    preset === "campaign"
      ? catalog.categories
          .filter(({ id, asset }) => id !== banner?.categoryId && !!asset)
          .slice(0, 2)
      : [];
  const home = active === "catalog" ? preset : undefined;
  const gallery = home === "boutique" && !category && !query.trim();
  const productTitle = {
    essential: "محصولات محبوب",
    premium: "پیشنهاد ویژه",
    marketplace: "پرفروش‌ترین‌ها",
    campaign: "پیشنهادهای ویژه",
    boutique: "منتخب مجموعه‌ها",
  };
  const bannerPanel = (
    title: string,
    asset: string,
    categoryId: string,
    badge?: string,
  ) =>
    surface(
      "banner",
      <div className="banner">
        <div className="banner-copy">
          <h2>{title}</h2>
          {badge && <strong className="campaign-badge">{badge}</strong>}
          {banner?.description && <p>{banner.description}</p>}
          {surface(
            "buttons",
            <button
              className="action"
              type="button"
              onClick={() =>
                preset ? browseCategory(categoryId) : showCategory(categoryId)
              }
            >
              {banner?.action} {preset && "←"}
            </button>,
          )}
        </div>
        {image(asset, "banner-image")}
      </div>,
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
      className="storefront"
      dir="rtl"
      data-mode={mode}
      data-home-preset={home}
      style={paletteStyle(theme[mode]) as CSSProperties}
    >
      {surface(
        "header",
        <header>
          {home ? (
            <div className="preset-heading">
              <button
                type="button"
                aria-label="تمرکز روی جست‌وجو"
                onClick={() => search.current?.focus()}
              >
                <Search aria-hidden="true" />
              </button>
              <div>
                <h1>{theme.displayName}</h1>
                {theme.description && <p>{theme.description}</p>}
              </div>
              <button
                type="button"
                aria-label={`سبد خرید، ${cart.length.toLocaleString("fa")} کالا`}
                onClick={() => setRoute("cart")}
              >
                <ShoppingCart aria-hidden="true" />
                {cart.length > 0 && (
                  <span className="cart-count" aria-hidden="true">
                    {cart.length.toLocaleString("fa")}
                  </span>
                )}
              </button>
            </div>
          ) : (
            <div className="store-heading">
              <h1>
                {image(theme.logoAsset, "logo") ?? (
                  <Sprout aria-hidden="true" />
                )}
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
          )}
          <label className="search">
            <Search aria-hidden="true" />
            <input
              ref={search}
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
      {active === "catalog" && (
        <>
          {banner && preset !== "marketplace" && (
            <section aria-label={banner.title}>
              {preset === "campaign" ? (
                <>
                  <div
                    className="campaign-rail"
                    ref={campaignRow}
                    onScroll={({ currentTarget: rail }) =>
                      setCampaignSlide(
                        Math.round(
                          Math.abs(rail.scrollLeft) / rail.clientWidth,
                        ),
                      )
                    }
                  >
                    {bannerPanel(
                      banner.title,
                      banner.asset,
                      banner.categoryId,
                      catalog.campaign?.badge,
                    )}
                    {campaignCategories.map(({ id, name, asset }) => (
                      <div key={id}>{bannerPanel(name, asset!, id)}</div>
                    ))}
                  </div>
                  {campaignCategories.length > 0 && (
                    <div
                      className="campaign-pages"
                      role="group"
                      aria-label="بنرهای جشنواره"
                    >
                      {[
                        banner.title,
                        ...campaignCategories.map(({ name }) => name),
                      ].map((title, index) => (
                        <button
                          key={index}
                          type="button"
                          aria-label={title}
                          aria-pressed={campaignSlide === index}
                          onClick={() => {
                            const rail = campaignRow.current;
                            rail?.scrollTo({ left: -index * rail.clientWidth });
                          }}
                        />
                      ))}
                    </div>
                  )}
                </>
              ) : (
                bannerPanel(banner.title, banner.asset, banner.categoryId)
              )}
            </section>
          )}
          {preset === "campaign" && catalog.campaign && (
            <CampaignTimer endsAt={catalog.campaign.endsAt} />
          )}
          {categories.length > 0 &&
            preset !== "boutique" &&
            preset !== "campaign" && (
              <section
                ref={categoryRow}
                aria-label="دسته‌بندی‌ها"
                className="category-list"
                data-layout={theme.components.categories.layout}
              >
                {preset === "marketplace" && (
                  <button
                    type="button"
                    aria-pressed={!category}
                    onClick={() => showCategory("")}
                  >
                    همه
                  </button>
                )}
                {categories}
              </section>
            )}
          {preset === "marketplace" && catalog.notice && (
            <p className="preset-notice">
              <Truck aria-hidden="true" />
              {catalog.notice}
            </p>
          )}
          {preset === "boutique" && catalog.categories.length > 0 && (
            <section className="collection-grid" aria-label="مجموعه‌ها">
              {catalog.categories.slice(0, 3).map(({ id, name, asset }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => browseCategory(id)}
                >
                  {image(
                    catalog.items.find((item) => item.categoryId === id)
                      ?.asset ?? asset,
                    "collection-image",
                  )}
                  <span>
                    {name} <span aria-hidden="true">←</span>
                  </span>
                </button>
              ))}
            </section>
          )}
          <section aria-labelledby="products">
            <div className="section-heading">
              <h2 id="products">{preset ? productTitle[preset] : "محصولات"}</h2>
              <button type="button" onClick={() => showCategory("")}>
                {preset ? "مشاهده همه ←" : "همه ‹"}
              </button>
            </div>
            {preset === "campaign" && categories.length > 0 && (
              <section
                className="category-list campaign-categories"
                aria-label="دسته‌های پیشنهادها"
              >
                {categories.slice(0, 3)}
              </section>
            )}
            {visible.length > 0 ? (
              <ul
                ref={productRow}
                className="products"
                data-layout={theme.components.card.layout}
                data-collection-strip={gallery || undefined}
              >
                {(gallery ? visible.slice(0, 3) : visible).map((item) => (
                  <li key={item.id}>
                    {surface(
                      "card",
                      <article>
                        {gallery ? (
                          <button
                            type="button"
                            className="collection-product"
                            aria-label={item.name}
                            onClick={() => browseCategory(item.categoryId)}
                          >
                            {image(item.asset, "product-image")}
                          </button>
                        ) : (
                          image(item.asset, "product-image")
                        )}
                        {!gallery && (
                          <div className="product-copy">
                            <h3>{item.name}</h3>
                            {item.priceLabel && <p>{item.priceLabel}</p>}
                            {(preset === "essential" ||
                              preset === "marketplace") && (
                              <button
                                type="button"
                                className="add-product"
                                aria-label={`افزودن ${item.name} به سبد`}
                                onClick={() =>
                                  setCart((items) => [...items, item.id])
                                }
                              >
                                افزودن +
                              </button>
                            )}
                          </div>
                        )}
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
          {preset && (
            <p className="store-signature">
              برگرفته از <bdi lang="en">SEPHERIX</bdi>
            </p>
          )}
        </>
      )}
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
          <p role="status">
            {cart.length
              ? `${cart.length.toLocaleString("fa")} کالا در سبد آزمایشی`
              : "سبد آزمایشی خالی است."}
          </p>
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
