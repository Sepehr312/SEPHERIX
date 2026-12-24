# Phase 01.A — ورود تلگرام، نشست و شروع کار

**وضعیت** Accepted برای انتخاب Telegram OIDC در Console · دستور سپهر در Phase 01.B. جزئیات ورود، مدت نشست و بازیابی باز هستند.

## Console

پیشنهاد، Telegram OIDC Authorization Code با PKCE S256 و callback سروری Fastify است. client اختصاصی پلتفرم با callback دقیق در BotFather و محیط مستقل. Console و API از دید مرورگر در یک origin قرار گیرند. این توپولوژی پیشنهادی برای مرورگر است و انتخاب میزبانی باز می‌ماند.

1. شروع ورود یک challenge کوتاه‌عمر سمت سرور با state تصادفی، verifier و مقصد داخلی allowlist ایجاد می‌کند. cookie موقت host-only، HttpOnly، Secure و SameSite=Lax تلاش را به مرورگر متصل می‌کند. scope اولیه `openid` است. برای عنوان نمایشی، `profile` فقط در صورت نیاز. شماره، اجازهٔ پیام و wallet درخواست نمی‌شوند.
2. callback ابتدا state، مرورگر، زمان و یک‌بارمصرف بودن را بررسی می‌کند. state با مصرف اتمیک قفل می‌شود. code فقط از Backend با client credential و PKCE exchange می‌شود. خطای موقت با شروع ورود تازه بازیابی می‌شود. callback بدون cache، بدون asset خارجی و با `Referrer-Policy: no-referrer` و هدایت فوری به URL داخلی پاک. code و state در access log ثبت نشوند.
3. کتابخانهٔ معتبر OIDC با discovery و JWKS از issuer مورد اعتماد، امضای ID token با الگوریتم مجاز، issuer، audience، subject، exp و اعتبار زمانی را بررسی کند. endpoint از claim کنترل‌شده توسط کاربر انتخاب نشود. در صورت استفاده از nonce، ارسال و تطبیق دقیق الزامی است. مثال code-flow و discovery فعلی رفتار nonce را صریحاً تأیید نمی‌کنند. Gate محیط آزمایشی برای بررسی رفتار کتابخانه و Telegram ثبت شود. state متصل به مرورگر و PKCE S256 در هر صورت اجباری‌اند. Telegram اکنون UserInfo جداگانه ندارد. از درخواست UserInfo صرف‌نظر شود.
4. (issuer, sub) تأییدشده برای lookup حساب یا ثبت‌نام اتمیک به‌کار رود. uniqueness از ایجاد دو حساب در ورود هم‌زمان جلوگیری می‌کند. حساب disabled و تلاش نامعتبر نشست دریافت نمی‌کنند. پس از ورود شناسه نشست تازه صادر و توکن‌های تلگرام از حافظه درخواست خارج شوند.

مزیت redirect سروری، کنترل challenge و نگهداری credential در Backend است. هزینه، ثبت دامنه و callback و وابستگی ورود به دسترس‌پذیری Telegram است. Login Library رسمی مسیر popup دارد و نیازمند بررسی سازگاری browser policy است. Widget قدیمی برای پروژهٔ جدید پیشنهاد نمی‌شود. انتقال حساب Console بین clientهای مختلف و بازیابی در صورت فقدان حساب Telegram پیش از Pilot احتیاج به رویهٔ تأیید مالک دارد.

## Buyer در Telegram Mini App

این قرارداد برای Runtime/Telegram در فاز 03 است. storefront مقدار خام `Telegram.WebApp.initData` را در بدنهٔ POST به backend همان storefront می‌فرستد. نامک عمومی فقط مسیر lookup است. سرور ابتدا اتصال فعال و bot مجاز را از registry اتصال پیدا می‌کند، با credential همان bot و روش رسمی Telegram داده را اعتبارسنجی می‌کند، سپس `user.id` را در scope همان پروژه resolve می‌کند. `initDataUnsafe` و اطلاعات ارسال‌شده جداگانه از دادهٔ معتبر ورودی احراز نیستند. parsing سخت‌گیرانه، محدودیت اندازه، رد کلید تکراری، اعتبارسنجی schema و مقایسهٔ ثابت‌زمان در مسیر HMAC لازم است. تایید با Ed25519 رسمی برای حالتی که backend نباید bot token داشته باشد گزینهٔ بررسی مجدد است.

پیشنهاد freshness برای exchange پنج دقیقه با حداکثر skew آیندهٔ ۳۰ ثانیه است. بعد از اعتبارسنجی کامل، اثرانگشت احراز دادهٔ امضاشده در scope محیط و bot برای یک بار مصرف با قید یکتا ثبت شود. از encoding خام درخواست برای کلید replay استفاده نشود. پذیرش و ایجاد نشست اتمیک و مهلت نگهداری replay حداقل تا پایان پنجرهٔ پذیرش است. اگر پاسخ موفق از دست رفت، cookie موجود برای بازیابی نشست بررسی شود و در فقدان آن Mini App مجدداً از Telegram باز شود. عمر نشست از پنجرهٔ bootstrap مستقل است. خریدار فقط principal پروژهٔ مقصد می‌گیرد و پیوند خودکار بین `sub` و شناسهٔ Mini App در این طراحی وجود ندارد.

## نشست و کنترل‌های مشترک

- نشست opaque با شناسهٔ تصادفی قوی، digest در PostgreSQL، زمان صدور/آخرین فعالیت/انقضای مطلق/لغو و نوع principal. برای Buyer محدودهٔ اتصال/پروژه ثبت شود. رکورد نشست Console فقط به user و رکورد Buyer فقط به customer همان پروژه ارجاع دهد. نقش از نشست استخراج نمی‌شود و دسترسی بر اساس state فعلی بررسی می‌شود.
- دو cookie با نام و audience مجزا، `__Host-`، Secure، HttpOnly، Path=/ و بدون Domain. SameSite=Lax برای originهای مرورگری مستقل پیشنهاد می‌شود. رفتار WebView و Telegram Web پیش از تصویب مسیر Buyer آزموده شود. مسیر در browser فاقد cookie پشتیبانی‌شده به‌صورت امن متوقف شود و انتخاب fallback جداگانه تصویب شود.
- برای درخواست تغییر وضعیت، روش HTTP مناسب، رد Origin نامعتبر و CSRF token متصل به نشست، حتی با SameSite. نشست‌ها در TLS، فاقد CORS عمومی یا wildcard با credential. شناسه نشست در URL، localStorage یا log قرار نگیرد. خطاها کم‌جزئیات و عملیات ورود محدودسازی نرخ داشته باشند.
- پیشنهاد اولیه Console با idle سی دقیقه و absolute دوازده ساعت، Buyer با idle پانزده دقیقه و absolute دو ساعت. deadline مطلق تمدید نشود. تغییر سطح اعتماد یا ورود دوباره شناسه را عوض کند. خروج، خروج همه دستگاه‌ها و غیرفعال‌سازی حساب لغو سمت سرور دارند. لغو عضویت از درخواست بعدی اعمال شود. اعطای Admin فقط مسیر عملیاتی و audit، با احراز اضافهٔ مستقل برای عملیات مدیریتی پیش از فعال شدن. جزئیات عامل دوم و بازیابی نیازمند تصویب است.
- audit با actor ID، action، scope، outcome، timestamp و correlation ID، بدون raw token یا دادهٔ شخصی غیرضروری. retention نشست، challenge، replay و audit سیاست جدا از نگهداری دادهٔ تجاری دارد و پیش از اجرا تعیین می‌شود.

## مسیر کاربر و اولین پروژه

ورود فارسی RTL ← تأیید در Telegram ← بازگشت Console. برای کاربر جدید، حساب در اولین احراز معتبر ایجاد و صفحهٔ شروع نمایش داده می‌شود. کاربر دارای عضویت مستقیماً فهرست کسب‌وکارها و پروژه‌های مجاز را می‌بیند. دعوت کارکنان در صورت تصویب از مسیر مستقل، بدون اعطای خودکار نقش و با پذیرش در حساب مورد نظر.

فرم نام کسب‌وکار و پروژه را می‌گیرد. ایجاد اولین Tenant، عضویت مالک و پروژهٔ Draft، همراه audit و کلید idempotency وابسته به کاربر و payload، در یک تراکنش است. درخواست هم‌زمان همان عملیات به همان نتیجه می‌رسد. برای جلوگیری از دو onboarding اولیه با دو کلید، تحت قفل ردیف کاربر وجود عضویت/نتیجهٔ قبلی دوباره بررسی شود. کاربر دارای Tenant برای پروژهٔ بعدی مسیر مجاز همان Tenant را طی کند. شکست تراکنش دادهٔ ناقص باقی نمی‌گذارد. قطعی شبکه یا انقضای ورود باعث اعطای دسترسی ضمنی نمی‌شود. حالت loading، انصراف، خطای ورود و خطای قابل retry پیام جدا دارند. بعد از ساخت، صفحهٔ پروژه فقط گام بعدِ در دسترس را نشان می‌دهد. انتخاب قالب و Preview در فاز Forge، اتصال bot در فاز Runtime و فعال‌سازی طبق Billing انجام می‌شوند.

**باز برای تأیید** دامنه و جزئیات پیاده‌سازی OIDC، سیاست ثبت‌نام، دوره نشست‌ها، روش بازیابی و عامل دوم مدیر، دعوت کارکنان، پشتیبانی WebView و انتخاب روش اعتبارسنجی Buyer پس از آزمون سازگاری.

## منابع رسمی بررسی‌شده

- [Telegram Login](https://core.telegram.org/bots/telegram-login)، [Telegram OIDC Discovery](https://oauth.telegram.org/.well-known/openid-configuration)، [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation)، [OAuth Security BCP](https://www.rfc-editor.org/rfc/rfc9700)
- [Telegram Mini Apps](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)، [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)، [OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

شواهد اجرای این فاز در [گزارش پیشرفت](../progress.md) و [راهنمای زیرساخت پایگاه داده](../phase-01b-database.md) ثبت شده‌اند.
