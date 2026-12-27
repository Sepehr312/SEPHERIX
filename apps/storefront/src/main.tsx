import { createRoot } from "react-dom/client";
import "@fontsource-variable/vazirmatn";
import "./styles.css";
import "./physical-home.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing root element");

const app = createRoot(root);
if (import.meta.env.DEV) {
  void import("./sample.tsx").then(({ Sample }) => app.render(<Sample />));
} else {
  app.render(
    <main dir="rtl" className="production-shell">
      <h1>
        فروشگاه <bdi lang="en">SEPHERIX</bdi>
      </h1>
    </main>,
  );
}
