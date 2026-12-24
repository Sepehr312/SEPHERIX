import { createRoot } from "react-dom/client";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing root element");

createRoot(root).render(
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
