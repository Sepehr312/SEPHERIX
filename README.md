# SEPHERIX

زیرساخت توسعهٔ محلی فاز صفر شامل API، پنل مدیریت و پوستهٔ فروشگاه است.

## پیش‌نیازها

- Node.js نسخهٔ LTS از سری ۲۴ (پیشنهادی) یا ۲۲ از 22.13.0 به بالا. اجرای این فاز روی Windows با Node 26.14.0 نیز بررسی شده است.
- pnpm 10.32.1 مطابق `packageManager`. اگر فرمان pnpm نصب نیست، در PowerShell از `npx.cmd --yes pnpm@10.32.1` و در bash از `npx --yes pnpm@10.32.1` به جای پیشوند `pnpm` استفاده کنید.
- Docker Engine و Docker Compose برای راه‌اندازی PostgreSQL به روش استاندارد. Node و سه برنامه مستقیماً روی میزبان اجرا می‌شوند.

## راه‌اندازی در Windows PowerShell

```powershell
Copy-Item .env.example .env
pnpm install --frozen-lockfile
docker compose --env-file .env -f infra/compose.yaml up -d --wait
pnpm dev
```

در صورت محدودیت اجرای اسکریپت PowerShell، از `pnpm.cmd` یا فرمان `npx.cmd` بالا استفاده کنید.

## راه‌اندازی در Linux / bash

```bash
cp .env.example .env
pnpm install --frozen-lockfile
docker compose --env-file .env -f infra/compose.yaml up -d --wait
pnpm dev
```

اگر `.env` از قبل وجود دارد، مقادیر توسعهٔ موجود را حفظ کنید. پورت پیش‌فرض PostgreSQL روی میزبان 55432 است و در `.env` قابل تغییر است. برای توسعه با PostgreSQL 17 نصب‌شده روی میزبان، تنظیمات پایگاه داده و کاربر توسعه را در `.env` وارد کنید و مرحلهٔ Compose را رد کنید. داده‌های Compose در volume به نام `sepherix_postgres-data` می‌مانند. برای توقف DB از `docker compose --env-file .env -f infra/compose.yaml stop` استفاده کنید.

| برنامه        | نشانی پیش‌فرض                      |
| ------------- | ---------------------------------- |
| API liveness  | http://127.0.0.1:3000/health/live  |
| API readiness | http://127.0.0.1:3000/health/ready |
| Console       | http://127.0.0.1:5173/             |
| Storefront    | http://127.0.0.1:5174/             |

Readiness در صورت دسترسی به PostgreSQL پاسخ HTTP 200 و در صورت شکست بررسی پاسخ 503 می‌دهد. برای اجرای جداگانه، در سه ترمینال از `pnpm --filter @sepherix/api dev`، `pnpm --filter @sepherix/console dev` و `pnpm --filter @sepherix/storefront dev` استفاده کنید.

## زیرساخت پایگاه داده Phase 01.B

پس از بالا آمدن PostgreSQL و پیش از اجرای API، نقش‌های پایگاه داده را provision کنید، migration را اعمال کنید و رمز نقش اجرایی را در محیط محلی API تنظیم کنید. دستورهای PowerShell و bash و روش اجرای آزمون جداسازی در [راهنمای Phase 01.B](docs/phase-01b-database.md) آمده‌اند.

## بررسی

```text
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @sepherix/api test:integration
```

تست integration به PostgreSQL در حال اجرا با تنظیمات `.env` نیاز دارد. تست‌های عادی برای بررسی عدم دسترسی به PostgreSQL و اعتبارسنجی محیط مستقل از DB اجرا می‌شوند.

برای پیکربندی ورود تلگرام و اجرای آزمون کنترل‌شدهٔ Console، [راهنمای Phase 01.C.1](docs/phase-01c1-authentication.md) را ببینید.
