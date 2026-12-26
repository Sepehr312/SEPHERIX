# Phase 02.B.3 — ورود، خانه و پروژه‌های Console

## مسیرها و قرارداد

- React نماهای خانه، پروژه‌ها، قالب‌ها و حساب را ارائه می‌دهد. مسیر قدیمی `/console/create` خانه را با پنل ساخت باز می‌کند. در پیاده‌سازی تاریخی این فاز، مسیر قالب‌ها قالب فروشگاه ترکیبی تلگرام را معرفی می‌کند. الگوی طراحی آینده تابع [M-004](decision-log.md) و [Phase 02.A](phase-02a-product-ux-forge.md) است. ادامهٔ پروژه خلاصهٔ پروژهٔ مجاز را باز می‌کند. ترتیب کارت ادامه بر اساس جدیدترین زمان ایجاد در سرور است.
- Fastify همان OIDC، callback و cookie نشست را مدیریت می‌کند. ورود با فرم POST و خروج با نشست و CSRF معتبر انجام می‌شود. در توسعه Vite، مسیرهای `/auth/*` و `/api/console/*` به Fastify محلی هدایت می‌شوند. آدرس عمومی Console و callback باید هم‌مبدأ باشند. در میزبانی build نیز همین دو پیشوند باید به Fastify و مسیرهای Console به `index.html` فرستاده شوند. نمونهٔ HTML قبلی برای اجرای مستقیم API در مسیر Fastify باقی مانده است.
- `GET /api/console/projects` فهرست مجاز و `canCreateFirstProject` را برمی‌گرداند. مالک وضعیت پیش‌نویس را می‌بیند. DTO کارکنان به شناسهٔ پروژه، شناسهٔ Tenant و نام محدود است. فهرست از principal نشست و عضویت و تخصیص در PostgreSQL ساخته می‌شود. ایجاد پروژه فقط از مسیر bootstrap پروژهٔ اول انجام می‌شود. retry همان درخواست را می‌فرستد و پس از refresh فهرست از سرور بازیابی می‌شود.
- هنگام بازگشت برگه، استفاده از دکمهٔ بازگشت مرورگر و مراجعه به مسیر دیگر، دادهٔ خصوصی تا پایان اعتبارسنجی مجدد پنهان می‌شود. خروج همان نشست سمت سرور را باطل می‌کند. تغییرات مجوز سمت سرور در بازخوانی بعدی منعکس می‌شوند. اطلاعات نشست، فهرست و فرم در حافظهٔ صفحه نگهداری می‌شوند.
- Console از نسخه‌های White و Carbon لوگوی Nexus و پالت Carbon Blue استفاده می‌کند. انتخاب حالت روز، شب یا خودکار از صفحهٔ حساب در همان مرورگر حفظ می‌شود. Pure Carbon و پالت‌های بله، روبیکا و ایتا در سیستم طراحی در دسترس‌اند.

## اجرای محلی

پس از نصب وابستگی‌ها، PostgreSQL را با نقش‌های [راهنمای پایگاه داده](phase-01b-database.md) آماده و محیط API را طبق [راهنمای احراز هویت](phase-01c1-authentication.md) تنظیم کنید. برای Console React در توسعه، `CONSOLE_ORIGIN=http://127.0.0.1:5173` و `API_PORT=3000` است. اجرای ورود واقعی به ثبت URIهای مجاز طبق مستندات Telegram و پذیرش Phase 03 وابسته است. سناریوی مرورگر و PostgreSQL با داده و ارائه‌دهندهٔ محلی اجرا می‌شود. [راهنمای رسمی Telegram Login](https://core.telegram.org/bots/telegram-login)

در PowerShell و در ترمینال‌های جداگانه:

```powershell
npm.cmd exec --yes --package=pnpm@10.32.1 -- pnpm --filter @sepherix/api exec drizzle-kit migrate
npm.cmd exec --yes --package=pnpm@10.32.1 -- pnpm --filter @sepherix/api dev
npm.cmd exec --yes --package=pnpm@10.32.1 -- pnpm --filter @sepherix/console dev
```

در Bash و در ترمینال‌های جداگانه:

```bash
pnpm --filter @sepherix/api exec drizzle-kit migrate
pnpm --filter @sepherix/api dev
pnpm --filter @sepherix/console dev
```

رابط React در [Console محلی](http://127.0.0.1:5173/console) باز می‌شود. برای تست مرورگر، Playwright Chromium را با `pnpm --filter @sepherix/console exec playwright install chromium` نصب کنید یا `SEPHERIX_BROWSER=msedge` را برای Edge نصب‌شده تنظیم کنید.

```powershell
$env:SEPHERIX_BROWSER = "msedge"
$env:SEPHERIX_BROWSER_AUTH = "1"
npm.cmd exec --yes --package=pnpm@10.32.1 -- pnpm --filter @sepherix/api test:auth
npm.cmd exec --yes --package=pnpm@10.32.1 -- pnpm --filter @sepherix/console test:console
```

```bash
SEPHERIX_BROWSER_AUTH=1 pnpm --filter @sepherix/api test:auth
pnpm --filter @sepherix/console test:console
```

آزمون `test:auth` به PostgreSQL آزمایشی با نام `sepherix_test_*`، نقش‌های جدا، migration اعمال‌شده و پورت آزاد ۵۲۸۱ برای آزمون مرورگر نیاز دارد. تست تصویری با `SEPHERIX_SCREENSHOTS` تصاویر را ثبت می‌کند. تصاویر از دادهٔ مصنوعی در عرض ۳۹۰ تهیه شده‌اند. آزمون مرورگری عرض‌های ۳۲۰، ۳۶۰، ۳۹۰، ۷۶۸ و ۱۴۴۰ را در هر دو تم بررسی می‌کند.

| نما             | روز                                                   | شب                                                   |
| --------------- | ----------------------------------------------------- | ---------------------------------------------------- |
| ورود            | [تصویر](evidence/phase-02-b-3/landing-light.png)      | [تصویر](evidence/phase-02-b-3/landing-dark.png)      |
| خانه بدون پروژه | [تصویر](evidence/phase-02-b-3/home-empty-light.png)   | [تصویر](evidence/phase-02-b-3/home-empty-dark.png)   |
| خانه با پروژه   | [تصویر](evidence/phase-02-b-3/home-project-light.png) | [تصویر](evidence/phase-02-b-3/home-project-dark.png) |
| پروژه‌ها        | [تصویر](evidence/phase-02-b-3/projects-light.png)     | [تصویر](evidence/phase-02-b-3/projects-dark.png)     |

## Phase 02.B.3.2 — خانهٔ Carbon Blue

[مرجع چهار حالت تأییدشده](evidence/phase-02-b-3-2/reference.png) چیدمان خانه در وضعیت بدون پروژه و دارای پروژه را در روز و شب نشان می‌دهد. فایل‌های همراه مالک، تصویر Icy Blue Glass Kiosk و دو نسخهٔ نشان Nexus با هستهٔ آبی را برای استفاده در خانه فراهم کردند. عنوان و وضعیت کارت پروژه از فهرست مجاز Console و تعداد پیش‌نویس‌ها از وضعیت‌های قابل مشاهدهٔ همان فهرست می‌آیند.

| وضعیت خانه  | روز                                                         | شب                                                         |
| ----------- | ----------------------------------------------------------- | ---------------------------------------------------------- |
| بدون پروژه  | [۳۹۰ پیکسل](evidence/phase-02-b-3-2/home-empty-light.png)   | [۳۹۰ پیکسل](evidence/phase-02-b-3-2/home-empty-dark.png)   |
| دارای پروژه | [۳۹۰ پیکسل](evidence/phase-02-b-3-2/home-project-light.png) | [۳۹۰ پیکسل](evidence/phase-02-b-3-2/home-project-dark.png) |

اسکرین‌شات‌ها در پنجرهٔ ۳۹۰×۷۸۰ مرورگر و با دادهٔ مصنوعی ثبت شده‌اند. قاب گوشی و نوار وضعیت متعلق به طرح مرجع‌اند. میانبر پیش‌نویس‌ها فهرست پروژه‌های مجاز را به وضعیت پیش‌نویس محدود می‌کند و لینک «همهٔ پروژه‌ها» فیلتر را برمی‌دارد. معرفی قالب از کارت فروشگاه و ناوبری قابل دسترسی است.

دکمهٔ ظاهر در هدر خانه با هر فشار بین روز و شب جابه‌جا می‌شود. حالت آغازین در تلگرام خودکار است. رابط ابتدا از `colorScheme` میزبان، سپس از رنگ پس‌زمینهٔ تم هنگام ورود به Mini App و در صورت نبود آن از ترجیح مرورگر استفاده می‌کند. انتخاب دستی خانه تا بارگذاری دوبارهٔ سند معتبر است. [مستندات Telegram Mini Apps](https://core.telegram.org/bots/webapps#events-available-for-mini-apps)

## یکپارچه‌سازی نماهای Carbon Blue

- «ساخت» در ناوبری، «انتخاب قالب» و میانبرهای ساخت در خانه و فهرست پروژه‌ها یک پنل مشترک را روی نمای جاری باز می‌کنند. فروشگاه ترکیبی تلگرام پیش‌فرض پیاده‌سازی این فاز بود و این رفتار تاریخی با M-004 از معیار طراحی آینده خارج شده است. بستن پنل با دکمه یا Escape فوکوس را به کنترل آغازگر برمی‌گرداند. مراجعهٔ مستقیم به `/console/create` پنل را روی خانه باز می‌کند و بستن آن نشانی را به `/console` برمی‌گرداند.
- حساب شناسهٔ دریافت‌شده از نشست را نمایش می‌دهد. حالت خودکار در تلگرام از ترجیح میزبان و در مرورگر از ترجیح سیستم استفاده می‌کند. انتخاب حساب پایدار است و کلید هدر تم نمایش جاری را تغییر می‌دهد.
- دکمهٔ اصلی Carbon Blue از توکن‌های مشترک استفاده می‌کند. نسبت متن به کران‌های گرادینت در روز ۹٫۱۹ و ۶٫۸۷ و در شب ۸٫۸۰ و ۶٫۳۷ است.

| نما                 | روز                                                         | شب                                                        |
| ------------------- | ----------------------------------------------------------- | --------------------------------------------------------- |
| ورود                | [روز](evidence/phase-02-b-3-console/landing-light.png)      | [شب](evidence/phase-02-b-3-console/landing-dark.png)      |
| خانه بدون پروژه     | [روز](evidence/phase-02-b-3-console/home-empty-light.png)   | [شب](evidence/phase-02-b-3-console/home-empty-dark.png)   |
| خانه با پروژه       | [روز](evidence/phase-02-b-3-console/home-project-light.png) | [شب](evidence/phase-02-b-3-console/home-project-dark.png) |
| قالب‌ها             | [روز](evidence/phase-02-b-3-console/templates-light.png)    | [شب](evidence/phase-02-b-3-console/templates-dark.png)    |
| پنل ساخت از قالب‌ها | [روز](evidence/phase-02-b-3-console/sheet-light.png)        | [شب](evidence/phase-02-b-3-console/sheet-dark.png)        |
| ساخت پروژه          | [روز](evidence/phase-02-b-3-console/create-light.png)       | [شب](evidence/phase-02-b-3-console/create-dark.png)       |
| پروژه‌های من        | [روز](evidence/phase-02-b-3-console/projects-light.png)     | [شب](evidence/phase-02-b-3-console/projects-dark.png)     |
| حساب                | [روز](evidence/phase-02-b-3-console/account-light.png)      | [شب](evidence/phase-02-b-3-console/account-dark.png)      |

ثبت تصویر روی Edge در عرض ۳۹۰ و با دادهٔ مصنوعی انجام شد. مسیر ورود همان نشانی Console در حالت بدون نشست است. محیط بازبینی loopback از Fastify، PostgreSQL و ارائه‌دهندهٔ OIDC آزمایشی استفاده می‌کند.

## مرجع اولیهٔ تأییدشدهٔ Console

سپهر در ۲۰۲۶-۱۲-۲۶ ظاهر فعلی Carbon Blue را به‌عنوان نسخهٔ اولیهٔ طراحی صفحات آینده تأیید کرد. [گزارش تطابق بصری](phase-02b3-high-fidelity.md) تصاویر نماهای روز و شبِ این نسخه را نگه می‌دارد. تصاویر صفحهٔ مستقل ساخت در گزارش‌ها سابقهٔ طراحی‌اند. برای ساخت پروژه از پنل مشترک روی نمای جاری الگو بگیرید. سطح ورودی‌ها شیشه‌ای باقی می‌ماند و حاشیهٔ ورودی فعال در روز با توکن مستقل و حداقل نسبت ۳:۱ در برابر سطح مجاور تعریف می‌شود.
