# Phase 02.D.2 — API پیش‌نویس Forge

هر دو مسیر `GET /api/console/projects/{projectId}/draft` و `PUT /api/console/projects/{projectId}/draft` به نشست معتبر Console و مالکیت فعال پروژه نیاز دارند. سرور tenant را از شناسهٔ کاربر احرازشده و پروژه پیدا می‌کند. Forge در PostgreSQL مالکیت را دوباره کنترل می‌کند و در تراکنش ذخیره، ردیف‌های مجوز و پروژه را قفل می‌کند. پروژهٔ ناموجود، خارج از scope یا متعلق به عضویت Staff پاسخ یکسان `404` دارد. پاسخ‌ها `Cache-Control: no-store` دارند.

## خواندن و ذخیره

برای پروژهٔ قدیمی که مالک هنوز انتخابی ثبت نکرده، GET پاسخ `{"revision":0,"projectType":null,"configuration":null}` می‌دهد. GET و PUT موفق برای پروژهٔ پیکربندی‌شده، revision جاری یا ثبت‌شده، نوع و پیکربندی نرمال‌شدهٔ همان snapshot را برمی‌گردانند. پیکربندی شامل ارجاع‌های نسخه‌دار قالب، هسته، renderer، تم و ماژول، نسخه‌های schema و تنظیمات است.

برای PUT، مرورگر باید Origin دقیق Console، کوکی نشست و هدر `X-CSRF-Token` از `GET /api/console/session` را بفرستد. بدنهٔ JSON حداکثر ۳۲ کیبی‌بایت است و فقط `expectedRevision` و `selection` دارد. نمونهٔ نخستین انتخاب:

```json
{
  "expectedRevision": 0,
  "selection": {
    "templateRef": { "id": "telegram-digital-store", "version": "1.0.0" },
    "themeRef": { "id": "store-default", "version": "1.0.0" },
    "rendererRef": { "id": "telegram-storefront", "version": "1.0.0" },
    "moduleRefs": [{ "id": "digital", "version": "1.0.0" }],
    "settings": { "template": { "displayName": "فروشگاه نمونه" } }
  }
}
```

Registry نسخه‌ها، سازگاری و تنظیمات را بررسی می‌کند و نوع را از قالب استخراج می‌کند. نخستین ثبت موفق نوع `physical`، `digital` یا `services` را تثبیت می‌کند. ثبت با بیش از یک ماژول دامنه، تغییر نوع تثبیت‌شده و ثبت `logoAssetId` رد می‌شوند. هر ثبت موفق snapshot تازه می‌سازد و تاریخچهٔ قبلی حفظ می‌شود. GET فقط head جاری را ارائه می‌کند.

| وضعیت | علت                                                              |
| ----- | ---------------------------------------------------------------- |
| `200` | خواندن یا ذخیرهٔ موفق                                            |
| `401` | نشست نامعتبر، منقضی یا لغوشده                                    |
| `403` | رد Origin یا CSRF                                                |
| `404` | پروژه ناموجود یا دسترسی مالک احراز نشده                          |
| `409` | `DRAFT_REVISION_CONFLICT` همراه `correlationId`                  |
| `422` | ورودی معنایی نامعتبر همراه `code`، `fieldPath` و `correlationId` |

JSON خراب و بدنهٔ بزرگ‌تر از سقف به‌ترتیب در سطح HTTP با `400` و `413` رد می‌شوند. پس از قطع پاسخ PUT، ابتدا GET را اجرا کنید. اگر تغییر ثبت شده، همان revision و پیکربندی بازیابی می‌شود. اگر revision جلو رفته و پیکربندی متفاوت است، وضعیت جاری را با تغییرات محلی تطبیق دهید. تکرار PUT با revision قدیمی `409` می‌دهد و snapshot اضافی نمی‌سازد.

## بازتولید آزمون

نقش‌ها و migrationها را طبق [CI](../.github/workflows/ci.yml) روی PostgreSQL 17 آزمایشی اعمال کنید. از ریشه، با pnpm 10.32.1 فرمان‌های `pnpm --filter @sepherix/api test:tenancy` و `pnpm --filter @sepherix/api test:auth` را اجرا کنید. با `SEPHERIX_BROWSER_AUTH=1`، آزمون مرورگری احراز هویت نیز فعال می‌شود. آزمون auth از OIDC مصنوعی استفاده می‌کند و قطع سوکت پس از commit را روی HTTP واقعی شبیه‌سازی می‌کند. آزمون tenancy، rollback پس از خطای درج و تغییرناپذیری snapshot را در PostgreSQL می‌سنجد.
