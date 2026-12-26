/* global document, fetch */
import assert from "node:assert/strict";
import { createServer as createProvider } from "node:http";
import process from "node:process";
import { URL, fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";

export async function runBrowserAuth({ origin, startApi, issue }) {
  let cancel = true;
  const provider = createProvider((request, response) => {
    const url = new URL(request.url, "http://localhost");
    const callback = new URL(url.searchParams.get("redirect_uri"));
    assert.equal(callback.origin, origin);
    assert.equal(callback.pathname, "/auth/telegram/callback");
    callback.searchParams.set("state", url.searchParams.get("state"));
    if (cancel) callback.searchParams.set("error", "access_denied");
    else
      callback.searchParams.set(
        "code",
        issue(url.searchParams.get("code_challenge")),
      );
    response.writeHead(303, { location: callback.href }).end();
  });
  let server;
  let browser;
  try {
    await new Promise((resolve, reject) => {
      provider.once("error", reject);
      provider.listen(0, "127.0.0.1", resolve);
    });
    const api = await startApi(
      `http://localhost:${provider.address().port}/authorize`,
    );
    server = await createServer({
      root: fileURLToPath(new URL("../", import.meta.url)),
      server: {
        host: "127.0.0.1",
        port: Number(new URL(origin).port),
        strictPort: true,
        proxy: { "/auth": api, "/api/console": api },
      },
    });
    await server.listen();
    browser = await chromium.launch({ channel: process.env.SEPHERIX_BROWSER });
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    const responses = [];
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (response) => {
      const url = new URL(response.url());
      if (
        url.pathname.startsWith("/auth") ||
        url.pathname.startsWith("/api/console")
      )
        responses.push([
          response.request().method(),
          url.pathname,
          response.status(),
        ]);
    });
    await page.goto(origin + "/console?next=https%3A%2F%2Fexternal.invalid");
    const login = page.getByRole("button", { name: "ورود با تلگرام" });
    await login.click();
    try {
      await page.getByText("ورود لغو شد.", { exact: false }).waitFor();
    } catch (error) {
      throw new Error(JSON.stringify(responses), { cause: error });
    }
    assert.equal(new URL(page.url()).search, "?login=cancelled");
    cancel = false;
    await login.click();
    await page
      .getByRole("heading", { name: "اولین فروشگاهت را بساز" })
      .waitFor();
    assert.equal(page.url(), origin + "/console");
    const [initialCookie] = (await context.cookies()).filter(
      ({ name }) => name === "sepherix_console",
    );
    assert.ok(initialCookie?.httpOnly);
    assert.equal(initialCookie.sameSite, "Lax");
    assert.equal(initialCookie.path, "/");
    assert.equal(
      await page.evaluate(() => document.cookie.includes("sepherix_console")),
      false,
    );
    const rotate = await context.request.post(origin + "/auth/telegram/start", {
      headers: { origin },
      maxRedirects: 0,
    });
    assert.equal(rotate.status(), 303);
    await page.goto(rotate.headers().location);
    await page
      .getByRole("heading", { name: "اولین فروشگاهت را بساز" })
      .waitFor();
    const cookie = (await context.cookies()).find(
      ({ name }) => name === initialCookie.name,
    );
    assert.ok(cookie);
    assert.notEqual(cookie.value, initialCookie.value);
    assert.equal(
      (
        await fetch(origin + "/api/console/session", {
          headers: { cookie: initialCookie.name + "=" + initialCookie.value },
        })
      ).status,
      401,
    );

    await page.getByRole("link", { name: "ساخت پروژه" }).click();
    await page
      .getByRole("button", {
        name: "انتخاب فروشگاه محصولات فیزیکی",
        exact: true,
      })
      .click();
    await page.getByLabel("نام کسب‌وکار").fill("فروشگاه آزمایشی");
    await page.getByLabel("نام پروژه").fill("پروژهٔ بازیابی مرورگر");
    await page.getByRole("button", { name: "ایجاد پیش‌نویس" }).click();
    try {
      await page.getByRole("alert").waitFor();
    } catch (error) {
      throw new Error(
        JSON.stringify({
          path: new URL(page.url()).pathname,
          responses,
          errors,
        }),
        { cause: error },
      );
    }
    await page.getByRole("button", { name: "تلاش مجدد" }).click();
    const editor = page.getByRole("dialog", { name: "پروژهٔ بازیابی مرورگر" });
    const name = editor.getByLabel("نام نمایشی فروشگاه");
    await name.fill("فروشگاه ثبت‌شده در پایگاه آزمایشی");
    await editor.getByLabel("شماره تلفن").check();
    await editor.getByRole("button", { name: "ذخیرهٔ پیش‌نویس" }).click();
    await editor.getByText("تنظیمات از نسخهٔ ثبت‌شده بازیابی شد.").waitFor();
    await page.reload();
    await name.waitFor();
    assert.equal(await name.inputValue(), "فروشگاه ثبت‌شده در پایگاه آزمایشی");
    await page.goto(origin + "/console/account");
    await page.getByRole("button", { name: "خروج از این نشست" }).click();
    await login.waitFor();
    assert.equal(
      (await context.cookies()).some(({ name }) => name === cookie.name),
      false,
    );
    assert.equal(
      (
        await context.request.get(origin + "/api/console/session", {
          headers: { cookie: cookie.name + "=" + cookie.value },
        })
      ).status(),
      401,
    );
    await login.click();
    await page
      .getByRole("heading", { name: "پروژهٔ بازیابی مرورگر" })
      .waitFor();
    await page.getByRole("link", { name: "ادامه ساخت" }).click();
    await name.waitFor();
    assert.equal(await name.inputValue(), "فروشگاه ثبت‌شده در پایگاه آزمایشی");
  } finally {
    await browser?.close();
    await server?.close();
    await new Promise((resolve) => provider.close(resolve));
  }
}
