import { useEffect, useState, type ReactNode } from "react";
import { Send } from "lucide-react";
import store from "./assets/telegram-store.png";
import { PrimaryButton } from "./ui/components";

export function Landing({
  available,
  brand,
}: {
  available: boolean;
  brand: ReactNode;
}) {
  const [submitting, setSubmitting] = useState(false);
  const feedback = new URLSearchParams(window.location.search).get("login");
  useEffect(() => {
    const reset = () => setSubmitting(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <main className="console-landing-grid">
      {brand}
      <img className="console-login-art" src={store} alt="" />
      <h1>ورود به حساب</h1>
      <p>برای ادامه وارد حساب خود شوید.</p>
      <form
        action="/auth/telegram/start"
        method="post"
        encType="text/plain"
        onSubmit={() => setSubmitting(true)}
      >
        <PrimaryButton type="submit" loading={submitting} disabled={!available}>
          <span className="telegram-symbol">
            <Send aria-hidden="true" />
          </span>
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
    </main>
  );
}
