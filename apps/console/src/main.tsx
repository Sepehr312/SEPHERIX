import { createRoot } from "react-dom/client";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing root element");

const app = createRoot(root);

if (
  import.meta.env.DEV &&
  window.location.pathname.replace(/\/$/, "") === "/design-system"
) {
  document.title = "آزمایشگاه سیستم طراحی | SEPHERIX";
  document
    .querySelector('meta[name="viewport"]')
    ?.setAttribute(
      "content",
      "width=device-width, initial-scale=1.0, viewport-fit=cover",
    );
  void import("./design-system").then(({ DesignSystem }) =>
    app.render(<DesignSystem />),
  );
} else {
  app.render(
    <main className="min-h-screen bg-neutral-100 px-5 py-12 text-neutral-900 sm:px-8">
      <section className="mx-auto max-w-xl rounded-lg border border-neutral-300 bg-white p-6">
        <h1 className="text-2xl font-semibold">
          پنل مدیریت <bdi lang="en">SEPHERIX</bdi>
        </h1>
        {import.meta.env.DEV && (
          <p className="mt-3 text-neutral-700">محیط توسعه</p>
        )}
      </section>
    </main>,
  );
}
