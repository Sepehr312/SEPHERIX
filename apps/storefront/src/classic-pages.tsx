import { useState } from "react";
import type { ReactNode } from "react";
import {
  Headphones,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import type { StorefrontModel } from "./model.ts";
import { useHorizontalScroll } from "./use-horizontal-scroll.ts";

type Item = StorefrontModel["catalog"]["items"][number];

const highlights = [
  [ShieldCheck, "اصالت کالا"],
  [PackageCheck, "راهنمای بازگشت"],
  [ShoppingBag, "راهنمای خرید"],
  [Truck, "راهنمای ارسال"],
  [Headphones, "پشتیبانی فروشگاه"],
] as const;

export function ClassicHighlights() {
  const row = useHorizontalScroll<HTMLUListElement>(true);
  return (
    <ul className="classic-highlights" ref={row} aria-label="خدمات فروشگاه">
      {highlights.map(([Icon, label]) => (
        <li key={label}>
          <Icon aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  );
}

export function ClassicAccount({
  photo,
  panel,
}: {
  photo: ReactNode;
  panel: (content: ReactNode) => ReactNode;
}) {
  const [password, setPassword] = useState(false);
  return (
    <section className="classic-account classic-page" aria-label="حساب کاربری">
      {photo}
      {panel(
        <div className="classic-account-panel">
          <p>حساب کاربری</p>
          <h2>ورود / ثبت‌نام</h2>
          <p>ورود در نسخهٔ پیش‌نمایش فعال نیست.</p>
          <div className="classic-segment">
            <button
              type="button"
              aria-pressed={!password}
              onClick={() => setPassword(false)}
            >
              کد یک‌بارمصرف
            </button>
            <button
              type="button"
              aria-pressed={password}
              onClick={() => setPassword(true)}
            >
              رمز عبور
            </button>
          </div>
          <label>
            شماره موبایل
            <input disabled type="tel" placeholder="۰۹۱۲۳۴۵۶۷۸۹" />
          </label>
          {password && (
            <label>
              رمز عبور
              <input disabled type="password" />
            </label>
          )}
          <button type="button" className="action" disabled>
            {password ? "ورود" : "ارسال کد تأیید"}
          </button>
        </div>,
      )}
    </section>
  );
}

export function ClassicDetail({
  item,
  category,
  photo,
  related,
  onBack,
  onAdd,
}: {
  item: Item;
  category?: string;
  photo: ReactNode;
  related: ReactNode;
  onBack: () => void;
  onAdd: (quantity: number) => void;
}) {
  const [quantity, setQuantity] = useState(1);
  return (
    <section className="classic-page classic-detail" aria-label="جزئیات محصول">
      <div className="classic-breadcrumb">
        <button type="button" onClick={onBack}>
          {category ?? "محصولات"}
        </button>
        <span aria-hidden="true">/</span>
        <span>{item.name}</span>
      </div>
      {photo}
      <div className="classic-purchase">
        <div className="classic-quantity">
          <button
            type="button"
            aria-label="کاهش تعداد"
            disabled={quantity === 1}
            onClick={() => setQuantity(quantity - 1)}
          >
            −
          </button>
          <output>{quantity.toLocaleString("fa-IR")}</output>
          <button
            type="button"
            aria-label="افزایش تعداد"
            disabled={quantity === 99}
            onClick={() => setQuantity(quantity + 1)}
          >
            +
          </button>
        </div>
        <button
          type="button"
          className="action"
          onClick={() => onAdd(quantity)}
        >
          افزودن به سبد خرید
        </button>
      </div>
      <h2>{item.name}</h2>
      {item.priceLabel && <p>{item.priceLabel}</p>}
      <details open>
        <summary>مشخصات</summary>
        <p>{category ?? "محصول نمونه"}</p>
      </details>
      <ClassicHighlights />
      <section>
        <h3>نظرات کاربران</h3>
        <p>در پیش‌نمایش دیدگاهی ثبت نمی‌شود.</p>
      </section>
      {related}
    </section>
  );
}

export function ClassicCart({
  items,
  quantities,
  remove,
  continueShopping,
}: {
  items: Item[];
  quantities: ReadonlyMap<string, number>;
  remove: (id: string) => void;
  continueShopping: () => void;
}) {
  const selected = items.filter(({ id }) => quantities.has(id));
  return (
    <section
      className={
        selected.length
          ? "classic-page classic-cart"
          : "classic-page classic-cart classic-cart-empty"
      }
      aria-label="سبد خرید"
    >
      {selected.length ? (
        <>
          <h2>سبد خرید</h2>
          <ul>
            {selected.map(({ id, name, priceLabel }) => (
              <li key={id}>
                <div>
                  <strong>{name}</strong>
                  <p>
                    {quantities.get(id)?.toLocaleString("fa-IR")} عدد ·{" "}
                    {priceLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(id)}
                  aria-label={"حذف " + name}
                >
                  حذف
                </button>
              </li>
            ))}
          </ul>
          <p role="status">سبد آزمایشی است. ثبت سفارش و پرداخت فعال نیست.</p>
        </>
      ) : (
        <p role="status">سبد آزمایشی خالی است.</p>
      )}
      <button type="button" className="action" onClick={continueShopping}>
        ادامه خرید
      </button>
    </section>
  );
}
