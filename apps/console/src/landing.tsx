import { useEffect, useState } from "react";
import { Boxes, Send, ShoppingBag } from "lucide-react";
import { GlassCard, PrimaryButton } from "./ui/components";

export function Landing({ available }: { available: boolean }) {
  const [submitting, setSubmitting] = useState(false);
  const feedback = new URLSearchParams(window.location.search).get("login");
  useEffect(() => {
    const reset = () => setSubmitting(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <main className="console-landing-grid">
      <GlassCard className="console-entry">
        <div className="console-entry-icon">
          <Boxes aria-hidden="true" />
        </div>
        <h1>فروشگاه تلگرامی خودتان را بسازید</h1>
        <p>
          با سپهریکس فروشگاهتان را شخصی‌سازی کنید، پیش‌نمایش بگیرید و برای
          راه‌اندازی آماده شوید.
        </p>
        <form
          action="/auth/telegram/start"
          method="post"
          encType="text/plain"
          onSubmit={() => setSubmitting(true)}
        >
          <PrimaryButton
            type="submit"
            loading={submitting}
            disabled={!available}
          >
            <Send aria-hidden="true" />
            {submitting ? "در حال انتقال به تلگرام…" : "ورود با تلگرام"}
          </PrimaryButton>
        </form>
        {!available && (
          <p role="status">ورود تلگرام در این محیط در دسترس نیست.</p>
        )}
        {feedback === "cancelled" && (
          <p role="status">ورود لغو شد. برای ادامه دوباره وارد شوید.</p>
        )}
        {feedback === "failed" && (
          <p role="alert">ورود کامل نشد. دوباره تلاش کنید.</p>
        )}
      </GlassCard>
      <GlassCard className="console-product">
        <ShoppingBag aria-hidden="true" />
        <h2>فروشگاه ترکیبی تلگرام</h2>
        <p>کالای فیزیکی، محصول دیجیتال و خدمات را در یک فروشگاه عرضه کنید.</p>
      </GlassCard>
    </main>
  );
}
