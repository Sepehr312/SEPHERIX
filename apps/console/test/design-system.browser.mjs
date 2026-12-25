/* global document, getComputedStyle, CSSSupportsRule */
import assert from "node:assert/strict";
import process from "node:process";
import console from "node:console";
import { URL } from "node:url";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "playwright";
import { createServer } from "vite";

const server = await createServer({
  server: { host: "127.0.0.1", port: 5279, strictPort: false },
});
let browser;

try {
  await server.listen();
  const address = server.httpServer.address();
  const url = `http://127.0.0.1:${address.port}/design-system`;
  browser = await chromium.launch({
    channel: process.env.SEPHERIX_BROWSER || undefined,
  });
  const context = await browser.newContext({ hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
  });
  const screenshotDir = process.env.SEPHERIX_SCREENSHOTS;
  if (screenshotDir) await mkdir(screenshotDir, { recursive: true });

  await page.goto(url);
  const surface = page.locator("main.ds");
  await surface.waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const palette of ["telegram", "web", "bale", "rubika", "eitaa"]) {
      await page.locator(`[data-palette="${palette}"] input`).last().check();
      for (const [mode, label] of [
        ["light", "روز"],
        ["dark", "شب"],
      ]) {
        await page.getByRole("radio", { name: label, exact: true }).check();
        assert.equal(await surface.getAttribute("data-theme"), mode);
        assert.equal(await surface.getAttribute("data-palette"), palette);
        const metrics = await page.evaluate(() => ({
          width: document.documentElement.clientWidth,
          content: document.documentElement.scrollWidth,
          direction: getComputedStyle(document.querySelector("main")).direction,
        }));
        assert.equal(metrics.direction, "rtl");
        assert.ok(
          metrics.content <= metrics.width,
          JSON.stringify({ width, palette, mode, metrics }),
        );
        if (width === 390) {
          const ratios = await surface.evaluate((element) => {
            const css = getComputedStyle(element);
            const rgb = (name) =>
              css
                .getPropertyValue(name)
                .trim()
                .slice(1)
                .match(/../g)
                .map((channel) => parseInt(channel, 16));
            const mix = (a, b, weight) =>
              a.map(
                (channel, index) => channel * weight + b[index] * (1 - weight),
              );
            const luminance = (color) =>
              color
                .map((channel) => {
                  const value = channel / 255;
                  return value <= 0.04045
                    ? value / 12.92
                    : ((value + 0.055) / 1.055) ** 2.4;
                })
                .reduce(
                  (sum, channel, index) =>
                    sum + channel * [0.2126, 0.7152, 0.0722][index],
                  0,
                );
            const contrast = (a, b) => {
              const values = [luminance(a), luminance(b)];
              return (
                (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05)
              );
            };
            const dark = css.colorScheme === "dark";
            const white = [255, 255, 255];
            const baselines = [rgb("--ds-base"), rgb("--ds-tint")];
            const translucent = baselines.flatMap((base) => {
              const glass = mix(
                dark ? [10, 15, 24] : white,
                base,
                dark ? 0.5 : 0.54,
              );
              const highlighted = mix(white, glass, 0.09);
              const nested = mix(
                dark ? [10, 15, 24] : white,
                glass,
                dark ? 0.5 : 0.54,
              );
              return [
                glass,
                highlighted,
                nested,
                mix(white, nested, 0.09),
                mix(baselines[0], highlighted, 0.8),
              ];
            });
            const surfaces = [...baselines, ...translucent];
            return {
              text: Math.min(
                ...surfaces.flatMap((bg) => [
                  contrast(rgb("--ds-ink"), bg),
                  contrast(rgb("--ds-muted"), bg),
                ]),
              ),
              control: Math.min(
                ...surfaces.flatMap((bg) => [
                  contrast(rgb("--ds-line"), bg),
                  contrast(rgb("--ds-focus"), bg),
                ]),
              ),
            };
          });
          assert.ok(
            ratios.text >= 4.5 && ratios.control >= 3,
            JSON.stringify({ palette, mode, ratios }),
          );
          const axe = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          assert.deepEqual(
            axe.violations.map(({ id, nodes }) => ({
              id,
              targets: nodes.map((node) => node.target),
            })),
            [],
          );
          if (screenshotDir)
            await page.screenshot({
              path: join(screenshotDir, `${palette}-${mode}.png`),
              fullPage: true,
              style: ".ds-lab-nav { position: static; }",
            });
        }
      }
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("radio", { name: "خودکار" }).check();
  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    assert.equal(
      await surface.evaluate(
        (element) => getComputedStyle(element).colorScheme,
      ),
      colorScheme,
    );
  }
  await page.getByRole("button", { name: "نمایش اعلان" }).tap();
  assert.equal(await page.getByRole("status").textContent(), "اعلان آزمایشی");
  await page.getByRole("button", { name: "بستن اعلان" }).tap();
  const selected = page.getByRole("button", { name: "انتخاب نمونه" });
  await selected.focus();
  await page.keyboard.press("Space");
  assert.equal(await selected.getAttribute("aria-pressed"), "true");
  assert.equal(
    await selected.evaluate(
      (element) => getComputedStyle(element).outlineStyle,
    ),
    "solid",
  );
  assert.ok(
    await page.getByRole("button", { name: "در حال ذخیره" }).isDisabled(),
  );
  await page.getByRole("textbox", { name: "نام پروژه" }).fill("نمونه");
  assert.equal(
    await page
      .getByRole("textbox", { name: "نام پروژه" })
      .getAttribute("aria-invalid"),
    null,
  );
  await page.getByRole("searchbox").fill("قالب");
  await page.getByRole("combobox").selectOption("service");
  await page.getByRole("switch").tap();
  assert.ok(await page.getByRole("switch").isChecked());
  await page.getByRole("checkbox", { name: "نمایش پیش‌نمایش" }).uncheck();
  const list = page.getByRole("radio", { name: "فهرست" });
  await list.focus();
  await page.keyboard.press("ArrowDown");
  assert.ok(await page.getByRole("radio", { name: "شبکه" }).isChecked());
  await page.getByRole("tab", { name: "پیش‌نمایش" }).focus();
  await page.keyboard.press("ArrowLeft");
  assert.equal(
    await page
      .getByRole("tab", { name: "جزئیات" })
      .getAttribute("aria-selected"),
    "true",
  );
  for (const [button, title, action] of [
    ["باز کردن پنجره", "پنجرهٔ نمونه", "modal"],
    ["باز کردن برگهٔ پایین", "برگهٔ پایین", "sheet"],
  ]) {
    const trigger = page.getByRole("button", { name: button });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: title });
    await dialog.waitFor();
    assert.ok(
      await dialog.evaluate(
        (element) =>
          element.matches(":modal") && element.contains(document.activeElement),
      ),
    );
    if (screenshotDir)
      await page.screenshot({ path: join(screenshotDir, `${action}.png`) });
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(
      await trigger.evaluate((element) => element === document.activeElement),
    );
  }
  await page.getByRole("button", { name: "پیشروی" }).tap();
  assert.equal(await page.getByRole("progressbar").getAttribute("value"), "60");
  await page.getByRole("button", { name: "تلاش دوباره" }).tap();
  assert.ok(await page.getByText("بارگیری آزمایشی انجام شد.").isVisible());
  const account = page.getByRole("link", { name: "حساب" });
  await account.tap();
  assert.equal(await account.getAttribute("aria-current"), "location");
  assert.equal(new URL(page.url()).hash, "#account");

  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { top: 45, bottom: 34, left: 18, right: 18 },
  });
  const insets = await page.evaluate(() => {
    const root = getComputedStyle(document.querySelector("main.ds"));
    const nav = getComputedStyle(document.querySelector(".ds-bottom-nav"));
    return [
      root.paddingTop,
      root.paddingLeft,
      root.paddingRight,
      nav.paddingBottom,
    ];
  });
  assert.deepEqual(insets, ["45px", "18px", "18px", "34px"]);
  await page.setViewportSize({ width: 360, height: 844 });
  assert.ok(
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
      return (
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth
      );
    }),
    "200% text must reflow",
  );
  assert.ok(
    await page.evaluate(() => {
      for (const sheet of document.styleSheets) {
        for (let index = sheet.cssRules.length - 1; index >= 0; index--) {
          const rule = sheet.cssRules[index];
          if (
            rule instanceof CSSSupportsRule &&
            rule.conditionText.includes("backdrop-filter")
          )
            sheet.deleteRule(index);
        }
      }
      const card = getComputedStyle(document.querySelector(".ds-glass"));
      return (
        card.backdropFilter === "none" &&
        card.backgroundColor !== "rgba(0, 0, 0, 0)"
      );
    }),
    "glass must retain its fallback surface",
  );
  assert.deepEqual(errors, []);
  console.log(
    "50 viewport/palette/mode combinations, 10 axe scans, keyboard, touch and simulated safe area passed.",
  );
} finally {
  await browser?.close();
  await server.close();
}
