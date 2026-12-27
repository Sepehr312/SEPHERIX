/* global document, getComputedStyle, innerWidth, Image */
import assert from "node:assert/strict";
import console from "node:console";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import process from "node:process";
import { URL } from "node:url";
import { chromium, firefox, webkit } from "playwright";
import { createServer } from "vite";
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

const evidence = process.env.STOREFRONT_SCREENSHOTS;
if (evidence) await mkdir(evidence, { recursive: true });
const server = await createServer({
  server: { host: "127.0.0.1", port: 5281, strictPort: false, hmr: false },
});
let browser;
let base;
const presets = [
  "pure-minimal",
  "floating-glass",
  "editorial-premium",
  "compact",
  "showcase",
];

async function scenario(viewport, colorScheme, query, run, options = {}) {
  const context = await browser.newContext({
    viewport,
    colorScheme,
    ...options,
  });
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
    await page.clock.install();
    await page.goto(new URL(query, base).href);
    await page.locator(".storefront").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

const mobile = { width: 390, height: 844 };
const scrollOffset = (row) => row.evaluate((element) => element.scrollLeft);

async function waitForOffset(page, row, offset) {
  const element = await row.elementHandle();
  await page.waitForFunction(
    ({ element, offset }) => Math.abs(element.scrollLeft - offset) <= 1,
    { element, offset },
    { timeout: 2500 },
  );
  await element.dispose();
}

async function comparePhotos(page, reference, screenshot, regions) {
  return page.evaluate(
    async ({ reference, screenshot, regions }) => {
      async function decode(png) {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0);
        return context;
      }
      const [before, after] = await Promise.all([
        decode(reference),
        decode(screenshot),
      ]);
      return regions.map(({ x, y, width, height }) => {
        const first = before.getImageData(x, y, width, height).data;
        const second = after.getImageData(x, y, width, height).data;
        let total = 0;
        let changed = 0;
        for (let index = 0; index < first.length; index += 4) {
          const red = Math.abs(first[index] - second[index]);
          const green = Math.abs(first[index + 1] - second[index + 1]);
          const blue = Math.abs(first[index + 2] - second[index + 2]);
          total += red + green + blue;
          if (Math.max(red, green, blue) > 8) changed++;
        }
        return {
          mean: total / (width * height * 3),
          changed: changed / (width * height),
        };
      });
    },
    { reference, screenshot, regions },
  );
}

// Small raster rounding differences can result from compositing the glass layer.
const isClear = ({ mean, changed }) => mean <= 0.6 && changed <= 0.005;

try {
  await server.listen();
  base = `http://127.0.0.1:${server.httpServer.address().port}/`;
  browser = await chromium.launch({ channel: process.env.SEPHERIX_BROWSER });
  for (const [preset, landmark, shop, product] of [
    ["essential", ".banner", "نوشتار", "خودکار"],
    ["premium", ".premium-feature", "آورا", "مرطوب‌کننده"],
    ["marketplace", ".preset-notice", "تک‌زون", "موبایل"],
    ["campaign", ".campaign-rail", "استایل‌نو", "هودی"],
    ["boutique", ".boutique-categories", "زرآرا", "انگشتر"],
  ]) {
    for (const mode of ["light", "dark"]) {
      await scenario(
        mobile,
        mode,
        `?preset=${preset}&clean`,
        async (page) => {
          const home = page.locator(".storefront");
          assert.equal(await home.getAttribute("data-home-preset"), preset);
          assert.equal(await home.getAttribute("data-mode"), mode);
          assert.equal(await home.getAttribute("data-home-edition"), "2.0.0");
          assert.equal(await home.getAttribute("dir"), "rtl");
          await page
            .getByRole("heading", { name: shop, exact: true })
            .waitFor();
          await page.locator(landmark).first().waitFor();
          await page
            .locator("img")
            .evaluateAll((images) =>
              Promise.all(images.map((image) => image.decode())),
            );
          const nav = page.getByRole("navigation");
          assert.equal(await nav.getByRole("button").count(), 3);
          if (preset === "essential") {
            const account = page.getByRole("button", { name: /حساب کاربری/ });
            const notifications = page.getByRole("button", {
              name: /اعلان‌ها/,
            });
            assert(await account.isDisabled());
            assert(await notifications.isDisabled());
            assert(
              (await account.boundingBox()).x >
                (await notifications.boundingBox()).x,
            );
            const favorites = await page
              .getByRole("button", { name: /علاقه‌مندی/ })
              .all();
            assert.equal(favorites.length, 2);
            for (const favorite of favorites)
              assert(await favorite.isDisabled());
            assert.equal(
              await page
                .locator(".product-copy")
                .first()
                .evaluate((element) => getComputedStyle(element).textAlign),
              "start",
            );
          }
          const position = await nav.boundingBox();
          await page.locator(".store-signature").scrollIntoViewIfNeeded();
          assert.deepEqual(await nav.boundingBox(), position);
          await page.evaluate(() => (document.documentElement.scrollTop = 0));
          if (evidence) {
            await page.screenshot({
              path: resolve(evidence, `${preset}-${mode}.png`),
            });
          }
          if (!(await page.getByRole("searchbox").isVisible())) {
            await page
              .getByRole("button", { name: "تمرکز روی جست‌وجو" })
              .click();
          }
          await page.getByRole("searchbox").fill(product);
          assert.equal(await page.locator(".products li").count(), 1);
          if (preset === "marketplace") {
            await page.getByRole("button", { name: /افزودن موبایل/ }).click();
            await page
              .getByRole("button", { name: "سبد خرید، ۱ کالا" })
              .waitFor();
          }
          if (preset === "essential") {
            await page.getByRole("button", { name: /افزودن خودکار/ }).click();
            await nav.getByRole("button", { name: "سبد", exact: true }).click();
            await page
              .getByRole("status")
              .filter({ hasText: "۱ کالا در سبد آزمایشی" })
              .waitFor();
          }
        },
        { reducedMotion: "reduce" },
      );
    }
  }
  await scenario(mobile, "light", "?preset=campaign&clean", async (page) => {
    const row = page.locator(".campaign-rail");
    assert.equal(
      await row.evaluate((element) => getComputedStyle(element).scrollbarWidth),
      "none",
    );
    await page.clock.fastForward(4100);
    await waitForOffset(
      page,
      row,
      -Math.round((await row.boundingBox()).width),
    );
  });
  for (const count of [4, 5]) {
    await scenario(
      { width: 320, height: 844 },
      "dark",
      "?preset=essential",
      async (page) => {
        const nav = page.getByRole("navigation");
        const banner = page.locator(".banner").first();
        const photo = await banner
          .locator(".essential-reference-photo")
          .boundingBox();
        const title = await banner.getByRole("heading").boundingBox();
        const action = await banner.getByRole("button").boundingBox();
        assert(title.x >= photo.x + photo.width * 0.6);
        assert(action.y + action.height <= photo.y + photo.height);
        await page
          .getByRole("combobox", { name: "ترتیب ناوبری پایین" })
          .selectOption(String((count - 3) * 6));
        assert.equal(await nav.getByRole("button").count(), count);
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth === innerWidth,
          ),
        );
        await nav.getByRole("button", { name: "جست‌وجو", exact: true }).click();
        const searchbox = page.getByRole("searchbox");
        await searchbox.fill("خودکار");
        assert.equal(await page.locator(".products li").count(), 1);
        if (count === 5) {
          await nav
            .getByRole("button", { name: "محصولات", exact: true })
            .click();
          assert.equal(await searchbox.inputValue(), "");
          assert.equal(await page.locator(".products li").count(), 4);
        }
      },
    );
  }
  await scenario({ width: 320, height: 844 }, "light", "", async (page) => {
    const settings = page.getByRole("complementary");
    const options = settings.getByRole("combobox", { name: "ظاهر" });
    assert.deepEqual(await options.locator("option").allTextContents(), [
      "Essential",
      "Premium",
      "Marketplace",
      "Campaign",
      "Boutique",
    ]);
    assert.equal(await settings.locator("input, select").count(), 5);
    await options.selectOption("premium");
    await settings.getByRole("textbox").fill("فروشگاه آزمایشی");
    await settings
      .getByRole("combobox", { name: "رنگ‌بندی" })
      .selectOption("slate");
    await settings.getByRole("combobox", { name: "حالت" }).selectOption("dark");
    await settings
      .getByRole("combobox", { name: "ترتیب ناوبری پایین" })
      .selectOption("4");
    await page
      .getByRole("heading", { name: "فروشگاه آزمایشی", exact: true })
      .waitFor();
    assert.equal(
      await page.locator(".storefront").getAttribute("data-mode"),
      "dark",
    );
    assert.equal(
      await page
        .locator(".storefront")
        .evaluate((root) =>
          getComputedStyle(root).getPropertyValue("--accent"),
        ),
      "#B7D7F9",
    );
    assert.equal(
      await page
        .getByRole("navigation")
        .getByRole("button")
        .first()
        .textContent(),
      "سبد خرید",
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
    );
  });
  console.log(
    "Passed redesigned physical homes in day/night, fixed navigation, editor controls, and campaign autoplay.",
  );
  for (const preset of presets) {
    for (const mode of ["light", "dark"]) {
      await scenario(
        mobile,
        mode,
        `?preset=${preset}&clean`,
        async (page) => {
          const storefront = page.locator(".storefront");
          assert.equal(await page.locator(".sample-controls").count(), 0);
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
            await page.screenshot({
              path: resolve(evidence, `${preset}-${mode}.png`),
            });
        },
        { reducedMotion: "reduce" },
      );
      await scenario(
        mobile,
        mode,
        `?preset=${preset}&clean&test-horizontal`,
        async (page) => {
          const rows = [
            page.locator(".category-list"),
            page.locator(".products"),
          ];
          const offsets = await Promise.all(
            rows.map((row) =>
              row.evaluate((element) => {
                const style = getComputedStyle(element);
                if (
                  style.scrollbarWidth !== "none" ||
                  style.overflowX !== "auto"
                )
                  return 0;
                return -Math.min(
                  element.scrollWidth - element.clientWidth,
                  element.children[0].getBoundingClientRect().right -
                    element.children[1].getBoundingClientRect().right,
                );
              }),
            ),
          );
          assert(
            offsets.every((offset) => offset < -1),
            `${preset} ${mode}: ${offsets}`,
          );
          await page.clock.fastForward(4000);
          for (const [index, row] of rows.entries()) {
            await waitForOffset(page, row, offsets[index]);
          }
        },
      );
    }
  }
  await scenario(
    mobile,
    "light",
    "?preset=floating-glass&clean&test-horizontal",
    async (page) => {
      const row = page.locator(".category-list");
      const end = await row.evaluate((element) => {
        element.scrollLeft = -element.scrollWidth;
        return element.scrollLeft;
      });
      await page.clock.fastForward(4000);
      await waitForOffset(page, row, 0);
      await row.hover();
      const paused = await scrollOffset(row);
      await page.clock.fastForward(4000);
      assert.equal(await scrollOffset(row), paused);
      const box = await row.boundingBox();
      assert(box);
      await page.mouse.wheel(-500, 0);
      await waitForOffset(page, row, end);
      await page.mouse.move(box.x + 200, box.y + 20);
      await page.mouse.down();
      await page.mouse.move(box.x + 50, box.y + 20, { steps: 5 });
      await page.mouse.up();
      await waitForOffset(page, row, 0);
      assert.equal(await page.locator(".products li").count(), 4);
      await page.mouse.move(0, 0);
      await page.waitForFunction(
        () => !document.querySelector(".category-list").matches(":hover"),
      );
      await page.clock.fastForward(4100);
      await waitForOffset(page, row, end);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const reduced = await scrollOffset(row);
      await page.clock.fastForward(8000);
      assert.equal(await scrollOffset(row), reduced);
    },
  );
  await scenario(
    mobile,
    "dark",
    "?preset=floating-glass&clean&test-horizontal",
    async (page) => {
      const row = page.locator(".category-list");
      const box = await row.boundingBox();
      assert(box);
      const cdp = await page.context().newCDPSession(page);
      const y = box.y + 20;
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: 100, y }],
      });
      for (const x of [125, 160, 200, 250])
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y }],
        });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await page.waitForFunction(
        () => document.querySelector(".category-list").scrollLeft < -5,
      );
    },
    { hasTouch: true, reducedMotion: "reduce" },
  );
  for (const count of [3, 4, 5]) {
    await scenario(
      mobile,
      "dark",
      `?preset=floating-glass&clean&test-navigation=${count}&test-nav-layout`,
      async (page) => {
        const nav = page.locator("nav");
        assert.equal(await nav.locator("button").count(), count);
        assert.equal(
          await nav.locator("..").getAttribute("data-layout"),
          "flexible",
        );
        for (const id of routeIds.slice(3, count)) {
          await nav.getByRole("button", { name: id }).click();
          await page.getByRole("region", { name: id }).waitFor();
          assert.equal(
            await nav
              .getByRole("button", { name: id })
              .getAttribute("aria-current"),
            "page",
          );
          await nav.getByRole("button", { name: "خانه" }).click();
          await page.locator(".products").waitFor();
        }
      },
    );
  }
  await scenario(
    mobile,
    "dark",
    "?preset=floating-glass&clean",
    async (page) => {
      const styles = () =>
        page.locator(".surface").evaluateAll((elements) =>
          elements.map((element) => {
            const style = getComputedStyle(element);
            const layer = getComputedStyle(element, "::before");
            return {
              section: element.dataset.section,
              layout: element.dataset.layout,
              presentation: element.dataset.presentation,
              divider: layer.borderBlockEndWidth,
              accent: style.getPropertyValue("--accent"),
              blur: layer.backdropFilter,
            };
          }),
        );
      const baseline = await styles();
      for (const [query, section, expected] of [
        ["test-card-layout", "card", { layout: "horizontal" }],
        ["test-divider", "card", { presentation: "divider", divider: "2px" }],
        ["test-color", "card", { accent: "#EAC4FC" }],
        ["glass=100", "card", { blur: "blur(16px)" }],
        ["test-nav-layout", "navigation", { layout: "flexible" }],
      ]) {
        await page.goto(
          new URL(`?preset=floating-glass&clean&${query}`, base).href,
        );
        await page.locator(".storefront").waitFor();
        assert.deepEqual(
          await styles(),
          baseline.map((item) =>
            item.section === section ? { ...item, ...expected } : item,
          ),
          query,
        );
      }
    },
    { reducedMotion: "reduce" },
  );
  for (const width of [320, 390, 768, 1280]) {
    await scenario(
      { width, height: 900 },
      "light",
      "?preset=floating-glass",
      async (page) => {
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
      },
    );
  }
  for (const mode of ["light", "dark"]) {
    await scenario(
      { width: 520, height: 1400 },
      mode,
      "?preset=floating-glass&clean",
      async (page) => {
        let baseline;
        let geometry;
        for (let intensity = 0; intensity <= 100; intensity++) {
          await page.goto(
            new URL(
              `?preset=floating-glass&glass=${intensity}&test-color&test-divider&clean`,
              base,
            ).href,
          );
          await page.locator(".storefront").waitFor();
          const photos = page.locator(".product-image");
          await page.evaluate(() => document.fonts.ready);
          await photos.evaluateAll((images) =>
            Promise.all(images.map((image) => image.decode())),
          );
          const card = page.locator('[data-section="card"]').first();
          assert.equal(await card.getAttribute("data-layout"), "grid");
          assert.equal(await card.getAttribute("data-presentation"), "divider");
          assert.equal(
            await card.getAttribute("data-glass"),
            String(intensity > 0),
          );
          assert.equal(
            await card.evaluate(
              (element) => getComputedStyle(element, "::before").backdropFilter,
            ),
            intensity ? `blur(${(intensity * 16) / 100}px)` : "none",
          );
          assert.equal(
            await card.evaluate((element) =>
              getComputedStyle(element).getPropertyValue("--accent"),
            ),
            mode === "light" ? "#483377" : "#EAC4FC",
          );
          assert.equal(await photos.count(), 4);
          assert(
            await photos.evaluateAll((images) =>
              images.every((image) =>
                [image, image.parentElement, image.closest(".surface")].every(
                  (element) => getComputedStyle(element).filter === "none",
                ),
              ),
            ),
          );
          const regions = [];
          const grid = await page.locator(".products").boundingBox();
          assert(grid);
          const clip = {
            x: Math.floor(grid.x),
            y: Math.floor(grid.y),
            width: Math.ceil(grid.width),
            height: Math.ceil(grid.height),
          };
          for (const photo of await photos.all()) {
            const box = await photo.boundingBox();
            assert(box);
            assert(box.y >= 0 && box.y + box.height <= 1400);
            regions.push({
              x: Math.ceil(box.x) + 4 - clip.x,
              y: Math.ceil(box.y) + 4 - clip.y,
              width: Math.floor(box.width) - 10,
              height: Math.floor(box.height) - 10,
            });
          }
          geometry ??= { clip, regions };
          assert.deepEqual({ clip, regions }, geometry);
          const screenshot = (await page.screenshot({ clip })).toString(
            "base64",
          );
          baseline ??= screenshot;
          if (intensity === 0) continue;
          const differences = await comparePhotos(
            page,
            baseline,
            screenshot,
            regions,
          );
          assert(
            differences.every(isClear),
            `Product pixels changed at glass=${intensity} in ${mode}: ${JSON.stringify(differences)}`,
          );
        }
        await page.addStyleTag({
          content: ".product-image { filter: blur(2px); }",
        });
        const blurred = (
          await page.screenshot({ clip: geometry.clip })
        ).toString("base64");
        const differences = await comparePhotos(
          page,
          baseline,
          blurred,
          geometry.regions,
        );
        assert(
          differences.every((difference) => !isClear(difference)),
          "Photo comparison must detect a 2px blur",
        );
      },
      { reducedMotion: "reduce" },
    );
  }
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
    "Passed 10 preset/mode combinations, 4 viewports, RTL scrolling and inputs, 3–5 destinations, and 101 glass intensities per mode.",
  );
  if (process.env.STOREFRONT_CROSS_BROWSER === "1") {
    await browser.close();
    for (const engine of [firefox, webkit]) {
      browser = await engine.launch();
      await scenario(
        mobile,
        "dark",
        "?preset=floating-glass&clean&test-horizontal",
        async (page) => {
          for (const selector of [".category-list", ".products"]) {
            const row = page.locator(selector);
            assert(
              await row.evaluate(
                (element) =>
                  element.scrollWidth > element.clientWidth &&
                  element.offsetHeight === element.clientHeight &&
                  getComputedStyle(element).scrollbarWidth === "none",
              ),
              `${engine.name()} ${selector} hides the scrollbar while retaining overflow`,
            );
            const end = await row.evaluate((element) => {
              element.scrollLeft = -element.scrollWidth;
              return element.scrollLeft;
            });
            assert(end < 0);
            await page.clock.fastForward(4100);
            await waitForOffset(page, row, 0);
          }
        },
      );
      console.log(
        `Passed horizontal scrollbar and RTL loop smoke test in ${engine.name()}.`,
      );
      await browser.close();
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
