import { createRoot } from "react-dom/client";
import { Console } from "./console";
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
  app.render(<Console />);
}
