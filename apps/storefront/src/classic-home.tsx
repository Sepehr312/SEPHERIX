import type { ReactNode } from "react";
import "./classic.css";

export type ClassicHomeOptions = {
  attribution?: {
    // Supplied by the host from verified purchase entitlement.
    canRemove: boolean;
    hidden: boolean;
    href?: string;
  };
};

function attributionLink(href: string | undefined) {
  if (!href) return;
  try {
    const url = new URL(href);
    if (url.protocol === "https:" && !url.username && !url.password)
      return url.href;
  } catch {
    // A missing or invalid destination leaves the signature as plain text.
  }
}

export function ClassicHome({
  banner,
  categories,
  products,
  options,
}: {
  banner: ReactNode;
  categories: ReactNode;
  products: ReactNode;
  options: ClassicHomeOptions;
}) {
  const { attribution } = options;
  const href = attributionLink(attribution?.href);
  const signature = (
    <>
      برگرفته از <bdi lang="en">SEPHERIX</bdi>
    </>
  );
  return (
    <>
      {banner}
      {categories}
      {products}
      {!(attribution?.canRemove && attribution.hidden) && (
        <p className="classic-attribution">
          {href ? <a href={href}>{signature}</a> : signature}
        </p>
      )}
    </>
  );
}
