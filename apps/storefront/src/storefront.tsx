import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  House,
  LayoutGrid,
  Headphones,
  Smartphone,
  Cable,
  Gem,
  Droplet,
  Shirt,
  Bell,
  BookCopy,
  ChevronLeft,
  createLucideIcon,
  Heart,
  UserRound,
  List,
  NotebookPen,
  Pencil,
  Files,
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
  ["search", Search],
]);
const fallback = [
  { routeId: "catalog", label: "خانه", icon: "house" },
  { routeId: "cart", label: "سبد خرید", icon: "shopping-cart" },
];

const StationeryLeaf = createLucideIcon("StationeryLeaf", [
  [
    "path",
    {
      d: "M5 22C7 16 11 11 18 5M7 17C3 10 5 6 10 3c1 3 1 5 0 7M9 17c0-7 4-11 13-14 0 9-5 15-13 14Z",
      key: "leaves",
    },
  ],
]);
const PencilHolder = createLucideIcon("PencilHolder", [
  [
    "path",
    {
      d: "M5 10h14l-1 11H6L5 10Zm3 1-3-7 2-1 4 7m2 0V2h2v8m1 0 3-7 2 1-3 6M9 13v5m3-5v5m3-5v5",
      key: "holder",
    },
  ],
]);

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
  showEssentialPreviewControls = false,
}: {
  model: StorefrontModel;
  assets: ReadonlyMap<string, string>;
  extraRoutes?: ReadonlyMap<string, ReactNode>;
  showEssentialPreviewControls?: boolean;
}) {
  const { storefront: theme, catalog } = model;
  const preset = theme.homePreset;
  const finalHome = theme.homePresetEdition === "2.0.0" ? preset : undefined;
  const essentialPreview =
    finalHome === "essential" && showEssentialPreviewControls;
  const [mode, setMode] = useMode(theme.appearanceMode);
  const [route, setRoute] = useState("catalog");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [allProducts, setAllProducts] = useState(false);
  const [cart, setCart] = useState<string[]>([]);
  const [campaignSlide, setCampaignSlide] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const { status, items: destinations } = resolveNavigation(theme, [
    ...extraRoutes.keys(),
    ...(finalHome ? ["search", "products"] : []),
  ]);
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
  const searchTerm = query.trim().normalize("NFKC");
  const visible = catalog.items.filter(
    (item) =>
      (!category || item.categoryId === category) &&
      (item.name.normalize("NFKC").includes(searchTerm) ||
        (finalHome === "essential" &&
          catalog.categories.some(
            ({ id, name }) =>
              id === item.categoryId &&
              name.normalize("NFKC").includes(searchTerm),
          ))),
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
      (preset === "campaign" ||
        finalHome === "essential" ||
        finalHome === "boutique") &&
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
    setAllProducts(false);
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
        onClick={() => {
          if (routeId === "search") {
            openSearch();
          } else if (routeId === "products") {
            showCategory("");
            setAllProducts(true);
            requestAnimationFrame(() =>
              document.getElementById("products")?.focus(),
            );
          } else if (routeId === "catalog") {
            showCategory("");
          } else {
            setRoute(routeId);
          }
        }}
      >
        {Icon && <Icon aria-hidden="true" />}
        <span>{essentialPreview && routeId === "cart" ? "سبد" : label}</span>
      </button>
    );
  }

  function openSearch() {
    setRoute("catalog");
    setSearchOpen(true);
    requestAnimationFrame(() => search.current?.focus());
  }

  function image(asset: string | undefined, className: string) {
    const url = asset && (assets.get(`${asset}-${mode}`) ?? assets.get(asset));
    return url ? <img src={url} alt="" className={className} /> : null;
  }

  const categoryIcons = [NotebookPen, PenLine, Tags, ShoppingBag];
  const essentialIcons = [BookCopy, Pencil, PencilHolder, Files];
  const techIcons = [Headphones, Smartphone, Cable];
  const categories = catalog.categories.map(({ id, name, asset }, index) => {
    const Icon =
      finalHome === "marketplace"
        ? techIcons[index % techIcons.length]!
        : finalHome === "essential"
          ? essentialIcons[index % essentialIcons.length]!
          : categoryIcons[index % categoryIcons.length]!;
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
            {preset === "essential" ||
            (preset === "premium" && !finalHome) ||
            finalHome === "marketplace" ? (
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
  const carousel =
    preset === "campaign" ||
    finalHome === "essential" ||
    finalHome === "boutique";
  const campaignCategories = carousel
    ? catalog.categories
        .filter(({ id, asset }) => id !== banner?.categoryId && !!asset)
        .slice(0, finalHome === "essential" ? 1 : 2)
    : [];
  const home = active === "catalog" ? preset : undefined;
  const gallery =
    home === "boutique" && !finalHome && !category && !query.trim();
  const featuredPair =
    finalHome &&
    finalHome !== "marketplace" &&
    finalHome !== "boutique" &&
    !category &&
    !query.trim() &&
    !allProducts;
  const shown = gallery
    ? visible.slice(0, 3)
    : featuredPair
      ? visible.slice(0, 2)
      : visible;
  const brand =
    finalHome &&
    {
      essential: StationeryLeaf,
      premium: Droplet,
      marketplace: Smartphone,
      campaign: Shirt,
      boutique: Gem,
    }[finalHome];
  const BrandIcon = brand || null;
  const compactSearch =
    finalHome === "premium" ||
    finalHome === "campaign" ||
    finalHome === "boutique";
  const productTitle = {
    essential: finalHome ? "پیشنهادهای منتخب" : "محصولات محبوب",
    premium: finalHome ? "محصولات محبوب" : "پیشنهاد ویژه",
    marketplace: finalHome ? "پیشنهادهای پرفروش" : "پرفروش‌ترین‌ها",
    campaign: "پیشنهادهای ویژه",
    boutique: finalHome ? `منتخب ${theme.displayName}` : "منتخب مجموعه‌ها",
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
              {banner?.action}
              {finalHome === "essential" ? (
                <ChevronLeft aria-hidden="true" />
              ) : (
                preset && " ←"
              )}
            </button>,
          )}
        </div>
        {image(
          asset,
          essentialPreview && asset === "essential-hero"
            ? "banner-image essential-reference-photo"
            : "banner-image",
        )}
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
      data-home-edition={
        home && finalHome ? theme.homePresetEdition : undefined
      }
      style={paletteStyle(theme[mode]) as CSSProperties}
    >
      {surface(
        "header",
        <header>
          {home ? (
            <div className="preset-heading">
              <button
                type="button"
                aria-label={
                  essentialPreview
                    ? "حساب کاربری (پیش‌نمایش)"
                    : "تمرکز روی جست‌وجو"
                }
                disabled={essentialPreview}
                onClick={essentialPreview ? undefined : openSearch}
              >
                {essentialPreview ? (
                  <UserRound aria-hidden="true" />
                ) : (
                  <Search aria-hidden="true" />
                )}
              </button>
              <div>
                <h1>
                  {BrandIcon && <BrandIcon aria-hidden="true" />}
                  {theme.displayName}
                </h1>
                {theme.description && <p>{theme.description}</p>}
              </div>
              <button
                type="button"
                aria-label={
                  essentialPreview
                    ? "اعلان‌ها (پیش‌نمایش)"
                    : `سبد خرید، ${cart.length.toLocaleString("fa")} کالا`
                }
                disabled={essentialPreview}
                onClick={essentialPreview ? undefined : () => setRoute("cart")}
              >
                {essentialPreview ? (
                  <Bell aria-hidden="true" />
                ) : (
                  <ShoppingCart aria-hidden="true" />
                )}
                {!essentialPreview && cart.length > 0 && (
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
          <label
            className="search"
            hidden={!!home && compactSearch && !searchOpen}
          >
            <Search aria-hidden="true" />
            <input
              ref={search}
              type="search"
              aria-label="جست‌وجوی محصولات"
              placeholder={
                finalHome === "essential"
                  ? "جست‌وجوی کالا، برند یا دسته‌بندی ..."
                  : "جست‌وجوی محصولات"
              }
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
              {carousel ? (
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
                      aria-label="بنرهای فروشگاه"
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
          {preset === "campaign" && !finalHome && catalog.campaign && (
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
                {preset === "marketplace" && !finalHome && (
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
          {finalHome === "boutique" && catalog.categories.length > 0 && (
            <section aria-labelledby="collections">
              <div className="section-heading">
                <h2 id="collections">دسته‌های مجموعه‌ها</h2>
                <button type="button" onClick={() => showCategory("")}>
                  مشاهده همه ←
                </button>
              </div>
              <div className="category-list boutique-categories">
                {categories}
              </div>
            </section>
          )}
          {preset === "boutique" &&
            !finalHome &&
            catalog.categories.length > 0 && (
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
              <h2 id="products" tabIndex={finalHome ? -1 : undefined}>
                {preset ? productTitle[preset] : "محصولات"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  showCategory("");
                  setAllProducts(true);
                }}
              >
                {finalHome === "essential" ? (
                  <>
                    مشاهده همه <ChevronLeft aria-hidden="true" />
                  </>
                ) : preset ? (
                  "مشاهده همه ←"
                ) : (
                  "همه ‹"
                )}
              </button>
            </div>
            {preset === "campaign" && categories.length > 0 && (
              <section
                className="category-list campaign-categories"
                aria-label="دسته‌های پیشنهادها"
              >
                {finalHome ? categories : categories.slice(0, 3)}
              </section>
            )}
            {finalHome === "campaign" && catalog.campaign && (
              <CampaignTimer endsAt={catalog.campaign.endsAt} />
            )}
            {visible.length > 0 ? (
              <ul
                ref={productRow}
                className="products"
                data-layout={theme.components.card.layout}
                data-collection-strip={gallery || undefined}
              >
                {shown.map((item) => (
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
                        {essentialPreview && (
                          <button
                            type="button"
                            className="preview-favorite"
                            aria-label={`علاقه‌مندی ${item.name} (پیش‌نمایش)`}
                            disabled
                          >
                            <Heart aria-hidden="true" />
                          </button>
                        )}
                        {!gallery && (
                          <div className="product-copy">
                            <h3>{item.name}</h3>
                            {item.description && (
                              <span className="product-detail">
                                {item.description}
                              </span>
                            )}
                            {item.priceLabel && <p>{item.priceLabel}</p>}
                            {(finalHome ||
                              preset === "essential" ||
                              preset === "marketplace") && (
                              <button
                                type="button"
                                className="add-product"
                                aria-label={`افزودن ${item.name} به سبد`}
                                onClick={() =>
                                  setCart((items) => [...items, item.id])
                                }
                              >
                                {finalHome ? (
                                  <>
                                    <ShoppingCart aria-hidden="true" />
                                    افزودن به سبد
                                  </>
                                ) : (
                                  "افزودن +"
                                )}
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
          {finalHome === "premium" && catalog.feature && (
            <button
              type="button"
              className="premium-feature"
              onClick={() => browseCategory(catalog.feature!.categoryId)}
            >
              <span>
                <strong>{catalog.feature.title}</strong>
                <br />
                {catalog.feature.description}
              </span>
              {image(catalog.feature.asset, "feature-image")}
            </button>
          )}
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
