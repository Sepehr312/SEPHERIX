# Phase 01.C.1 — ورود تلگرام و نشست Console

ورود Console با Authorization Code و PKCE S256 در Fastify انجام می‌شود. `openid-client` اعتبار code response، issuer، audience، زمان و امضای RS256 با JWKS تلگرام را بررسی می‌کند. issuer و endpointها به مقادیر discovery رسمی تلگرام مقیدند. درخواست توکن با `client_secret_basic` و `client_id` انجام می‌شود. scope فقط `openid` است. نمونهٔ رسمی code flow و discovery رفتار nonce را مشخص نکرده‌اند. محافظ بازپخش در این فاز، state یک‌بارمصرفِ وابسته به cookie مرورگر، verifier سمت سرور و exchange کد با PKCE است.

هویت حساب با زوج issuer و subject به دست می‌آید. درج حساب و هویت و صدور نشست در یک تراکنش PostgreSQL انجام می‌شوند. قید یکتا و قفل تراکنشی برای subject از حساب تکراری در ورود هم‌زمان جلوگیری می‌کنند. API فقط digest نشست را ذخیره می‌کند. خروج سمت سرور نشست را لغو می‌کند و غیرفعال‌سازی حساب در همان تراکنش همهٔ نشست‌های آن را لغو می‌کند. ورود دوباره نشست قبلی همان مرورگر را لغو و شناسه‌ای تازه صادر می‌کند. زمان آخرین فعالیت تمدید می‌شود و مهلت مطلق از صدور نشست محاسبه می‌شود.

چالش ورود پنج دقیقه اعتبار دارد و قبل از exchange به‌طور اتمیک مصرف می‌شود. شروع ورود به Origin دقیق کنسول محدود است و شروع و callback هرکدام محدودیت نرخ محلی به IP دارند. تغییر وضعیت خصوصی به Origin دقیق و CSRF token همان نشست نیاز دارد. پاسخ‌ها `no-store` و `no-referrer` هستند و callback پس از پردازش به مسیر داخلی هدایت می‌شود. در HTTPS، cookieها `__Host-`، host-only، `Secure`، `HttpOnly` و `SameSite=Lax` هستند. توسعهٔ HTTP روی loopback نام و گزینه‌های cookie جداگانه دارد.

صفحهٔ `/console` برای آزمایش دستی است. بعد از ورود، فرم با درخواست احرازشده و کلید idempotency، تراکنش موجود فاز 01.B را برای ایجاد Tenant، عضویت مالک و اولین Draft اجرا می‌کند. خواندن پروژه از membership و RLS موجود استفاده می‌کند. ایجاد حساب هنگام ورود و ایجاد پروژه پس از ارسال فرم دو عملیات مستقل با تراکنش‌های جداگانه‌اند.

## اجرای محلی

ابتدا نقش‌ها، پایگاه داده و migrationها را طبق [راهنمای 01.B](phase-01b-database.md) آماده کنید. برای آزمون کنترل‌شده نام DB باید با `sepherix_test_` آغاز شود. متغیرهای `POSTGRES_DB`، `POSTGRES_PORT`، `POSTGRES_RUNTIME_PASSWORD` و `MIGRATION_DATABASE_URL` باید به همان پایگاه دادهٔ مصنوعی اشاره کنند. آزمون کلید موقت و پاسخ OIDC مصنوعی تولید می‌کند و از PostgreSQL واقعی استفاده می‌کند.

```powershell
npx.cmd --yes pnpm@10.32.1 --filter @sepherix/api exec drizzle-kit migrate
npx.cmd --yes pnpm@10.32.1 --filter @sepherix/api test:auth
npx.cmd --yes pnpm@10.32.1 --filter @sepherix/api test:tenancy
```

```bash
pnpm --filter @sepherix/api exec drizzle-kit migrate
pnpm --filter @sepherix/api test:auth
pnpm --filter @sepherix/api test:tenancy
```

برای اجرای دستی با کلاینت Telegram، `TELEGRAM_CLIENT_ID`، `TELEGRAM_CLIENT_SECRET` و `CONSOLE_ORIGIN` را در محیط محلی یا `.env` نادیده‌گرفته‌شده توسط Git تنظیم کنید. در BotFather، callback دقیق `${CONSOLE_ORIGIN}/auth/telegram/callback` باید در Allowed URLs همان کلاینت ثبت شده باشد. صفحه را روی همان origin در مسیر `/console` باز کنید. سه متغیر خالی، مسیرهای ورود را غیرفعال می‌کنند. برای تغییر مدت نشست، `CONSOLE_IDLE_SECONDS` و `CONSOLE_ABSOLUTE_SECONDS` بر حسب ثانیه هستند و پیش‌فرضشان ۹۰۰ و ۴۳۲۰۰ است.

```powershell
npx.cmd --yes pnpm@10.32.1 --filter @sepherix/api dev
```

```bash
pnpm --filter @sepherix/api dev
```

## محدودیت‌های پذیرش

آزمون واقعی Telegram و مرورگر در برابر callback ثبت‌شده به کلاینت مجاز و HTTPS نیاز دارد. rate limit این مرحله درون حافظهٔ هر فرآیند API است. challengeهای منقضی هنگام شروع تلاش بعدی پاک می‌شوند. سیاست نگهداری و پاک‌سازی نشست‌ها و audit مستقل ورود برای تصمیم عملیاتی باقی مانده‌اند. بازیابی حساب، احراز Mini App خریدار و تنظیم production به فازهای مربوط تعلق دارند. نتیجهٔ اجرای آزمون‌ها در [پیشرفت پروژه](progress.md) ثبت شده است.

## منابع

- [Telegram Login](https://core.telegram.org/bots/telegram-login) و [Telegram OIDC Discovery](https://oauth.telegram.org/.well-known/openid-configuration)
- [openid-client و اعتبارسنجی امضا](https://github.com/panva/openid-client/blob/main/docs/functions/enableNonRepudiationChecks.md)
