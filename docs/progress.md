# پیشرفت SEPHERIX

## ۲۰۲۶-۱۲-۲۵ | Phase 00 — Foundation

- فایل‌های مرجع از Starter ZIP به مسیرهای رسمی استخراج شدند. متن دستور فاز و AGENTS.md بسته با نسخه‌های ریشه یکسان بود. مخزن محلی با شاخه main ایجاد شد.
- Preflight روی Windows، Node v26.14.0، npm 11.21.3، Git 2.56.1 و Compose v5.8.1. اجرای npm.ps1 با سیاست PowerShell مسدود بود. از npm.cmd استفاده شد. Docker در نخستین تلاش خطای اتصال به dockerDesktopLinuxEngine داد.
- نقطه ادامه پس از ساخت فایل‌ها، نصب وابستگی‌ها، اعتبارسنجی و ثبت نتیجه واقعی است. وضعیت موقت PARTIAL.

### ساخت زیرساخت و آماده‌سازی آزمون

- فایل‌های ریشه برای pnpm، TypeScript، ESLint، Prettier و تنظیم توسعه، سه برنامه در apps، Compose در infra، راهنمای README و ADR ابزارهای پایه ایجاد شدند.
- PostgreSQL از قبل روی 5432 فعال بود. توسعهٔ SEPHERIX از 55432 استفاده می‌کند. نمونهٔ آزمایشی مستقل PostgreSQL 17.12 روی 55432 با initdb و createdb بالا آمد و برای آزاد کردن پورت با pg_ctl متوقف شد.
- Docker Desktop از مسیر نصب کاربر راه افتاد و docker info نسخهٔ 29.10.1 را برگرداند. config --quiet موفق بود (۰). دانلود image در جریان است. مرحلهٔ بعد نصب frozen و اجرای آزمون‌ها روی نسخهٔ نهایی تنظیمات است.

### اعتبارسنجی نصب و برنامه‌ها

- نصب اولیه با npx.cmd --yes pnpm@10.32.1 install موفق بود (۰) و pnpm-lock.yaml را تولید کرد. install --frozen-lockfile موفق بود (۰) و SHA-256 فایل قفل تغییر نکرد. اسکریپت نصب esbuild پس از اعمال فهرست مجاز اجرا شد.
- lint، typecheck و build، هرکدام با خروجی ۰. test با خروجی ۰، دو آزمون موفق و بدون آزمون ردشده. رجیستری برای ESLint 9.39.1 اخطار deprecated داد. build و dev روی Node 26 هشدار DEP0205 ابزار فرانت‌اند را گزارش کردند و اجرا ادامه یافت.
- dev هر سه برنامه را هم‌زمان در 3000، 5173 و 5174 بالا آورد. درخواست HTTP با curl.exe پیش از بالا آمدن DB برای live پاسخ 200 و برای ready پاسخ 503 داد، با بدنهٔ وضعیت و بدون جزئیات اتصال.
- بررسی Edge Headless روی دو URL در viewport با عرض 360 موفق بود (۰). عنوان React، عبارت محیط توسعه، RTL، اعمال CSS و نبود اسکرول افقی تأیید شد. هیچ Runtime exception ثبت نشد.
- اسکن الگوهای کلید خصوصی و توکن‌های رایج روی فایل‌های قابل افزودن به Git تطبیقی نداشت (rg=1). SHA-256 چهار سند ورودی با نسخهٔ ZIP برابر بود.

### Gate نهایی — PASS

- docker compose --env-file .env.example -f infra/compose.yaml config --quiet و up -d --wait روی تنظیمات نهایی موفق بودند (۰). sepherix-postgres-1 با postgres:17.7-alpine در وضعیت healthy و نگاشت 127.0.0.1:55432 به 5432 تأیید شد. دادهٔ توسعه در volume نام‌دار sepherix_postgres-data قرار دارد.
- pnpm --filter @sepherix/api test:integration در برابر PostgreSQL واقعی Compose موفق بود (۰، یک آزمون). درخواست HTTP به همان سرور dev پس از بالا آمدن DB برای readiness پاسخ 200 با بدنهٔ ready داد.
- مسیرهای توسعهٔ تأییدشده http://127.0.0.1:3000/health/live و http://127.0.0.1:3000/health/ready و http://127.0.0.1:5173/ و http://127.0.0.1:5174/ هستند. دستورهای PowerShell و bash در README ثبت شده‌اند. آزمون‌های این اجرا روی Windows انجام شدند.
- شاخهٔ Git محلی main است و هنوز HEAD یا commit ندارد. خروجی پروژه untracked است و remote تنظیم نشده است. AGENTS.md، تصمیم‌نامه، معماری و دستور فاز از نظر بایتی با ورودی برابرند.
- فایل‌های این فاز در apps/api، apps/console، apps/storefront، infra/compose.yaml، تنظیمات ریشه، pnpm-lock.yaml، README.md، docs/adr/00-foundation-tooling.md و همین checkpoint قرار دارند.
- آخرین نقطه، تأیید نصب frozen، build، smoke مرورگر و readiness در حالت DB قطع و متصل است. مانع فعال در معیار پذیرش فاز صفر باقی نماند. گام بعد Phase 01 پس از تأیید سپهر.

### ۲۰۲۶-۱۲-۲۵ | تثبیت Phase 00 برای commit محلی

- ESLint 9.39.1 در نصب اولیه با برچسب deprecated گزارش شد. بازخوانی متادیتای کش با `npm.cmd view eslint@9.39.1 deprecated --offline` موفق بود (۰) و عبارت «This version is no longer supported.» را برگرداند. اجرای lint موفق بود. نسخهٔ ابزار در این تثبیت حفظ شد.
- در Node.js v26.14.0، اجرای build با `NODE_OPTIONS=--trace-deprecation` هشدار `DEP0205` را در هر دو برنامهٔ Vite بازتولید کرد. متن هشدار `module.register() is deprecated. Use module.registerHooks() instead.` است. نخستین فریم وابستگی در `@tailwindcss/node@4.1.18/dist/index.mjs:18:86` بود. build هر سه برنامه با خروجی ۰ پایان یافت. هشدار در dev فاز صفر نیز دیده شد.
- بازبینی تنظیمات DB نشان داد مقادیر ثابت فقط پیش‌فرض نمونهٔ توسعهٔ محلی‌اند. فایل‌های env محلی، خروجی build، وابستگی‌ها و بستهٔ شروع در فهرست ثبت قرار نمی‌گیرند. اسکن الگوهای عمومی اطلاعات محرمانه روی محتوای آمادهٔ commit انجام شد.
- تغییر این نوبت محدود به ثبت گزارش و commit محلی فاز صفر است. نقطهٔ ادامه همچنان تأیید مالک برای Phase 01 است.

- بررسی فاصله‌های Git فقط دو شکست خط Markdown با دو فاصلهٔ پایانی در سطرهای ۳ و ۴ سند معماری ورودی را گزارش کرد. سند مرجع با همان بایت‌ها حفظ شد و بررسی سایر فایل‌ها موفق بود.
