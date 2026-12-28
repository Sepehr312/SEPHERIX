import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  House,
  LayoutGrid,
  Search,
  Settings2,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  X,
} from "lucide-react";
import "./negin.css";

const categories = [
  "گوشواره",
  "انگشتر",
  "گردنبند",
  "دستبند و بنگل",
  "گل سینه",
  "ساعت زنانه",
];
const products = [
  { name: "گوشواره گل مروارید", price: 799000, previous: 850000 },
  { name: "انگشتر طلایی مینیمال", price: 1020000, previous: 1200000 },
  { name: "گردنبند چندلایه مروارید", price: 1920000, previous: 2400000 },
  { name: "دستبند طلایی ظریف", price: 1408000, previous: 1600000 },
  { name: "گل سینه طرح گل", price: 533000, previous: 650000 },
  { name: "ساعت زنانه صفحه روشن", price: 8460000, previous: 9400000 },
];
const destinations = [
  { id: "home", label: "خانه", icon: House },
  { id: "categories", label: "دسته‌بندی‌ها", icon: LayoutGrid },
  { id: "search", label: "جست‌وجو", icon: Search },
  { id: "cart", label: "سبد خرید", icon: ShoppingBag },
  { id: "offers", label: "پیشنهادها", icon: Sparkles },
] as const;
type Destination = (typeof destinations)[number]["id"];
type Panel = "settings" | "search" | "cart";
const slides = [
  {
    title: "زیبایی در جزئیات",
    subtitle: "زیورآلات برای لحظه‌های شما",
    category: 0,
  },
  { title: "درخشش روزمره", subtitle: "انگشترهای ظریف و ساده", category: 1 },
  { title: "ترکیب‌های تازه", subtitle: "گردنبندهای چندلایه", category: 2 },
];
const format = new Intl.NumberFormat("fa-IR");

export function Negin() {
  const [name, setName] = useState("فروشگاه نگین");
  const [color, setColor] = useState("#c9a999");
  const [mode, setMode] = useState("auto");
  const [nav, setNav] = useState<Destination[]>([
    "home",
    "categories",
    "search",
    "cart",
  ]);
  const [active, setActive] = useState<Destination>("home");
  const [panel, setPanel] = useState<Panel>("settings");
  const [slide, setSlide] = useState(0);
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<number[]>([]);
  const [category, setCategory] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const slidesRail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = slidesRail.current;
    if (rail) rail.scrollTo({ left: -slide * rail.clientWidth });
  }, [slide]);

  function openPanel(next: Panel) {
    setPanel(next);
    dialog.current?.showModal();
  }

  function navigate(id: Destination) {
    setActive(id);
    if (id === "search" || id === "cart") {
      openPanel(id);
      return;
    }
    document.getElementById("negin-" + id)?.scrollIntoView();
  }

  function filterBy(index: number | null) {
    setCategory(index);
    document.getElementById("negin-products")?.scrollIntoView();
  }

  function productCard(index: number) {
    const product = products[index]!;
    const discount = Math.round((1 - product.price / product.previous) * 100);
    return (
      <article className="negin-product" key={index}>
        <div className="negin-product-photo">
          <span className={`negin-photo negin-photo-${index}`} />
          <span className="negin-discount">{format.format(discount)}٪</span>
          <button
            type="button"
            onClick={() => setCart((items) => [...items, index])}
            aria-label={`افزودن ${product.name} به سبد`}
          >
            <ShoppingCart size={18} />
          </button>
        </div>
        <div className="negin-product-details">
          <h3>{product.name}</h3>
          <del>{format.format(product.previous)}</del>
          <div>
            <strong>{format.format(product.price)}</strong> تومان
          </div>
        </div>
      </article>
    );
  }

  return (
    <main
      className="negin"
      dir="rtl"
      lang="fa"
      data-mode={mode}
      id="negin-home"
    >
      <style>{`.negin { --negin-accent: ${color}; }`}</style>
      <header className="negin-header">
        <button
          type="button"
          aria-label="جست‌وجو"
          onClick={() => openPanel("search")}
        >
          <Search size={21} />
        </button>
        <h1>
          <span aria-hidden="true">✧</span> {name.trim() || "فروشگاه نگین"}
        </h1>
        <button
          type="button"
          aria-label="تنظیمات پیش‌نمایش"
          onClick={() => openPanel("settings")}
        >
          <Settings2 size={21} />
        </button>
      </header>
      <div className="negin-content">
        <div className="negin-stories" aria-label="مرور دسته‌بندی‌ها">
          {categories.map((label, index) => (
            <button key={label} type="button" onClick={() => filterBy(index)}>
              <span className="negin-story-ring">
                <span className={`negin-photo negin-photo-${index}`} />
              </span>
              {label}
            </button>
          ))}
        </div>
        <section className="negin-slider" aria-label="اسلایدر فروشگاه">
          <div
            className="negin-slides"
            ref={slidesRail}
            onScroll={(event) => {
              const rail = event.currentTarget;
              const index = Math.round(
                Math.abs(rail.scrollLeft) / rail.clientWidth,
              );
              if (
                Math.abs(Math.abs(rail.scrollLeft) - index * rail.clientWidth) <
                2
              )
                setSlide(index);
            }}
          >
            {slides.map(({ title, subtitle, category: index }) => (
              <div key={title} className="negin-slide">
                <span className={`negin-photo negin-photo-${index}`} />
                <div>
                  <h2>{title}</h2>
                  <p>{subtitle}</p>
                  <button type="button" onClick={() => filterBy(index)}>
                    مشاهده مجموعه <ArrowLeft size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button
            className="negin-slide-next"
            type="button"
            aria-label="اسلاید بعدی"
            onClick={() => setSlide((slide + 1) % slides.length)}
          >
            <ChevronLeft size={18} />
          </button>
          <div className="negin-dots">
            {slides.map(({ title }, index) => (
              <button
                key={title}
                type="button"
                aria-label={`اسلاید ${format.format(index + 1)}`}
                aria-pressed={slide === index}
                onClick={() => setSlide(index)}
              />
            ))}
          </div>
        </section>

        <section
          className="negin-mosaic"
          id="negin-categories"
          aria-label="دسته‌بندی‌های تصویری"
        >
          {categories.map((label, index) => (
            <button key={label} type="button" onClick={() => filterBy(index)}>
              <span className={`negin-photo negin-photo-${index}`} />
              <span className="negin-tile-label">{label}</span>
            </button>
          ))}
        </section>

        <section className="negin-offers" id="negin-offers">
          <div className="negin-section-heading">
            <h2>پیشنهاد شگفت‌انگیز</h2>
            <button type="button" onClick={() => filterBy(null)}>
              مشاهده همه <ChevronLeft size={15} />
            </button>
          </div>
          <div className="negin-offer-rail">
            {products.map((_, index) => productCard(index))}
          </div>
        </section>

        <section className="negin-products" id="negin-products">
          <h2>{category === null ? "✦ جدیدترین‌ها" : categories[category]}</h2>
          {category !== null && (
            <button type="button" onClick={() => setCategory(null)}>
              <ChevronRight size={16} /> همهٔ محصولات
            </button>
          )}
          <div>
            {category === null
              ? products.map((_, index) => productCard(index))
              : productCard(category)}
          </div>
        </section>
        <p className="negin-signature">
          برگرفته از <bdi lang="en">SEPHERIX</bdi>
        </p>
      </div>
      <nav className="negin-nav" aria-label="ناوبری پایین">
        {destinations
          .filter(({ id }) => nav.includes(id))
          .map(({ id, label, icon: Icon }) => (
            <button
              type="button"
              key={id}
              onClick={() => navigate(id)}
              aria-current={active === id ? "location" : undefined}
            >
              <span>
                <Icon size={21} />
                {id === "cart" && cart.length > 0 && (
                  <b>{format.format(cart.length)}</b>
                )}
              </span>
              {label}
            </button>
          ))}
      </nav>
      <dialog
        ref={dialog}
        className="negin-dialog"
        aria-labelledby="negin-dialog-title"
      >
        <div className="negin-dialog-heading">
          <h2 id="negin-dialog-title">
            {panel === "settings"
              ? "تنظیمات پیش‌نمایش"
              : panel === "search"
                ? "جست‌وجو"
                : "سبد خرید نمونه"}
          </h2>
          <form method="dialog">
            <button type="submit" aria-label="بستن">
              <X size={22} />
            </button>
          </form>
        </div>
        {panel === "settings" && (
          <div className="negin-settings">
            <label>
              نام فروشگاه
              <input
                value={name}
                maxLength={48}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              رنگ فروشگاه
              <input
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
              />
            </label>
            <label>
              حالت نمایش
              <select
                value={mode}
                onChange={(event) => setMode(event.target.value)}
              >
                <option value="auto">خودکار</option>
                <option value="day">روز</option>
                <option value="night">شب</option>
              </select>
            </label>
            <fieldset>
              <legend>ناوبری پایین (۳ تا ۵ گزینه)</legend>
              {destinations.map(({ id, label }) => (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={nav.includes(id)}
                    disabled={
                      id === "home" ||
                      id === "cart" ||
                      (nav.length === 3 && nav.includes(id))
                    }
                    onChange={(event) =>
                      setNav(
                        event.target.checked
                          ? [...nav, id]
                          : nav.filter((item) => item !== id),
                      )
                    }
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          </div>
        )}
        {panel === "search" && (
          <>
            <input
              type="search"
              aria-label="نام محصول"
              placeholder="نام محصول"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {products.some(({ name }) => name.includes(query.trim())) ? (
              <ul>
                {products.map(
                  ({ name }, index) =>
                    name.includes(query.trim()) && (
                      <li key={name}>
                        <button
                          type="button"
                          onClick={() => {
                            dialog.current?.close();
                            filterBy(index);
                          }}
                        >
                          {name}
                        </button>
                      </li>
                    ),
                )}
              </ul>
            ) : (
              <p>محصولی پیدا نشد.</p>
            )}
          </>
        )}
        {panel === "cart" &&
          (cart.length === 0 ? (
            <p>سبد خرید خالی است.</p>
          ) : (
            <ul>
              {products.map(({ name }, index) => {
                const count = cart.filter((item) => item === index).length;
                return (
                  count > 0 && (
                    <li key={name}>
                      {name} × {format.format(count)}{" "}
                      <button
                        type="button"
                        onClick={() =>
                          setCart((items) => {
                            const next = [...items];
                            next.splice(next.indexOf(index), 1);
                            return next;
                          })
                        }
                      >
                        حذف یک عدد
                      </button>
                    </li>
                  )
                );
              })}
            </ul>
          ))}
      </dialog>
    </main>
  );
}
