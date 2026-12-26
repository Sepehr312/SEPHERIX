import { useEffect, useState } from "react";

type ColorScheme = "light" | "dark";
type ThemeEvent = "themeChanged";
type TelegramApp = {
  colorScheme?: ColorScheme;
  onEvent?: (event: ThemeEvent, listener: () => void) => void;
  offEvent?: (event: ThemeEvent, listener: () => void) => void;
};

function launchScheme(): ColorScheme | undefined {
  const params = new URLSearchParams(location.hash.slice(1));
  const raw = params.get("tgWebAppThemeParams");
  if (!raw) return;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || !parsed || !("bg_color" in parsed))
      return;
    const color = parsed.bg_color;
    if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) return;
    const red = Number.parseInt(color.slice(1, 3), 16);
    const green = Number.parseInt(color.slice(3, 5), 16);
    const blue = Number.parseInt(color.slice(5, 7), 16);
    return (red * 299 + green * 587 + blue * 114) / 1000 < 128
      ? "dark"
      : "light";
  } catch {
    return;
  }
}

function webApp() {
  const host: Window & { Telegram?: { WebApp?: TelegramApp } } = window;
  return host.Telegram?.WebApp;
}

export function useTelegramTheme(enabled: boolean) {
  const [launch] = useState(() => {
    if (!enabled) return;
    const detected = launchScheme();
    if (detected) {
      sessionStorage.setItem("sepherix-telegram-scheme", detected);
      return detected;
    }
    const previous = sessionStorage.getItem("sepherix-telegram-scheme");
    return previous === "light" || previous === "dark" ? previous : undefined;
  });
  const [scheme, setScheme] = useState(() =>
    enabled ? (webApp()?.colorScheme ?? launch) : undefined,
  );

  useEffect(() => {
    if (!enabled) return;
    const app = webApp();
    if (!app) return;
    const update = () => {
      const value = app.colorScheme;
      setScheme(value === "light" || value === "dark" ? value : launch);
    };
    update();
    app.onEvent?.("themeChanged", update);
    return () => app.offEvent?.("themeChanged", update);
  }, [enabled, launch]);

  return scheme;
}
