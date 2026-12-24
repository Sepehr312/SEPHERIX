# Phase 01.B — زیرساخت پایگاه داده و جداسازی Tenant

## مدل و مرز دسترسی

- هفت جدول شامل حساب Console، هویت خارجی با کلید یکتای issuer و subject، Tenant، عضویت، پروژه، نشست Console و رسید ساخت اولیه هستند. نشست digest و زمان‌های صدور، آخرین فعالیت، انقضای مطلق و لغو را نگه می‌دارد. صدور نشست، سیاست مدت و بازیابی به فاز ورود واگذار شده‌اند.
- PostgreSQL با ایندکس یکتای جزئی حداکثر یک عضویت مالک فعال برای هر Tenant را enforce می‌کند. تابع محدود ساخت اولیه، Tenant و مالک فعال و Draft و رسید را در یک تراکنش می‌سازد. Runtime مجوز درج، حذف یا تنزل مستقیم عضویت ندارد. FK مرکب رسید به پروژه و عضویت همان Tenant ارجاع می‌دهد.
- `sepherix_runtime` با مجوز محدود، عضویت‌های خودش را resolve می‌کند. خواندن پروژه به مالک فعال، Tenant فعال و شناسه پروژه در scope تراکنش محدود است. نشست‌ها، هویت‌های خارجی و رسیدها از این نقش قابل خواندن نیستند. دسترسی عملیاتی کارمند یا تخصیص پروژه و دسترسی خریدار در این مرحله تعریف نشده است.
- `sepherix_migrator` مالک schema و جداول است. Kit برای اجرای دستور ساخت schema تاریخچه به CREATE روی دیتابیس اختصاصی نیاز دارد. Runtime اجازه DDL، TRUNCATE، خواندن تاریخچه migration یا تغییر نقش به migrator را ندارد. تابع ساخت اولیه با `SECURITY DEFINER`، مسیر جست‌وجوی ثابت، و EXECUTE مخصوص نقش برنامه اجرا می‌شود.
- لایه Backend پس از دریافت شناسه کاربر از principal معتبر، عضویت را با فیلتر صریح بررسی می‌کند. `set_config(..., true)` فقط در تراکنش روی همان client انجام می‌شود. در خطا rollback انجام می‌شود و در شکست rollback اتصال دور انداخته می‌شود. RLS حساب فعال و scope مالکیت را از داخل PostgreSQL هم بررسی می‌کند. برنامه فقط باید با SQL پارامتری و principal احرازشده وارد این قرارداد شود. credential خود Runtime توان تنظیم context را دارد.
- رسید به ازای کاربر یکتا و به کلید درخواست و دو نام وابسته است. قفل ردیف حساب، درخواست هم‌زمان را سریالی می‌کند. تکرار همان درخواست همان دو شناسه را برمی‌گرداند. ورودی تغییرکرده، کلید دوم و onboarding حساب دارای عضویت رد می‌شوند. نام‌های اولیه برای مقایسه دقیق درخواست ذخیره می‌شوند. محدودیت نام پس از `btrim` بین ۱ تا ۱۲۰ نویسه است.

## را‌ه‌اندازی محلی

از ریشه مخزن و پس از بالا آمدن PostgreSQL مطابق README، فایل نقش‌ها را یک بار روی دیتابیس اختصاصی SEPHERIX با حساب مدیر provisioning اجرا کنید. در همان اجرا، رمزهای مستقل نقش‌ها را در پیام تعاملی psql وارد کنید. نام مدیر و پورت و نام DB را با تنظیمات محلی خود تطبیق دهید.

```powershell
psql -h 127.0.0.1 -p 55432 -U sepherix_dev -d sepherix -f infra/database-roles.sql
psql -h 127.0.0.1 -p 55432 -U sepherix_dev -d sepherix -c '\password sepherix_migrator'
psql -h 127.0.0.1 -p 55432 -U sepherix_dev -d sepherix -c '\password sepherix_runtime'
```

```bash
psql -h 127.0.0.1 -p 55432 -U sepherix_dev -d sepherix -f infra/database-roles.sql
psql -h 127.0.0.1 -p 55432 -U sepherix_dev -d sepherix -c '\password sepherix_migrator'
psql -h 127.0.0.1 -p 55432 -U sepherix_dev -d sepherix -c '\password sepherix_runtime'
```

برای فرآیند migration، `MIGRATION_DATABASE_URL` را از تنظیمات محرمانه همان فرآیند تأمین کنید. URI باید به کاربر `sepherix_migrator` متعلق باشد. migration را سریالی اجرا کنید. سپس فقط `POSTGRES_RUNTIME_PASSWORD` را برای API در محیط یا فایل محلیِ نادیده‌گرفته‌شدهٔ `.env` تنظیم کنید.

```text
pnpm --filter @sepherix/api exec drizzle-kit migrate
pnpm --filter @sepherix/api test:integration
```

برای آزمون جداسازی، یک DB مصنوعی مستقل با نامی مانند `sepherix_test_phase01b` provision و migrate کنید. در شل آزمون، `POSTGRES_DB`، `POSTGRES_PORT`، `POSTGRES_RUNTIME_PASSWORD` و `MIGRATION_DATABASE_URL` را برای همان دیتابیس تنظیم کنید. آزمون داده مصنوعی درج می‌کند و برای DB توسعه یا داده واقعی در نظر گرفته نشده است. ابزارهای Windows و bash مطابق README یکسان‌اند و پیشوند pnpm در Windows می‌تواند `npx.cmd --yes pnpm@10.32.1` باشد.

```text
pnpm --filter @sepherix/api test:tenancy
pnpm --filter @sepherix/api exec drizzle-kit check
pnpm --filter @sepherix/api exec drizzle-kit generate
```

`generate` باید روی مدل فعلی بدون تغییر schema پایان یابد. تغییر SQL سفارشی RLS و grant با migration جدید و آزمون کاتالوگ بررسی می‌شود.

## منابع

- [درایور PostgreSQL در Drizzle](https://orm.drizzle.team/docs/get-started-postgresql)، [گردش Drizzle Kit](https://orm.drizzle.team/docs/kit-overview)، [مستندات RLS در PostgreSQL 17](https://www.postgresql.org/docs/17/ddl-rowsecurity.html).
