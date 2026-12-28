import { createRoot } from "react-dom/client";
import "@fontsource-variable/vazirmatn";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing root element");

const app = createRoot(root);
if (
  import.meta.env.MODE === "negin-preview" ||
  (import.meta.env.DEV && location.pathname === "/negin")
) {
  void import("./negin.tsx").then(({ Negin }) => app.render(<Negin />));
} else if (import.meta.env.DEV) {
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
