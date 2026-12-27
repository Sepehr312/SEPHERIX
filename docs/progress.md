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

## ۲۰۲۶-۱۲-۲۵ | Phase 01.A — طراحی Identity و Tenancy

- Preflight: شاخهٔ `main` و HEAD برابر `6b9446753fec6a53c4abe86f1b14187dc7499d71`. یادداشت قبلی دربارهٔ فقدان HEAD مربوط به قبل از commit فاز صفر است. نسخهٔ ۱.۱ قوانین در فایل کاری و نسخهٔ ۱.۰ در HEAD است. تغییر محلی قوانین از قبل وجود داشت. دستور زیرپوشهٔ مستندات یافت نشد.
- طراحی پیشنهادی در [ابزار PostgreSQL](adr/phase-01a-postgres-tooling.md)، [مدل و RLS](adr/phase-01a-tenancy-authorization.md)، [ورود و نشست](adr/phase-01a-telegram-identity.md) و [سناریوهای پذیرش](adr/phase-01a-security-acceptance.md) ثبت شد. پیشنهادها شامل Drizzle با pg موجود، scope صریح همراه RLS، OIDC برای Console و احراز مستقل Mini App هستند.
- منابع رسمی Telegram و discovery، OIDC/OAuth، PostgreSQL 17، ابزارهای DB و OWASP بررسی و در ADRها ثبت شدند. انتخاب نسخه‌های وابستگی، اثبات RLS و bootstrap، WebView و آزمون تلگرام واقعی به Gateهای مربوط وابسته‌اند.
- آخرین نقطه، تکمیل پیش‌نویس طراحی است. بازبینی مستقل و ثبت نتیجه در گام بعد همین نوبت انجام می‌شود.

### اعتبارسنجی اولیه — PASS

- `node node_modules/prettier/bin/prettier.cjs --check 'docs/adr/phase-01a-*.md' docs/progress.md` و `git diff --check` موفق بودند (۰). `git status --short --branch` فقط چهار ADR جدید، checkpoint و تغییر قبلی AGENTS.md را نشان داد. اسناد معماری و تصمیم‌نامه با نسخهٔ HEAD اختلاف ندارند.

### DOUBLE CHECK — PASS برای دامنهٔ طراحی

- بازخوانی مستقل معیارها و بخش‌های ۲، ۴، ۶، ۸ تا ۱۰ و ۱۲ معماری با ADRها انجام شد. scope مرکب، نشست‌های مجزا، تفکیک Draft/Live، entitlement و مرزهای فازهای Forge و Runtime بررسی شدند. نقش Admin دسترسی عادی به رکورد خصوصی ندارد. رابطهٔ Buyer با پروفایل Commerce و آزمون‌های مسیر bootstrap و policy خودارجاع روشن‌تر شدند. دو خطای واژگانی در متن ورود اصلاح شدند.
- در بررسی دوم، wildcard در مسیر صریح `rg` روی Windows با خطای ۱۲۳ روبه‌رو شد و با جست‌وجو در دایرکتوری و `-g` بازیابی شد. بررسی دامنهٔ Git ابتدا با `Path.GetRelativePath` در Windows PowerShell خطا داد (۱). پس از جایگزینی با `Resolve-Path -Relative` موفق بود (۰).
- پس از اصلاح، Prettier و `git diff --check` دوباره با خروجی ۰ اجرا شدند. بررسی PowerShell برای UTF-8 سخت‌گیرانه، پیوندهای نسبی، وضعیت Proposed، whitespace، الگوهای عمومی credential و تطابق دقیق مسیرهای تغییرکرده و HEAD موفق بود (۰). Git هشدار تبدیل LF به CRLF در فایل‌های کاری داد. تغییر CRLF گسترده اعمال نشد.
- بررسی محلی این فاز همان بررسی Markdown با فرمان بالا و `git diff --check` است. تست‌های auth، DB، integration، UI و migration در این نوبت طراحی اجرا نشدند چون پیاده‌سازی در محدوده نبود. bootstrap و grantهای RLS، رفتار مرورگر/WebView، سازگاری نسخه‌ها، recovery و احراز اضافهٔ مدیر همچنان نیازمند بررسی اجرایی‌اند.
- وضعیت نهایی Phase 01.A برای طراحی مستند PASS. چهار ADR در وضعیت Proposed و تأیید مالک در انتظار است. HEAD روی checkpoint فاز صفر است و commit جدیدی ثبت نشد. نقطهٔ ادامه، تصمیم سپهر دربارهٔ ابزار، مدل مالکیت و RLS، ورود و سیاست نشست و سپس مجوز جداگانهٔ اجرای فاز بعد است.

## Phase 01.B — Database Foundation & Tenant Isolation | ۲۰۲۶-۱۲-۲۵

- Preflight روی شاخهٔ main و HEAD 6b94467. تغییرات پیشین AGENTS.md نسخه ۱.۱ و چهار ADR و checkpoint شناسایی شدند. مرجع تصویب انتخاب Drizzle/pg، چندمستاجری، RLS، یک مالک فعال و OIDC Console، دستور سپهر برای Phase 01.B است.
- Checkpoint میانی PARTIAL. مدل Drizzle، دو migration و provisioning در apps/api و infra ایجاد شدند. آزمون واقعی اولیه روی PostgreSQL 17.7، جداسازی خواندن، نقش محدود و readiness را تأیید کرد. پس از اصلاح ambiguity در SQL و دادن CREATE پایگاه داده فقط به migrator، اجرای Kit دو رکورد migration ایجاد کرد. بررسی SQLSTATE در cause خطای Drizzle و نوع tuple دادهٔ آزمون اصلاح شد. اجرای test:tenancy با ۴ آزمون موفق و typecheck با خروجی ۰ انجام شد. گام بعد آزمون migration روی ارتقا و خطا و بازبینی مستقل است.

### اعتبارسنجی اولیه — PASS

- Windows PowerShell، Node 26.14.0، pnpm 10.32.1 با npx.cmd، TypeScript 5.9.3 و PostgreSQL 17.7 از Docker. رجیستری رسمی npm برای tag پایدار Drizzle ORM نسخه 0.45.4 و Drizzle Kit نسخه 0.31.11 را گزارش کرد. هر دو pin شدند و pg 8.16.3 فاز صفر حفظ شد. `install --frozen-lockfile` موفق بود (۰). Kit 0.31.11 دو وابستگی deprecated در زنجیرهٔ dev دارد. Build هشدار قبلی DEP0205 فرانت‌اند را گزارش کرد و با خروجی ۰ پایان یافت.
- `drizzle-kit migrate` در DB خالی با login مخصوص migrator و احراز SCRAM-SHA-256 موفق بود (۰، دو migration). `test:tenancy` با ۵ آزمون/زیرآزمون و `test:integration` با یک آزمون موفق بودند (۰، بدون skip). `pnpm typecheck`، `pnpm test` (۲ آزمون) و `pnpm build` همگی با خروجی ۰.
- آزمون مجزای ارتقا با `node --input-type=module` و Drizzle migrator روی DB مصنوعی مستقل اجرا شد (۰). پس از 0000 یک حساب نمونه درج شد. اجرای نسخهٔ آزمایشی 0001 با تقسیم بر صفر در انتهای migration، SQLSTATE 22012 داد. سیاست‌های تراکنش و رکورد migration دوم برگشتند. اجرای 0001 اصلی و اجرای دوباره، حساب قبلی و دو hash ثبت‌شده را حفظ کردند.
- تغییرات فاز در schema و repository پایگاه داده، runtime/config و تست دیتابیس API، تنظیمات Kit و migration/metadata، پروندهٔ نقش‌ها، lockfile، نمونهٔ env، README و ADRها ثبت شده‌اند. تصمیم‌های باز ورود، مدت نشست و بازیابی، ورودی لازم برای این فاز نبودند.

### DOUBLE CHECK — PASS برای Phase 01.B

- مدل هفت جدول، یکتایی issuer/subject و مالک فعال، FK مرکب رسید به پروژه و عضویت همان Tenant، سیاست‌های FORCE RLS و مالکیت جداول را با ADR و کاتالوگ تطبیق دادم. بررسی دوم آزمون digest نشست، یکتایی هویت خارجی، ممنوعیت ساخت جدول موقت و تطابق hash فایل‌های SQL با history را اضافه کرد. مجوز CREATE پایگاه داده برای نیاز Kit به نقش migration محدود شد.
- در اجرای مستقل دوم، `drizzle-kit migrate`، `test:tenancy` (۵ موفق)، `test:integration` (۱ موفق)، `drizzle-kit check` و `drizzle-kit generate` همگی با خروجی ۰. تولید مجدد هیچ migration جدیدی نساخت. آزمون با همان PID، scope بعد از commit و rollback را خالی دید. SQL بدون فیلتر فقط پروژهٔ صاحب حساب در scope را برگرداند و Staff و ID متقاطع رد شدند. قید مالک فعال، شروع با حساب غیرفعال، rollback جزئیات ساخت اولیه، retry و رقابت با کلیدهای یکسان و متفاوت آزموده شدند.
- `pnpm lint` و `git diff --check` موفق بودند (۰). اسکن الگوهای عمومی credential روی فایل‌های کاری تطبیقی نداشت (rg=1). `git status --short --branch` فقط تغییرات این فاز و کار پیشین را نشان داد. شاخه main، HEAD برابر 6b94467. Commit و Push انجام نشدند. اسناد تصمیم‌نامه، معماری و فایل قوانین تغییر داده نشدند.
- پوشش اجرا به Windows/Node 26 و PostgreSQL 17.7 محدود بود. ورود زندهٔ Telegram، رفتار WebView، مجوزهای Staff/Buyer در Runtime، محیط production و تمرین backup/restore در محدودهٔ این فاز نبودند. RLS به principal معتبر Backend و استفاده از SQL پارامتری متکی است. چرخه نشست، بازیابی، مدیریت کارکنان و ابزارهای عملیاتی به Gateهای مربوط ارجاع دارند.
- وضعیت نهایی **PASS** برای Phase 01.B. آخرین نقطه، تأیید migration، جداسازی و سلامت فاز صفر است. دستور اجرای Windows و bash در [راهنمای محلی](phase-01b-database.md) ثبت شده است. گام بعد پس از تأیید سپهر تعیین می‌شود.

## ۲۰۲۶-۱۲-۲۵ | Phase 01.C.1 — Authentication & Session Management

- Preflight روی شاخهٔ main و HEAD 6b94467 انجام شد. پس از بررسی diff آمادهٔ ثبت و اسکن الگوهای عمومی credential (بدون تطبیق)، ۲۲ فایل فازهای 01.A و 01.B در Commit محلی 0b7639e ثبت شدند. وضعیت Git بعد از Commit فقط تغییر قبلی AGENTS.md نسخهٔ ۱.۱ را نشان داد. فایل قوانین، تصمیم‌نامه، معماری و ADRهای قبلی در این نوبت ویرایش نشدند.
- Checkpoint میانی PARTIAL. OIDC، routeهای Console، challenge یک‌بارمصرف، نشست قابل لغو، فرم شروع و اتصال به تراکنش موجود در apps/api پیاده شدند. اجرای اولیهٔ migration (۰) روی PostgreSQL 17.7 مصنوعی، و پس از اصلاح انتظار Basic URL-encoded در fixture، `test:auth` با ۵ آزمون/زیرآزمون موفق (۰) بود. بازبینی اولیه همچنین خطاهای typecheck در آرایه‌های با اندیس احتمالیِ خالی و نوع خطای Fastify را برطرف کرد و typecheck API موفق شد (۰).
- در بازبینی بعدی کنترل زمان و audience توکن دقیق‌تر شد و لغو نشست‌های حساب در تراکنش غیرفعال‌سازی اضافه شد. آخرین نقطه، آماده‌سازی محیط تازه برای آزمون migration اصلاح‌شده، ارتقا و آزمون مجدد است. راهنمای محلی در [Phase 01.C.1](phase-01c1-authentication.md) است.

### اعتبارسنجی اولیه — PASS در محیط کنترل‌شده

- Windows PowerShell، Node 26.14.0، pnpm 10.32.1 و PostgreSQL 17.7. نصب frozen و `drizzle-kit migrate` با نقش migrator روی DB خالی و مصنوعی (۰). `test:auth` با ۶ آزمون/زیرآزمون، `test:tenancy` با ۵ و `test:integration` با ۱ موفق (۰، بدون skip).
- `pnpm lint` در اجرای نخست برای قالب‌بندی journal و snapshot تازه خطا داد (۱). پس از اجرای Prettier فقط روی همان دو فایل، lint موفق بود (۰). `pnpm typecheck`، `pnpm test` (۲ آزمون) و `pnpm build` با خروجی ۰. هشدار پیشین DEP0205 در build دو برنامهٔ Vite تکرار شد.
- کتابخانه‌های pin‌شده `openid-client@6.9.1`، `@fastify/cookie@11.1.6` و `@fastify/rate-limit@10.3.0` طبق package و lockfile. رفتار OIDC با [راهنمای رسمی تلگرام](https://core.telegram.org/bots/telegram-login) و [discovery تلگرام](https://oauth.telegram.org/.well-known/openid-configuration) تطبیق داده شد.

### DOUBLE CHECK — PASS برای دامنهٔ کنترل‌شدهٔ Phase 01.C.1

- معیارهای درخواست، AGENTS.md نسخهٔ ۱.۱ و ADRها با مسیر عادی Fastify، SQL migration و Git diff/status تطبیق داده شدند. آزمون نهایی اعتبار امضا، issuer، audience، exp/iat، state، اتصال به مرورگر، PKCE و بازپخش را پوشش داد. آزمون‌های DB ورود هم‌زمان یک subject، عدم پیوند بر مبنای نام یا تلفن مشترک، چرخش و لغو نشست، هر دو نوع انقضا، اثر غیرفعال‌سازی حتی پس از فعال‌سازی مجدد، CSRF، retry یکسان bootstrap و رد ID بین دو مالک را بررسی کردند.
- اجرای مجدد `drizzle-kit migrate`، `check` و `generate` موفق بود (۰) و migration تازه تولید نشد. در DB جدا، آزمون ارتقا با دو migration فاز 01.B و یک هویت قبلی آغاز شد. نسخهٔ خراب آزمایشی 0002 با تقسیم بر صفر به SQLSTATE 22012 رسید. بررسی اول assertion را روی خطای بیرونی گذاشته بود (۱). با اصلاح بررسی به `cause.code`، بازگشت کامل جدول و ledger، ارتقای صحیح، حفظ هویت قبلی و اجرای دوباره بدون تغییر تاریخچه تأیید شد (۰).
- اجرای مستقل دوم `test:auth` (۶)، `test:tenancy` (۵)، `test:integration` (۱)، `pnpm lint`، `pnpm typecheck`، `pnpm test` (۲) و `pnpm build` همگی موفق بودند (۰، بدون skip). Edge Headless روی API build‌شده و پورت موقت، صفحهٔ RTL و نمایش فرم ورود پس از پاسخ 401 نشست را تأیید کرد (۰).
- `git diff --check`، خالی بودن index و تطابق اسناد تصمیم و migrationهای قبلی با HEAD تأیید شدند. اسکن الگوهای عمومی credential روی تمام فایل‌های کاری مرتبط تطبیقی نداشت (rg=1). شاخه main، HEAD برابر 0b7639e. تغییرات 01.C.1 در پوشهٔ کاری هستند و AGENTS.md تغییر قبلی مالک است.
- Gate نهایی این مأموریت **PASS در محیط کنترل‌شده**. کلاینت مجاز و HTTPS با callback ثبت‌شده برای آزمون ورود واقعی در دسترس نبود. وضعیت ورود واقعی Telegram و مرورگر در برابر callback واقعی تأیید نشده است. بازیابی واقعی و اتصال production در این مأموریت انجام نشدند. rate limit متکی به هر فرآیند است و سیاست نگهداری نشست‌ها و audit مستقل ورود باز است. دستور اجرا در [راهنمای مرحله](phase-01c1-authentication.md) ثبت شده است. گام بعد، بررسی و تأیید سپهر.

## ۲۰۲۶-۱۲-۲۵ | Phase 01.C.2 — Telegram Integration & Authentication Hardening

- Preflight روی main و HEAD 0b7639e. ۱۸ فایل 01.C.1 پس از بررسی diff، git diff --cached --check و اسکن بدون تطبیق الگوهای عمومی credential (git grep=1)، در Commit محلی ce6705a ثبت شدند. بلافاصله پس از ثبت فقط تغییر قبلی AGENTS.md در وضعیت Git بود.
- Checkpoint میانی PARTIAL. credential و origin واقعی در محیط و فایل محلی وجود نداشتند. discovery و راهنمای رسمی بازبینی شدند. رویدادهای امنیتی برنامه، audit نشست و غیرفعال‌سازی در migration 0003، نمایش لغو ورود، اعتبارسنجی پیکربندی و آزمون‌های کنترل‌شده اضافه شدند. typecheck نخست API موفق بود (۰). دستور محیط مجاز، سیاست‌های Proposed و ماتریس آزمون در [راهنمای 01.C.2](phase-01c2-authentication-hardening.md) ثبت شدند. گام بعد آزمون migration و بازبینی مستقل است.

### اعتبارسنجی اولیه — PASS در محیط کنترل‌شده

- Windows PowerShell، Node 26.14.0، pnpm 10.32.1 و PostgreSQL 17.7. `install --frozen-lockfile` و اعمال migrationها روی DB خالی با نقش migrator موفق بودند (۰). `test:auth` با ۸، `test:tenancy` با ۵، `test:integration` با ۱ و `pnpm test` با ۲ آزمون/زیرآزمون موفق بودند (۰، بدون skip). `lint`، `typecheck` و `build` همگی ۰. هشدار پیشین DEP0205 در build دو برنامهٔ Vite تکرار شد.
- در آزمایش مصنوعی، لغو معتبر مرورگر challenge را مصرف کرد. استفادهٔ مجدد و مرورگر دیگر رد شدند. خروج و غیرفعال‌سازی رویدادهای PostgreSQL ایجاد کردند. نقش runtime روی جدول audit امکان خواندن، درج و حذف مستقیم نداشت. آزمون لاگ، نبود code، state، cookie، CSRF، secret، متن خطای بیرونی و request-id ارسالی را بررسی کرد. آزمون سقف نرخ با دو نمونهٔ Fastify، ۴۲۹ درخواست ۳۱، Retry-After، عدم اعتماد به X-Forwarded-For و استقلال شمارنده‌ها را تأیید کرد.

### DOUBLE CHECK — PARTIAL

- بازبینی مستقل مسیر احراز، ترتیب کنترل Origin/CSRF و تماس با DB، تغییر شناسه هنگام ورود، مصرف اتمیک challenge، تمدید فعالیت، انقضای مطلق، لغو نشست در DB و tenant scope انجام شد. تست‌ها با `drizzle-kit migrate/check/generate` دوباره اجرا شدند و migration اضافه ساخته نشد. آزمون‌های auth (۸)، tenancy (۵)، readiness (۱)، پایه (۲)، lint، typecheck و build دوباره موفق بودند (۰). تصمیم‌نامه، معماری، ADRها و migrationهای 0000 تا 0002 با ce6705a تطبیق داشتند.
- در DB مستقل، migrationهای 01.C.1 و نشست پیشین دوباره ساخته شدند. تزریق خطای SQLSTATE 22012 به migration 0003 هیچ جدول یا رکورد history باقی نگذاشت. نسخهٔ اصلی روی دادهٔ پیشین بالا آمد، نشست قبلی معتبر ماند و لغوش رویداد ایجاد کرد. migration مجدد تاریخچه را تغییر نداد (۰). در Edge Headless محلی، RTL، نمایش فرم ورود و پیام لغو تأیید شد. آزمون نخست Edge به علت تبدیل نویسهٔ الگوی بررسی در pipe PowerShell خطا داد (۱). خواندن متن مورد انتظار از فایل UTF-8 این خطای آزمون را رفع کرد (۰).
- کنترل نگهداری ۷روزهٔ نشست و بازهٔ پیشنهادی audit، محدودسازی نرخ مشترک و رویهٔ بازیابی در وضعیت Proposed مستند شدند. پاک‌سازی خودکار یا recovery جدید فعال نیست. ورود واقعی، TLS/callback ثبت‌شده، WebView تلگرام و ظرفیت proxy چندپردازه آزموده نشدند. علت و قدم‌های سپهر در [راهنمای اجرایی 01.C.2](phase-01c2-authentication-hardening.md) ثبت شده‌اند.
- طبق دستور جدید، AGENTS.md نسخهٔ ۱.۲ با حفظ سیاست قبلی و Double Check، روند Commit/Push شاخهٔ فاز، PR و شرط تأیید ادغام را ثبت کرد. `origin` به مخزن رسمی متصل شد. `main` محلی روی ce6705a و 01.C.2 روی شاخهٔ `phase/01-c-2` است.
- `git ls-remote --symref origin HEAD 'refs/heads/*'` با خروجی ۰ هیچ ref برنگرداند. اسکن محتوای تاریخچه برای الگوهای عمومی credential و مسیر فایل‌های env و کلید، تطبیق مرتبطی پیدا نکرد. بررسی مستقل metadata در سه Commit موجود قبل از شاخهٔ فاز، نشانی ایمیل شخصی در فیلدهای author و committer پیدا کرد. مقدار آن در گزارش درج نشده است. Push پیش از ارسال مسدود شد. در نتیجه SHA روی GitHub، PR و دسترسی اینترنتی گزارش‌ها قابل تأیید نیستند. حفظ شناسه‌های قبلی و حذف همان اطلاعات از Commitهای قابل انتشار با هم ممکن نیستند.
- Gate فاز **PARTIAL**. پیاده‌سازی و آزمون‌های محلی تکمیل شده‌اند. تحویل GitHub و آزمون واقعی تلگرام منتظر رفع موانع و تصمیم سپهر هستند. شروع 01.D و استقرار انجام نشدند.

## ۲۰۲۶-۱۲-۲۵ | همگام‌سازی GitHub برای 01.C.2

- پیش از اصلاح، `git ls-remote --refs origin` هیچ ref برنگرداند (۰) و GitHub مخزن رسمی را Public با شاخهٔ پیش‌فرض main گزارش کرد. با مجوز سپهر، تاریخچهٔ قبلی در bundle محلی خارج از مخزن پشتیبان‌گیری شد. `git bundle verify` موفق بود (۰). فایل پشتیبان منتشر نشد.
- ایمیل noreply از نام کاربری و شناسهٔ تأییدشدهٔ حساب مالک و قالب رسمی GitHub برای حساب‌های ایجادشده پس از ۱۸ ژوئیهٔ ۲۰۱۷ تعیین شد. نشانی شخصی در فیلدهای author و committer سه Commit بازنویسی و ایمیل Git در سطح همین مخزن تنظیم شد. شناسه‌های بازنویسی‌شده به ترتیب c1279ec، e3fc5c0، 31b343d و 95c277d هستند. زمان‌ها، پیام‌ها، ترتیب و tree هر چهار Commit حفظ شدند.
- بررسی اولیهٔ محتوای تاریخچه و metadata قابل انتشار برای الگوهای عمومی credential، فایل‌های env و کلید، و نشانی شخصی قبلی تطبیق نداشت. `git fsck --full --no-dangling` موفق بود (۰). Push عادی و اتمیک main و phase/01-c-2 موفق شد (۰). GitHub پیش‌فرض main با SHA کوتاه 31b343d را برگرداند و [PR شمارهٔ ۱](https://github.com/Sepehr312/SEPHERIX/pull/1) از شاخهٔ فاز به main باز شد.
- **DOUBLE CHECK — PASS برای همگام‌سازی.** مقایسهٔ مستقل هر چهار جفت snapshot قبل و بعد با `git diff --exit-code` بدون اختلاف بود (۰). API عمومی GitHub وضعیت open، شاخه‌های درست، SHA پایه و head و انتساب author/committer سه Commit اصلاح‌شده به حساب مالک را تأیید کرد. گزارش پیشرفت با یک Commit مستنداتی روی شاخهٔ همان PR ثبت می‌شود. هیچ Force Push یا ادغامی انجام نشد.
- **Phase 01.C.2 همچنان PARTIAL است.** ورود واقعی Telegram و مرورگر داخلی آن آزموده نشده‌اند. نسخهٔ قابل بازبینی روی GitHub است و گام بعد، بازبینی مالک است. فاز بعدی آغاز نشده است.

## ۲۰۲۶-۱۲-۲۵ | Phase 01.C.2 — اصلاح‌های بازبینی PR شمارهٔ ۱

- Preflight شاخهٔ `phase/01-c-2` با درخت کاری تمیز و HEAD برابر `800ac6b`. ref شاخه روی origin با HEAD یکسان بود و API عمومی GitHub باز بودن PR به `main` را تأیید کرد.
- در `console-page.ts` نتیجهٔ ثبت از سرور بازیابی می‌شود و درخواست ناتمام در همان تب و با کلید حساب نگهداری می‌شود. در `console-routes.ts` و `db/tenancy.ts` مسیر خواندن بر اساس نشست احرازشده اضافه شد. migration 0004 و journal، lookup را به حساب فعال، مالکیت فعال و tenant فعال محدود می‌کنند. قرارداد POST و درخواست‌های تکراری همان حساب حفظ شد.
- در `console-auth.integration.ts` بازیابی با Refresh و ورود مجدد، قطع پیش و پس از ثبت، باز کردن صفحهٔ قدیمی و پاسخ ۴۰۹، شمارش پروژه، نشست لغوشده و جداسازی حساب‌ها با اسکریپت واقعی کنسول روی HTTP محلی و PostgreSQL بررسی شدند. DOM شبیه‌سازی شد و ورودی و هویت OIDC مصنوعی بود.
- `.github/workflows/ci.yml` با Node 24، PostgreSQL 17 موقت و نقش‌های مجزای migrator/runtime اضافه شد. دستور اجرای Windows و bash، سناریوهای مرورگر و WebView و پیش‌نیازهای BotFather و HTTPS در [راهنمای 01.C.2](phase-01c2-authentication-hardening.md) ثبت شده‌اند.

### اعتبارسنجی اولیه

- روی Windows با Node 26.14.0، pnpm 10.32.1 و PostgreSQL 17.7، provision نقش‌ها، `drizzle-kit migrate`، `lint`، `typecheck`، `build`، `test` (۲)، `test:integration` (۱) و `test:tenancy` (۵) موفق بودند (۰). build هشدار DEP0205 قبلی را داشت.
- اجرای اول `test:auth` نشان داد درخواست‌های ورود اضافهٔ آزمون بازیابی، در ادامهٔ همان suite سقف نرخ IP آزمون لغو ورود را پر می‌کنند (۱). IP آزمایشی سناریوی بازیابی مستقل شد و اجرای مجدد `test:auth` با ۹ آزمون/زیرآزمون و بدون skip موفق بود (۰).

### DOUBLE CHECK — PARTIAL

- بازبینی مستقل مسیر احراز و scope تراکنش، grant تابع فقط به runtime، کنترل عضویت و وضعیت tenant، حفظ POST و بررسی اختلاف شاخه انجام شد. AGENTS.md، تصمیم‌نامه، معماری، ADRها و migrationهای 0000 تا 0003 با HEAD آغاز کار تطبیق داشتند. کاربرد context مربوط به container در CI با مستند GitHub بررسی شد و پورت سرویس در runner به 55432 نگاشت شد. `actionlint 1.7.12` برای workflow موفق بود (۰).
- بار دوم روی Node 26، اجرای مجدد `drizzle-kit migrate/check`، `lint`، `typecheck`، `build`، `test` (۲)، `test:integration` (۱)، `test:tenancy` (۵) و `test:auth` (۹) همگی موفق بودند (۰، بدون skip). تلاش نصب موقت Node 24 با npm در Windows با EPERM پایان یافت (۱). نتیجهٔ runner GitHub جداگانه از اجرای محلی احراز می‌شود.
- اسکن الگوهای رایج credential در تاریخچهٔ قابل انتشار و مسیرهای فایل حساس، metadata و `git fsck --full --no-dangling` بررسی شدند. credentialهای PostgreSQL در workflow فقط دادهٔ ثابت مصنوعی برای runner موقت هستند. وضعیت فاز **PARTIAL** است. ورود و WebView واقعی Telegram به کلاینت آزمایشی مجاز، HTTPS معتبر و callback ثبت‌شده نیاز دارند. rate limiting مستقل هر پردازه همچنان مانع آمادگی Production است.
- گام بعد پس از بررسی CI، اجرای پذیرش واقعی Telegram طبق راهنما و بازبینی سپهر است.

## ۲۰۲۶-۱۲-۲۵ | تثبیت 01.C.2 و Phase 01.D.1 — طراحی RBAC

- Preflight با درخت کاری تمیز روی phase/01-c-2 و HEAD برابر 4ee20e7. PR شمارهٔ ۱ با همان head و base برابر main بررسی شد. GitHub check verify برای همان SHA با [نتیجه success](https://github.com/Sepehr312/SEPHERIX/actions/runs/51742447390/job/159956285490) پایان یافت. بررسی git diff --check origin/main...HEAD بدون خطا بود (۰).
- پذیرش محلی 01.C.2 **PASS** بر اساس شواهد آزمون ثبت‌شده محلی و CI. پذیرش واقعی Telegram OIDC و WebView اجرا نشده و طبق D-003 به Phase 03 منتقل شد. احراز واقعی Buyer نیز در Phase 03 است.
- PR شمارهٔ ۱ با مجوز سپهر و قید SHA ادغام شد. commit ادغام c2d8e7d است. git fetch origin، git merge --ff-only origin/main و بررسی ancestor بودن 4ee20e7 موفق بودند (۰). شاخهٔ phase/01-d-1 از همین main ساخته شد.
- Checkpoint طراحی. [ADR پیشنهادی](adr/phase-01d1-rbac.md) ماتریس، scope، RLS، اعطا/لغو، Audit و آزمون‌های فاز پیاده‌سازی را ثبت کرد. تصمیم زمان‌بندی در decision-log.md افزوده شد. گام بعد بازبینی مستقل و PR برای تأیید سپهر است.

### اعتبارسنجی اولیه

- کنترل اولیه git diff --check موفق بود (۰). Markdown با خواندن سخت‌گیرانه UTF-8، وجود مقصد پیوندهای محلی و تعداد ستون جدول‌ها در PowerShell بررسی شد (۰). بررسی staged diff فقط سه سند مورد انتظار را نشان داد. git fsck --full --no-dangling موفق بود (۰).

### DOUBLE CHECK — PASS (طراحی مستند)

- ماتریس و مدل داده دوباره با AGENTS.md نسخه ۱.۲، D-003، ADRهای هویت و tenancy، schema و migrationهای RLS و بازیابی پروژه مالک تطبیق داده شدند. بازبینی برای Admin بدون عضویت، scope Buyer و Staff، وضعیت پیش‌فرض، درخواست مستقیم، لغو هم‌زمان، Audit و نشت از policy و constraint انجام شد.
- دو مسیر Staff در بازبینی دقیق‌تر شدند. تغییر اقلام منتشرشده به Draft قابل بازبینی مالک محدود شد و تغییر وضعیت سفارش به تصویب فهرست transition وابسته شد. الزام عدم فعال‌سازی تخصیص کهنه پس از اعطای دوباره صریح شد. کنترل پیوند، UTF-8، جدول و staged diff پس از اصلاح موفق بود (۰).
- آزمون runtime، migration و احراز واقعی برای این زیرفاز مستنداتی اجرا نشدند. سناریوهای منفی، آزمون DB و هم‌زمانی معیار پیاده‌سازی بعدی‌اند. تأیید ماتریس، دعوت و Audit با سپهر است. اجرای محلی این خروجی به بررسی سه فایل Markdown و git diff --check محدود است.
- گام بعد بازبینی PR توسط سپهر. پیاده‌سازی RBAC پس از تأیید طراحی آغاز می‌شود.

## ۲۰۲۶-۱۲-۲۵ | Phase 01.D.2 — تثبیت طراحی RBAC

- PR شمارهٔ ۲ در head اولیه d0a02d3 از مرحلهٔ lint در اجرای GitHub Actions 51743740082 عبور نکرد. آزمون‌های بعدی آن اجرا نشدند. بررسی اولیهٔ Prettier محلی ۱۴ هشدار داشت. مشکل قابل ثبت در Git، قالب‌بندی جدول‌های ADR بود. هشدارهای دیگر با قالب‌بندی محلی رفع شدند و diff برای آن‌ها محتوای تازه‌ای نشان نداد.
- مبنای هستهٔ RBAC به دستور سپهر در ADR و D-004 پذیرفته شد. جزئیات باز ADR حفظ شدند.
- بررسی اولیهٔ اصلاح با lint محلی موفق بود. بازبینی مستقل diff و تکرار lint پیش از ارسال انجام می‌شود. Gate مرحله منوط به موفقیت اجرای کامل CI روی head تازه و ادغام PR است.

### DOUBLE CHECK — BLOCKED

- اجرای دوم `npx.cmd --yes pnpm@10.32.1 lint` و `git diff --cached --check` موفق بود (۰). staged diff فقط ADR، تصمیم‌نامه و گزارش پیشرفت را نشان داد. مقایسه بیرون از docs تغییر محتوایی نداشت.
- اسکن metadata، نشانی ایمیل شخصی در commit ادغام c2d8e7d و metadata نیازمند بررسی در 95c277d را یافت. هر دو در تاریخچهٔ شاخه روی origin هستند. مطابق بند ۷ AGENTS.md، Push متوقف شد. مقدار نشانی در گزارش درج نشده است.
- Gate فاز BLOCKED است. نتیجهٔ CI روی اصلاح جدید، ادغام PR ۲، شاخهٔ 01.D.2 و پیاده‌سازی و آزمون PostgreSQL در انتظار رفع مانع انتشار هستند. آخرین نقطهٔ قابل ادامه، اصلاح محلی روی phase/01-d-1 است.

## ۲۰۲۶-۱۲-۲۵ | رفع مانع انتشار و شروع Phase 01.D.2

- سپهر استثنای محدود metadata قبلاً منتشرشدهٔ c2d8e7d را تصویب کرد. AGENTS.md نسخهٔ ۱.۳ در d01e688 ثبت شد. بررسی metadata 95c277d دامنهٔ رزروشده یا محلی را نشان داد. ایمیل noreply مخزن با حساب GitHub سپهر تطبیق داشت. اسکن مسیرهای حساس، الگوهای credential و git fsck موفق بود.
- 29980c7 و d01e688 با Push عادی منتشر شدند. head شاخه و PR با d01e688 تطبیق داشت. [CI شمارهٔ ۲](https://github.com/Sepehr312/SEPHERIX/actions/runs/51745899452) تمام مراحل را روی همان SHA موفق ثبت کرد. اجرای پایهٔ محلی lint، typecheck، build، migration و آزمون‌های پایه (۲)، readiness (۱)، tenancy (۵) و auth (۹) هم موفق بود.
- ادغام مجاز با merge commit محلی و ایمیل noreply تأییدشده انجام شد. GitHub و ref اصلی هردو 9ad0a0a را تأیید کردند. شاخهٔ phase/01-d-2 از همان main ساخته شد.

### پیاده‌سازی هسته و اجرای محلی

- قراردادها در `apps/api/src/rbac.ts` و اجرای سمت سرور در `db/tenancy.ts` و `db/platform-authorization.ts` قرار دارند. HTTP پروژه از نشست Console استفاده می‌کند. Staff تخصیص‌یافته فقط شناسهٔ پروژه، شناسهٔ Tenant و نام پروژه را می‌گیرد. نقش ارسالی کلاینت در تصمیم دخیل نیست.
- migration 0005 شامل تخصیص Staff، grant محدود پلتفرم، Audit و RLS است. تخصیص و لغو داخلی به مالک فعال همان Tenant محدودند. تغییر وضعیت عضویت Staff تخصیص‌های قبلی را در همان تراکنش باطل می‌کند. تغییر واقعی تخصیص و grant همراه Audit ثبت می‌شود. نقش مجزای `sepherix_platform` فقط تابع تشخیص grant خودش را اجرا می‌کند.
- برای DB آزمایشی، پیش از migration دوباره `infra/database-roles.sql` را با کاربر provisioning اجرا کنید. `POSTGRES_DB` باید با `sepherix_test_` شروع شود. `POSTGRES_PORT`، `POSTGRES_RUNTIME_PASSWORD`، `POSTGRES_PLATFORM_PASSWORD` و `MIGRATION_DATABASE_URL` را برای نقش‌های جدا تنظیم کنید. دستورهای مشترک PowerShell و bash پس از تنظیم محیط عبارت‌اند از `pnpm --filter @sepherix/api exec drizzle-kit migrate`، `pnpm --filter @sepherix/api test:tenancy` و `pnpm --filter @sepherix/api test:auth`. GUIDهای fixture و اعتبارنامه‌های ثابت CI مصنوعی‌اند.
- اعطای نقش پلتفرم، دعوت عمومی، انتقال مالکیت و نمایش Audit در محصول فعال نیستند. فرآیند عملیاتی و سیاست نگهداری Audit برای تصمیم مالک باز هستند. احراز واقعی Telegram و Buyer در فاز ۰۳ است.

### اعتبارسنجی اولیه

- در Windows و PostgreSQL 17، migration از DB آزمایشی با ledger 0004 و دادهٔ موجود، typecheck و آزمون‌های tenancy (۷) و auth (۹) موفق بودند (۰). آزمون HTTP، جعل هدر نقش و شناسه، محدودیت فیلدهای Staff و رد نشست موجود پس از لغو را ارزیابی کرد. آزمون DB جداسازی Tenant و Project، grant پلتفرم و اتمیک بودن Audit را پوشش داد.

### DOUBLE CHECK — بازبینی محلی

- بررسی دوم قفل ردیف‌های حساب و عضویت، یک snapshot برای خواندن نقش و پروژه، scope ناقص، بازگشت connection و دسترسی مستقیم هر نقش را پوشش داد. آزمون هم‌زمانی وقوع انتظار روی قفل عضویت را ثبت می‌کند و بعد از commit لغو، تخصیص را رد می‌کند.
- اجرای آزمایشی نسخهٔ میانی migration در مسیر ارتقا، خطای 42501 در تعریف تنظیمات audit روی تابع با نقش migrator داد. آن تنظیمات با ذخیره و بازگرداندن context محلی جایگزین شدند. نسخهٔ نهایی روی DB خالی و روی DB دارای 0004 و پروژهٔ قبلی اعمال شد (۰). خواندن پروژهٔ قبلی از نقش runtime پس از ارتقا و آزمون tenancy مجدد (۷) موفق بود (۰).

- اجرای کامل دوم در 17.7 شامل `lint`، `typecheck`، `build`، `test` (۲)، `drizzle-kit check/migrate`، `test:integration` (۱)، `test:tenancy` (۷) و `test:auth` (۹) با خروجی ۰ و بدون skip بود. build هشدار قبلی DEP0205 را داشت. پس از checkout، Prettier در Windows به‌خاطر CRLF محلی ADR ابتدا خطا داد. قالب‌بندی محلی دوباره اجرا شد و diff محتوایی ADR خالی بود.
- checkpoint تحویل، آزمون محلی PASS و CI شاخهٔ پیاده‌سازی در انتظار اجراست. پس از تأیید CI، PR برای بازبینی سپهر باز می‌ماند.

## ۲۰۲۶-۱۲-۲۵ | Phase 01.D.3 — چرخهٔ عضویت Staff

- PR شمارهٔ ۳ با مجوز سپهر، پس از تطبیق head با `8b6075c` و [موفقیت CI](https://github.com/Sepehr312/SEPHERIX/actions/runs/51747179181)، با merge commit محلی ادغام شد. هویت author و committer هر دو noreply حساب مجاز بودند. API GitHub و ref روی origin کامیت `6978ef9` را تأیید کردند و [CI روی main](https://github.com/Sepehr312/SEPHERIX/actions/runs/51747796085) موفق بود. شاخهٔ `phase/01-d-3` از همین کامیت ساخته شد.
- قرارداد Console، migration و snapshot، لایهٔ PostgreSQL و آزمون‌های HTTP و tenancy به‌روز شدند. PostgreSQL گردش دعوت را برای هر Tenant سریالی می‌کند. تغییر و Audit موفق در یک تراکنش ثبت می‌شوند. لغو عضویت تمام تخصیص‌ها را حذف می‌کند. اعطای دوباره به دعوت جدید، پذیرش حساب مقصد و تخصیص تازه با شناسهٔ اعطای جدید نیاز دارد. درخواست‌های عقب‌افتاده با شناسهٔ اعطای قبلی رد می‌شوند.
- معیار احراز تازه، ایجاد نشست Console پس از ورود تأییدشده در پنج دقیقهٔ اخیر است. مشاهده یا تمدید idle نشست این زمان را عوض نمی‌کند. پذیرش دعوت به نشست فعال حساب مقصد نیاز دارد. پذیرش واقعی گردش ورود تلگرام طبق D-003 در Phase 03 است.

### اجرای محلی

با محیط PostgreSQL مصنوعی و نقش‌های راهنمای [آزمون جداسازی](phase-01b-database.md)، `pnpm --filter @sepherix/api exec drizzle-kit migrate` و سپس `pnpm --filter @sepherix/api test:tenancy` و `pnpm --filter @sepherix/api test:auth` را اجرا کنید. آزمون HTTP از OIDC کنترل‌شده استفاده می‌کند.

برای آزمون دستی، درخواست JSON به `POST /api/console/tenants/{tenantId}/staff` با cookie نشست Console، Origin همان سایت و `X-CSRF-Token` معتبر ارسال کنید.

| operation             | فیلدها                                                                             | پاسخ موفق                                                   |
| --------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `invite`              | `subjectId` برابر UUID حساب مقصد                                                   | `201` با `invitationId` و توکن یک‌بارمصرف `invitationToken` |
| `accept`              | `invitationToken` در بدنهٔ درخواست حساب مقصد                                       | `204`                                                       |
| `cancel`              | `subjectId` برابر `invitationId`                                                   | `204`                                                       |
| `assign` / `unassign` | `subjectId` برابر UUID کارکن و `projectId`، به‌همراه `grantId` برای عضویت دعوت‌شده | `204`                                                       |
| `revoke`              | `subjectId` برابر UUID کارکن، به‌همراه `grantId` برای عضویت دعوت‌شده               | `204`                                                       |

`grantId` همان `invitationId` دعوت پذیرفته‌شدهٔ جاری است. عضویت‌های موجود هنگام ارتقا، تا اولین پذیرش دعوت تازه، شناسهٔ اعطا ندارند. پاسخ دعوت `no-store` است. در آزمون، توکن دعوت را از طریق دادهٔ کنترل‌شده به حساب مقصد برسانید و فقط در بدنه استفاده کنید. ذخیره در جدول به digest محدود است. مسیرهای خطای scope، شناسه و وضعیت دعوت پاسخ عمومی `404` می‌گیرند.

### اعتبارسنجی اولیه

- در اجرای اولیه، آزمون catalog تعداد جدول‌ها را با schema قدیمی مقایسه کرد. انتظار آزمون برای جدول جدید و RLS آن به‌روز شد. آزمون HTTP همچنین نشان داد Ajv در شاخه‌های schema فیلد `projectId` را حذف می‌کند. تعریف فیلدهای مشترک به schema اصلی منتقل شد.
- روی Windows، Node 26.14.0 و PostgreSQL 17.12، `drizzle-kit check` و migration تازه و اجرای دوبارهٔ آن موفق بودند (۰). `lint`، `typecheck`، `build` و `test` (۲) موفق بودند (۰). `test:integration` (۱)، `test:tenancy` (۸) و `test:auth` (۹) همگی موفق و بدون skip بودند. build هشدار قبلی DEP0205 را داشت.

### DOUBLE CHECK — PASS (محلی)

- مسیر درخواست، اعتبار نشست و تازگی، عضویت و Tenant فعال، قفل‌های تراکنش، RLS و حدود مجوز SQL دوباره با AGENTS.md، تصمیم‌نامه، ADR و diff تطبیق داده شدند. آزمون‌ها انقضا، مصرف دوباره و هم‌زمان، حساب مقصد اشتباه، انتظار روی قفل لغو، scope بین Tenantها، rollback تغییر و Audit، رد نشست کهنه برای تغییر مجوز و عدم درج توکن در log را پوشش دادند.
- در بازبینی، اتصال تخصیص و لغو به شناسهٔ اعطای جاری اضافه شد تا پذیرش دعوت جدید امکان بازگرداندن تخصیص با درخواست قبلی را ایجاد نکند. مسیر مثبت تخصیص تازه و رد شناسهٔ قبلی هر دو در آزمون HTTP اجرا شدند. migration نهایی روی DB دارای ledger 0005 و Staff موجود اجرا شد (۰). عضویت موجود فعال و بدون شناسهٔ اعطا باقی ماند. اجرای دوبارهٔ `test:integration` (۱)، `test:tenancy` (۸) و `test:auth` (۹) روی DB ارتقایافته موفق و بدون skip بود.
- گام تحویل، Push شاخهٔ فاز و ثبت PR به main برای بازبینی سپهر است. نتیجهٔ نهایی CI باید با head همان PR تطبیق داده شود. ارسال پیام واقعی، پذیرش تلگرام واقعی و طراحی نهایی UI خارج از این آزمون هستند.

## ۲۰۲۶-۱۲-۲۵ | Phase 01.E — اصلاح PR شمارهٔ ۴

- migration 0007، snapshot و schema، کلید خارجی دعوت Staff را به Tenant و حساب مقصد مقید کردند. آزمون مستقیم PostgreSQL هر دو عدم تطابق را با کد 23503 و نام قید جدید رد کرد. متن فارسی fixture در آزمون Console اصلاح شد.
- اعتبارسنجی اولیه در PostgreSQL 17 از پایگاه خالی و مسیر 0005 به 0007 با دادهٔ مصنوعی انجام شد. عضویت Staff قدیمی پس از ارتقا فعال و بدون شناسهٔ دعوت ماند. اجرای دوبارهٔ migration موفق بود. lint، typecheck، build، test (۲)، readiness (۱)، tenancy (۹)، auth (۹) و بررسی Drizzle همگی خروجی صفر داشتند.
- DOUBLE CHECK محلی، ترتیب اعمال قیود، رفتار عضویت قدیمی، diff، UTF-8 سخت‌گیرانه و تاریخچه را دوباره بررسی کرد. اجرای دوم همان مجموعه روی پایگاه مسیر خالی موفق بود. build در هر دو اجرا هشدار قبلی DEP0205 را داشت. اسکن تاریخچه مسیر حساس یا الگوی credential نیافت و استثنای metadata مصوب طبق AGENTS.md اعمال شد.
- Gate انتشار پس از موفقیت CI روی SHA اصلاح‌شده و با مجوز صریح مالک برای ادغام PR شمارهٔ ۴ تکمیل می‌شود.

## ۲۰۲۶-۱۲-۲۵ | Phase 01.E — پذیرش نهایی زیرساخت

- PR شمارهٔ ۴ پس از موفقیت CI روی `123c81e` و تأیید صریح سپهر در `b574787` ادغام شد. CI همان merge روی main موفق بود. شاخهٔ `phase/01-e` از merge ساخته شد.
- [گزارش پذیرش](phase-01e-acceptance.md) شواهد آزمون و موارد ناقص یا موکول‌شده را ثبت می‌کند. احراز واقعی Telegram و Buyer طبق D-003 در Phase 03 است.
- اعتبارسنجی اولیهٔ 01.E اثر CRLF در checkout ویندوز را روی lint و تطبیق هش ledger پیدا کرد. LF برای SQLهای migration ثبت شد. روی PostgreSQL 17.12 تازه، lint، typecheck، build، بررسی Drizzle، migration، test (۲)، readiness (۱)، tenancy (۹) و auth (۹) با خروجی صفر تمام شدند.
- Gate پذیرش کامل PARTIAL است. شواهد CI شاخهٔ اصلاح PR ۴ و main موفق است. گام بعد بررسی PR پذیرش توسط مالک است.

### DOUBLE CHECK — PARTIAL

- checkout آزمایشی هشت migration با autocrlf فعال همان بایت‌ها را با LF حفظ کرد. بازبینی diff، اسکن انتشار، UTF-8 و fsck موفق بودند. تکرار کامل فرمان‌های اعتبارسنجی روی پایگاه نصب‌شده با ۲۱ گذر، بدون skip و خروجی صفر تمام شد. ردیف‌های ناقص و موکول‌شده در گزارش پذیرش مشخص‌اند.

## ۲۰۲۶-۱۲-۲۵ | Phase 02.A — طراحی تجربهٔ محصول و Forge

- CI روی SHA کامل `c6b0895` موفق بود. سپهر ادغام [PR شمارهٔ ۵](https://github.com/Sepehr312/SEPHERIX/pull/5) را صریحاً تأیید کرد. merge محلی با author و committer مجاز به `main` ارسال شد و GitHub آن را با `0ab31e1` تأیید کرد. شاخهٔ `phase/02-a` از همان کامیت ساخته شد.
- [طرح Phase 02.A](phase-02a-product-ux-forge.md) نقشهٔ سایت، جریان، صفحات، wireframe، قراردادهای Registry و Forge، حالت‌های رابط و تصمیم‌های باز را ثبت می‌کند. وضعیت امنیت Phase 01 همچنان PARTIAL است. برنامهٔ رفع شکاف‌های محلی به قابلیت‌های وابسته پیوند داده شد. پذیرش واقعی Telegram و Buyer در Phase 03 باقی است.

### اعتبارسنجی اولیه

- قالب‌بندی Markdown، بررسی diff و تطبیق دامنه با فایل‌های مصوب و کد خروجی صفر داشتند. کد و وضعیت پذیرش Phase 01 در شاخهٔ فاز تغییر نکردند.

### DOUBLE CHECK — PASS مستنداتی

- مقایسهٔ دوباره با SaaS، MVP، ADR و RBAC انجام شد. استقلال اشاره‌گر Live و رفتار UI هنگام تغییر scope دقیق‌تر شدند. بررسی UTF-8، پیوندهای محلی، جدول‌ها، diff و fsck و اسکن انتشار موفق بودند. Gate طراحی منتظر بازبینی PR توسط سپهر است. فرمان بررسی محلی `pnpm exec prettier --check docs/phase-02a-product-ux-forge.md docs/progress.md` است.

## ۲۰۲۶-۱۲-۲۵ | Phase 02.B.1 — پایهٔ سیستم طراحی

- Preflight روی شاخهٔ تمیز Phase 02.A انجام شد. SHA دقیق PR ۶ برابر `2b6e04ea03f8f4356373f108ed02cb5b3d732e86` و [CI موفق](https://github.com/Sepehr312/SEPHERIX/actions/runs/51769179232) بود. پس از بررسی metadata و اسکن تاریخچه، merge با هویت noreply مجاز انجام شد. GitHub ادغام را ثبت کرد و `main` محلی و راه‌دور در `179a83b8d584fb66c371b86a41d1ed78aa91003e` تطبیق داشتند.
- Checkpoint میانی **PARTIAL**. شاخهٔ `phase/02-b-1` از همان main ایجاد شد. توکن‌های CSS، کنترل‌های React و پالت‌های مستقل در Console اضافه شدند. لوگوی تأییدشده در workspace پیدا نشد. نقطهٔ ادامه آزمون مرورگری، بررسی contrast، ثبت تصاویر و بازبینی مستقل است. پذیرش امنیتی Phase 01 همچنان PARTIAL است.

### اعتبارسنجی اولیه — PASS محلی

- Windows PowerShell، Node 26.14.0 و pnpm 10.32.1. `install --frozen-lockfile`، `typecheck`، `build` و `test` موفق بودند (۰، دو آزمون واحد). `lint` ابتدا به علت CRLF در ده فایل قبلی رد شد (۱). پایان‌خط نسخهٔ کاری آن‌ها با blobهای LF یکسان شد، hash هر ده فایل با HEAD تطبیق داشت و lint بعدی موفق بود (۰). build هشدار قبلی DEP0205 را گزارش کرد.
- اجرای Edge با Playwright در عرض‌های ۳۲۰، ۳۶۰، ۳۹۰، ۷۶۸ و ۱۴۴۰ و ۵۰ ترکیب عرض، پالت و حالت. ابزار axe در تلاش اول نیاز به browser context صریح داشت و پس از اصلاح، تخطی خودکار گزارش نکرد. حالت خودکار با تغییر day/night سیستم، radio با کلیدهای جهت، عملکرد نمونه با Space و Enter، وضعیت زنده، کنترل غیرفعال، RTL، بارگذاری فونت و نبود اسکرول افقی آزموده شدند. ده تصویر در `docs/evidence/phase-02-b-1` ثبت شدند.
- مسیر و فرمان‌های اجرای محلی در [سند سیستم طراحی](design-system.md) ثبت شده‌اند. تغییرات به Console، وابستگی‌های pin‌شده و lockfile، اسناد و شواهد بصری محدود هستند.

### DOUBLE CHECK — PASS برای دامنهٔ بررسی محلی

- در اجرای مستقل دوم، `lint`، `typecheck`، `build`، `test` و همان ۵۰ حالت مرورگری با خروجی ۰ پایان یافتند. محاسبهٔ ترکیب رنگ روی کران‌های گرادینت حداقل ۶٫۰۶:۱ برای متن و ۳٫۱۸:۱ برای کنترل و فوکوس داد. بازچینی در ۳۲۰ و بزرگ‌کردن متن تا ۲۰۰٪ در ۳۶۰ بدون overflow، پنج رنگ مستقل و تغییر هم‌زمان نمونه‌های روز و شب تأیید شد. اجرای مرورگر خطای شبکه یا JavaScript گزارش نکرد و منابع از loopback دریافت شدند. تصاویر روز و شب با قواعد فاز بازبینی شدند.
- diff و Git fsck بررسی شدند. Backend، RBAC، Storefront و workflow در diff فاز حضور ندارند. build انتشار فاقد آزمایشگاه و فونت‌های آن است. اعتبارسنجی مرورگر از Edge و اندازه‌های شبیه‌سازی‌شده استفاده کرد. آزمون سخت‌افزار iOS، WebView واقعی و خوانش با صفحه‌خوان انجام نشد. پذیرش امنیتی Phase 01 همچنان PARTIAL است.
- نقطهٔ تحویل، ثبت فایل‌ها در شاخهٔ `phase/02-b-1` و تأیید SHA راه‌دور و CI در PR همین شاخه است. توکن‌های عددی و فایل‌های رسمی لوگو در انتظار بازبینی مالک‌اند.

## ۲۰۲۶-۱۲-۲۵ | Phase 02.B.2 — کتابخانهٔ کامپوننت‌ها

- سپهر ادغام PR شمارهٔ ۷ را برای `e2deef36a2db1e0e09d5ef543230940d38239e00` تأیید کرد. SHA محلی، ref راه‌دور و GitHub تطبیق داشتند و [CI همان SHA](https://github.com/Sepehr312/SEPHERIX/actions/runs/51789348129) موفق بود. پس از بررسی diff، تاریخچه، الگوهای credential، fsck و metadata، ادغام با author و committer مجاز انجام شد. GitHub ادغام را روی `6fcfc4d883fa24b02c44925e9ef0cc46a871a7a3` تأیید کرد و `phase/02-b-2` از همان main ساخته شد.
- کتابخانهٔ Console در `apps/console/src/ui/` شامل توکن‌ها، استایل و ۲۱ کامپوننت است. آزمایشگاه `/design-system` ترکیب‌های پنج پالت، روز/شب/خودکار، نمونه‌های حالت و ناوبری پنج‌بخشی را به‌صورت محلی نمایش می‌دهد. Playwright و axe وابستگی‌های توسعهٔ pin شده‌اند. روش اجرا و قرارداد مؤلفه‌ها در [سند سیستم طراحی](design-system.md) آمده‌اند.
- شواهد تصویری در [جلد شواهد 02.B.2](evidence/phase-02-b-2/) ثبت شدند. دامنهٔ diff به Console، فرمان تست workspace، lockfile، اسناد و تصاویر محدود است. وضعیت امنیتی Phase 01 همچنان PARTIAL است.

### اعتبارسنجی اولیه — PASS محلی

- در Windows PowerShell، Node 26.14.0 و pnpm 10.32.1، `lint`، `typecheck`، `build` و `test` با خروجی صفر اجرا شدند. تست شامل دو آزمون واحد API و سه آزمون رندر Console بود. Node هشدار DEP0205 مربوط به Vite را گزارش کرد. جست‌وجوی خروجی Production اثری از مسیر، اجزا یا فونت آزمایشگاه پیدا نکرد.
- `pnpm --filter @sepherix/console test:ui` روی Edge با خروجی صفر اجرا شد. ۵۰ ترکیب عرض، پالت و حالت، ۱۰ اسکن axe، حالت خودکار، لمس، صفحه‌کلید RTL، تمرکز و بازگشت آن، پیشروی، تلاش مجدد و safe area شبیه‌سازی‌شده بررسی شدند. آزمون اولیهٔ TypeScript دسترسی احتمالی به زبانهٔ ناموجود را پیدا کرد. فراخوانی فوکوس و فعال‌سازی اصلاح شد.
- واکشی مستقیم registry برای فرادادهٔ Playwright timeout شد. نصب از آینهٔ Yarn موفق بود و پس از محدود کردن diff lockfile به بسته‌های آزمون، `install --frozen-lockfile --offline` با خروجی صفر انجام شد.

### DOUBLE CHECK — PARTIAL

- بازبینی مستقل کد، دامنه و تصاویر، رنگ پیش‌فرض سبز نوار پیشرفت و پوشاندن برخی مؤلفه‌ها در تصاویر تمام‌صفحه را پیدا کرد. نوار با توکن‌های پالت استایل گرفت و ثبت تمام‌صفحه ناوبری را در انتهای چیدمان قرار داد. رفتار شناور در اجرای مرورگر و تصاویر پنجره بررسی شد.
- `lint`، `typecheck`، `build`، `test`، بررسی دارایی‌های Production و `test:ui` مجدداً اجرا شدند. دور دوم شامل سنجش نسبت کنتراست روی طیف سطح و کنترل، بازچینی متن در ۲۰۰٪ و بررسی سطح جایگزین با حذف قاعدهٔ `backdrop-filter` بود.
- آزمون مرورگری روی Edge با اندازه و لمس شبیه‌سازی‌شده انجام شد. آزمون صفحه‌خوان، دستگاه فیزیکی و Safari/iOS در این اجرا پوشش داده نشد. پذیرش دسترس‌پذیری کامل PARTIAL است. نقطهٔ تحویل، ثبت شاخه و PR، بررسی CI روی SHA نهایی و سپس بازبینی مالک است.

## ۲۰۲۶-۱۲-۲۵ | Phase 02.B.3 — ورود، خانه و پروژه‌های Console

- head درخواست ادغام شمارهٔ ۸ با `15c4db3c6ac7532333a421f22ef499adf3d6b728` و [CI موفق همان SHA](https://github.com/Sepehr312/SEPHERIX/actions/runs/51805637129) تطبیق داشت. پس از اسکن انتشار و بررسی هویت noreply، GitHub ادغام `771e7d61f768f61489db5bfe54e43d7f391bc087` را تأیید کرد. شاخهٔ `phase/02-b-3` از همان ادغام ساخته شد. [CI شاخهٔ اصلی](https://github.com/Sepehr312/SEPHERIX/actions/runs/51807837103)
- Console React شامل ورود، خانه، پروژه‌ها، ایجاد پروژهٔ اول، معرفی قالب و خروج نشست است. migration 0008 فهرست مجاز را محدود می‌کند و رخداد ساخت Tenant را همراه با شناسهٔ درخواست در همان تراکنش ثبت می‌کند. مسیر API، DTO کارکنان را به سه فیلد قبلی محدود می‌کند. فایل‌های UI، API، migration، آزمون‌ها، Vite و CI در دامنهٔ این فازند. [روش اجرا و تصاویر](phase-02b3-console.md)

### اعتبارسنجی اولیه

- PostgreSQL 17.7، Node 26.14.0 و pnpm 10.32.1. migrationها در پایگاه تازه اعمال شدند. اولین اجرای آزمون فهرست نشان داد تابع Staff پروژهٔ تکی به scope کامل پروژه وابسته است. پس از تطبیق صریح تخصیص و عضویت در SQL، مجموعهٔ auth با ۹ گذر و صفر skip موفق شد.
- یک دور `typecheck`، `build`، `test` (۵ واحد)، `test:integration` (۱) و `test:tenancy` (۹) با خروجی صفر اجرا شد. lint در اولین اجرا ۱۰ اختلاف پایان خط checkout ویندوز را گزارش کرد. پایان خط فایل‌های دست‌نخورده با blobهای HEAD تطبیق داده شد.
- `test:console` در Edge پنج عرض و دو تم را بررسی کرد. هشت اسکرین‌شات با دادهٔ مصنوعی ثبت شدند. آزمون مرورگری متصل به Fastify نوع ارسال فرم ورود را اصلاح کرد. پس از اصلاح فرم و راه‌اندازی ارائه‌دهندهٔ OIDC محلی، مجموعهٔ auth همراه آزمون مرورگر با ۱۰ گذر و صفر skip موفق شد.

### DOUBLE CHECK — PASS برای دامنهٔ محلی

- در بازبینی مستقل، diff هر مسیر، DTO و سیاست Owner و Staff، رد دسترسی دو Tenant، نقش پلتفرم، نشست/CSRF، پاک‌سازی داده بعد از رد دسترسی و خروج، ثبت اتمیک ساخت و بازیابی درخواست تکراری با معیار فاز تطبیق داده شدند. دور دوم بررسی تایپ ایراد تعریف fixture OIDC را پیدا کرد. تعریف metadata و نوع فراخوانی اصلاح شدند و بازآزمایی موفق شد.
- `lint`، `typecheck`، `build`، `test` (۵)، `drizzle-kit check`، `test:integration` (۱)، `test:tenancy` (۹) و `test:auth` همراه Edge (۱۰) با خروجی صفر و صفر skip اجرا شدند. Edge همچنین `test:console` در ۴۰ ترکیب صفحه، عرض و تم با ۸ بررسی axe و `test:ui` در ۵۰ ترکیب با ۱۰ بررسی axe را گذراند. چهار نمای ۳۹۰ پیکسلی در دو تم ثبت و تصاویر نمونه از نظر RTL، چیدمان و وضعیت‌ها بازبینی شدند.
- ورود زنده، چرخهٔ HTTPS واقعی، Telegram WebView و Buyer طبق D-003 در Phase 03 بررسی می‌شوند. شواهد بصری روی Edge با عرض شبیه‌سازی‌شده‌اند. خروج در UI همان نشست فعلی را باطل می‌کند. نام متنی برند جای لوگوی تأییدشده به کار رفت. نقطهٔ تحویل، ثبت SHA در شاخهٔ فاز، CI و PR برای بازبینی سپهر است.
- [اجرای نخست CI در PR شمارهٔ ۹](https://github.com/Sepehr312/SEPHERIX/actions/runs/51838909247) در شبیه‌سازی قطع پاسخ ساخت با route مرورگر در Chromium لینوکس به مهلت انتظار رسید. قطع اتصال به Fastify آزمون منتقل شد و پس از موفقیت تراکنش رخ می‌دهد. اجرای دوبارهٔ محلی روی PostgreSQL تازه و Edge با ۱۰ گذر و صفر skip موفق بود.
- [اجرای دوم CI](https://github.com/Sepehr312/SEPHERIX/actions/runs/51839315618) به مهلت انتظار همان مرحله رسید. سناریوی اصلاح‌شده در Chrome نصب‌شدهٔ ویندوز هم با ۱۰ گذر موفق بود. مرورگر CI به حالت headless مرورگر کامل Chromium تغییر کرد و شواهد خطا به مسیر و وضعیت HTTP و خطای JavaScript محدود شدند.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.B.3.2 — خانهٔ Carbon Blue

- شاخهٔ `phase/02-b-3` با PR باز شمارهٔ ۹ در `4ceb8d6` تطبیق داشت و CI همان پایه موفق بود. صفحهٔ خانه در `apps/console/src/home.tsx` و `home.css` پیاده شد. هدر خانه از دو لوگوی Nexus ارسالی و کارت‌ها از تصویر کیوسک ارسالی استفاده می‌کنند. کار به Console، آزمون‌های مرورگری و مستندات محدود شد. [مرجع و چهار خروجی ۳۹۰ پیکسلی](phase-02b3-console.md#phase-02b32--خانهٔ-carbon-blue)

### اعتبارسنجی اولیه

- `lint`، `typecheck`، `build` و `test` (۵ واحد)، `test:console` و `test:ui` با Edge اجرا شدند. مقایسهٔ اولیه فاصلهٔ اضافهٔ هدر و کارت و کمبود برجستگی گرادینت را نشان داد. ترتیب CSS، فاصله‌ها، ناوبری و گرادینت اصلاح شدند. بازآزمایی بعد از دریافت دارایی‌های اصلی با همان لوگوها و کیوسک انجام شد.

### DOUBLE CHECK — PASS محلی

- هر چهار خروجی در ۳۹۰×۷۸۰ با مرجع مقایسه شدند. بارگیری لوگوی روز/شب، وضعیت پروژه، شمارنده‌ها، ناوبری و چینش RTL بررسی شدند. قاب و نوار وضعیت در مرجع بخشی از دستگاه‌اند. پوشش Edge شامل پنج عرض در دو تم، بررسی axe و مسیر میانبر پیش‌نویس‌ها بود.
- `lint`، `typecheck`، `build`، `test` (۵ واحد)، `test:console` و `test:ui` دوباره اجرا شدند. آزمون نشست واقعی Fastify در دور اول پس از ورود دوباره دنبال عنوان حالت بدون پروژه می‌گشت. انتظار آن به عنوان پروژهٔ بازیابی‌شده اصلاح شد. اجرای مجدد با PostgreSQL 17.7 ایزوله و Edge، `test:integration` (۱)، `test:tenancy` (۹) و `test:auth` (۱۰) را با خروجی صفر و بدون skip گذراند.
- پیش‌نمایش محلی در Edge با دادهٔ مصنوعی و Vite روی loopback باز شد. بازبینی دستگاه فیزیکی و Telegram WebView در این نوبت انجام نشد. مرحلهٔ بعد بررسی CI همین کامیت و تأیید مالک در PR شمارهٔ ۹ است.

### اصلاح دکمهٔ تم با درخواست مالک

- انتخاب کشویی خانه با دکمهٔ تغییر مستقیم روز/شب جایگزین شد. تم آغازین تلگرام از میزبان یا رنگ تمِ دادهٔ ورود خوانده می‌شود و در صورت نبود داده از ترجیح مرورگر پیروی می‌کند. آزمون مرورگری آغاز با تم شب تلگرام روی مرورگر روز و جابه‌جایی میان هر دو حالت را بررسی می‌کند. آزمون واقعی WebView در دامنهٔ این اجرا قرار نگرفت.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.B.3 — یکپارچه‌سازی نمای موبایل Carbon Blue

- شاخهٔ تمیز `phase/02-b-3`، PR باز شمارهٔ ۹ و CI موفق پایه در `ca80856` تأیید شدند. پوسته، دکمه‌های توکن‌دار، ورود، قالب‌ها، فرم ساخت و پنل پایین، پروژه‌ها و حساب در Console React یکپارچه شدند. تغییرات در Console، آزمون‌های مرورگر، مستندات و تصاویر است. [مسیرها، اجرا و شواهد تصویری](phase-02b3-console.md#یکپارچهسازی-نماهای-carbon-blue)
- انتخاب قالب فقط حساب دارای مجوز ساخت پروژهٔ اول را وارد فرم پیش‌نویس می‌کند. خلاصهٔ ادامهٔ پروژه از فهرست مجاز می‌آید. حساب شناسهٔ نشست را نشان می‌دهد. گزینهٔ ساخت چند پروژه و ویرایش پروژه در API این فاز وجود ندارند.

### اعتبارسنجی اولیه — PASS محلی

- `lint`، `typecheck`، `build`، `test` (۵ گذر)، `test:console` و `test:ui` در Edge خروجی صفر داشتند. PostgreSQL ایزوله با نقش‌های جدا و migrationهای اعمال‌شده، `test:integration` (۱)، `test:tenancy` (۹) و `test:auth` با Edge (۱۰) را بدون skip گذراند.
- بازبینی تصاویر نخست فاصله و عنوان پنل ساخت و تیرگی سطح ورودی شب را برای اصلاح مشخص کرد.

### DOUBLE CHECK — PASS برای دامنهٔ محلی

- بازبینی مستقل مسیرها، منطق نشست و ساخت، تطبیق diff با طرح‌ها و بررسی بصری تصاویر انجام شد. پس از اصلاح وابستگی لوگو، خطای ESLint و تنظیمات پنل، تکرار روی کد ثابت با خروجی صفر پایان یافت. آزمون Console شامل ۷۰ ترکیب صفحه، ۱۰ ترکیب پنل، ۱۶ اسکن axe، لمس، شبیه‌سازی Safe Area و نبود اسکرول افقی در پنج عرض بود. آزمایشگاه نیز ۵۰ ترکیب و ۱۰ اسکن axe را گذراند.
- `lint`، `typecheck`، `build`، `test` (۵)، `test:integration` (۱)، `test:tenancy` (۹) و `test:auth` همراه Edge (۱۰) با خروجی صفر و بدون skip تکرار شدند. قطع عمدی پاسخ HTTP در سناریوی بازیابی پیش‌نویس آزموده شد. پیش‌نمایش فعال loopback ورود آزمایشی، ثبت واقعی از پنل، فهرست، حساب و خروج را گذراند.
- ۱۶ تصویر برای موبایل ۳۹۰ پیکسلی ثبت شدند. حداقل نسبت کنتراست متن دکمهٔ اصلی در دو کران گرادینت ۶٫۸۷:۱ روز و ۶٫۳۷:۱ شب است. دستگاه فیزیکی، Safari، صفحه‌خوان و WebView یا ورود واقعی Telegram در این محیط آزموده نشدند. پذیرش امنیتی Phase 01 همچنان PARTIAL است.
- نقطهٔ تحویل، ثبت روی شاخهٔ اختصاصی PR شمارهٔ ۹، تطبیق SHA و بررسی CI همان کامیت است. بازبینی مالک از Console محلی روی پورت ۵۱۷۳ قابل انجام است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.B.3 — تطابق بصری Console

- بازبینی مالک روی PR شمارهٔ ۹ در پایهٔ `06e0ad4` تطابق بیشتری خواست. گرادینت و شیشه، هدر و ناوبری، مقیاس فرم و پنل، حاشیهٔ روشن، موقعیت هنر فروشگاه و چیدمان نماها در Console اصلاح شدند. [گزارش، اختلاف‌های باقی‌مانده و شواهد](phase-02b3-high-fidelity.md)
- اعتبارسنجی اولیه روی Edge و برش جداگانهٔ ۱۶ نما انجام شد. هم‌پوشانی‌ها راهنمای تنظیم عمق، فاصله‌ها و پنل بودند. `lint`، `typecheck`، `build`، `test` و `test:console` گذشتند.

### DOUBLE CHECK — PARTIAL برای پذیرش بصری

- دور دوم ثبت مستقل در Chrome با Edge و مرجع تطبیق داده شد. ۱۶ مجموعهٔ سه‌تصویری محلی در عرض ۳۹۰ ثبت شد. مستطیل اجزای منتخب بین دو مرورگر برابر بود و هش ۱۳ از ۱۶ تصویر منطبق شد. آزمون پنج عرض برابری هندسهٔ روز و شب را در Console تأیید کرد.
- `lint`، `typecheck`، `build`، `test` (۵)، `test:console`، `test:ui`، `test:integration` (۱)، `test:tenancy` (۹) و `test:auth` همراه Edge (۱۰) دوباره با خروجی صفر پاس شدند. محدودیت مستند شامل مرجع مستقل پنل شب، لبهٔ روشن ورودی روز، دادهٔ حساب و مجوز ساخت است.
- نقطهٔ تحویل، کامیت و Push به همان PR، تطبیق SHA، CI و سپس بازبینی سپهر از پیش‌نمایش فعال روی پورت ۵۱۷۳ است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.B.3 — اصلاحات نهایی طرح مصوب Console

- سپهر نسخهٔ اولیهٔ Carbon Blue را تأیید کرد. رفتار و مرجع صفحات آینده در `docs/design-system.md` و `docs/phase-02b3-console.md` ثبت شد. پیاده‌سازی در `console.tsx`، `home.css` و `landing.css`، اصلاح عنوان حالت خالی در `ui/components.tsx` و پوشش رفتار در `test/console.browser.mjs` است.
- «ساخت»، «انتخاب قالب» و میانبرهای ساخت پنل مشترک را روی نمای جاری باز می‌کنند. تلگرام پیش‌فرض این فرم است. مسیر مستقیم قدیمی پنل را روی خانه باز می‌کند. قرارداد ساخت، نقش‌ها و جریان retry همان مسیر API را دارند.

### اعتبارسنجی اولیه

- `test:console` روی Edge پیش از تغییرات و پس از اصلاح با خروجی صفر گذشت. آزمون پس از تغییر ۷۰ ترکیب نما، ۱۰ ترکیب پنل، ۱۶ اسکن axe و ۱۵ نمونهٔ کنتراست در عرض‌های ۳۲۰ تا ۱۴۴۰ را پوشش داد. کمترین نسبت ثبت‌شدهٔ ورودی‌های روز ۴٫۹۴:۱ بود. اسکن حالت خالی پروژه‌ها پرش عنوان را پیدا کرد و عنوان سطح دوم برای آن اعمال شد.
- PostgreSQL 17.7 ایزوله با migration و نقش‌های مجزا، `test:integration` (۱)، `test:tenancy` (۹) و `test:auth` (۱۰، شامل مرورگر Edge با Fastify و OIDC محلی) را بدون skip و با خروجی صفر گذراند. قطع پاسخ bootstrap در سناریوی retry عمدی بود.

### DOUBLE CHECK — PARTIAL

- در دور دوم، diff با درخواست، تصمیم‌نامه و محدودهٔ فایل‌ها تطبیق داده شد. مسیر قدیمی، باز شدن پنل بدون تغییر URL از ناوبری کاربر، بازگشت فوکوس، رد فرم خالی، درخواست مجدد همسان و وضعیت حساب فاقد مجوز در `test:console` روی Chrome گذشتند. کنتراست ۴٫۹۴:۱ تکرار شد. `test:ui` روی Chrome، ۵۰ ترکیب و ۱۰ اسکن axe را گذراند.
- پس از رفع اعلان تکراری `Uint8Array` در تست، `lint`، `typecheck`، `build` و `test` (۵ آزمون واحد) با خروجی صفر اجرا شدند. پیش‌نمایش پنجره‌ای Edge با دادهٔ مصنوعی باز شد و هر دو کنترل ساخت، بستن با Escape و تغییر تم آزموده شدند. Console روی `http://127.0.0.1:5173/console` و readiness API پاسخ ۲۰۰ دادند. دستگاه فیزیکی و Telegram WebView در دسترس این اجرا نبودند.
- بررسی انتشار شامل metadata تاریخچه، مسیرهای env و الگوهای شناخته‌شدهٔ کلید و توکن در تاریخچه و diff بود. یافتهٔ تازه‌ای در اسکن انتشار ثبت نشد. `pnpm audit --prod` برای Fastify موجود ۴ هشدار متوسط و ۵ هشدار شدید گزارش کرد. اسکن وابستگی خروجی ۱ داشت. lockfile و Backend در این اصلاحات تغییری ندارند.
- تحویل روی شاخهٔ `phase/02-b-3` و PR شمارهٔ ۹ است. تطبیق SHA و وضعیت CI پس از Push بررسی می‌شوند. مرحلهٔ بعد تصمیم سپهر دربارهٔ Merge است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.B.3 — اصلاح یافته‌های ممیزی وابستگی تولید

- مبنای بررسی `77ff6d6` در PR شمارهٔ ۹ بود. در `pnpm audit --prod`، هر ۹ گزارش اولیه به وابستگی مستقیم `apps/api → fastify@5.7.4` مربوط بود. ممیزی پس از نصب کاندیدای `5.12.5` یک مورد کم‌شدت دیگر در همان وابستگی گزارش کرد. جدول نسخهٔ اصلاح‌شده را طبق اطلاعیه‌های رسمی Fastify نشان می‌دهد.

| اطلاعیهٔ رسمی                                                                                     | CVE             | شدت            | نخستین نسخهٔ اصلاح‌شده |
| ------------------------------------------------------------------------------------------------- | --------------- | -------------- | ---------------------- |
| [GHSA-573f-x89g-hqp9](https://github.com/fastify/fastify/security/advisories/GHSA-573f-x89g-hqp9) | CVE-2026-3419   | متوسط          | 5.8.1                  |
| [GHSA-444r-cwp2-x5xf](https://github.com/fastify/fastify/security/advisories/GHSA-444r-cwp2-x5xf) | CVE-2026-3635   | متوسط          | 5.8.3                  |
| [GHSA-247c-9743-5963](https://github.com/fastify/fastify/security/advisories/GHSA-247c-9743-5963) | CVE-2026-33806  | شدید           | 5.8.5                  |
| [GHSA-w2qp-rph6-63g4](https://github.com/fastify/fastify/security/advisories/GHSA-w2qp-rph6-63g4) | CVE-2026-18504  | متوسط          | 5.12.1                 |
| [GHSA-667r-xxjv-c9mm](https://github.com/fastify/fastify/security/advisories/GHSA-667r-xxjv-c9mm) | CVE-2026-84504  | شدید           | 5.12.2                 |
| [GHSA-p68q-wchp-6fh7](https://github.com/fastify/fastify/security/advisories/GHSA-p68q-wchp-6fh7) | CVE-2026-76169  | شدید           | 5.12.2                 |
| [GHSA-hwr6-493r-vm6h](https://github.com/fastify/fastify/security/advisories/GHSA-hwr6-493r-vm6h) | CVE-2026-84469  | شدید           | 5.12.2                 |
| [GHSA-9q9j-q6p8-xq58](https://github.com/fastify/fastify/security/advisories/GHSA-9q9j-q6p8-xq58) | CVE-2026-84428  | شدید           | 5.12.2                 |
| [GHSA-4mh8-r7rc-xpvc](https://github.com/fastify/fastify/security/advisories/GHSA-4mh8-r7rc-xpvc) | CVE-2026-92081  | متوسط          | 5.12.5                 |
| [GHSA-389g-gv7q-r4x8](https://github.com/fastify/fastify/security/advisories/GHSA-389g-gv7q-r4x8) | CVE-2026-107832 | کم، در کاندیدا | 5.12.6                 |

- نسخهٔ نهایی `5.12.6` از همان شاخهٔ اصلی ۵ با `pnpm --filter @sepherix/api add fastify@5.12.6 --save-exact` ثبت شد. تغییرات به `apps/api/package.json`، lockfile و این گزارش محدود شد. Fastify از نسخهٔ از قبل موجود `fast-json-stringify@7.4.2` استفاده می‌کند و ورودی بی‌استفادهٔ ۶ حذف شد. نسخه‌های افزونه‌های Cookie و Rate Limit ثابت ماندند. [انتشار رسمی Fastify 5.12.6](https://github.com/fastify/fastify/releases/tag/v5.12.6)

### اعتبارسنجی اولیه

- کاندیدای `5.12.5` به دلیل یافتهٔ کم‌شدت رد شد. آزمون مرورگری احراز هویت آن کاندیدا هم در بارگذاری اولیهٔ Vite به timeout رسید. برای نسخهٔ نهایی آزمون‌ها به‌ترتیب اجرا شدند و پس از اجرای تست مستقل Console، سناریوی مرورگری احراز هویت با همان timeout گذشت.
- با Node 26 و pnpm 10.32.1، نصب `--frozen-lockfile`، `audit --prod`، `lint`، `typecheck`، `build` و `test` (۵ مورد) خروجی صفر داشتند. `test:console` در Edge، ۷۰ ترکیب نما، ۱۰ ترکیب پنل و ۱۶ اسکن axe را گذراند. نام فایل‌های محتوایی JS و CSS خروجی Console با ساخت فاز قبل برابر بود.
- در PostgreSQL 17.7 ایزوله با migration و نقش‌های جدا، `test:integration` (۱)، `test:tenancy` (۹) و `test:auth` (۱۰، شامل Edge و OIDC مصنوعی) با خروجی صفر و بدون skip گذشتند. قطع پاسخ bootstrap در آزمون retry عمدی بود.

### DOUBLE CHECK — PASS در محدودهٔ ممیزی تولید

- نسخهٔ نصب‌شده، تغییرات lockfile و فهرست فایل‌ها با اطلاعیه‌ها و محدودهٔ کار دوباره تطبیق داده شد. اسکن JSON هیچ advisory یا مورد muted نشان نداد. اسکن الگوهای شناخته‌شدهٔ توکن و کلید، مسیرهای env و metadata تاریخچه و تغییرات مانع انتشار تازه‌ای نشان نداد.
- در یک PostgreSQL تازه، readiness (۱)، جداسازی Tenant (۹) و احراز هویت (۱۰، این بار با Chrome) بدون skip دوباره گذشتند. `lint`، `typecheck`، `build`، `test` (۵) و `audit --prod` نیز مجدداً خروجی صفر داشتند.
- هشدار اجرایی `FSTDEP023` برای گزینهٔ `disableRequestLogging` ثبت شد. این گزینه در Fastify 5 هنوز کار می‌کند و جایگزینی آن در محدودهٔ ممیزی تولید نبود. پذیرش با Telegram واقعی مطابق D-003 در Phase 03 است.
- برای تکرار محلی، `pnpm install --frozen-lockfile` و فرمان‌های بالا را اجرا کنید. آزمون‌های پایگاه داده با نقش‌ها و migration مطابق `.github/workflows/ci.yml` و یک پایگاه `sepherix_test_*` اجرا می‌شوند. در PowerShell می‌توان از `npm.cmd exec --yes --package=pnpm@10.32.1 -- pnpm` و برای آزمون مرورگری احراز هویت از `SEPHERIX_BROWSER_AUTH=1` همراه مرورگر نصب‌شده استفاده کرد.
- نقطهٔ تحویل، انتشار روی همان PR شمارهٔ ۹ و بررسی CI روی SHA منتشرشده است. Merge و آغاز فاز بعدی در انتظار تصمیم سپهر است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.C.1 — طراحی Registry

این checkpoint مراحل بازبینی طرح اولیه را ثبت می‌کند. معیار استقلال سه ماژول در یک پروژه با M-004 و checkpoint بعدی جایگزین شد.

- PR شمارهٔ ۹ پس از تطبیق SHA تأییدشدهٔ `2e8fe42846a509b3db71d303966ebe3352a87468` با GitHub، موفقیت `verify`، اسکن تاریخچه و بررسی metadata، با Merge Commit `44c64df452db30b4f7ba8dbbb0f0630881ece9c2` ادغام شد. درخت Merge با SHA تأییدشده برابر و ref ریموت main با Commit محلی یکسان بود. GitHub وضعیت merged را تأیید کرد.
- شاخهٔ `phase/02-c-1` از همان Merge ساخته شد. [ADR پیشنهادی Registry](adr/phase-02c1-registry.md) قرارداد قالب، سه ماژول، تم و تنظیمات، resolve، مرز Forge/Console/Runtime و معیار آزمون‌ها را ثبت می‌کند. موارد باز، پیش از پیاده‌سازی نیازمند تأیید سپهرند.
- اعتبارسنجی اولیهٔ سند با `git diff --check` و Prettier خروجی صفر داشت. فهرست تغییرات در دور اول فقط ADR بود. برای بازبینی محلی، ADR و این checkpoint را با Prettier و `git diff --check` بررسی کنید.

### DOUBLE CHECK — PASS مستنداتی

- بازخوانی مستقل با معماری، تصمیم‌نامه و Phase 02.A، استقلال هر سه ماژول، مسیر رایگان Draft و Preview، تفکیک Billing و Buyer Payments، احراز scope در Forge و کنترل عملیاتی entitlement را پوشش داد.
- پس از بازبینی، fixture نسخه‌دار، رفتار اعتبارسنجی نسخهٔ بازنشسته و شناسهٔ پیگیری خطا و لایهٔ تکمیلی RLS/FK صریح شدند. کنترل مجدد شامل Prettier، diff، UTF-8، پیوندهای محلی، JSON نمونه و یکسان بودن محدودهٔ تغییر با دو فایل مستندات است.
- اسکن انتشار شامل مسیرهای env، الگوهای شناخته‌شدهٔ کلید و توکن و metadata تاریخچه است. در تاریخچهٔ قبلی، استثنای ثبت‌شده و یک نشانی placeholder با دامنهٔ رزروشده شناسایی شدند. هویت Commitهای جدید با GitHub noreply کنترل می‌شود.
- آزمون‌های عملیاتی Registry و Telegram در محدودهٔ همین مرحلهٔ طراحی اجرا نمی‌شوند. پذیرش امنیتی Phase 01 همچنان PARTIAL است. گام بعد، بررسی CI روی SHA شاخه و تصمیم سپهر دربارهٔ طرح پیش از پیاده‌سازی است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.C.1 — اصلاح طرح با M-004 در PR شمارهٔ ۱۰

- M-004 سه نوع انحصاری پروژه را تصویب کرد. M-002 و بندهای مربوط به مدل ترکیبی در M-001 و M-003 جایگزین شدند. تاریخچه در تصمیم‌نامه حفظ شد.
- تغییرات Git شامل `AGENTS.md`، تصمیم‌نامه، معماری، ADR Registry، Phase 02.A، راهنمای Phase 02.B.3، سیستم طراحی، شرح Phase 00 و این checkpoint است. مدل مشترک Commerce و مرزهای Forge، Registry و Runtime در طرح حفظ شدند.
- انتخاب صریح و نسخه‌دار مالک برای Draft قدیمی بدون نوع، ثبت اتمیک و حفظ سابقه پیشنهاد شدند. سیاست ممانعت از تغییر نوع پس از انتخاب نیز پیشنهاد است و تأیید مالک را می‌خواهد. تغییر داده، مهاجرت، پیاده‌سازی و UI در این مرحله انجام نشدند.

### اعتبارسنجی اولیه

- `git diff --check` و کنترل PowerShell برای محدودهٔ Markdown، UTF-8 سخت‌گیرانه، مقصد پیوندهای محلی، parse نمونهٔ JSON و ذکر هر چهار ترکیب ممنوع خروجی صفر داشتند.
- Prettier با تنظیم پیش‌فرض در Windows به‌دلیل CRLF فایل‌های موجود خروجی ۱ داشت. `prettier --check --end-of-line auto .` خروجی صفر داشت. خط‌پایان‌های ذخیره‌شده در Git برای workflow و فایل‌های موجود LF هستند.

### DOUBLE CHECK — PASS مستنداتی

- دامنهٔ مجاز، سه قالب/نوع و ماژول متناظر، الزام Backend در Draft/Preview/Live و دامنهٔ Commerce، رد ترکیب‌های دوتایی و سه‌تایی، رد مجموعهٔ خالی و آزمون اتمیک بودن با معماری و Phase 02.A دوباره تطبیق داده شدند. کاربردهای ماندهٔ مدل ترکیبی در سوابق تصمیم یا شرح پیاده‌سازی تاریخی برچسب دارند. در بازبینی، `projectType` و پیش‌شرط rollback هم‌نوع در Phase 02.A و کنترل manifest هنگام ورود به Registry صریح شدند.
- کنترل UTF-8، لینک محلی، JSON، الگوی credential در سطرهای افزوده، `git diff --check` و Prettier با `--end-of-line auto` دوباره اجرا شدند. آزمون‌های انحصار نوع، سازگاری Draft قدیمی و UI معیار فاز پیاده‌سازی‌اند و اینجا اجرا نشدند.
- روش بازبینی محلی: `git diff --check main...HEAD` و `npx --yes pnpm@10.32.1 exec prettier --check --end-of-line auto .`. وضعیت CI به SHA منتشرشده در PR شمارهٔ ۱۰ وابسته است. گام بعد تأیید سپهر پیش از Merge یا پیاده‌سازی است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.C.2 — هستهٔ Registry

- در PR شمارهٔ ۱۰، شناسهٔ `services` در ADR یکدست شد. اسکن الگوهای اسرار، مسیرهای env و فرادادهٔ تاریخچه موفق بود. [CI](https://github.com/Sepehr312/SEPHERIX/actions/runs/51954987907) روی SHA `b22c4acaffd4e7280d2f5e09ed3904f194940aa5` موفق شد. GitHub ادغام `70b93d05734e8b846589c439febec0dbfb5e6f5e` را تأیید کرد. درخت Merge با SHA بررسی‌شده برابر بود. شاخهٔ `phase/02-c-2` از Merge ساخته شد.
- API کاتالوگ همراه برنامه با سه انتشار قالب و ماژول‌های متناظر، هستهٔ پین‌شدهٔ Commerce، قرارداد renderer و تم مستقل فروشگاه دارد. هر انتشار schema و defaults نسخه‌دار دارد. resolve فقط ارجاع دقیق و یک ماژول هم‌نوع را می‌پذیرد و از ارجاع‌های موجود در کاتالوگ نوع پروژه را استخراج می‌کند. کاتالوگ در حافظه مسیر بازنویسی ندارد و داده‌ها را هنگام ورود و خروج کپی می‌کند.
- تصمیم‌های پیاده‌سازی در این دامنه شامل JSON Schema با Ajv، بازه‌های SemVer، تم پیش‌فرض روز و شب با حالت auto و آستانهٔ کنتراست ۴٫۵ به ۱، و جایگزینی تنظیمات در سطح کلید هر بخش هستند. در override پالت، چهار رنگ همان پالت با هم ارسال می‌شوند. لوگو فقط از نظر قالب شناسه بررسی می‌شود. بررسی مالکیت asset و fallback اجرایی auto وابسته به سرویس asset و renderer هستند.
- فایل‌ها شامل `apps/api/src/registry/catalog.ts`، `apps/api/src/registry/registry.ts`، `apps/api/test/registry.test.ts`، `apps/api/package.json` و `pnpm-lock.yaml` هستند. دامنهٔ این مرحله کتابخانهٔ سمت سرور است. Forge، endpoint، UI، دادهٔ Draft و اجرای واقعی تلگرام در فازهای بعد قرار دارند.
- checkpoint اولیه: اجرای مستقیم `node --test --experimental-strip-types apps/api/test/registry.test.ts` با ۱۰ آزمون موفق و `pnpm --filter @sepherix/api typecheck` با خروجی صفر. گام جاری اجرای اعتبارسنجی مخزن و بازبینی دوم است.

### اعتبارسنجی اولیه

- `pnpm typecheck`، `pnpm build`، `pnpm test` و `pnpm audit --prod` خروجی صفر داشتند. در تست مخزن ۱۲ آزمون API و ۳ آزمون Console موفق شدند. ممیزی وابستگی‌های production آسیب‌پذیری شناخته‌شده گزارش نکرد.
- `pnpm lint` روی Windows با خروجی ۱ در مرحلهٔ Prettier به اختلاف خط‌پایان checkout برخورد کرد. ESLint اجرا شد. بررسی خط‌پایان فایل‌های Git و اجرای فرمان کامل در CI لینوکس بخشی از کنترل انتشار است.

### DOUBLE CHECK — PASS محلی

- M-004، ADR، دامنهٔ تغییر و تست‌ها دوباره تطبیق داده شدند. برای هر قالب، هر هشت زیرمجموعهٔ سه نوع بررسی شد. تست‌ها رد نوع ذخیره‌شدهٔ دیگر، نسخهٔ تکراری یا ناشناخته، ناسازگاری دوطرفه، schema/پیش‌فرض خراب، تنظیمات ناشناخته و ورودی اجرایی، کنتراست پایین، کلید تکراری خدمات و جداسازی نسخهٔ بازنشسته و مسدود را هم پوشش دادند.
- در دور دوم، capability هر ماژول با نوع آن مقید شد، لیست انواع در زمان اجرا ثابت شد و cache کامپایل schema به نمونهٔ کاتالوگ محدود شد. بررسی ورودی نشان داد که schema از manifest همراه برنامه می‌آید و تنظیمات ارسالی نمی‌توانند schema یا نوع پروژه را تعیین کنند. آزمون رد کلید `__proto__` موفق بود.
- اجرای مجدد `pnpm exec eslint apps`، `pnpm exec prettier --check --end-of-line auto .`، `pnpm typecheck`، `pnpm build`، `pnpm test`، آزمون مستقیم Registry و `pnpm audit --prod` همگی خروجی صفر داشتند. API ۱۲، Console سه و مجموعهٔ مستقیم Registry ده آزمون موفق داشتند. import کاتالوگ از خروجی build هر هفت انتشار را بارگذاری کرد.
- برای بازبینی محلی، از ریشهٔ مخزن `node --test --experimental-strip-types apps/api/test/registry.test.ts` را اجرا کنید. آزمون‌های scope مالک، Preview، Live و اتصال واقعی تلگرام به مصرف‌کنندگان آیندهٔ Registry مربوط‌اند. آزمون‌های یکپارچگی موجود در workflow روی SHA شاخه بررسی می‌شوند. گام بعد، بازبینی PR فاز توسط سپهر است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.C.3 — API کاتالوگ Console

- PR شمارهٔ ۱۱ پس از تطبیق SHA مصوب `8b31155bf7ee04331a8d0da138a4ee980deeb3bc`، موفقیت [CI](https://github.com/Sepehr312/SEPHERIX/actions/runs/51955884768) و اسکن مسیرهای env، الگوهای اسرار و فرادادهٔ Git ادغام شد. GitHub و ref ریموت Merge `19b36627b2e299d5f4a21a0e3d9c2718e556911e` را تأیید کردند. شاخهٔ `phase/02-c-3` از آن ساخته شد.
- `GET /api/console/registry/catalog` از guard نشست Console و `Cache-Control: no-store` استفاده می‌کند. طبق ADR، کاتالوگ سراسری برای نشست فعال Console پیش از bootstrap هم در دسترس است. نقش، شناسهٔ tenant و شناسهٔ پروژهٔ ارسالی در تصمیم دسترسی نقشی ندارند. دسترسی داده‌های خصوصی پروژه تابع RBAC فعلی است.
- DTO نسخهٔ قالب، نوع، کانال، نام فارسی و مجموعهٔ ترکیب‌های کامل و سازگارِ ماژول، تم، Commerce و renderer را می‌دهد. نسخهٔ schema هر جزء در ترکیب آمده است. DTO از allowlist صریح و schema پاسخ Fastify استفاده می‌کند. Registry نسخه‌های فعال را می‌دهد و resolver فعلی هر ترکیب را پیش از قرار گرفتن در پاسخ بررسی می‌کند. قالب بدون ترکیب معتبر از فهرست حذف می‌شود.
- فایل‌های تغییر شامل `apps/api/src/console-routes.ts`، `apps/api/src/registry/catalog.ts`، `apps/api/src/registry/console-catalog.ts`، `apps/api/test/console-catalog.test.ts` و `apps/api/test/console-auth.integration.ts` هستند. route فقط نشست را طبق رفتار فعلی تمدید می‌کند. Forge، ذخیرهٔ نوع، مهاجرت Draft و UI در دامنهٔ مرحله نیستند.

### اعتبارسنجی اولیه

- `pnpm typecheck`، `pnpm build` و `pnpm test` خروجی صفر داشتند. ۱۵ آزمون API شامل ۳ آزمون جدید کاتالوگ و ۳ آزمون Console موفق شدند. خطای اولیهٔ محدودسازی union در TypeScript اصلاح و typecheck تکرار شد.
- با PostgreSQL 17 در کانتینر موقت loopback، نقش‌ها و migrationها اعمال شدند و `pnpm --filter @sepherix/api test:auth` با ۹ آزمون موفق و خروجی صفر پایان یافت. آزمون، داده‌های دو پروژه را قبل و بعد از خواندن کاتالوگ یکسان یافت. OIDC با fixture مصنوعی اجرا شد.
- مرحلهٔ ESLint در `pnpm lint` موفق شد و Prettier به علت اختلاف CRLF در checkout ویندوز خروجی ۱ داد. `pnpm audit` خروجی ۱ و ۹ یافتهٔ وابستگی توسعه گزارش کرد. یک مورد Critical به [Vite dev server](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) مربوط است. وابستگی‌ها در محدودهٔ این مرحله تغییر نکردند. گام بعد بازبینی مستقل و تکرار آزمون‌هاست.

### DOUBLE CHECK — PARTIAL

- مسیر عادی `createRuntime` و guard نشست با ADR، D-004 و M-004 تطبیق داده شدند. تست دور دوم ثبت route در runtime، نبود route در حالت غیرفعال و رد HEAD را هم بررسی کرد. پاسخ دو Console مستقل یکسان بود. درخواست بدون نشست، نشست لغوشده، نشست منقضی، حساب غیرفعال و درخواست cross-site رد شدند.
- schema پاسخ و فیلدهای DTO با fixture هر سه نوع، نسخه‌های بازنشسته یا مسدودِ قالب و وابستگی، ناسازگاری نسخهٔ قالب، ماژول، تم، Commerce و renderer و رد افشای manifest و دادهٔ داخلی دوباره تطبیق داده شدند. همهٔ گزینه‌های برگشتی از resolver موجود عبور کردند. هیچ تغییر وابستگی، schema داده یا UI در diff وجود ندارد.
- `pnpm exec eslint apps`، `pnpm exec prettier --check --end-of-line auto .`، `pnpm typecheck`، `pnpm build` و `pnpm test` دوباره خروجی صفر داشتند. import از build سه نوع را برگرداند. `test:auth` روی کانتینر موقت دوم، ۹ آزمون موفق و خروجی صفر داشت. اسکن انتشار diff و فرادادهٔ Git پیش از Push انجام شد.
- `pnpm audit --prod` خروجی صفر و صفر یافته داشت. تکرار ممیزی کامل خروجی ۱ داشت و در Vite، esbuild و minimatch در مسیر ابزارهای توسعه هنوز ۱ Critical، ۱ High، ۶ Moderate و ۱ Low گزارش کرد. وضعیت بازبینی به دلیل همین یافته‌های پیشین PARTIAL است.
- برای اجرای محلی، `pnpm --filter @sepherix/api test` و با PostgreSQL آزمایشی مهاجرت‌یافته، `pnpm --filter @sepherix/api test:auth` را از ریشه اجرا کنید. تست مرورگر workflow در CI انجام می‌شود. گام بعد، بازبینی PR فاز توسط سپهر است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.C.3 — اصلاح ممیزی وابستگی‌ها در PR شمارهٔ ۱۲

ممیزی پایه روی `935757b` با pnpm 10.32.1 و خروجی ۱، ۹ یافته در وابستگی‌های توسعه داشت. جدول، کف اصلاح مربوط به خط نسخهٔ پروژه را نشان می‌دهد.

| وابستگی   | شدت در ممیزی | اطلاعیهٔ رسمی                                                            | کف اصلاح |
| --------- | ------------ | ------------------------------------------------------------------------ | -------- |
| Vite      | Critical     | [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) | 6.4.6    |
| Vite      | High         | [GHSA-587h-7wmj-h5pm](https://github.com/advisories/GHSA-587h-7wmj-h5pm) | 6.4.4    |
| Vite      | Moderate     | [GHSA-698v-4r3x-3vcv](https://github.com/advisories/GHSA-698v-4r3x-3vcv) | 6.4.4    |
| Vite      | Moderate     | [GHSA-r825-w8mm-5pxw](https://github.com/advisories/GHSA-r825-w8mm-5pxw) | 6.4.4    |
| Vite      | Moderate     | [GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22) | 6.4.4    |
| Vite      | Low          | [GHSA-9jrq-w75r-8gcw](https://github.com/advisories/GHSA-9jrq-w75r-8gcw) | 6.4.4    |
| esbuild   | Moderate     | [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) | 0.25.0   |
| minimatch | Moderate     | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | 11.0.1   |
| minimatch | Moderate     | [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | 11.0.8   |

- در manifestهای Console و Storefront، Vite از 6.4.3 به 6.4.6 رسید. هر دو افزونهٔ نصب‌شدهٔ React 4.7.0 و Tailwind 4.1.18 در peer range خود Vite 6 را می‌پذیرند.
- در manifest ریشه، typescript-eslint از 8.50.0 به 8.73.0 رسید. این نخستین نسخهٔ پایدار آن با محدودهٔ `^11.0.1` برای minimatch است و lockfile نسخهٔ 11.0.27 را ثبت می‌کند. شاخهٔ 3.1.5 در مسیر ESLint خارج از محدودهٔ این دو اطلاعیه است.
- در `pnpm-workspace.yaml`، override فقط یال `@esbuild-kit/core-utils@3.3.2>esbuild` از زنجیرهٔ drizzle-kit را از 0.18.20 به 0.25.12، نسخهٔ موجود در lockfile، منتقل می‌کند. نسخهٔ پایدار drizzle-kit هنوز همین loader را می‌آورد. مهاجرت واقعی با این override اجرا شد. تغییرات اجرایی در سه manifest، workspace YAML و lockfile محدودند.

### اعتبارسنجی اولیه

- `audit` و `audit --prod` هر دو صفر یافته و خروجی ۰ داشتند. `typecheck`، `build` و `test` نیز خروجی ۰ داشتند. هر دو build فرانت‌اند Vite 6.4.6 را گزارش کردند. ۱۵ آزمون API و ۳ آزمون Console موفق شدند.
- روی PostgreSQL 17 موقت و محدود به loopback، نقش‌ها اعمال شدند و `drizzle-kit migrate`، `test:integration` (۱) و `test:tenancy` (۹) موفق شدند. دانلود Chromium مخصوص Playwright با HTTP 403 متوقف شد. اجرای مجدد با Edge نصب‌شده و `SEPHERIX_BROWSER=msedge` و `SEPHERIX_BROWSER_AUTH=1` ده آزمون احراز هویت و دو مجموعهٔ مرورگری Console را با خروجی ۰ گذراند.
- بخش ESLint موفق شد. اجرای `lint` در checkout با CRLF ویندوز در مرحلهٔ Prettier خروجی ۱ داد. بررسی محتوا با `prettier --check --end-of-line auto .` و اجرای فرمان کامل lint در snapshot با LF اجرا شدند و هر دو خروجی ۰ داشتند.

### DOUBLE CHECK — PASS محلی

- محدودهٔ نسخه‌ها، مسیرهای نصب با `pnpm why -r`، مستندات تصمیم و diff بازبینی شدند. `install --frozen-lockfile` موفق شد و تنظیمات ignore برای ممیزی اضافه نشد. اصلاح قالب YAML با Prettier انجام شد.
- ممیزی کامل و production دوباره خروجی ۰ و صفر یافته دادند. typecheck، build و تست واحد دوباره خروجی ۰ داشتند. مهاجرت، readiness، جداسازی داده و احراز هویت مرورگری با PostgreSQL تازه تکرار شدند. دو مجموعهٔ مرورگری Console نیز در Edge تکرار شدند.
- هشدارهای deprecation مربوط به ESLint، loader قدیمی، Fastify و `module.register()` در Node 26 در خروجی باقی ماندند. در آزمون مرورگری احراز هویت یک پیام `socket hang up` از proxy ثبت شد و مجموعه با خروجی ۰ به پایان رسید. OIDC با fixture مصنوعی آزموده شد.
- برای اجرای محلی از `npx pnpm@10.32.1` در Linux یا `npx.cmd pnpm@10.32.1` در PowerShell استفاده کنید. پس از نصب frozen، فرمان‌های بالا و برای آزمون‌های پایگاه داده مراحل workflow و PostgreSQL آزمایشی را اجرا کنید. وضعیت CI به SHA منتشرشده در [PR شمارهٔ ۱۲](https://github.com/Sepehr312/SEPHERIX/pull/12) وابسته است. گام بعد بازبینی سپهر است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.D.1 — زیرساخت دادهٔ Forge

- پس از تطبیق SHA مورد تأیید `16e5cbde87069b43907293a5d07a8d74699ccbac`، [CI موفق PR شمارهٔ ۱۲](https://github.com/Sepehr312/SEPHERIX/actions/runs/51969668212) و اسکن فراداده، مسیرهای env و الگوهای اسرار، GitHub ادغام را با SHA `8838c1dbb8b3fc9d5707702f7958aedbe02381ca` تأیید کرد. شاخهٔ `phase/02-d-1` از همان درخت ساخته شد.
- [قرارداد ذخیره‌سازی Forge](phase-02d1-forge-storage.md) پیش از پیاده‌سازی ثبت شد. تغییرات در migration و metadata شمارهٔ 0009، مدل Drizzle، سرویس داخلی Forge، نوع خروجی Registry و آزمون‌های یکپارچگی API هستند. `test:tenancy` مجموعهٔ Forge را در CI موجود اجرا می‌کند. قفل پروژه، ثبت اتمیک و قیود مرکب، نوع و تاریخچه را همگام نگه می‌دارند. تا اتصال کنترل مالکیت asset، ثبت logoAssetId در ذخیرهٔ Forge رد می‌شود.
- مهاجرت افزایشی است. پروژه‌های موجود نوع و head خالی دارند تا انتخاب صریح مالک. تصمیمی دربارهٔ دورهٔ نگهداری تاریخچه در این فاز اعمال نشد. API و UI ویرایش، Preview، Live، پرداخت و اتصال واقعی تلگرام خارج از دامنهٔ فاز هستند.

### اعتبارسنجی اولیه

- روی PostgreSQL 17 موقت، `drizzle-kit migrate` از پایگاه خالی موفق شد. `test:integration` یک آزمون readiness، `test:tenancy` چهارده مورد شامل Forge و جداسازی، و `test:auth` ده مورد با OIDC مصنوعی و Edge گذراندند. `test:console` روی Edge، ۷۰ چیدمان صفحه، ۱۰ چیدمان sheet و ۱۶ اسکن axe را گذراند.
- روی پایگاه جدا، migrationهای نسخهٔ پایه تا `0008` اعمال و یک tenant، مالک و پروژهٔ آزمایشی از bootstrap ساخته شدند. پس از اعمال `0009` و اجرای دوبارهٔ migrator، تعداد رکوردهای ledger ده بود. مقایسهٔ کامل رکوردهای قدیمی پروژه، tenant، عضویت و bootstrap یکسان بود. نوع و head خالی ماندند و نخستین تنظیم معتبر تنها بعد از انتخاب مالک ثبت شد.
- `pnpm typecheck`، `pnpm build`، `pnpm test`، ESLint و Prettier با `--end-of-line auto` روی checkout ویندوز موفق شدند. هر دو `pnpm audit` و `pnpm audit --prod` صفر یافته و خروجی ۰ داشتند.

### DOUBLE CHECK — PASS محلی

- مدل و مسیر ذخیرهٔ داده با M-004، ADR Registry و قرارداد Phase 02.A تطبیق داده شدند. در بازبینی، خواندن مستقیم ستون‌های نوع و head از نقش runtime گرفته شد و خواندن head از تابع مقید به مالک عبور کرد. آزمون منفی برای Staff دارای تخصیص و نقش platform افزوده شد. کنترل RLS اجباری و مجوزهای موجود برای ستون‌های پیشین دوباره آزموده شدند.
- مهاجرت پایگاه خالی و ارتقا از `0008` هر دو روی کانتینرهای تازه دوباره موفق شدند. `test:tenancy` با ۱۴ مورد موفق، سه نوع، اعتبارسنجی Registry، ثبت هم‌زمان، رد revision کهنه، رد تغییر نوع، rollback پس از خطای درج، قید head معوق، تغییرناپذیری تاریخچه و دسترسی متقاطع tenant و پروژه را پوشش داد. آزمون readiness، احراز هویت و مرورگر Console تکرار شدند. نصب frozen و فرمان کامل lint روی کپی فایل‌ها با LF خروجی ۰ داشتند. `typecheck`، `build` و ۱۸ تست واحد و هر دو audit دوباره خروجی ۰ داشتند. هشدارهای موجود Fastify و Node 26 و پیام قطع اتصال proxy در خروجی آزمون مرورگری احراز هویت ثبت شدند. همان آزمون خروجی ۰ داشت.
- اجرای محلی با pnpm 10.32.1، نصب `--frozen-lockfile` و فرمان‌های ریشهٔ `lint`، `typecheck`، `build`، `test` و هر دو audit انجام می‌شود. برای DB از نقش‌های `infra/database-roles.sql` و PostgreSQL آزمایشی طبق workflow استفاده کنید و پس از migration، `pnpm --filter @sepherix/api test:tenancy` را اجرا کنید. برای بازتولید ارتقا، در یک DB آزمایشی مستقل ابتدا migrationهای SHA پایهٔ بالا را اجرا کنید، یک پروژه با bootstrap بسازید، سپس migrator شاخه را دو بار اجرا و رکوردها و دو فیلد جدید را مقایسه کنید.
- بررسی پذیرش به دادهٔ مصنوعی محدود بود. پس از اسکن انتشار و CI روی شاخهٔ فاز، گام بعد بازبینی سپهر است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.D.2 — API پیش‌نویس Forge

- SHA مصوب PR شمارهٔ ۱۳، `ec01b5ad2d79c8bbb02a7cbf6dfd3e3dd4f5c88a`، با ref ریموت و [CI موفق](https://github.com/Sepehr312/SEPHERIX/actions/runs/51971335577) تطبیق داشت. پس از اسکن انتشار، GitHub ادغام `4e486e83297801219653ece02bb177ab3332abae` را تأیید کرد. نویسنده و ثبت‌کنندهٔ ادغام noreply بودند و شاخهٔ `phase/02-d-2` از main همگام‌شده ساخته شد.
- [قرارداد API](phase-02d2-forge-draft-api.md) خواندن و ذخیرهٔ Draft را تعریف می‌کند. فایل‌های اجرایی تغییرکرده `apps/api/src/console-routes.ts`، `runtime.ts`، `db/tenancy.ts` و `db/forge.ts` هستند. آزمون HTTP به `apps/api/test/console-auth.integration.ts` اضافه شد. PostgreSQL، Registry و guard نشست از قابلیت‌های موجود استفاده می‌کنند. migration، وابستگی و رابط Console تغییری ندارند.

### اعتبارسنجی اولیه

- migration تا `0009` روی PostgreSQL 17 موقت با خروجی ۰ اجرا شد. `test:integration` یک مورد، `test:tenancy` چهارده مورد و `test:auth` یازده مورد موفق داشتند. احراز هویت مرورگری با Edge و OIDC مصنوعی انجام شد. آزمون جدید HTTP هر سه نوع، ذخیرهٔ هم‌زمان، ورودی و دسترسی نامعتبر، نشست لغوشده و بازیابی پس از قطع سوکت را پوشش می‌دهد. rollback و تغییرناپذیری snapshot در مجموعهٔ Forge روی DB آزموده شدند.
- در اجرای اول fixture تخصیص Staff بدون زمینهٔ audit شکست خورد. زمینهٔ audit اضافه شد، IP آزمایشی از fixtureهای قبلی جدا شد و دو مورد آزمون HTTP از یک listener استفاده کردند. اجرای بعدی `test:auth` خروجی ۰ داشت.
- `pnpm typecheck`، `pnpm build` و `pnpm test` با ۱۸ آزمون واحد خروجی ۰ داشتند. `test:console` روی Edge با ۷۰ چیدمان صفحه، ۱۰ چیدمان sheet و ۱۶ اسکن axe موفق شد. `pnpm audit` و `pnpm audit --prod` با خروجی ۰، صفر آسیب‌پذیری شناخته‌شده گزارش کردند.

### DOUBLE CHECK — PASS محلی

- diff با M-004، ADR Registry، قرارداد ذخیره‌سازی و AGENTS.md تطبیق داده شد. مسیر ثبت runtime، منبع tenant و نقش، کنترل دوبارهٔ مالکیت در Forge، ترتیب بررسی scope و اعتبارسنجی، پاسخ‌های `404` یکسان، فیلدهای خروجی و سازگاری با پروژهٔ بدون نوع بررسی شدند. آزمون ثبت route با تنظیم کامل Console، رد HEAD، شناسهٔ نامعتبر و کد پایدار تعارض اضافه شد.
- روی پایگاه آزمایشی دوم migration، `test:integration` (۱)، `test:tenancy` (۱۴) و `test:auth` (۱۱، شامل Edge) دوباره خروجی ۰ داشتند. `typecheck`، `build`، `test` (۱۸)، `test:console` و هر دو audit تکرار شدند و خروجی ۰ داشتند. هشدارهای deprecation موجود Fastify و Node و قطع عمدی سوکت در آزمون بازیابی در خروجی باقی ماندند.
- نصب `--frozen-lockfile` روی کپی موقت موفق بود. اجرای اول lint روی کپی با خط‌پایان ویندوز و یک ناسازگاری قالب‌بندی خروجی ۱ داشت. پس از اصلاح قالب فایل route و همسان‌سازی خط‌پایان کپی با Git، اجرای کامل `pnpm lint` خروجی ۰ داشت. اسکن الگوهای اسرار، مسیرهای env و فرادادهٔ تاریخچه و diff بررسی شد. هویت قدیمی آزمایشی با دامنهٔ رزروشده و استثنای مصوب AGENTS.md در تاریخچهٔ موجود بررسی شدند.
- روش اجرا در [قرارداد API](phase-02d2-forge-draft-api.md) است. این اعتبارسنجی روی دادهٔ مصنوعی و محیط آزمایشی انجام شد. ثبت لوگو تا آماده‌شدن سرویس امن فایل غیرفعال است. وضعیت تحویل نهایی به CI روی SHA شاخه وابسته است و گام بعد بازبینی PR توسط سپهر است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.D.3 — اتصال Console به Forge

- PR شمارهٔ ۱۴ پس از تطبیق SHA مصوب `7e0a5b734299b502c9f2e810c91fbe8600995d54`، [CI موفق](https://github.com/Sepehr312/SEPHERIX/actions/runs/51973838285) و اسکن انتشار، با کامیت noreply به SHA `36af4e3f8129c2ee435c9edc5866a76db27ad80c` در main ادغام شد. GitHub وضعیت ادغام و SHA را تأیید کرد. شاخهٔ `phase/02-d-3` از همین نقطه شروع شد.
- در Console، صفحهٔ قالب‌ها به فهرست Registry و پنل مشترک به bootstrap و Draft مقید به مالک متصل شد. ادامهٔ پیش‌نویس از خانه و فهرست پروژه‌ها، ایجاد پروژهٔ اول، تثبیت نوع، بازیابی هنگام قطع پاسخ و مدیریت تعارض اجرا شدند. فایل‌های تغییر شامل Console، متن کارت خانه، ماژول Forge و CSS آن و آزمون‌های مرورگری Console و احراز هویت هستند. [راهنمای اتصال](phase-02d3-console-forge.md) و [شواهد تصویری](evidence/phase-02-d-3/) در مخزن قرار دارند.

### اعتبارسنجی اولیه

- `typecheck`، `build`، `test` با ۱۸ مورد و هر دو `audit` و `audit --prod` موفق شدند. آزمون مرورگر اولیه خطای مقایسهٔ فیلد اختیاری حذف‌شده از JSON را هنگام قطع پاسخ یافت. با حذف فیلد تعریف‌نشده از payload ارسالی و مقایسه، بازیابی و آزمون مرورگر موفق شد.
- اجرای نخست PostgreSQL، migration و readiness را گذراند و دو مجموعهٔ دیگر به‌دلیل پیشوند نام پایگاه آزمایشی متوقف شدند. پس از اصلاح نام پایگاه موقت، `test:integration` (۱)، `test:tenancy` (۱۴) و `test:auth` (۱۱) موفق شدند. آزمون مرورگری احراز هویت با Edge، Fastify، PostgreSQL و OIDC مصنوعی انجام شد.

### DOUBLE CHECK — PASS محلی

- diff با M-004، ADR Registry، مستندات Forge، قرارداد مالکیت/CSRF و مرجع Carbon Blue تطبیق داده شد. محتوای کارت خانه برای سه گزینهٔ مستقل به‌روزرسانی شد. پالت، ساختار خانه، تصویر و ناوبری قبلی استفاده شدند. جزئیات نسخه‌های سازگار از DTO Registry نمایش داده شدند. مسیرهای منتخب پروژه، پروژهٔ بدون نوع، نوع تثبیت‌شده و حفظ تنظیمات تم هنگام ویرایش دوباره بررسی شدند.
- `typecheck`، `build`، `test` (۱۸)، ESLint، Prettier با `--end-of-line auto` و هر دو audit دوباره خروجی ۰ داشتند. PostgreSQL 17، migration، readiness و آزمون‌های tenancy و auth تکرار شدند. در مرورگر واقعی، پاسخ bootstrap و PUT پس از ثبت عمداً قطع و پیش‌نویس بعد از قطع پاسخ، بازخوانی و ورود مجدد بازیابی شد.
- `test:console` روی Edge، ۷۰ چیدمان صفحه، ۱۰ چیدمان پنل ساخت، ۳۰ چیدمان ویرایشگر Forge و ۲۲ اسکن axe را با خروجی ۰ گذراند. هر سه ویرایشگر در عرض‌های ۳۲۰، ۳۶۰، ۳۹۰، ۷۶۸ و ۱۴۴۰ و در حالت روز و شب بررسی شدند. `test:ui` با ۵۰ چیدمان و ۱۰ اسکن axe موفق شد. معیار بصری با دادهٔ مصنوعی و Edge دسکتاپ آزموده شد.
- پیش‌نمایش این مرحله در `http://127.0.0.1:5293/console` روی دستگاه توسعه اجرا شد. ورود، نشست PostgreSQL و فهرست سه قالب در پیش‌نمایش با مرورگر بررسی شدند. محدودیت ساخت پروژهٔ اول، ویرایش schema نسخهٔ ۱ و استفاده از ارائه‌دهندهٔ ورود مصنوعی در پیش‌نمایش برقرار است. CI روی SHA تحویل و بازبینی سپهر، گام انتشار شاخه هستند.
- روی کپی شاخص Git با خط‌پایان LF، `install --frozen-lockfile` و فرمان کامل `lint` خروجی ۰ داشتند. `git diff --cached --check` موفق شد و اسکن الگوهای اسرار و مسیرهای حساس در شاخص انتشار یافته‌ای نداشت.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.E.1 — معماری Preview Engine

- PR شمارهٔ ۱۵ پس از تطبیق SHA مصوب `ccc610228debd5e6efbc614d863d7e84d40cf03c`، [CI موفق](https://github.com/Sepehr312/SEPHERIX/actions/runs/51976006309) و بررسی diff، مسیرها و metadata انتشار، با کامیت noreply `6115b8bea08c5d18734cc94ffe028592d930f8b1` ادغام شد. GitHub وضعیت ادغام و ref اصلی را تأیید کرد. شاخهٔ `phase/02-e-1` از همین کامیت ساخته شد.
- [ADR پیشنهادی Preview Engine](adr/phase-02e1-preview-engine.md) قرارداد خواندن revision, مدل نسخه‌دار، امنیت، جریان رفت‌وبرگشت Forge و سناریوهای پذیرش هر سه نوع را ثبت می‌کند. TTL، محل نگهداری مجوز، سازگاری WebView، سیاست نسخه‌ها و ظاهر فروشگاه برای تصمیم مالک باز هستند.
- اعتبارسنجی اولیه: `git diff --check` با خروجی صفر، بررسی وجود ۱۰ مقصد نسبی ADR و قالب‌بندی با Prettier محلی انجام شدند. این فاز طراحی است و اجرای محلی API یا UI پیش‌نمایش و پذیرش runtime موضوع پیاده‌سازی بعدی است.

### DOUBLE CHECK — PASS طراحی

- بازبینی دوم با ADR-05، Phase 02.A، M-004، Registry، RBAC، نشست Console و قراردادهای Forge انجام شد. حدود مجاز revision با `maxDraftRevision` تطبیق یافت و قرارداد مذاکرهٔ نسخه با نمونهٔ درخواست و حد آرایه دقیق شد. scope مالک، جداسازی مدل مصنوعی و مسیرهای عملیاتی و بازتولید snapshot به‌طور جداگانه مرور شدند.
- بررسی دوبارهٔ قالب و diff با `prettier --check`، `git diff --cached --check`، بررسی مقصد پیوندهای ADR و checkpoint و اسکن مسیرهای حساس و الگوهای secret روی diff انتشار انجام شد. آزمون‌های اجرا و امنیت Preview در ADR معیار پذیرش آینده هستند.
- اقدام بعدی، مشاهدهٔ CI روی SHA شاخه و بازبینی PR توسط سپهر است. طراحی بصری و پیاده‌سازی در انتظار مجوز فاز مربوط هستند.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.E.2 — Preview Engine Backend

- PR شمارهٔ ۱۶ روی SHA مصوب `877855681a157d94b09d4fe785ed69f4d2e87cb8`، با CI موفق و بررسی diff و metadata ادغام شد. GitHub ادغام `b7df025e5ef54d7a3573e363862c84ae77efebfc` را تأیید کرد و شاخهٔ کار از همان `main` ساخته شد.
- مسیرهای صدور و خواندن در `apps/api/src/preview.ts` به نشست Console، Forge و Registry متصل شدند. ساخت DTO نسخهٔ ۱ برای هر سه نوع با دادهٔ مصنوعی انجام می‌شود. migration و لایهٔ ذخیره‌سازی در `0010_preview_grants.sql` و `apps/api/src/db/preview.ts` قرار دارند. تنظیمات مصوب و سقف‌های مستقل پروژه در ADR و تصمیم‌نامه ثبت شدند.
- بررسی اول: `typecheck`، `build`، `test`، `audit` و `audit --prod` با کد ۰ اجرا شدند. مهاجرت تازهٔ PostgreSQL 17 به‌موفقیت اعمال شد. آزمون اولیهٔ یکپارچگی تعارض ترتیب logout و شمار ثابت جدول‌ها را نشان داد. ترتیب fixture و انتظار کاتالوگ اصلاح شدند و مجموعه‌های `test:auth` و `test:tenancy` دوباره با کد ۰ اجرا شدند. اجرای lint روی checkout اولیهٔ Windows تفاوت پایان خط CRLF با تنظیم Prettier را گزارش کرد.
- اجرای محلی از ریشه با نصب قفل‌شدهٔ pnpm و PostgreSQL آزمایشی ایزوله انجام می‌شود. نقش‌ها از `infra/database-roles.sql` و migration با `pnpm --filter @sepherix/api exec drizzle-kit migrate` اعمال می‌شوند. پس از تنظیم متغیرهای آزمایشی مستند مخزن، `pnpm --filter @sepherix/api test:auth` قرارداد Preview را با نشست مصنوعی بررسی می‌کند.

### DOUBLE CHECK — PARTIAL

- بررسی مجدد مسیرهای HTTP، وابستگی‌های ماژول، قفل‌ها و retention، schema، شرایط خطا و مسیرهای ثبت وقایع انجام شد. تست‌ها برای دو نمونهٔ API با pool مستقل، سقف پروژه، پاک‌سازی و غیرفعال‌سازی Tenant گسترش یافتند. ارتقای PostgreSQL 17 از ledger واقعی 0009 به 0010 انجام شد و ledger یازده migration و جدول جدید را نشان داد.
- پذیرش رفتار UI، cache بیرونی و WebView واقعی در این فاز آزموده نمی‌شود. نتیجهٔ CI روی SHA نهایی از PR قابل پیگیری است. گام بعد بازبینی PR توسط سپهر است.

- در بازبینی دوم، آزمون پاک‌سازی نشان داد قفل ردیف برای نقش runtime به مجوز UPDATE نیاز دارد. پاک‌سازی به تابع محدود PostgreSQL منتقل شد و مجوز DELETE مستقیم runtime برداشته شد. مهاجرت تازه و ارتقا با نسخهٔ نهایی تکرار شدند و در هر پایگاه `test:integration`، `test:tenancy` و `test:auth` به ترتیب با ۱، ۱۴ و ۱۰ آزمون موفق و کد ۰ پایان یافتند.
- `pnpm lint` روی checkout موقت LF با کد ۰ پایان یافت. بازاجرای `typecheck`، `build`، `test`، `audit` و `audit --prod` موفق بود. بررسی Registry مسدود و بازنشسته در سطح Registry انجام شد. تغییر وضعیت release پس از صدور، لایه‌های proxy و رفتار مرورگر Preview آزمون end-to-end مستقل ندارند.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.E.2.1 — سخت‌سازی امنیت Preview

- مبنا `218c3ee571b401fe4e38cc9b9aad34c69e9bf84a` روی `phase/02-e-2` با HEAD باز PR شمارهٔ ۱۷ تطبیق داشت.
- migration افزایشی `0011_preview_grant_access.sql` دسترسی مستقیم Runtime به جدول مجوزها را لغو می‌کند. API از توابع محدود PostgreSQL استفاده می‌کند. صدور، نشست، مالکیت و revision را در همان تراکنش بررسی می‌کند و قفل‌های نشست و پروژه شمارش سقف‌ها را میان نمونه‌های API سری می‌کنند. خواندن به digest مجوز، نشست معتبر و مالکیت فعال مقید است.
- دور اول: `pnpm lint` در نسخهٔ موقت LF، `pnpm typecheck`، `pnpm build`، `pnpm test` (۱۵ API و ۳ Console)، `pnpm audit` و `pnpm audit --prod` با خروجی صفر اجرا شدند. هر دو ممیزی آسیب‌پذیری شناخته‌شده گزارش نکردند. پس از رفع ابهام نام پارامتر SQL، `test:integration`، `test:tenancy` و `test:auth` روی PostgreSQL 17 به‌ترتیب با ۱، ۱۴ و ۱۰ آزمون موفق پایان یافتند.
- ارتقا از نسخهٔ Git مهاجرت `0010` به `0011` ledger را از ۱۱ به ۱۲ ردیف رساند و هر دو مجوز مستقیم SELECT و INSERT را از Runtime گرفت. بدنهٔ مهاجرت قبلی در Git دست‌نخورده است. در checkout ویندوز، همان فایل یک پایان خط CRLF داشت که هش اجرای تازهٔ اولیه را متفاوت کرد. برای بازبینی دوم، نصب تازه از نسخهٔ LF همسان با Git انجام می‌شود.
- اجرای محلی از ریشه با نصب قفل‌شدهٔ pnpm و PostgreSQL ایزوله انجام می‌شود. نقش‌ها از `infra/database-roles.sql`، migration با `pnpm --filter @sepherix/api exec drizzle-kit migrate` و آزمون‌های یکپارچگی با سه دستور `test:integration`، `test:tenancy` و `test:auth` در بستهٔ API اجرا می‌شوند. در PowerShell با اجرای غیرفعال فایل‌های PS1 می‌توان از `npx.cmd --yes pnpm@10.32.1` استفاده کرد.
- checkpoint دور اول: آزمون منفی نقش واقعی Runtime، مسدود و بازنشسته کردن release با fixture، proxy مشترک روی loopback، no-store، redaction، انقضا، لغو و رقابت دو نمونهٔ API اجرا شدند. بازبینی دوم و CI نهایی در انتظار اجرا هستند.

### DOUBLE CHECK — PASS

- ترتیب قفل‌ها با صدور و لغو نشست Console تطبیق داده شد. تابع صدور پیش از قفل نشست، ردیف کاربر را قفل می‌کند تا ترتیب قفل‌ها هنگام چرخش نشست و غیرفعال‌سازی حساب یکسان باشد. آزمون `FOR UPDATE NOWAIT` با خطای مورد انتظار `55P03` تأیید کرد ردیف‌های نشست و مالکیت تا پایان تراکنش صدور قفل می‌مانند. رفتار snapshot تابع و قفل‌ها با مستندات PostgreSQL 17 تطبیق داده شد. [دیدپذیری تابع](https://www.postgresql.org/docs/17/xfunc-volatility.html) و [قفل‌های ردیف](https://www.postgresql.org/docs/17/explicit-locking.html)
- کاتالوگ PostgreSQL مالکیت توابع برای migrator، `SECURITY DEFINER`، `search_path` ثابت، مجوز EXECUTE برای Runtime و عدم دسترسی Platform را تأیید کرد. Runtime در کاتالوگ مجوز مستقیم SELECT، INSERT، UPDATE یا DELETE ندارد و آزمون زندهٔ SELECT و INSERT مستقیم خطای `42501` گرفت. خواندن با نشست نامرتبط و صدور با کاربر Tenant دیگر، Staff، scope نامنطبق، Tenant غیرفعال یا نشست لغوشده رد شدند.
- یک اجرای موقت، پس از جایگزین شدن فایل migration در پوشهٔ بررسی و پیش از پایان مجموعهٔ قبلی، اختلاف هش `0011` را درست گزارش کرد. نصب تازهٔ نهایی از نسخهٔ LF و ارتقای مستقل از baseline روی پایگاه‌های ایزوله تکرار شدند و همهٔ ۱۲ هش ledger در دو مسیر یکسان بودند. روی هر دو پایگاه، `test:integration`، `test:tenancy` و `test:auth` با خروجی صفر و به‌ترتیب ۱، ۱۴ و ۱۰ آزمون موفق پایان یافتند.
- `pnpm lint` در نسخهٔ LF، `pnpm typecheck`، `pnpm build`، `pnpm test`، `pnpm audit` و `pnpm audit --prod` دوباره با خروجی صفر اجرا شدند. هر دو ممیزی پس از retry شبکه، آسیب‌پذیری شناخته‌شده گزارش نکردند. مرور diff و اسکن مسیرها، الگوهای secret و metadata تاریخچهٔ قابل انتشار انجام شد.
- آزمون proxy به loopback محدود بود. پذیرش کش production به استقرار واقعی و آزمون Telegram WebView به Phase 03 موکول است. نتیجهٔ CI روی SHA تحویل در PR شمارهٔ ۱۷ ثبت می‌شود و گام بعد بازبینی سپهر برای ادغام است.

## ۲۰۲۶-۱۲-۲۶ | Phase 02.E.3.1 — طراحی بصری Storefront

- PR شمارهٔ ۱۷ پس از تطبیق SHA مصوب `70c156490bd330274a1b81a6189de1d853d7bc43`، [CI موفق](https://github.com/Sepehr312/SEPHERIX/actions/runs/52005461563)، بررسی diff و اسکن انتشار، با کامیت noreply `0338e137cec42bb3c8a0a26f83308e6e651f9051` ادغام شد. وضعیت ادغام در GitHub و ref اصلی همسان بودند. شاخهٔ `phase/02-e-3-1` از همان کامیت ساخته شد.
- [طرح پیشنهادی Storefront](phase-02e3-1-storefront-visual-design.md) جریان مستقل سه نوع، قاب RTL روز و شب ۳۹۰×۸۴۴، اجزا و فهرست تصاویر مرجع را مستند می‌کند. مقایسه با Preview Model V1 نیاز به fixture چندقلمی و دادهٔ صریح گزینه، سازگاری و وضعیت نوبت را نشان داد.
- بررسی اول: قالب‌بندی سند با Prettier و `git diff --check` با خروجی صفر انجام شدند. بازبینی محلی با خواندن سند Markdown از ریشهٔ مخزن انجام می‌شود و به راه‌اندازی API وابسته نیست.

### DOUBLE CHECK — PASS برای تحویل مستند طراحی

- ترتیب صفحات، استقلال نوع و ماژول، دامنهٔ توکن‌ها، منشأ دادهٔ مصنوعی و جداسازی عملیات با AGENTS.md، M-004، معماری، Registry، ADR Preview و سازندهٔ DTO دوباره تطبیق داده شدند. در شمارش مستقل، فیزیکی و خدمات هر کدام هفت صفحه و دیجیتال شش صفحه دارد. نقش صفحهٔ نتیجهٔ دیجیتال در تحویل نمونه و سطح نوع فیلدهای domain در سند روشن شد.
- قالب‌بندی، مقصد پیوندهای محلی، محدودهٔ شاخص و `git diff --cached --check` دوباره بررسی شدند. اسکن مسیرها، الگوهای اسرار و metadata بستهٔ انتشار یافتهٔ مسدودکننده‌ای نداشت.
- آزمون بصری و WebView محلی انجام نشد. خروجی این فاز سند طراحی است و هنوز قاب تصویری برای آزمون وجود ندارد. گام بعد بازبینی طرح، تصاویر پیشنهادی و تصمیم دربارهٔ داده‌های تکمیلی توسط سپهر است. CI نهایی روی SHA شاخه در PR بررسی می‌شود.

## ۲۰۲۶-۱۲-۲۷ | Phase 02.E.3.2 — طراحی ویرایشگر بصری ویترین

- مبنا `4b1c268796cb2e97fe32829dbbb64a3a7c1724e6` روی شاخهٔ `phase/02-e-3-1` با `git rev-parse HEAD` و `git ls-remote origin refs/heads/phase/02-e-3-1` تطبیق داشت. درخت کار در شروع تمیز بود.
- تصمیم D-006، [طرح ویرایشگر](phase-02e3-2-visual-theme-editor.md)، پیوند سند Storefront و پیشنهادهای ADR Registry و Preview ثبت شدند. مرور محلی با خواندن Markdown از ریشه انجام می‌شود.
- بررسی اول: فایل‌های مشمول Prettier بررسی شدند و خروجی صفر داشتند. `git diff --check` ابتدا خط خالی انتهای فایل‌ها را گزارش کرد. پس از قالب‌بندی و اصلاح انتهای تصمیم‌نامه، خروجی صفر شد.

### DOUBLE CHECK — PARTIAL

- جدایی نوع و ظاهر با M-004 و D-006 تطبیق داده شد. بررسی دوبارهٔ کاتالوگ محدودیت `>=1.0.0 <2.0.0` قالب‌های فعلی را تأیید کرد و انتشار سازگار روی همان شناسه‌ها در طرح ثبت شد. قرارداد Forge برای تعارض و بازخوانی، کد `MODEL_VERSION_UNSUPPORTED` و مقید بودن Preview به revision و نشست بررسی شدند.
- تصویر تأییدشدهٔ ویرایشگر در پیام قابل مشاهده نبود. تطبیق بصری، اسکن نهایی انتشار، Commit، Push و CI نهایی تا دریافت مرجع باز هستند. آزمون عملیاتی در دامنهٔ این فاز مستنداتی نیست.

### ادامه پس از دریافت تصویر مرجع

- HEAD شاخه و ref باز PR شمارهٔ ۱۸ در شروع با checkpoint تطبیق داشتند. تغییرات پیشین ADRها، تصمیم‌نامه، طرح Storefront و پیش‌نویس ویرایشگر حفظ شدند. [تصویر مرجع ۱۴۷۷×۱۰۶۵](evidence/phase-02-e-3-2/visual-theme-editor-reference.png) با کپی مستقیم ثبت شد و مقایسهٔ هش با پیوست موفق بود.
- دور اول این نوبت: ترتیب کنترل‌ها و برچسب‌ها در سه قاب با سند و سیستم طراحی تطبیق یافت. رفتار «اعمال»، ذخیره و پیش‌نمایش کامل در طرح مشخص شد. قالب‌بندی پنج سند مشمول Prettier و `git diff --check` با کد صفر پایان یافتند.

### DOUBLE CHECK — PASS برای تحویل مستند طراحی

- در مرور دوبارهٔ تصویر، محوشدگی عکس‌های قاب شیشه‌ای با الزام صریح سپهر تعارض داشت. طرح نهایی شیشه را به لایهٔ زیر محتوا محدود می‌کند و معیار مقایسهٔ عکس یکسان در حالت خاموش و شدت ۱۰۰ را به پذیرش هر سه نوع اضافه می‌کند.
- مرز توکن‌های ویترین و Console، استقلال نوع طبق M-004 و D-006، حفظ snapshotها، `expectedRevision` در Forge و مقید بودن Preview سرور به revision ذخیره‌شده دوباره بررسی شدند. Schema 2 و Preview Model 2 برای تأیید فنی پیشنهادی‌اند.
- قالب‌بندی، مقصد پیوندهای تازه، هش PNG و `git diff --cached --check` دوباره بررسی شدند. اسکن انتشار روی مسیرها، محتوای افزوده، دادهٔ جانبی PNG و metadata انجام شد. محدودهٔ انتشار همین اسناد و تصویر است.
- مرور محلی با باز کردن سند و PNG از ریشهٔ مخزن انجام می‌شود. در این فاز کد رندر وجود ندارد و آزمون وضوح در مرورگر، دسترس‌پذیری و WebView برای اجرای بعدی ثبت شدند. نتیجهٔ CI روی SHA تحویل در PR شمارهٔ ۱۸ بررسی می‌شود. گام بعد بازبینی سپهر برای ادغام است.

## ۲۰۲۶-۱۲-۲۷ | Phase 02.E.3.3 — Backend شخصی‌سازی تم

- PR شمارهٔ ۱۸ روی SHA مصوب `530878470246b08d2edd1bae15a44c58e7d0561a` پس از مرور diff، اسکن فایل‌ها و metadata و [CI موفق](https://github.com/Sepehr312/SEPHERIX/actions/runs/52013821271) با کامیت noreply `e29e05d2861cd7f7d7c07b98584fbb119f479dfd` ادغام شد. `main` محلی و GitHub تطبیق داده شدند و شاخهٔ `phase/02-e-3-3` از همین مبنا ساخته شد.
- Registry انتشار آزمایشی تم `store-default@2.0.0` و نسخهٔ `1.1.0` از همان سه قالب را با renderer آزمایشی `1.1.0` resolve می‌کند. نسخه‌های تازه فقط با تزریق Registry آزمایشی در تست‌ها در دسترس هستند. قالب‌ها و defaults منتشرشدهٔ V1 و مسیر کاتالوگ پیش‌فرض حفظ شدند. Schema 2 پالت‌های کامل روز و شب، HEX بزرگ، کنتراست حداقل ۴٫۵، حالت ظاهر و تنظیمات بستهٔ شیشه را اعتبارسنجی می‌کند.
- Forge برای عبور از revision قدیمی به Schema 2 به مراجع دقیق، `expectedRevision` و گزینهٔ صریح `upgradeThemeSchema: true` در PUT Draft نیاز دارد. Preview جدیدترین نسخهٔ مشترک را انتخاب می‌کند. V1 برای Schema 1 و V2 برای هر دو schema معتبر است. مهاجرت افزایشی `0012_preview_model_version.sql` نسخهٔ مذاکره‌شده را با همان قفل‌ها، کنترل scope و سهمیه ذخیره می‌کند. امضای قبلی صدور برای V1 حفظ شده است.
- دور اول، `pnpm typecheck`، `pnpm build`، `pnpm test` با ۱۶ آزمون API و ۳ آزمون Console و هر دو `pnpm audit` و `pnpm audit --prod` با خروجی صفر تمام شدند. `pnpm lint` ابتدا به‌دلیل CRLF در checkout ویندوز خطا داد و در checkout موقت LF با نصب قفل‌شده موفق شد. روی PostgreSQL 17 ایزوله، نصب تازهٔ migration و `test:integration` و `test:tenancy` به‌ترتیب با ۱ و ۱۴ آزمون موفق بودند. آزمون HTTP فاز موفق بود و زیرآزمون مرورگر Edge در `test:auth` روی بارگیری اولیه timeout داد.
- اجرای محلی از ریشه با `npx.cmd --yes pnpm@10.32.1 install --frozen-lockfile` و PostgreSQL 17 ایزوله انجام می‌شود. نقش‌ها از `infra/database-roles.sql` و migration با `pnpm --filter @sepherix/api exec drizzle-kit migrate` اعمال می‌شوند. بعد از تنظیم متغیرهای ترکیب تست مطابق `.github/workflows/ci.yml`، سه مجموعهٔ `test:integration`، `test:tenancy` و `test:auth` در بستهٔ API اجرا می‌شوند.
- checkpoint دور اول، تغییرات Registry، Forge، Preview، migration و آزمون‌ها در شاخهٔ محلی حاضرند. اعتبارسنجی ارتقای migration، بازبینی دوم و CI نهایی در جریان‌اند.

### DOUBLE CHECK — PASS برای Backend و آزمون محلی

- قرارداد با D-006، ADRهای Registry و Preview و AGENTS.md دوباره تطبیق داده شد. مسیر پیش‌فرض Runtime فقط Registry اولیه را بارگذاری می‌کند. در مسیر آزمایشی، هر سه نوع با همان شناسه و ماژول قبلی ارتقا یافتند. ذخیرهٔ بدون انتخاب صریح، `expectedRevision` کهنه، درخواست بین Tenantها و صدور مجوز V1 برای Schema 2 رد شدند. خواندن مجوز ذخیره‌شده از PostgreSQL نسخهٔ V2 و revision را برگرداند. صدور مجدد روی revision قدیمی پالت V1 و fallback خاموشِ V2 را بازتولید کرد.
- بازبینی SQL، قفل نشست و پروژه، مالکیت، سهمیه‌ها، سررسید و grantهای Runtime را با `0011` تطبیق داد. در این دور، شرط SQL برای پذیرش فقط Schema 1 یا 2 دقیق و آزمون برای نسخهٔ ذخیره‌شده و رد V1 در سطح PostgreSQL تکمیل شد. در محیط LF ایزوله، ledger از ۱۲ به ۱۳ ردیف رسید و ۱۲ هش قبلی عیناً حفظ شدند. تلاش اول اجرای baseline به خطای quoting در PowerShell خورد و اجرای مجدد از فایل موقت موفق بود.
- روی پایگاه ارتقایافته، `test:integration`، `test:tenancy` و `test:auth` به‌ترتیب ۱، ۱۴ و ۱۱ آزمون موفق داشتند. آزمون Edge که در دور اول timeout داده بود، در اجرای مجدد موفق شد. `test:console` نیز ۷۰ چیدمان صفحه، ۱۰ چیدمان ساخت، ۳۰ چیدمان Forge و ۲۲ بررسی axe را گذراند.
- در checkout LF، `lint`، `typecheck`، `build`، `test` و هر دو ممیزی به‌دنبال بازبینی با خروجی صفر تکرار شدند. `git diff --cached --check` و اسکن مسیرها، الگوهای secret و هویت noreply پیش از انتشار انجام شد.
- رندر شیشه‌ای، ویرایشگر بصری و پذیرش WebView واقعی به فازهای مربوط وابسته‌اند. CI روی SHA نهایی در PR بررسی می‌شود و ادغام PR فاز به تأیید سپهر نیاز دارد.

## ۲۰۲۶-۱۲-۲۷ | Phase 02.E.3.4.A — معماری Visual Builder

- درخت کار در شروع تمیز بود. PR شمارهٔ ۱۹ پس از تطبیق SHA مصوب `382fbcf7ab15e9c1c5992458be8a876a46b5b7fd`، [CI موفق](https://github.com/Sepehr312/SEPHERIX/actions/runs/52079538678)، بررسی مسیرها، metadata و اسکن الگوهای اسرار، با کامیت noreply `c2691229acf09ff39abf09c88cf220b8e8123d30` ادغام شد. GitHub وضعیت merged و همان SHA را تأیید کرد. شاخهٔ `phase/02-e-3-4-a` از همین نقطه ساخته شد.
- [سند معماری Visual Builder](phase-02e3-4a-visual-builder-architecture.md)، تصمیم‌نامه و همین checkpoint خروجی فازند. D-007 تصمیم‌های مالک را ثبت می‌کند. Theme Schema 3، Preview Model 3، توکن‌ها و جزئیات مسیرهای ناوبری پیشنهاد فنی‌اند.
- بررسی اول با خواندن قراردادهای موجود، بررسی قالب سند با `prettier --check` و `git diff --check` انجام شد. هر دو فرمان بررسی خروجی صفر داشتند. مرور محلی با باز کردن سند Markdown از ریشه انجام می‌شود.

### DOUBLE CHECK — PASS برای تحویل معماری

- استقلال نوع، ماژول و Preset با M-004، D-006، D-007، معماری و Registry تطبیق داده شد. ماتریس شش بخش، قاعدهٔ ۳ تا ۵ مقصد، پیش‌شرط قابلیت و دسترسی مسیر خرید دوباره مرور شدند. مثال بازنشانی override برای رفع ابهام تقدم رنگ اضافه شد.
- مراجع دقیق و نتیجهٔ کامل snapshot، ارتقای صریح Schema 1 و 2، کنترل scope و revision در Forge، قرارداد grant و مدل در Preview و محدودیت محتوای کاربر با ADRها و AGENTS.md تطبیق داده شدند. مقصد پیوندهای محلی، قالب‌بندی و diff دوباره بررسی شدند. دروازهٔ انتشار دامنهٔ سه فایل Markdown، الگوهای اسرار و هویت کامیت را بررسی می‌کند.
- این تغییر مستنداتی است. آزمون رندر، WebView و ارتقای داده به مرحلهٔ پیاده‌سازی وابسته است. CI روی SHA نهایی در PR پایش می‌شود. گام بعد بازبینی سپهر و تصمیم دربارهٔ قرارداد پیشنهادی و ادغام است.

### اصلاح طراحی در PR شمارهٔ ۲۰

- شروع از `a9a3fe0a4e557ab95759230d29efe9580c2dc982` روی شاخهٔ `phase/02-e-3-4-a` با درخت کار تمیز و تطبیق HEAD، ref شاخه و ref باز PR. اصلاح مصوب به‌صورت الحاقیه در `decision-log.md` و قرارداد پیشنهادی در `phase-02e3-4a-visual-builder-architecture.md` ثبت شد.
- بررسی اول با خواندن تصمیم‌نامه، معماری، ADR Preview و قرارداد فعلی و اجرای Prettier روی دو سند اصلاح‌شده و `git diff --check` انجام شد. قالب‌بندی و بررسی diff خروجی صفر داشتند.

### DOUBLE CHECK — PASS برای اصلاح مستندات

- چهار فیلد مستقل، دامنهٔ شدت و چیدمان، تقدم override، پیش‌فرض سه مقصد، حد ۳ تا ۵، قابلیت واقعی و قواعد افت مقصد با اصلاح سپهر، AGENTS.md، M-004 و D-006 دوباره تطبیق داده شدند. پیش‌فرض داشتن دسته‌بندی به‌عنوان پیش‌شرط نسخهٔ سازگار ثبت شد. حفظ شدت با جنس معمولی و استفاده از کنترل‌های اصلی پوسته هنگام افت تعداد مقصدها قواعد پیشنهادی‌اند.
- فهرست و شناسه‌های پنج Preset، پیوندهای محلی، سازگاری Schema 1 و 2، منبع revision در Preview و محدودیت دادهٔ مصنوعی دوباره بررسی شدند. Prettier، بررسی whitespace و اسکن انتشار برای سه سند Markdown انجام شدند.
- مرور محلی با باز کردن سند معماری از ریشهٔ مخزن انجام می‌شود. اجرای رندر، migration و WebView در دامنهٔ این اصلاح مستنداتی نیست. نتیجهٔ CI روی SHA تحویل در PR شمارهٔ ۲۰ بررسی می‌شود. گام بعد بازبینی و تصمیم سپهر دربارهٔ طرح است.

## ۲۰۲۶-۱۲-۲۷ | Phase 02.E.3.4.B — Backend سازندهٔ بصری

- PR شمارهٔ ۲۰ پس از تطبیق SHA مصوب `fb1483413776155e14aa6736e10c54fcf18d2645`، [CI موفق](https://github.com/Sepehr312/SEPHERIX/actions/runs/52088629374) و اسکن مسیرها، diff و metadata ادغام شد. GitHub و `main` محلی کامیت ادغام noreply `8db14dec31e5c88d39f2ae363867dd3a9cfe97f1` را تأیید کردند. شاخهٔ `phase/02-e-3-4-b` از همین مبنا ساخته شد.
- Registry تزریقی در `apps/api/src/registry/experimental.ts` پنج Preset نسخهٔ `1.0.0`، Theme Schema 3 و مراجع سازگار هر سه نوع را برای تست عرضه می‌کند. مقادیر بصری آزمایشی‌اند و Runtime پیش‌فرض آن‌ها را بارگذاری نمی‌کند. کد و ظاهر Console و Storefront در محدودهٔ این تغییر نیستند.
- Forge با `expectedRevision` و `upgradeThemeSchema: true` به Schema 3 وارد می‌شود. برای ارتقای V1 یا V2، انتخاب صریح Preset لازم است. گزینهٔ تبدیل حفظ‌کنندهٔ ظاهر به اثبات معادل بودن renderer وابسته است. قالب و ماژول از نوع پروژه می‌آیند. ورودی تم فقط `sourcePreset`، `globalOverrides`، `components` و `navigation` دارد. لایه‌های Override به‌صورت کامل جایگزین می‌شوند و حذف فیلد به معنی ارث‌بری است. ناوبری در نبود ورودی از revision قبلی یا پیش‌فرض سه‌مقصدی می‌آید. پایه و نتیجهٔ مؤثر در همان revision ذخیره می‌شوند.
- سه مسیر واجد شرایط Preview آزمایشی `catalog`، `categories` و `cart` هستند. ترتیب، برچسب و آیکون قابل ویرایش‌اند. نوار چهار یا پنج‌مقصدی به قابلیت و مسیر قابل اجرای بیشتر نیاز دارد. مسیرهای سفارش، حساب، کیف پول و پشتیبانی در این فاز عرضه نمی‌شوند.
- Preview Model 3 برای Schema 3 از revision ذخیره‌شده صادر می‌شود. migration افزایشی `0013_preview_model_v3.sql` همان تابع مجوز، قفل‌ها، سهمیه و مدت اعتبار را با ماتریس سازگاری V1/V2/V3 گسترش می‌دهد. `test:auth` مسیر HTTP آزمایشی را با همان Registry تزریقی و PostgreSQL، با احراز هویت مصنوعی، اجرا می‌کند.
- دور اول `typecheck`، `build`، `test` با ۲۰ آزمون API و ۳ آزمون Console، `audit` و `audit --prod` موفق بودند. آزمون اول واحد یک fixture قدیمی پیدا کرد که Schema 3 مصنوعی را به‌عنوان تم قدیمی می‌ساخت. fixture به Schema 2 منتقل شد و آزمون‌ها دوباره موفق شدند. در PostgreSQL 17 ایزوله، ledger از ۱۳ به ۱۴ رسید و هش ۱۳ فایل قبلی برابر بود. `test:integration`، `test:tenancy` و `test:auth` به‌ترتیب با ۱، ۱۴ و ۱۰ آزمون موفق بودند. تلاش نخست migration پایه به‌دلیل نبود دسترسی config موقت به بستهٔ Drizzle متوقف شد و پس از اتصال وابستگی محلی موفق شد.
- برای اجرای محلی، ابزار نسخه‌دار `npx --yes pnpm@10.32.1` و PostgreSQL 17 ایزوله به‌کار می‌روند. نقش‌ها با `infra/database-roles.sql` و migration با `--filter @sepherix/api exec drizzle-kit migrate` اعمال می‌شوند. متغیرهای suites مطابق `.github/workflows/ci.yml` تنظیم می‌شوند. بازبینی دوم و تکرار آزمون‌های LF در جریان است.

### DOUBLE CHECK — PASS برای Backend و پذیرش آزمایشی

- ورودی بستهٔ Schema 3، تقدم پایه و Overrideها، کنتراست روز و شب، نسخهٔ دقیق Preset، رد پایه و نتیجهٔ ارسالی کلاینت، تثبیت نوع پروژه و بازخوانی revision تاریخی دوباره بررسی شدند. Preview فقط از revision مقید به نشست خواند. رد نسخهٔ نامشترک در HTTP و SQL، تعارض revision، CSRF، نشست دیگر و جداسازی Tenant در PostgreSQL بررسی شدند.
- در بازبینی دوم، وضعیت `ready/fallback/unavailable` ناوبری به Preview اضافه شد و برچسب دارای نویسهٔ کنترل جهت رد شد. تست‌ها روی checkout با LF تکرار شدند. `lint`، `typecheck`، `build`، `test` و هر دو ممیزی موفق بودند. `test:integration`، `test:tenancy` و `test:auth` با زیرآزمون مرورگر به‌ترتیب ۱، ۱۴ و ۱۱ آزمون موفق داشتند.
- ادامهٔ تست tenancy روی checkout LF ابتدا اختلاف هش فایل جدید را با DB ساخته‌شده از فایل CRLF محلی نشان داد. فایل جدید به LF برگشت و migration و آزمون‌ها روی DB ایزولهٔ تازه با فایل‌های LF تکرار شدند. دفتر migration از ۱۳ به ۱۴ ردیف رسید و ۱۳ هش قبلی برابر ماندند. اجرای نصب کامل روی DB خالی نیز ۱۴ migration ثبت کرد. آزمون مرورگر در checkout موقت با junction هشدار مسیر فونت Vite داشت و assertions احراز هویت و جریان پروژه موفق بودند.
- رندر ویرایشگر، ظاهر نهایی، مقصدهای وابسته به قابلیت‌های عرضه‌نشده و WebView واقعی در پذیرش این Backend قرار ندارند. مقادیر Preset فقط در مسیر آزمایشی‌اند. گام بعد بررسی سپهر روی PR و CI همان SHA است.

## ۲۰۲۶-۱۲-۲۷ | Phase 02.E.3.4.C — Storefront Renderer

- PR شمارهٔ ۲۱ روی SHA مصوب `664d8c4c30fae7c442189c59c85cfb08c5441df0` پس از اسکن diff و metadata و [CI موفق](https://github.com/Sepehr312/SEPHERIX/actions/runs/52090750907) ادغام شد. GitHub و `main` محلی کامیت noreply `3c9ee57e5e17b397d47aad749edcf91e56d5d77e` را تأیید کردند. شاخهٔ `phase/02-e-3-4-c` از همین مبنا ساخته شد.
- Renderer مشترک React در `apps/storefront/src/storefront.tsx` مدل ۳ و پالت‌های مؤثر Schema 3 را می‌گیرد. اجزای خانهٔ فیزیکی، جست‌وجو، فیلتر دسته، تغییر روز و شب و ناوبری محلی با تنظیمات حلقهٔ رندر کار می‌کنند. شیشه در pseudo-element زیر محتوا پیاده شده است. در پالت‌های نزدیک مرز کنتراست، ترکیب رنگ سطح محافظه‌کارانه به پایهٔ مات برمی‌گردد.
- پنج Preset از Registry نسخه‌دار و کاتالوگ نوشتار از fixture جداگانهٔ توسعه می‌آیند. فهرست نسخه‌دار Preview تاریخی حفظ شد. محاسبهٔ مقصدهای Preview به قابلیت مسیر وابسته شد و خالی بودن کاتالوگ یا سبد مقصد را حذف نمی‌کند. تابع ناوبری ۳، ۴ و ۵ مقصد ثبت‌شده را پشتیبانی می‌کند. دو صفحهٔ جانبی فقط وضعیت آزمایشی دسته‌ها و سبد خالی را دارند.
- دور اول `typecheck`، `test` (۲۰ API و ۳ Console)، `build`، `audit` و `audit --prod` موفق بودند. lint در محل با CRLF قدیمی و پس از اضافه شدن آزمون در کپی LF با اعلان‌نشدن globalها خطا داد. آزمون مرورگر در تکرار اول ۴۰۴ favicon، بررسی فوکوس پس از کلیک ماوس و تفاوت پیکسل‌های لبهٔ clip را آشکار کرد. favicon اضافه شد، فوکوس با صفحه‌کلید و وضوح با پیکسل‌های داخل عکس سنجیده شد. اجرای اصلاح‌شدهٔ مرورگر موفق بود.
- [اجرای محلی و شواهد تصویری](evidence/phase-02-e-3-4-c/README.md) شامل روش اجرای PowerShell و Bash، مقایسه و تفاوت‌هاست. Vite روی `http://127.0.0.1:5174/` برای بازبینی محلی فعال است.

### DOUBLE CHECK — PASS برای رندر محلی

- دوباره با AGENTS.md، D-006، D-007، قرارداد تنظیمات نسخه‌دار، محدودهٔ فاز و Git diff تطبیق داده شد. حالت کاتالوگ خالی، مقصدهای ۳ تا ۵، حذف مقصد ناشناخته، افت تعداد و فقدان مقصد ضروری آزموده شدند. مسیر ۴ یا ۵ مقصدی در fixture عمومی توسعه عرضه نمی‌شود. دامنهٔ کاربرد این رندر فعلاً نمونهٔ محلی است.
- Chrome در ده ترکیب پنج Preset و روز و شب، عرض‌های ۳۲۰، ۳۹۰، ۷۶۸ و ۱۲۸۰، RTL، فوکوس، لمس ۴۴ پیکسلی، جست‌وجو و کنترل تغییر تم دوباره موفق بود. نسبت‌های پالت مؤثر در مرورگر بررسی شدند. در ترکیب کارت افقی آزاد و شیشه‌ای با رنگ صریح شب، شدت ۰، ۵۰ و ۱۰۰ بررسی شد و پیکسل‌های داخل عکس در هر سه برابر بودند. بنر، تصاویر دسته‌های شب و نشانگر مقصد فعال پس از مقایسهٔ دور اول اصلاح شدند.
- پس از اصلاح globals، کپی LF با lockfile ثابت دوباره `lint`، `typecheck`، `test`، `build`، `audit` و `audit --prod` را با خروجی صفر گذراند. هر دو audit بدون یافته بودند. محتوای build فروشگاه به پوسته و فونت محلی محدود ماند و دارایی و ماژول نمونه در آن مشاهده نشد. مجموعه‌های یکپارچهٔ PostgreSQL این نوبت به CI سپرده شدند.
- انتشار با کنترل مسیرها، diff، metadata و فایل‌های PNG بررسی شد. بلوک جانبی مرجع برای انتشار حذف شد و برابری تمام پیکسل‌ها با پیوست تأیید شد. شواهد خانه شامل تصویر واقعی روز و شب و اختلاف‌های ثبت‌شده با مرجع است. آزمون WebView، صفحه‌خوان و طرح نهایی دیگر صفحات در این مرحله انجام نشدند. گام بعد بررسی CI روی SHA تحویل و بازبینی سپهر روی PR است.

## ۲۰۲۶-۱۲-۲۷ | Phase 02.E.3.4.C.1 — پذیرش خانهٔ Storefront

- شاخهٔ `phase/02-e-3-4-c` و PR باز شمارهٔ ۲۲ در آغاز روی `f58077e6c594dfc87bbb96257e9ef507a9c099da` بودند. پیاده‌سازی به ردیف‌های افقی خانه، نمونهٔ توسعه، آزمون و CI محدود شد. [تصاویر ۳۹۰×۸۴۴ و دستورهای اجرای محلی](evidence/phase-02-e-3-4-c-1/README.md) در مخزن آمده‌اند.
- بررسی اول در Windows شامل `typecheck`، `build`، `test` (۲۰ API و ۳ Console)، `audit` و `audit --prod` با خروجی صفر بود. `lint` در checkout دارای CRLF روی فایل‌های قدیمی خطا داد. اجرای همان فرمان در کپی LF با `install --frozen-lockfile` موفق بود. هر دو ممیزی یافته‌ای گزارش نکردند.
- در دور اول مرورگر، تداخل پورت Vite و بازنویسی چیدمان آزمایشی دسته‌ها در Floating Glass اصلاح شدند. مکث ماوس و ادامهٔ اسکرول بعد از درگ دوباره بررسی شدند و مقدار مورد انتظار `backdrop-filter` در آزمون سبک اصلاح شد. نصب Chromium Playwright روی Windows با HTTP 403 مواجه شد. آزمون محلی از Chrome نصب‌شده استفاده می‌کند. Firefox و WebKit Playwright نصب شدند.
- پس از ثابت کردن قاب ارزیابی و انتظار برای آماده‌شدن فونت و decode عکس‌ها، مقایسهٔ پیکسل‌های داخل هر چهار عکس در همهٔ شدت‌های ۰ تا ۱۰۰ و هر دو حالت موفق شد. اجرای کامل Chrome و آزمون مخفی بودن اسکرول‌بار و چرخهٔ RTL در Firefox و WebKit با خروجی صفر پایان یافتند.

### DOUBLE CHECK — PASS برای پذیرش محلی

- دامنهٔ diff با AGENTS.md، تصمیم D-007 و معماری Visual Builder تطبیق داده شد. بررسی دوم پاک‌سازی شنونده‌ها و تایمر، توقف با کاهش حرکت و از دست رفتن فوکوس پنجره، حفظ پیمایش بومی و بازفعال شدن ردیف پس از بازگشت به خانه را پوشش داد. هیچ مسیر آزمایشی یا دارایی نمونه در build تولید Storefront پیدا نشد.
- در کپی مستقل LF، `lint`، `typecheck`، `build`، `test`، `audit` و `audit --prod` دوباره با خروجی صفر پایان یافتند. `test:browser` با `SEPHERIX_BROWSER=chrome` و `STOREFRONT_CROSS_BROWSER=1` نیز دوباره در هر سه موتور موفق شد. ورودی لمس و wheel در مرورگر شبیه‌سازی شد.
- ده PNG از نظر ابعاد، وجود کنترل آزمایشی در قاب، ساختار فایل و دادهٔ جانبی قابل انتشار بررسی شدند. اسکن مسیرها، الگوهای secret، هویت GitHub noreply و `git diff --cached --check` انجام شد. پیش‌نمایش `http://127.0.0.1:5174/` در پایان بازبینی پاسخ ۲۰۰ داد.
- پذیرش روی دستگاه و Telegram WebView در دامنهٔ این فاز نبود. وضعیت CI انتشار از [PR شمارهٔ ۲۲](https://github.com/Sepehr312/SEPHERIX/pull/22/checks) روی SHA شاخه قابل پیگیری است. مرحلهٔ بعد بازبینی سپهر است.

#### بازبینی پس از نخستین CI

- [CI روی `a6525c5`](https://github.com/Sepehr312/SEPHERIX/actions/runs/52096289591) نصب، lint، typecheck، build، test و آزمون‌های integration و tenancy را گذراند. Chromium روی Linux در شدت ۱ روز شرط برابری دقیق پیکسل‌ها را رد کرد. مقایسه به آستانهٔ عددی اختلاف RGB و سهم پیکسل‌های دارای اختلاف محسوس تغییر کرد. بررسی نبود فیلتر روی عکس و لایه‌های محتوا و آزمون کنترل با تاری عمدی ۲ پیکسلی هم اضافه شدند. کد و تصاویر Storefront در این اصلاح تغییر نکردند.
- `test:browser` با Chrome، Firefox و WebKit در checkout و سپس در کپی LF با خروجی صفر تکرار شد. مقایسهٔ نسخهٔ تار در هر دو حالت، افت وضوح هر چهار عکس را تشخیص داد. `lint` روی LF و هر دو فرمان ممیزی دوباره خروجی صفر دادند. بازبینی diff، اسکن انتشار و بررسی قالب روی اصلاح آزمون و دو سند انجام شدند.

## ۲۰۲۶-۱۲-۲۷ | Phase 02.E.3.4.D — بازطراحی خانهٔ فروشگاه فیزیکی

- فاز از `main` پاک روی `d81ec4aba6d2985675bbad8ef153af130808efc4` و شاخهٔ تازهٔ `phase/02-e-3-4-d` آغاز شد. D-008 در `docs/decision-log.md` و بخش ۸ `AGENTS.md` قاعدهٔ تنظیمات محدود را ثبت می‌کنند.
- پنج Preset نسخهٔ ۱ در Registry آزمایشی و رندرر مشترک Preview Model 3 اضافه شدند. تنظیمات پیشرفته روی Presetهای جدید رد می‌شوند. سازگاری resolve و رندر نسخه‌های تاریخی برقرار است. انتخاب‌گر توسعه فقط پنج قالب تازه، نام فروشگاه، رنگ‌بندی، حالت نمایش و ترتیب ناوبری را عرضه می‌کند. جزئیات و مقایسهٔ روز و شب در [شواهد مرورگر](evidence/phase-02-e-3-4-d/README.md) ثبت می‌شوند.
- دور اول `typecheck`، `build`، `test`، `audit` و `audit --prod` موفق بودند. مرورگر Chrome، Firefox و WebKit آزمون‌های مربوط را گذراندند. در بررسی بصری، عرض ستون متن سه بنر اصلاح شد. نصب تازهٔ migration روی PostgreSQL 17 ایزوله موفق بود. `test:integration` و `test:tenancy` به‌ترتیب ۱ و ۱۴ آزمون را گذراندند. زیرآزمون مرورگر `test:auth` در دور اول با تداخل پورت ۵۲۸۱ روبه‌رو شد.

### DOUBLE CHECK — PASS برای تحویل محلی

- diff با D-008، حدود خانهٔ فیزیکی و قرارداد نسخه‌دار سنجیده شد. آزمون Registry بازتولید override تاریخی، رد تنظیمات پیشرفته روی قالب جدید و رد انتخاب قالب فیزیکی روی نوع دیجیتال را پوشش داد. کد fixture در build تولید Storefront وارد نمی‌شود.
- پس از اصلاح بنر، کنترل اسلاید Campaign و نوار تصویری Boutique بازبینی شدند. `test:browser` دوباره با خروجی صفر روی Chrome و با بررسی RTL و اسکرول در Firefox و WebKit پایان یافت. آزمون جدید ۱۰ ترکیب روز و شب، جست‌وجو، افزودن آزمایشی به سبد، ثابت‌ماندن ناوبری، ۳ تا ۵ مقصد و پنج کنترل تنظیمات را پوشش داد. ده PNG نهایی با ابعاد ۳۹۰×۸۴۴ بررسی شدند و فقط chunkهای IHDR، IDAT و IEND دارند.
- روی کپی LF با نصب lockfile ثابت، `lint`، `typecheck`، `build`، `test` با ۲۱ آزمون API و ۳ آزمون Console و هر دو `audit` با خروجی صفر تمام شدند. ممیزی وابستگی‌ها مورد شناخته‌شده‌ای گزارش نکرد. `test:console` در Chrome با ۷۰ چیدمان صفحه، ۱۰ پنل ایجاد، ۳۰ چیدمان Forge و ۲۲ بررسی axe موفق بود.
- اجرای مجدد `test:integration`، `test:tenancy` و `test:auth` با PostgreSQL 17 ایزوله به‌ترتیب ۱، ۱۴ و ۱۱ آزمون موفق داشت. زیرآزمون مرورگرِ auth پس از آزادشدن پورت موفق بود. اسکن انتشار فرادادهٔ PNG، هویت noreply، مسیرها و الگوهای اسرار را در diff بررسی می‌کند.
- پیش‌نمایش لوپ‌بک `http://127.0.0.1:5174/` با پاسخ ۲۰۰ فعال است. این مرحله از دادهٔ مصنوعی استفاده کرد و پذیرش روی Telegram WebView واقعی در دامنهٔ این بازطراحی محلی نبود. نتیجهٔ CI روی SHA تحویل در PR بررسی می‌شود. گام بعد بازبینی سپهر است.

## ۲۰۲۶-۱۲-۲۷ | Phase 02.E.3.4.D — بازطراحی نهایی با پنج صنف نمونه

- ادامهٔ PR شمارهٔ ۲۴ از شاخهٔ پاک `phase/02-e-3-4-d` روی `894725aa25bc3112198b00fea0f611844c66b25e` انجام شد. `main` روی `d81ec4aba6d2985675bbad8ef153af130808efc4` بود. D-009 در تصمیم‌نامه و نسخهٔ ۱٫۵ AGENTS ثبت شد.
- نسخهٔ `2.0.0` پنج قالب به Registry و Preview اضافه شد. نسخهٔ `1.0.0` با توکن‌ها و رفتار قبلی resolve می‌شود. رنگ‌های پیش‌فرض به نسخهٔ قالب تعلق دارند. محتوای آزمایشی صنف فقط در ماژول دادهٔ پیش‌نمایش قرار دارد. جست‌وجو و محصولات، مقصدهای قابل اجرای افزودهٔ ناوبری‌اند.
- دور اولیهٔ ساخت و آزمون واحد و هر دو ممیزی اجرا شدند. در بازبینی اولیهٔ بصری از دارایی‌های مستقل، کادرهای پنج صنف کنترل شدند. آزمون جدید پیکربندی پنج مقصد، پذیرش ناخواستهٔ مقصد نسخهٔ جدید روی نسخهٔ قدیمی را آشکار کرد. بررسی ۳۲۰ پیکسل هم سرریز انتخاب‌گر را نشان داد. اعتبارسنجی Registry و عرض کنترل اصلاح شدند و بازآزمایی نهایی در جریان است.

### DOUBLE CHECK — PASS برای تحویل محلی نهایی

- diff نهایی با D-009، نسخه‌های دقیق Registry و دامنهٔ خانه تطبیق داده شد. آزمون Registry بازتولید پالت نسخهٔ پیشین، فعال‌بودن دو مقصد اضافه فقط در نسخهٔ جدید، رد تنظیمات پیشرفته و رد انتخاب قالب فیزیکی برای پروژهٔ دیجیتال را گذراند. تصاویر نمونه و کاتالوگ‌های آزمایشی در build تولید Storefront حاضر نبودند.
- `test:browser` در Chrome هر پنج خانه در روز و شب، جست‌وجو، سبد پیش‌نمایش، ناوبری ثابت با ۳ تا ۵ مقصد و حالت خودکار را گذراند. اسکرول مخفی و حلقهٔ RTL در Firefox و WebKit هم موفق بودند. بازبینی بصری مجدد با [ده PNG و مقایسهٔ مرجع](evidence/phase-02-e-3-4-d-final/README.md) ثبت شد. ابعاد تمام PNGها ۳۹۰×۸۴۴ است. PNGها فقط chunkهای ضروری و JPEGها فقط سربرگ JFIF دارند.
- روی کپی LF با lockfile ثابت، `lint`، `typecheck`، `build`، `test` با ۲۱ آزمون API و ۳ آزمون Console، و هر دو `audit` و `audit --prod` با خروجی صفر اجرا شدند. هیچ یافتهٔ شناخته‌شده‌ای در ممیزی وابستگی‌ها گزارش نشد.
- `test:auth`، `test:integration` و `test:tenancy` روی PostgreSQL 17 ایزوله به‌ترتیب ۱۱، ۱ و ۱۴ آزمون موفق داشتند. آزمون مرورگر Console نیز ۷۰ چیدمان صفحه، ۱۰ پنل ایجاد، ۳۰ چیدمان Forge و ۲۲ بررسی axe را گذراند. اسکن انتشار روی مسیرها، محتوای افزوده، فرادادهٔ تصویر و هویت noreply انجام شد.
- هر پنج قالب روی `http://127.0.0.1:5174/` در دسترس‌اند. پذیرش WebView واقعی در دامنهٔ بازبینی محلی نبود. PR شمارهٔ ۲۴ و CI روی SHA تحویل مرجع بازبینی سپهرند. ادغام پس از تأیید بصری سپهر انجام می‌شود.

## ۲۰۲۶-۱۲-۲۷ | Phase 02.E.3.4.D.1 — تطبیق Essential با مرجع

- از شاخهٔ پاک PR شمارهٔ ۲۴ روی `7a1fbb7aa9981e838f4fba16bc11a35ae77f5021` آغاز شد. طبق درخواست سپهر فقط Essential نسخهٔ جاری بررسی شد. [برش مصوب، اسکرین‌شات و هم‌پوشانی ۵۰٪](evidence/phase-02-e-3-4-d-1/README.md) همراه با اندازه‌های قبل و بعد و تفاوت‌های باقی‌مانده ثبت شدند.
- اصلاح به CSS نسخهٔ جاری Essential، دادهٔ نمونه و شاخه‌های مشروط رندرر مشترک محدود است. سه عکس مستقل دفتر و خودنویس اضافه شدند. موقعیت هدر، بنر، دسته‌ها، کارت و نوار پایین با برش ۳۹۰×۸۴۴ سنجیده شد. ESLint، Prettier، typecheck و build بستهٔ Storefront در بررسی اولیه موفق بودند.

### DOUBLE CHECK — PASS برای تحویل محلی Essential

- پس از دیدن overlay نخست، موقعیت متن و سطح رنگی CTA بنر اصلاح و هر سه PNG نهایی در اندازهٔ دقیق ۳۹۰×۸۴۴ تأیید شدند. اسکرین‌شات دوم از Chrome با رابط واقعی ثبت شد. کد، دامنهٔ تطبیق و فرادادهٔ تصاویر انتشار بررسی شدند.
- Chrome روی عرض‌های ۳۲۰، ۳۹۰ و ۷۶۸ در روز و شب، RTL، نبود سرریز افقی، جست‌وجوی دسته، افزودن به سبد نمونه و ناوبری را گذراند. اختلاف زاویهٔ محصولات، فونت و آیکون‌های دارای کارکرد در گزارش بصری ثبت شد. ارزیابی روی Telegram WebView واقعی در دامنهٔ این اصلاح نبود.
- پیش‌نمایش محلی `http://127.0.0.1:5174/?preset=essential&clean` فعال است. گام بعد بازبینی سه تصویر و تأیید بصری سپهر روی PR شمارهٔ ۲۴ است.

## ۲۰۲۶-۱۲-۲۸ | Phase 02.E.3.4.D.1 — اصلاح دقیق Essential در PR #24

- شروع از شاخهٔ پاک `phase/02-e-3-4-d` روی `8ae106d`. مرجع قطعی [reference.png](evidence/phase-02-e-3-4-d-1/reference.png) با ابعاد ۳۹۰×۸۴۴ است. محدوده فقط Essential نسخهٔ ۲ و دادهٔ نمونهٔ آن بود.
- در `apps/storefront/src/sample-assets` سه PNG از مرجع استخراج شدند. قاب بنر از مبدأ (۰، ۱۳۶) و بخش عکاسی هر کارت از مبدأ (۱۱، ۵۱۱) و (۲۰۳، ۵۱۱) برداشته شد. زمینهٔ پشت متن و کنترل‌های بنر و جای دو قلب با زمینهٔ مجاور پر شدند. متن، CTA، نشانگرهای بنر و آیکون‌ها در `storefront.tsx` و `physical-home.css` رندر می‌شوند. `sample.tsx` کنترل‌های غیرفعال حساب، اعلان و علاقه‌مندی را فقط برای پیش‌نمایش نمونهٔ Essential فعال می‌کند. `sample-catalogs.ts` عنوان بنر و نام خودکار را با مرجع منطبق می‌کند.
- بررسی اولیه با Chrome و مقایسهٔ هدر، جست‌وجو، بنر، دسته‌ها، کارت‌ها و نوار پایین انجام شد. پس از اولین رندر، شکست تیتر، مختصات نشانگرها، زمینهٔ بنر و تراز و حاشیهٔ کارت‌ها اصلاح شدند. چک هندسه در عرض ۳۲۰ نزدیکی تیتر به عکس را نشان داد و اندازهٔ قلم در عرض باریک اصلاح شد. اجرای پیش‌فرض Playwright به بستهٔ Chromium نصب‌نشده برخورد کرد. اجرای بعدی با `SEPHERIX_BROWSER=chrome` از Chrome نصب‌شده استفاده کرد. بررسی typecheck و build اولیه خروجی صفر داشت.

### DOUBLE CHECK — PASS برای تحویل محلی

- در مقایسهٔ نهایی کنار هم، روی سه ناحیهٔ عکاسی دست‌نخورده، میانگین اختلاف مطلق کانال‌های RGB در قاب ۳۹۰×۸۴۴ برای هر سه عکس صفر بود. ناحیه‌ها برای بنر (۵، ۱۴۲) تا (۲۴۴، ۳۳۰)، برای خودکار (۱۳، ۵۴۲) تا (۱۸۳، ۶۳۹) و برای دفتر (۲۰۵، ۵۴۲) تا (۳۷۷، ۶۳۹) بودند. هشت اسکرین‌شات روز و شب چهار قالب دیگر از نظر فایل با رندر پیش از تغییر یکسان بودند. اسکرین‌شات‌های محلی و تصویر کنارهم در `%TEMP%/sepherix-essential-pr24-result` هستند.
- `test:browser` با Chrome بررسی خانه‌های روز و شب، غیرفعال بودن حساب/اعلان/علاقه‌مندی، تراز راست کارت، جست‌وجو، سبد آزمایشی، ناوبری و هندسهٔ ۳۲۰ پیکسل را اجرا کرد. `STOREFRONT_CROSS_BROWSER=1` آزمون اسکرول RTL در Firefox و WebKit را نیز اجرا کرد. بررسی جداگانهٔ هندسه و سرریز در عرض‌های ۳۲۰، ۳۹۰، ۵۲۰ و ۷۶۸ در حالت روز و شب موفق بود.
- ESLint برای Storefront، Prettier برای فایل‌های تغییرکرده، `pnpm typecheck`، `pnpm build` و `pnpm test` با ۲۱ آزمون API و ۳ آزمون Console خروجی صفر داشتند. build انتشار Storefront از نظر فایل‌های عکس نمونه و متن کنترل‌های آزمایشی بررسی شد. بازبینی diff با D-008 و D-009 و بررسی مسیرها، فرادادهٔ PNG و هویت انتشار Git انجام شد.
- شکل دقیق برخی خطوط آیکون‌ها و حروف رندرشده با تصویر مرجع تفاوت جزئی دارد. مرجع فقط روز است. WebView واقعی در دامنهٔ این اصلاح محلی نبود و آزمون پذیرش روی آن انجام نشد. اجرای محلی از ریشه با `npx.cmd --yes pnpm@10.32.1 --filter @sepherix/storefront dev --host 127.0.0.1 --port 5174` در PowerShell یا `pnpm --filter @sepherix/storefront dev --host 127.0.0.1 --port 5174` در bash و مسیر `/?preset=essential&clean` است. گام بعد بازبینی بصری سپهر در PR #24 است.
