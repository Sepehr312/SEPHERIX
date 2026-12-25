import "@fontsource-variable/vazirmatn";
import "@fontsource-variable/inter";
import { ArrowLeft, Check, Layers3, Moon, Sun } from "lucide-react";
import { useState } from "react";
import "./design-system.css";

const palettes = [
  { id: "telegram", label: "تلگرام", name: "Carbon Blue" },
  { id: "web", label: "مرورگر وب", name: "Pure Carbon" },
  { id: "bale", label: "بله", name: "Carbon Teal" },
  { id: "rubika", label: "روبیکا", name: "Nexus Violet" },
  { id: "eitaa", label: "ایتا", name: "Carbon Copper" },
] as const;

const themes = [
  { id: "auto", label: "خودکار" },
  { id: "light", label: "روز" },
  { id: "dark", label: "شب" },
] as const;

export function DesignSystem() {
  const [theme, setTheme] = useState<(typeof themes)[number]["id"]>("auto");
  const [palette, setPalette] = useState<(typeof palettes)[number]>(
    palettes[0],
  );
  const [selected, setSelected] = useState(false);

  return (
    <main className="ds" dir="rtl" data-theme={theme} data-palette={palette.id}>
      <div className="ds-layout">
        <header className="ds-header">
          <p className="ds-brand" lang="en" dir="ltr">
            SEPHERIX
          </p>
          <h1>آزمایشگاه سیستم طراحی</h1>
          <p>
            <bdi lang="en">Premium Floating Glass</bdi>
          </p>
        </header>

        <div className="ds-grid">
          <section className="ds-glass ds-panel" aria-labelledby="ds-settings">
            <h2 id="ds-settings">تنظیم نمایش</h2>
            <fieldset>
              <legend>حالت نمایش</legend>
              <div className="ds-themes">
                {themes.map((option) => (
                  <label className="ds-option" key={option.id}>
                    <input
                      type="radio"
                      name="ds-theme"
                      checked={theme === option.id}
                      onChange={() => setTheme(option.id)}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>پالت پلتفرم</legend>
              <div className="ds-palettes">
                {palettes.map((option) => (
                  <label
                    className="ds-option ds-palette"
                    data-palette={option.id}
                    key={option.id}
                  >
                    <input
                      type="radio"
                      name="ds-palette"
                      checked={palette.id === option.id}
                      onChange={() => setPalette(option)}
                    />
                    <span>
                      {option.label}
                      <bdi lang="en">{option.name}</bdi>
                    </span>
                    <span className="ds-swatch" aria-hidden="true" />
                  </label>
                ))}
              </div>
            </fieldset>
          </section>

          <section
            className="ds-glass ds-panel ds-preview"
            aria-labelledby="ds-preview"
          >
            <div className="ds-preview-heading">
              <span className="ds-icon">
                <Layers3 aria-hidden="true" />
              </span>
              <div>
                <h2 id="ds-preview">نمونهٔ مؤلفه‌ها</h2>
                <p>
                  {palette.label} · <bdi lang="en">{palette.name}</bdi>
                </p>
              </div>
            </div>
            <div className="ds-comparison">
              {themes.slice(1).map((option) => (
                <div
                  className="ds-sample"
                  data-theme={option.id}
                  key={option.id}
                >
                  <div className="ds-glass ds-sample-card">
                    {option.id === "light" ? (
                      <Sun aria-hidden="true" />
                    ) : (
                      <Moon aria-hidden="true" />
                    )}
                    <h3>{option.label}</h3>
                    <p>سطح شیشه‌ای روی گرادینت پلتفرم</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="ds-actions">
              <button
                type="button"
                className="ds-button"
                aria-pressed={selected}
                onClick={() => setSelected(!selected)}
              >
                {selected ? (
                  <Check aria-hidden="true" />
                ) : (
                  <ArrowLeft aria-hidden="true" />
                )}
                انتخاب نمونه
              </button>
              <button type="button" className="ds-button" disabled>
                دکمهٔ غیرفعال
              </button>
            </div>
            <p className="ds-feedback" role="status">
              {selected ? "نمونه انتخاب شد." : ""}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
