/* global document, getComputedStyle, createImageBitmap, Blob, localStorage */
import console from "node:console";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import { URLSearchParams } from "node:url";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "playwright";
import { createServer } from "vite";
import { readConsoleCatalog } from "../../api/src/registry/console-catalog.ts";
import { registry } from "../../api/src/registry/registry.ts";

const server = await createServer({
  server: { host: "127.0.0.1", port: 5280, strictPort: false },
});
let browser;
try {
  await server.listen();
  const { port } = server.httpServer.address();
  const origin = `http://127.0.0.1:${port}`;
  browser = await chromium.launch({ channel: process.env.SEPHERIX_BROWSER });
  const context = await browser.newContext({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const project = {
    tenantId: "9d1c2095-665f-4d0a-86c0-dc0d224eca41",
    projectId: "a47c0a3f-7c35-4c75-9c52-815c8b876105",
    name: "فروشگاه من",
    status: "draft",
  };
  let signedIn = false;
  let created = false;
  let listStatus = 200;
  let snapshot = { projectType: null, revision: 0, configuration: null };
  let nextWrite = "normal";
  let recoveryUnavailable = false;
  let draftStatus = 200;
  let writes = 0;
  const requests = [];
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/console/session", (route) =>
    signedIn
      ? route.fulfill({
          json: { userId: "browser-fixture", csrfToken: "fixture" },
        })
      : route.fulfill({ status: 401 }),
  );
  await page.route("**/api/console/projects", (route) =>
    route.fulfill({
      status: listStatus,
      json: {
        projects: created ? [project] : [],
        canCreateFirstProject: !created,
      },
    }),
  );
  await page.route("**/api/console/registry/catalog", (route) =>
    route.fulfill({ json: readConsoleCatalog() }),
  );
  await page.route("**/api/console/projects/*/draft", async (route) => {
    if (!signedIn) return route.fulfill({ status: 401 });
    if (draftStatus !== 200) return route.fulfill({ status: draftStatus });
    if (route.request().method() === "GET") {
      if (recoveryUnavailable) return route.abort("connectionreset");
      return route.fulfill({ json: snapshot });
    }
    assert.equal(route.request().headers()["x-csrf-token"], "fixture");
    writes += 1;
    const { expectedRevision, selection } = route.request().postDataJSON();
    const mode = nextWrite;
    nextWrite = "normal";
    if (mode === "conflict") {
      snapshot.revision += 1;
      snapshot.configuration.settings.template.displayName = "نسخهٔ تب دیگر";
    }
    if (expectedRevision !== snapshot.revision)
      return route.fulfill({ status: 409 });
    if (mode === "unavailable") {
      recoveryUnavailable = true;
      return route.abort("connectionreset");
    }
    const configuration = registry.resolve(selection);
    snapshot = {
      projectType: configuration.projectType,
      revision: expectedRevision + 1,
      configuration,
    };
    if (mode === "lost") return route.abort("connectionreset");
    return route.fulfill({ json: snapshot });
  });
  await page.route("**/api/console/bootstrap", async (route) => {
    assert.equal(route.request().headers()["x-csrf-token"], "fixture");
    requests.push(route.request().postDataJSON());
    if (requests.length === 1) return route.abort("connectionreset");
    created = true;
    return route.fulfill({ json: project });
  });
  await page.route("**/auth/logout", (route) => {
    assert.equal(route.request().headers()["x-csrf-token"], "fixture");
    signedIn = false;
    return route.fulfill({ status: 204 });
  });
  await page.route("**/auth/telegram/start", (route) => {
    assert.equal(route.request().method(), "POST");
    return route.fulfill({
      status: 303,
      headers: { location: "/console?login=cancelled" },
    });
  });

  const screenshotDir = process.env.SEPHERIX_SCREENSHOTS;
  if (screenshotDir) await mkdir(screenshotDir, { recursive: true });

  async function checkInputEdge(input) {
    const box = await input.boundingBox();
    assert.ok(box);
    const pixels = await page.screenshot({
      clip: {
        x: Math.floor(box.x) - 2,
        y: Math.floor(box.y + box.height / 2),
        width: 8,
        height: 1,
      },
      scale: "css",
    });
    const ratios = await page.evaluate(
      async (bytes) => {
        const bitmap = await createImageBitmap(
          new Blob([new Uint8Array(bytes)]),
        );
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const drawing = canvas.getContext("2d");
        drawing.drawImage(bitmap, 0, 0);
        bitmap.close();
        const rgba = drawing.getImageData(0, 0, canvas.width, 1).data;
        function luminance(x) {
          const linear = (value) => {
            const srgb = value / 255;
            return srgb <= 0.04045
              ? srgb / 12.92
              : ((srgb + 0.055) / 1.055) ** 2.4;
          };
          return (
            0.2126 * linear(rgba[x * 4]) +
            0.7152 * linear(rgba[x * 4 + 1]) +
            0.0722 * linear(rgba[x * 4 + 2])
          );
        }
        const edge = Math.min(luminance(2), luminance(3));
        return [luminance(0), luminance(7)].map(
          (adjacent) => (adjacent + 0.05) / (edge + 0.05),
        );
      },
      [...pixels],
    );
    assert.ok(Math.min(...ratios) >= 3, `Input contrast: ${ratios.join(", ")}`);
    return Math.min(...ratios);
  }

  const daylightRatios = [];

  async function checkLayout(name) {
    const main = page.getByRole("main");
    await main.getByRole("heading", { level: 1 }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 780 });
      const safe = width === 320;
      await cdp.send("Emulation.setSafeAreaInsetsOverride", {
        insets: safe
          ? { top: 45, bottom: 34, left: 18, right: 18 }
          : { top: 0, bottom: 0, left: 0, right: 0 },
      });
      let daytime;
      for (const theme of ["light", "dark"]) {
        const surface = page.locator(".ds");
        if (name === "landing") {
          await page.emulateMedia({ colorScheme: theme });
          assert.equal(await page.getByRole("navigation").count(), 0);
        } else {
          const current = await surface.evaluate(
            (element) => getComputedStyle(element).colorScheme,
          );
          if (current !== theme) {
            await page
              .getByRole("button", { name: "تغییر حالت روز و شب" })
              .tap();
          }
          assert.equal(
            await page.getByRole("navigation").getByRole("link").count(),
            5,
          );
          const nav = await page.getByRole("navigation").boundingBox();
          assert.ok(nav && nav.y + nav.height <= (safe ? 746 : 780));
          for (const link of await page
            .getByRole("navigation")
            .getByRole("link")
            .all()) {
            const target = await link.boundingBox();
            assert.ok(target && target.width >= 44 && target.height >= 44);
          }
        }
        assert.equal(
          await surface.evaluate(
            (element) => getComputedStyle(element).colorScheme,
          ),
          theme,
        );
        const layout = await page.evaluate(() => ({
          width: document.documentElement.clientWidth,
          content: document.documentElement.scrollWidth,
          direction: document.documentElement.dir,
          top: getComputedStyle(document.querySelector(".ds")).paddingTop,
        }));
        if (safe) assert.equal(layout.top, "45px");
        assert.equal(layout.direction, "rtl");
        assert.equal(layout.content, layout.width, `${name} ${width} ${theme}`);

        const geometry = await page.evaluate(() =>
          Array.from(
            document.querySelectorAll(
              "header, main h1, .home-glass, .console-login-art, .ds-primary, .ds-input, .ds-bottom-nav",
            ),
            (element) => {
              const box = element.getBoundingClientRect();
              return [box.x, box.y, box.width, box.height];
            },
          ),
        );
        if (theme === "light") daytime = geometry;
        else assert.deepEqual(geometry, daytime, name + " at " + width);
        if (theme === "light" && name === "projects") {
          daylightRatios.push(
            await checkInputEdge(page.getByRole("searchbox")),
          );
        }
        if (width === 390) {
          await page.evaluate(() => document.fonts.ready);
          const result = await new AxeBuilder({ page }).analyze();
          assert.deepEqual(
            result.violations.map(({ id }) => id),
            [],
            name,
          );
          if (screenshotDir)
            await page.screenshot({
              path: join(screenshotDir, `${name}-${theme}.png`),
            });
        }
      }
    }
    await page.setViewportSize({ width: 390, height: 780 });
  }

  await page.goto(origin + "/console");
  await checkLayout("landing");
  await page.getByRole("button", { name: "ورود با تلگرام" }).click();
  await page.getByText("ورود لغو شد.", { exact: false }).waitFor();
  await page.goto(origin + "/console?login=failed");
  await page.getByRole("alert").waitFor();
  signedIn = true;
  await page.emulateMedia({ colorScheme: "light" });
  const launch = new URLSearchParams({
    tgWebAppVersion: "1",
    tgWebAppThemeParams: JSON.stringify({ bg_color: "#17212b" }),
  });
  await page.goto(origin + "/console#" + launch);
  await page.getByRole("button", { name: "تغییر حالت روز و شب" }).waitFor();
  assert.equal(await page.locator(".ds").getAttribute("data-theme"), "dark");
  await checkLayout("home-empty");
  assert.equal(
    await page.locator(".ds").getAttribute("data-palette"),
    "telegram",
  );
  const navigation = page.getByRole("navigation", { name: "ناوبری اصلی" });
  assert.deepEqual(await navigation.getByRole("link").allTextContents(), [
    "خانه",
    "قالب‌ها",
    "ساخت",
    "پروژه‌ها",
    "حساب",
  ]);
  const sheet = page.getByRole("dialog", { name: "ساخت پروژه" });
  const create = navigation.getByRole("link", { name: "ساخت", exact: true });
  for (const trigger of [
    page.getByRole("link", { name: "ساخت پروژه" }),
    create,
  ]) {
    const before = page.url();
    await trigger.focus();
    await trigger.press("Enter");
    await sheet.waitFor();
    assert.equal(page.url(), before);
    assert.equal(await sheet.getByText("پلتفرم", { exact: true }).count(), 0);
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
    assert.equal(
      await trigger.evaluate((element) => element === document.activeElement),
      true,
    );
  }
  await page.goto(origin + "/console/create/");
  await sheet.waitFor();
  await sheet.getByRole("button", { name: "بستن" }).click();
  await page.waitForURL(origin + "/console");
  await navigation.getByRole("link", { name: "پروژه‌ها" }).tap();
  await checkLayout("projects-empty");
  await page.getByRole("link", { name: "ساخت اولین پروژه" }).tap();
  await sheet.waitFor();
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });
  await navigation.getByRole("link", { name: "قالب‌ها" }).tap();
  await checkLayout("templates");
  const select = page.getByRole("button", {
    name: "انتخاب فروشگاه محصولات فیزیکی",
    exact: true,
  });
  assert.equal(
    await page.getByRole("button", { name: /^انتخاب فروشگاه/ }).count(),
    3,
  );
  await select.tap();
  await sheet.waitFor();
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });
  assert.equal(
    await select.evaluate((element) => element === document.activeElement),
    true,
  );
  for (const theme of ["light", "dark"]) {
    if (
      (await page
        .locator(".ds")
        .evaluate((element) => getComputedStyle(element).colorScheme)) !== theme
    ) {
      await page.getByRole("button", { name: "تغییر حالت روز و شب" }).tap();
    }
    await select.tap();
    await sheet.waitFor();
    for (const width of [320, 360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 780 });
      const bounds = await sheet.boundingBox();
      assert.ok(
        bounds &&
          bounds.x >= 0 &&
          bounds.x + bounds.width <= width &&
          bounds.y >= 0,
      );
      if (theme === "light") {
        for (const input of await sheet.getByRole("textbox").all()) {
          daylightRatios.push(await checkInputEdge(input));
        }
      }
    }
    await page.setViewportSize({ width: 390, height: 780 });
    assert.deepEqual(
      (await new AxeBuilder({ page }).analyze()).violations.map(({ id }) => id),
      [],
    );
    if (screenshotDir)
      await page.screenshot({
        path: join(screenshotDir, `sheet-${theme}.png`),
      });
    await sheet.getByRole("button", { name: "بستن" }).tap();
  }
  await select.tap();
  await sheet.getByRole("button", { name: "ایجاد پیش‌نویس" }).click();
  assert.equal(await sheet.locator("input:invalid").count(), 2);
  assert.equal(requests.length, 0);
  await page.getByLabel("نام کسب‌وکار").fill("فروشگاه آزمایشی");
  await page.getByLabel("نام پروژه").fill(project.name);
  await page.getByRole("button", { name: "ایجاد پیش‌نویس" }).click();
  await page.getByRole("alert").waitFor();
  await page.getByRole("button", { name: "تلاش مجدد" }).click();
  await page.waitForURL("**/console/projects?project=*");
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0], requests[1]);
  const editor = page.getByRole("dialog", { name: project.name });
  const displayName = editor.getByLabel("نام نمایشی فروشگاه");
  const save = editor.getByRole("button", { name: "ذخیرهٔ پیش‌نویس" });
  await displayName.fill("فروشگاه فیزیکی آزمایشی");
  nextWrite = "lost";
  await save.click();
  await editor.getByText("تنظیمات از نسخهٔ ثبت‌شده بازیابی شد.").waitFor();
  assert.equal(snapshot.revision, 1);
  await save.click();
  assert.equal(writes, 1);
  await page.reload();
  await displayName.waitFor();
  assert.equal(await displayName.inputValue(), "فروشگاه فیزیکی آزمایشی");
  await displayName.fill("ورودی محفوظ");
  nextWrite = "conflict";
  await save.click();
  await editor
    .getByText("نسخهٔ دیگری ثبت شده است.", { exact: false })
    .waitFor();
  assert.equal(await displayName.inputValue(), "ورودی محفوظ");
  assert.equal(await save.isDisabled(), true);
  await editor
    .getByRole("button", { name: "حفظ ورودی برای ذخیرهٔ دوباره" })
    .click();
  nextWrite = "unavailable";
  await save.click();
  const recover = editor.getByRole("button", { name: "بررسی نسخهٔ ثبت‌شده" });
  await recover.waitFor();
  assert.equal(await displayName.inputValue(), "ورودی محفوظ");
  recoveryUnavailable = false;
  await recover.click();
  await recover.waitFor({ state: "hidden" });
  await save.click();
  await editor.getByText("پیش‌نویس ذخیره شد.").waitFor();
  assert.equal(snapshot.revision, 3);
  async function checkForgeLayout(type) {
    for (const theme of ["light", "dark"]) {
      await page.evaluate(
        (value) => localStorage.setItem("sepherix-theme", value),
        theme,
      );
      await page.reload();
      await displayName.waitFor();
      for (const width of [320, 360, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 780 });
        const bounds = await editor.boundingBox();
        assert.ok(
          bounds &&
            bounds.x >= 0 &&
            bounds.x + bounds.width <= width &&
            bounds.y >= 0,
          `${type} ${theme} at ${width}px`,
        );
        assert.ok(
          await editor.evaluate(
            (element) => element.scrollWidth <= element.clientWidth + 1,
          ),
        );
        if (width === 390) {
          assert.deepEqual(
            (await new AxeBuilder({ page }).analyze()).violations.map(
              ({ id }) => id,
            ),
            [],
          );
          if (screenshotDir)
            await page.screenshot({
              path: join(screenshotDir, `forge-${type}-${theme}.png`),
            });
        }
      }
    }
  }
  await checkForgeLayout("physical");
  await editor.getByRole("button", { name: "بستن" }).click();
  await checkLayout("projects");
  await create.click();
  await sheet
    .getByText("ساخت در Console فعلاً به اولین پروژهٔ مالک محدود است.", {
      exact: false,
    })
    .waitFor();
  assert.equal(await sheet.getByRole("textbox").count(), 0);
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });
  await page.getByRole("searchbox").fill("نام ناموجود");
  await page.getByText("پروژه‌ای پیدا نشد").waitFor();
  await page.getByRole("searchbox").clear();
  await page.getByRole("button", { name: "ادامه ساخت" }).click();
  await displayName.waitFor();
  await editor.getByRole("button", { name: "بستن" }).click();
  await navigation.getByRole("link", { name: "خانه" }).click();
  await checkLayout("home-project");
  await page.getByRole("link", { name: /پیش‌نویس‌ها/ }).click();
  await page.getByRole("heading", { name: "پیش‌نویس‌ها" }).waitFor();
  await page.getByRole("heading", { name: project.name }).waitFor();
  await page.getByRole("link", { name: "همهٔ پروژه‌ها" }).click();
  await page.getByRole("heading", { name: "پروژه‌های من" }).waitFor();
  await navigation.getByRole("link", { name: "خانه" }).click();
  await page.getByRole("heading", { name: project.name }).waitFor();
  await page.reload();
  await page.getByRole("link", { name: "ادامه ساخت" }).click();
  await displayName.waitFor();
  for (const [type, title] of [
    ["digital", "فروشگاه محصولات دیجیتال"],
    ["services", "فروشگاه خدمات"],
  ]) {
    snapshot = { projectType: null, revision: 0, configuration: null };
    await page.reload();
    await editor
      .getByText("این پروژه هنوز نوع ندارد.", { exact: false })
      .waitFor();
    await editor
      .getByRole("button", { name: `انتخاب ${title}`, exact: true })
      .click();
    if (type === "digital")
      await editor.getByLabel("راهنمای دریافت محصول").fill("راهنمای آزمایشی");
    else {
      await editor.getByRole("button", { name: "افزودن فیلد" }).click();
      await editor.getByLabel("شناسهٔ انگلیسی").fill("details");
      await editor.getByLabel("عنوان فیلد").fill("توضیح سفارش");
      await editor.getByLabel("پاسخ الزامی").check();
    }
    await save.click();
    await editor.getByText("پیش‌نویس ذخیره شد.").waitFor();
    assert.equal(snapshot.projectType, type);
    assert.equal(snapshot.revision, 1);
    await page.reload();
    await displayName.waitFor();
    assert.equal(
      await editor.getByRole("button", { name: "انتخاب قالب دیگر" }).count(),
      0,
    );
    if (type === "digital")
      assert.equal(
        await editor.getByLabel("راهنمای دریافت محصول").inputValue(),
        "راهنمای آزمایشی",
      );
    else
      assert.equal(
        await editor.getByLabel("عنوان فیلد").inputValue(),
        "توضیح سفارش",
      );
    await checkForgeLayout(type);
  }
  draftStatus = 404;
  await page.reload();
  await editor.getByText("پیش‌نویس در دسترس این حساب نیست.").waitFor();
  assert.equal(await displayName.count(), 0);
  draftStatus = 200;
  listStatus = 503;
  await page.reload();
  await page.getByRole("alert").getByText("ارتباط برقرار نشد").waitFor();
  listStatus = 403;
  await page.getByRole("button", { name: "تلاش مجدد" }).click();
  await page.getByRole("alert").getByText("دسترسی رد شد").waitFor();
  assert.equal(await page.getByText(project.name).count(), 0);
  listStatus = 200;
  await page.goto(origin + "/console/account");

  await checkLayout("account");
  await page.getByText("browser-fixture").waitFor();
  await page.getByRole("radio", { name: "روز" }).check();
  await page.reload();
  await page.getByRole("radio", { name: "روز" }).waitFor();
  assert.equal(
    await page.getByRole("radio", { name: "روز" }).isChecked(),
    true,
  );
  await page.getByRole("radio", { name: "خودکار" }).check();
  assert.equal(await page.locator(".ds").getAttribute("data-theme"), "dark");
  await page.getByRole("button", { name: "خروج از این نشست" }).click();
  await page.getByRole("button", { name: "ورود با تلگرام" }).waitFor();
  await page.goBack();
  await page.getByRole("button", { name: "ورود با تلگرام" }).waitFor();
  assert.equal(await page.getByText(project.name).count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "70 page layouts, 10 creation sheet layouts, 30 Forge editor layouts, 22 axe scans and Console flows passed.",
  );
  console.log(
    `Minimum rendered day input contrast: ${Math.min(...daylightRatios).toFixed(2)}:1 (${daylightRatios.length} samples).`,
  );
} finally {
  await browser?.close();
  await server.close();
}
