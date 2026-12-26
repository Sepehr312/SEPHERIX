# SEPHERIX — پرامپت آماده Codex: Phase 00 / Foundation

این فایل دستور عملیاتی فقط فاز ۰۰ است. `AGENTS.md` در ریشه repository مرجع واحد قوانین دائمی پروژه است و باید پیش از اجرا خوانده شود. اسناد `docs/decision-log.md` و `docs/architecture.md` مرجع تصمیم‌ها و نقشه راه هستند. در بسته شروع، این فایل در `tasks/PHASE-00.md` قرار دارد. هیچ‌یک از این فایل‌ها را بدون مجوز تغییر نده.

---

تو توسعه‌دهنده فنی پروژه SEPHERIX تحت مدیریت سپهر هستی. مأموریت فعلی: **Phase 00 — Foundation**. فقط زیرساخت پایه را ایجاد کن. محصول SEPHERIX یک پلتفرم SaaS برای ساخت و میزبانی ربات و Mini App است؛ MVP تلگرام طبق [M-004](../docs/decision-log.md) سه نوع مستقل فروشگاه فیزیکی، دیجیتال و خدمات دارد. هر پروژه یک نوع دارد و هستهٔ Commerce مشترک است. مدل اشتراک با پرداخت راه‌اندازی + دوره‌ای و preview رایگان مصوب است.

## ۱. قبل از تغییر هر فایل

1. ابتدا `AGENTS.md` ریشه repository، `docs/decision-log.md` و `docs/architecture.md` را بخوان و مقررات آن‌ها را رعایت کن. در صورت نبودن هر کدام، قبل از تغییر کد توقف کن و از مالک فایل لازم را بخواه. اگر سند یا دستور متعارض است، موضوع را گزارش کن؛ قوانین را تغییر نده.
2. پوشه جاری، `git status`، ساختار فایل‌ها، نسخه Node.js/pnpm/Git/Docker Compose و وضعیت نصب وابستگی‌ها را بررسی کن. اگر پوشه پروژه اشتباه یا حاوی پروژه نامرتبط است، قبل از ایجاد فایل/تغییر مخرب توقف کن. اگر repo موجود است، commit/branch و فایل‌های کاربر را حفظ کن.
3. برنامه کوتاه عملیات Phase 00 با فهرست خروجی‌ها و معیار پذیرش ارائه کن. اگر مانع نصب یا شبکه وجود دارد، محیط offline را گزارش کن؛ موفقیت غیرواقعی اعلام نکن و تنظیمات سیستم را بدون مجوز تغییر نده.

## ۲. حدود فاز و تکنولوژی

- معماری هدف Modular Monolith، Monorepo مبتنی بر pnpm، TypeScript strict، Node.js + Fastify، React + Vite + Tailwind و PostgreSQL با Docker Compose است.
- نسخه‌های پایدار، سازگار و قابل نصب همان محیط را انتخاب و با `packageManager` و lockfile ثبت کن؛ Node LTS سازگار را مستند کن. انتخاب نسخه‌های major غیرضروری یا وابستگی‌های مازاد ممنوع. از `latest` شناور در build قابل تکرار استفاده نکن.
- UI در این فاز فقط shell ساده قابل اجرا با عنوان پروژه و شناسه محیط توسعه؛ از بازطراحی لوگو، mockup نهایی و ساخت فروشگاه واقعی خودداری کن. از tokens موقت خنثی و RTL-safe استفاده کن؛ طراحی نام/لوگو B-013 را حدس نزن.

## ۳. تحویل Phase 00

- Root repo یا workspace موجود، `package.json`، `pnpm-workspace.yaml`، lockfile، تنظیمات TS strict مشترک، lint و format، تست‌های حداقلی واقعی، `.gitignore` و `.env.example` فاقد secrets.
- `apps/api`: Fastify، ساختار قابل توسعه به ماژول‌های دامنه؛ endpoint زنده بودن `GET /health/live` و آمادگی `GET /health/ready`. Readiness در محیط محلی اتصال واقعی PostgreSQL را بررسی کند و در نبود DB وضعیت غیرآماده داشته باشد؛ هیچ داده حساس در پاسخ یا log چاپ نشود. Graceful shutdown، log ساختاریافته و validation پایه env. Fastify را در تست بدون listen واقعی قابل سازوکار کن.
- `apps/console`: React + Vite + Tailwind، shell ساده با وضعیت development و route/root قابل رندر؛ قابلیت lint/typecheck/build.
- `apps/storefront`: React + Vite + Tailwind، shell مستقل برای فروشگاه/preview؛ اجرای development در پورت متفاوت. اتصال واقعی Telegram در این فاز ممنوع، fixture فقط اگر صریحاً dev/test است.
- `packages/contracts`: فقط در صورت مصرف واقعی حداقل قرارداد health مشترک؛ هیچ وابستگی محرمانه یا DB در frontend. تنظیمات مشترک فقط در صورت نیاز استخراج شوند. ساخت پوشه‌ها و فایل‌های خالی برای قابلیت‌های آینده ممنوع.
- Docker Compose برای PostgreSQL محلی (پورت توسعه قابل تنظیم، persistence مشخص، healthcheck، بدون دسترسی عمومی خارجی). تنظیمات development نمونه؛ credential پیش‌فرض فقط برای dev local و دور از secret واقعی. امکان اجرای Node بدون کانتینر برای dev. ابزار ORM و مدل‌های business در فاز 01.
- `docs/decision-log.md` و `docs/architecture.md` نسخه منطبق با ورودی؛ در صورت وجود نسخه معتبر حفظ شوند. `docs/progress.md` وضعیت Phase 00، یافته‌ها، دستورها و نتایج دقیق، blockers و گام بعد؛ ADR برای انتخاب ابزارهای پایه. README شامل پیش‌نیازها و دستورات قابل تکرار Windows PowerShell و Linux/bash.
- وجود `AGENTS.md` ریشه و مستندات مرجع را بررسی کن؛ آن‌ها را بازنویسی یا دوباره تولید نکن.

## ۴. معیار پذیرش / تست

اسکریپت‌های root با نام‌های مشخص زیر فراهم باشند (اگر اختلاف ابزار لازم است، معادل آن را توضیح بده):

```text
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm dev
```

- lockfile از نصب اولیه تولید و از نصب frozen دوباره اعتبارسنجی شود، در صورت امکان واقعی محیط.
- `docker compose` با مسیر فایل واقعی `config` را تأیید کند، DB local در صورت دسترسی Docker اجرا شود؛ health endpoint در نبود DB و هنگام اتصال موفق واقعاً آزمون شود. الزام Docker در مستندات روشن باشد؛ اگر Docker/شبکه unavailable است، قسمت blocked را با فرمان و خطای واقعی اعلام کن و pass جعلی نزن.
- تست API حداقل live و readiness ناکام، و readiness موفق در integration test با DB واقعی در صورت دسترسی. تست‌های UI حداقل smoke render واقعی یا build + browser check که نتیجه‌شان دقیق ثبت شده؛ صرف نمایش خروجی ساختگی «test passed» ممنوع.
- هیچ token/key واقعی یا وابستگی به Telegram/پرداخت برای اجرای Phase 00 لازم نباشد. secret scan ساده و `git status` نهایی تهیه کن.
- هر app در محیط توسعه بالا بیاید و پورت‌ها/URLهای واقعی README مشخص باشد؛ در صورت عدم امکان اجرای هم‌زمان، علت و روش دستی را بنویس.

## ۵. خارج از فاز

ورود و نشست واقعی کاربر، مدل domain چندمستاجری، migrations business، Registry کامل، Forge کامل، storefront واقعی، داشبورد فروشگاهی، اتصال Telegram واقعی، Billing، کیف پول، خرید/تسویه واقعی، ارسال پیام، پیاده‌سازی ماژول‌ها، انتخاب تعرفه، deploy و انتشار عمومی. این موارد فقط در فازهای خودشان و پس از تأیید انجام می‌شوند.

## ۶. قالب گزارش پایان

```text
PHASE: 00 — Foundation
STATUS: PASS | BLOCKED | PARTIAL
PROJECT PATH:
CHANGES:
IMPLEMENTED APPS:
TEST COMMANDS AND ACTUAL RESULTS:
LOCAL RUN COMMANDS AND URLS:
ISSUES / KNOWN GAPS:
ADR / DECISIONS MADE:
CHANGESET / GIT STATUS:
NEXT: Phase 01 (await owner approval)
```

در پایان توقف کن. خودکار به Phase 01 وارد نشو. اگر بخش‌هایی از معیار پذیرش اجرا نشد، وضعیت PARTIAL یا BLOCKED را صادقانه ثبت کن؛ قبل از رفع موانع فاز را تمام‌شده اعلام نکن.
