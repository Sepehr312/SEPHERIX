/* global document, getComputedStyle, innerWidth */
import assert from "node:assert/strict";
import console from "node:console";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import process from "node:process";
import { URL, pathToFileURL } from "node:url";
import { resolveNavigation } from "../src/model.ts";

const routeIds = ["cart", "catalog", "categories", "test-fourth", "test-fifth"];
const navigation = routeIds.map((routeId) => ({
  routeId,
  label: routeId,
  icon: "list",
}));
const theme = { navigation, navigationStatus: "ready" };
for (const count of [3, 4, 5]) {
  const result = resolveNavigation(theme, routeIds.slice(3, count));
  assert.equal(result.status, "ready");
  assert.deepEqual(
    result.items.map(({ routeId }) => routeId),
    routeIds.slice(0, count),
  );
}
assert.equal(
  resolveNavigation({ ...theme, navigation: navigation.slice(0, 2) }, [])
    .status,
  "fallback",
);
assert.equal(
  resolveNavigation({ ...theme, navigation: navigation.slice(1) }, []).status,
  "unavailable",
);

const modulePath = process.env.STOREFRONT_BROWSER_MODULE;
assert(
  modulePath,
  "Set STOREFRONT_BROWSER_MODULE to a module exporting launchBrowser.",
);
const { launchBrowser } = await import(pathToFileURL(resolve(modulePath)).href);
const browser = await launchBrowser({ headless: true });
const base = process.env.STOREFRONT_URL ?? "http://127.0.0.1:5174/";
const evidence = process.env.STOREFRONT_SCREENSHOTS;
if (evidence) await mkdir(evidence, { recursive: true });
const presets = [
  "pure-minimal",
  "floating-glass",
  "editorial-premium",
  "compact",
  "showcase",
];

async function scenario(viewport, colorScheme, query, run) {
  const context = await browser.newContext({ viewport, colorScheme });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (entry) => {
    if (entry.type() === "error") errors.push(entry.text());
  });
  page.on("requestfailed", (request) =>
    errors.push(new URL(request.url()).pathname),
  );
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(String(response.status()));
  });
  try {
    await page.goto(new URL(query, base).href);
    await page.locator(".storefront").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

try {
  for (const preset of presets) {
    for (const mode of ["light", "dark"]) {
      await scenario(
        { width: 520, height: 1250 },
        mode,
        `?preset=${preset}`,
        async (page) => {
          const storefront = page.locator(".storefront");
          assert.equal(await storefront.getAttribute("data-mode"), mode);
          assert.equal(await storefront.getAttribute("dir"), "rtl");
          assert.equal(await page.locator(".products li").count(), 4);
          assert.equal(await page.locator("nav button").count(), 3);
          assert(
            await page
              .locator("img")
              .evaluateAll((images) =>
                images.every((img) => img.complete && img.naturalWidth > 0),
              ),
          );
          const checks = await storefront.evaluate((root) => {
            const luminance = (hex) =>
              [1, 3, 5]
                .map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
                .map((value) =>
                  value <= 0.04045
                    ? value / 12.92
                    : ((value + 0.055) / 1.055) ** 2.4,
                )
                .reduce(
                  (sum, value, index) =>
                    sum + value * [0.2126, 0.7152, 0.0722][index],
                  0,
                );
            const contrast = (a, b) =>
              (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            return [root, ...root.querySelectorAll(".surface")].every(
              (element) => {
                const style = getComputedStyle(element);
                const [surface, ink, accent, onAccent] = [
                  "--surface",
                  "--ink",
                  "--accent",
                  "--on-accent",
                ].map((key) => luminance(style.getPropertyValue(key).trim()));
                return (
                  contrast(surface, ink) >= 4.5 &&
                  contrast(surface, accent) >= 4.5 &&
                  contrast(accent, onAccent) >= 4.5
                );
              },
            );
          });
          assert(checks, `Palette contrast for ${preset} ${mode}`);
          if (evidence)
            await storefront.screenshot({
              path: resolve(evidence, `${preset}-${mode}.png`),
            });
        },
      );
    }
  }
  for (const width of [320, 390, 768, 1280]) {
    await scenario({ width, height: 900 }, "light", "", async (page) => {
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth === innerWidth,
        ),
      );
      assert(
        await page
          .locator(".storefront button")
          .evaluateAll((buttons) =>
            buttons.every(
              (button) => button.getBoundingClientRect().height >= 44,
            ),
          ),
      );
      const nav = page.locator("nav");
      await nav.getByRole("button", { name: "سبد خرید" }).click();
      await page
        .getByRole("status")
        .filter({ hasText: "سبد آزمایشی خالی است" })
        .waitFor();
      const categories = nav.getByRole("button", { name: "دسته‌بندی" });
      await page.keyboard.press("Shift+Tab");
      assert(
        await categories.evaluate(
          (element) => document.activeElement === element,
        ),
      );
      assert.equal(
        await categories.evaluate(
          (element) => getComputedStyle(element).outlineStyle,
        ),
        "solid",
      );
      await categories.press("Enter");
      await page.getByText("بخش آزمایشی پیش‌نمایش").waitFor();
      await page.getByRole("button", { name: "دفتر", exact: true }).click();
      assert.equal(await page.locator(".products li").count(), 2);
      await page.getByRole("searchbox").fill("خودنویس");
      assert.equal(await page.locator(".products li").count(), 1);
      await page.getByRole("button", { name: "نمایش شب" }).click();
      assert.equal(
        await page.locator(".storefront").getAttribute("data-mode"),
        "dark",
      );
    });
  }
  const photos = [];
  for (const intensity of [0, 50, 100]) {
    await scenario(
      { width: 520, height: 950 },
      "dark",
      `?glass=${intensity}`,
      async (page) => {
        const card = page.locator('[data-section="card"]').first();
        assert.equal(await card.getAttribute("data-layout"), "horizontal");
        assert.equal(await card.getAttribute("data-presentation"), "free");
        assert.equal(
          await card.getAttribute("data-glass"),
          String(intensity > 0),
        );
        assert.equal(
          await card.evaluate(
            (element) => getComputedStyle(element, "::before").backdropFilter,
          ),
          intensity ? `blur(${intensity * 0.16}px)` : "none",
        );
        assert.equal(
          await card.evaluate((element) =>
            getComputedStyle(element).getPropertyValue("--accent"),
          ),
          "#EAC4FC",
        );
        const photo = card.locator("img");
        await photo.scrollIntoViewIfNeeded();
        const box = await photo.boundingBox();
        assert(box);
        photos.push(
          await page.screenshot({
            clip: {
              x: Math.ceil(box.x) + 4,
              y: Math.ceil(box.y) + 4,
              width: Math.floor(box.width) - 10,
              height: Math.floor(box.height) - 10,
            },
          }),
        );
      },
    );
  }
  assert(
    photos.every((photo) => photo.equals(photos[0])),
    "Glass intensity altered product pixels",
  );
  await scenario(
    { width: 390, height: 844 },
    "light",
    "?empty",
    async (page) => {
      await page.getByText("کاتالوگ خالی است.", { exact: true }).waitFor();
      assert.equal(await page.locator("nav button").count(), 3);
      await page
        .locator("nav")
        .getByRole("button", { name: "دسته‌بندی" })
        .click();
      await page
        .getByText("دسته‌بندی‌ای ثبت نشده است.", { exact: true })
        .waitFor();
    },
  );
  console.log(
    "Passed 10 preset/mode combinations, 4 viewports, 3 glass intensities, and empty-catalog navigation.",
  );
} finally {
  await browser.close();
}
