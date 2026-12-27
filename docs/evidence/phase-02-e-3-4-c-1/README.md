# پذیرش خانهٔ Storefront

مبنای فاز 02.E.3.4.C.1، کامیت `f58077e6c594dfc87bbb96257e9ef507a9c099da` در PR شمارهٔ ۲۲ است.

## تصاویر مرورگر

هر تصویر پنجرهٔ ۳۹۰×۸۴۴ را از ابتدای صفحه، با محتوای نمونهٔ نوشتار و انتخاب‌گرهای آزمایشگاه پنهان ثبت می‌کند. نوار پایین در نماهای بلندتر با ادامهٔ اسکرول عمودی دیده می‌شود. برای ثبت قاب ثابت، مرورگر در حالت کاهش حرکت اجرا شد.

| Preset            | روز                                | شب                               |
| ----------------- | ---------------------------------- | -------------------------------- |
| Pure Minimal      | [روز](pure-minimal-light.png)      | [شب](pure-minimal-dark.png)      |
| Floating Glass    | [روز](floating-glass-light.png)    | [شب](floating-glass-dark.png)    |
| Editorial Premium | [روز](editorial-premium-light.png) | [شب](editorial-premium-dark.png) |
| Compact           | [روز](compact-light.png)           | [شب](compact-dark.png)           |
| Showcase          | [روز](showcase-light.png)          | [شب](showcase-dark.png)          |

## اجرای محلی

پس از نصب وابستگی‌ها با lockfile، دستورها را از ریشهٔ مخزن اجرا کنید.

```powershell
npx.cmd --yes pnpm@10.32.1 --filter @sepherix/storefront exec playwright install chromium
npx.cmd --yes pnpm@10.32.1 --filter @sepherix/storefront test:browser
npx.cmd --yes pnpm@10.32.1 --filter @sepherix/storefront dev
```

```bash
npx --yes pnpm@10.32.1 --filter @sepherix/storefront exec playwright install chromium
npx --yes pnpm@10.32.1 --filter @sepherix/storefront test:browser
npx --yes pnpm@10.32.1 --filter @sepherix/storefront dev
```

آزمون سرور Vite خود را روی loopback باز و بسته می‌کند. برای ذخیرهٔ PNGها، `STOREFRONT_SCREENSHOTS` را روی مسیر مطلق پوشهٔ خروجی بگذارید. `SEPHERIX_BROWSER=chrome` اجرای آزمون با Chrome نصب‌شده را ممکن می‌کند. CI با `STOREFRONT_CROSS_BROWSER=1` آزمون مخفی بودن اسکرول‌بار و چرخهٔ RTL را در Firefox و WebKit نیز اجرا می‌کند. برای اجرای محلی این دو بررسی، نام مرورگرها را به فرمان نصب Playwright اضافه کنید. پیش‌نمایش جداگانهٔ سپهر روی `http://127.0.0.1:5174/?clean` در دسترس است. پارامتر `preset` ظاهر را انتخاب می‌کند و دکمهٔ داخل ویترین حالت روز و شب را تغییر می‌دهد.

## دامنهٔ پذیرش

- حرکت خودکار در خانه به ردیف دسته‌ها و محصولات در چیدمان افقی محدود است. در RTL کارت‌ها هر چهار ثانیه یک گام به راست حرکت می‌کنند و پس از انتها ردیف از ابتدا ادامه می‌یابد. حرکت حین تعامل مکث می‌کند و با ترجیح کاهش حرکت خاموش است.
- پوشش مرورگر شامل ده ترکیب Preset و حالت، چهار عرض، درگ ماوس، ورودی افقی wheel، لمس شبیه‌سازی‌شده، مکث و تکرار RTL و سه تا پنج مقصد است. دو مقصد اضافه از fixture توسعه می‌آیند و محتوای آزمایشی قابل بازشدن دارند.
- آزمون، اثر مستقل چیدمان کارت، جداکننده، رنگ، شیشه و ناوبری را از روی سبک محاسبه‌شده می‌سنجد. پیکسل‌های داخل هر چهار عکس محصول در شدت‌های صحیح صفر تا صد در هر دو حالت با شدت صفر مقایسه می‌شوند. حد اختلاف میانگین کانال RGB برابر ۰٫۶ از ۲۵۵ است و حداکثر ۰٫۵٪ از پیکسل‌ها می‌توانند در یک کانال بیش از ۸ واحد اختلاف داشته باشند. خود عکس و لایه‌های محتوای کارت نباید فیلتر داشته باشند. یک نمونه با تاری عمدی ۲ پیکسلی تأیید می‌کند که مقایسه افت وضوح را رد می‌کند.
