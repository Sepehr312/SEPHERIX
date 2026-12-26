# SEPHERIX — معماری اجرایی MVP و نقشه راه Codex

**نسخه:** v0.1.0 / پیش‌نویس اجرایی برای بررسی مالک — ۲۰۲۶-۱۲-۲۵  
**وضعیت:** محدوده محصول مصوب است؛ انتخاب‌های فنی جدید در این سند پیشنهاد اجرایی هستند، نه تغییر خودکار تصمیم‌های مالک.  
**مرجع تصمیم‌ها:** [تصمیم‌نامه](decision-log.md) (D-001، D-002، M-001، M-003، M-004).

## ۱. هدف و مرز محصول

SEPHERIX سرویسی SaaS برای ساخت، شخصی‌سازی، پیش‌نمایش، خرید اشتراک و راه‌اندازی ربات‌ها و Mini Appهای مشتریان است. MVP شامل سه نوع مستقل فروشگاه تلگرام است: محصولات فیزیکی، محصولات دیجیتال و خدمات. هدف MVP اثبات مسیر کامل مالک فروشگاه و خریدار است؛ نه تولید مجموعه‌ای از نمایش‌های مستقل یا ساخت تمام محصولات آینده.

### محدوده مصوب
- قابلیت انتخاب قالب فروشگاه، تغییر ظاهر و پیش‌نمایش رایگان.
- کاتالوگ، دسته‌بندی، سبد خرید، مدیریت سفارش‌ها و مشتریان، پنل مالک فروشگاه.
- طبق M-004 هر پروژه دقیقاً یک نوع فروشگاه و ماژول دامنهٔ متناظر روی هستهٔ مشترک Commerce دارد. هر Tenant می‌تواند در آینده پروژه‌های مستقل با انواع متفاوت داشته باشد.
- اتصال ربات، Mini App و مدیریت اشتراک/فعال‌سازی پروژه.
- تلگرام تنها پیام‌رسان قابل عرضه در MVP. پروتکل پیام‌رسان در دامنه فروشگاه جاسازی نمی‌شود.

### خارج از MVP (فعلاً)
رزرو، اشتراک کانال، منو، فرم‌ساز مستقل، پشتیبانی مستقل، مدیریت فایل مستقل، بازارچه، AI، پیام‌رسان‌های دیگر، فروش سورس خودکار، ویرایشگر درگ‌اند‌دراپ پیشرفته، اجرای کد افزونه‌های ناشناس، میکروسرویس‌ها، Kubernetes، قیمت‌گذاری یا مالیات چندکشوری. فرم اختصاصی ساده برای محصول خدماتی جزو فروشگاه است، نه محصول مستقل فرم‌ساز.

## ۲. تصمیم‌های معماری پیشنهادی

| شناسه | تصمیم اجرایی | دلیل / مرز |
|---|---|---|
| ADR-01 | Modular Monolith روی یک Backend به‌عنوان نقطه آغاز | اجزای دامنه از هم جدا، استقرار و هزینه اولیه پایین؛ استخراج سرویس تنها با نیاز اثبات‌شده |
| ADR-02 | Shared Multi-tenant Runtime با پیکربندی نسخه‌بندی‌شده | برای مشتری جدید کد یا کانتینر جدا ساخته نمی‌شود؛ سفارشی‌سازی از طریق تنظیمات، ماژول و قالب کنترل‌شده |
| ADR-03 | PostgreSQL مشترک با جداسازی منطقی Tenant/Project | مالکیت داده در مدل، محدودیت‌های پایگاه داده و بررسی سمت سرور؛ انتشار عمومی فقط پس از تست منفی جداسازی |
| ADR-04 | پیام‌رسان و پرداخت از طریق Adapter | مدل سفارش، محصول و اشتراک نباید وابسته به SDK تلگرام یا بانک خاص باشد |
| ADR-05 | پیش‌نمایش جدا از حالت عملیاتی | یک renderer مشترک و config نسخه‌بندی‌شده؛ عدم ارسال پیام واقعی، ثبت سفارش واقعی یا پرداخت واقعی در Preview |
| ADR-06 | تسویه فروشگاه جدا از Billing SEPHERIX | اشتراک SEPHERIX و مبلغ خرید محصولات مشتریان دو دامنه، دو دفتر تراکنش و دو جریان دسترسی مستقل هستند |
| ADR-07 | نسخه اولیه Windows/Linux-friendly با pnpm و Docker Compose | توسعه محلی بدون خرید هاست؛ محیط آزمایشی HTTPS قبل از اتصال واقعی تلگرام |

پیشنهاد ADR-02 به این معنی است که Forge «تولید سورس جداگانه برای هر فروشگاه» نیست؛ پیکربندی قابل اجرا و معتبر، مستقل از برند و پیام‌رسان تولید/اعتبارسنجی می‌کند. قرارداد خروجی سورس سفارشی استثنایی در مدل تجاری، فعلاً خارج از مسیر عادی MVP است.

## ۳. نمای معماری

```mermaid
flowchart TD
  Owner[مالک فروشگاه] --> Console[Console - React]
  Buyer[خریدار] --> TG[Telegram bot / Mini App]
  TG --> UI[Storefront - React]
  UI --> API[Fastify API]
  Console --> API
  TG --> Adapter[Telegram adapter / webhook]
  Adapter --> API
  API --> Identity[Identity / Tenancy / RBAC]
  API --> Forge[Forge / Config Lifecycle]
  Forge --> Registry[Registry / Modules / Themes]
  API --> Runtime[Runtime / Entitlements]
  Runtime --> Store[Commerce core + extensions]
  Store --> Payments[Buyer payment adapter]
  API --> Billing[SEPHERIX Billing]
  Identity --> PG[(PostgreSQL)]
  Forge --> PG
  Registry --> PG
  Runtime --> PG
  Store --> PG
  Payments --> PG
  Billing --> PG
  Store --> Storage[(Private object storage)]
  API --> Worker[Jobs / outbox as needed]
```

همه جعبه‌های دامنه Backend در آغاز ماژول‌های یک برنامه‌اند، نه میکروسرویس‌های مستقل. Worker در زمان نیاز به کار پس‌زمینه (outbox، ارسال پیام، تسویه، انقضا) اضافه می‌شود و همان قراردادهای دامنه را به‌کار می‌برد. ذخیره فایل خصوصی در توسعه می‌تواند Adapter محلی داشته باشد؛ نوع سرویس نهایی هنوز انتخاب نشده است.

## ۴. اجزای سیستم و مسئولیت‌ها

| جزء | مسئولیت | نباید مسئول آن باشد |
|---|---|---|
| Console | ورود مالک، ساخت پروژه، انتخاب قالب/ماژول، ویرایش ظاهر، پیش‌نمایش، اشتراک، مدیریت فروشگاه | اجرای منطق پرداخت/مجوز در مرورگر |
| Registry | فهرست نسخه‌بندی‌شده قالب، تم، ماژول، schema، وابستگی‌ها و سازگاری | داده سفارش و مجوز کاربران |
| Forge | اعتبارسنجی انتخاب‌ها و config، ساخت/ذخیره Draft، تولید نسخه قابل انتشار و Rollback | شارژ پرداخت، مدیریت سفارش، اتصال مستقیم به Telegram |
| Runtime | resolve پروژه/کانال، بارگذاری نسخه منتشرشده، کنترل entitlement، اجرای مسیردهی | تولید فایل پروژه برای هر مشتری |
| Commerce | کاتالوگ، مشتری، سبد، سفارش و قراردادهای checkout/fulfillment | صورتحساب اشتراک SEPHERIX |
| Billing | طرح، نرخ و quote سمت سرور، صورتحساب پلتفرم، دوره اشتراک، entitlement، تمدید و تعلیق | مبلغ خرید خریدار، موجودی کالا |
| Buyer Payments | ثبت تلاش پرداخت و تأیید معتبر آن، provider routing، refund/reconciliation | تغییر مستقیم وضعیت اشتراک پلتفرم |
| Channel Adapter | ترجمه هویت، webhook، فرمان ربات و اعلان‌ها به قراردادهای داخلی | پیاده‌سازی منطق تجاری برای هر پیام‌رسان |
| Admin Platform | نظارت پلتفرم، مدیریت فعال‌سازی/تعلیق و پشتیبانی با audit | دسترسی ضمنی و بدون لاگ به داده مشتریان |

### فناوری‌های مصوب و ابزارهای پیشنهادی
- TypeScript strict، Node.js + Fastify، React + Vite + Tailwind، PostgreSQL، pnpm workspace، Docker Compose.
- پیشنهاد اجرا: `ESLint`، `Prettier`، `Vitest` و Playwright در فاز E2E؛ JSON Schema یا schema validator مشترک برای اعتبارسنجی مرزهای API. نسخه‌های سازگار، موجود و پایدار در Phase 00 انتخاب و با lockfile تثبیت شوند.
- ORM/migration tool در Phase 01 با ADR مشخص شود؛ Phase 00 فقط DB smoke واقعی لازم دارد. از افزودن ORM، Redis یا ابزارهای متعدد قبل از نیاز روشن خودداری شود.

## ۵. ساختار Monorepo پیشنهادی

```text
sepherix/
├── AGENTS.md
├── README.md
├── docs/
│   ├── decision-log.md
│   ├── architecture.md
│   ├── adr/
│   ├── progress.md
│   └── runbooks/
├── apps/
│   ├── api/                 # Fastify; backend domains and integrations
│   │   └── src/modules/    # identity, tenancy, registry, forge, runtime, commerce, billing
│   ├── console/             # owner + platform administration UI
│   └── storefront/          # storefront UI; Telegram Mini App + preview
├── packages/
│   ├── contracts/           # schema/types and adapter ports, browser-safe subset
│   ├── ui/                  # shared design primitives + tokens, when actually needed
│   └── config/              # shared TS / lint config, as needed
├── infra/                   # compose and operational helpers
├── .env.example
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── package.json
```

در Phase 00 فقط سه app اسکلت، contracts حداقلی در صورت استفاده و تنظیمات مشترک ضروری؛ از ساخت پوشه خالی یا کد نمایشی خارج از هدف خودداری شود. API در Backend ترکیب می‌شود؛ UI و SDK پیام‌رسان حق import کردن secrets یا پیاده‌سازی DB را ندارند. Shared packages نباید مسیر میان‌بری برای شکستن مرزبندی دامنه‌ها شوند.

## ۶. گردش کار صاحب فروشگاه

1. ورود به Console و ایجاد فضای مالکیت/پروژه. در MVP ورود با تلگرام؛ طراحی روش ورود وب از مسیر معتبر Telegram و session کوتاه عمر/امن در Phase 01.
2. انتخاب یکی از سه قالب تعیین‌کنندهٔ نوع پروژه؛ ایجاد Draft و شخصی‌سازی با design tokens و فیلدهای schema کنترل‌شده.
3. Preview با همان renderer فروشگاه؛ داده نمونه، محیط جدا و بدون درخواست مالی یا پیام واقعی. تغییرات Draft به Live سرایت نکند.
4. انتخاب اشتراک و دریافت quote سمت سرور (نوع پروژه، مدت، قیمت راه‌اندازی). مبلغ و واحد پول snapshot می‌شود؛ قیمت هنوز تعیین نشده است.
5. اتصال ربات متعلق به مشتری از طریق اطلاعات/مجوز معتبر و بررسی سرور؛ روش onboarding اولیه پیشنهادی: ورود امن token BotFather به محیط سرور، اعتبارسنجی bot identity، webhook و لینک Mini App بدون چاپ یا بازگرداندن token. اتوماسیون BotFather خارج از MVP است.
6. پس از تأیید پرداخت و بررسی موفق provisioning، نسخه Live فعال و آغاز دوره اشتراک در همان نقطه ثبت شود. اگر فعال‌سازی شکست خورد، دوره شروع نشود؛ retry/reconciliation و اطلاع به مالک. هیچ وضعیت فعال با callback مرورگر یا mock production ایجاد نشود.
7. دسترسی مالک به پنل محصول، سفارش، مشتری و تنظیمات؛ کنترل نقش در سرور. تغییر Draft و publish بعدی بدون تغییر کد/استقرار پروژه؛ نسخه قبلی قابل برگشت.
8. پایان اشتراک: تعلیق فوری سرویس عملیاتی طبق تصمیم مالک، ۷ روز مهلت تمدید. داده حفظ می‌شود و تمدید داده‌هارا دوباره فعال می‌کند. مبدأ ۶۰ روز نگهداری و قواعد دقیق export/حذف نیازمند تصمیم پیش از سیاست اجرایی؛ پاک‌سازی خودکار داده واقعی تا تثبیت سیاست غیرفعال.

## ۷. نوع انحصاری فروشگاه و هستهٔ مشترک Commerce

Registry نوع هر قالب را اعلام می‌کند. Forge پس از بررسی scope پروژه، نوع ذخیره‌شده را با قالب، ماژول دامنه و تنظیمات تطبیق می‌دهد. ترکیب هر دو یا هر سه نوع و ناسازگاری قالب با نوع در Backend رد می‌شوند. Runtime قبل از فعال‌سازی و هنگام resolve پروژه، انطباق snapshot با نوع پروژه را بررسی می‌کند. Commerce نوع قلم را از دادهٔ معتبر پروژه و کاتالوگ کنترل می‌کند؛ قلم نامنطبق وارد سبد، سفارش یا مسیر تحویل نمی‌شود. مسیر پیشنهادی Draftهای قدیمی و ماتریس آزمون در [ADR Registry](adr/phase-02c1-registry.md) آمده‌اند.

هسته Commerce: `Product` با شناسه، نوع، وضعیت، عنوان، تصاویر و قیمت؛ `Category`؛ `Cart`؛ `Order` + snapshot آیتم‌ها؛ مشتری و رویداد وضعیت. ماژول فقط نوع و policy مختص خود را از طریق قراردادهای دامنه اضافه می‌کند: schema اعتبارسنجی/داده اختصاصی، capability، شرایط checkout، قواعد تحویل و محاسبه هزینه مجاز. نوع جدید نباید هسته را به زنجیره شرط‌های نامحدود وابسته کند. نسخه‌ای از هر ماژول در config ثبت شود؛ قابلیت entitlement در backend enforce شود.

| ماژول | قابلیت نسخه اول | تحویل/وضعیت |
|---|---|---|
| Physical | کالای دارای موجودی، SKU/تنوع ساده، آدرس و اطلاعات ارسال، هزینه ارسال با روش قابل تنظیم | رزرو/کسر موجودی تراکنشی، مراحل آماده‌سازی/ارسال/تحویل، شماره رهگیری دستی پیشنهادی |
| Digital | محصول قابل دانلود و asset خصوصی | فقط پس از تأیید معتبر پرداخت، دسترسی محدود به خریدار و لینک امن زمان‌دار؛ لغو دسترسی/استرداد مطابق سیاست فروشگاه |
| Service | محصول خدماتی، فرم مختصر قابل تنظیم، داده سفارش و وضعیت درخواست | ثبت درخواست، بررسی/انجام توسط مالک، وضعیت و پیام اطلاع‌رسانی؛ قیمت و مراحل توافقی هنوز نیازمند تعریف دقیق |

**پیشنهاد نسخه اول checkout:** هسته سبد کالاهای گوناگون را نمایش می‌دهد اما checkout به واحدهای سازگار از نظر دسته پرداخت، ارز و شرایط تحویل تفکیک می‌شود. از ترکیب اقلامی که روش پرداخت یا نوع تسویه متفاوت دارند در یک تراکنش اجتناب شود. هر بخش قابل پرداخت و تطبیق مستقل باشد. UX دقیق و قواعد چندسفارش قبل از Phase 05 تصویب شود.

قیمت، تخفیف (اگر اضافه شد)، هزینه ارسال، مالیات (اگر الزام حقوقی دارد)، ارز و availability سرورمحور باشند؛ مبلغ کلاینت پذیرفته نشود. اعداد پولی به واحد صحیح کوچک‌تر ارز یا مقدار صحیح Stars ثبت شوند؛ محاسبه با floating-point پول ممنوع. قیمت، محصول و شرایط تحویل در آیتم سفارش snapshot شود. سفارش پرداخت‌نشده حق تحویل فایل ندارد. در رقابت روی موجودی، انجام تراکنش و بررسی هم‌زمانی ضروری است.

## ۸. مدل داده پیشنهادی (مفهومی، نه migration نهایی)

| گروه | موجودیت‌ها / قیود |
|---|---|
| مالکیت | User/Identity, Tenant, TenantMembership, Project؛ رابطه عضویت با نقش و وضعیت؛ project متعلق به یک tenant |
| کانال | ChannelConnection (provider, external_bot_id, project_id, secret_ref, status)؛ شناسه bot یکتا و webhook routing قابل کنترل |
| Registry/Forge | TemplateVersion, ModuleVersion, ThemeVersion, ProjectConfigVersion, PublishedConfigPointer؛ immutable snapshot و validation پیش از publish |
| Billing پلتفرم | PlanVersion, Quote, PlatformInvoice, PlatformPayment, Subscription, Entitlement؛ تاریخ شروع پس از موفقیت activation، وضعیت و تاریخچه مجزا |
| Commerce | StoreCustomer, Category, Product, ProductVariant, Inventory, Cart, CartItem, Order, OrderItem, Address, Shipment, ServiceRequest, DigitalAsset, DeliveryGrant |
| پرداخت خریدار | Checkout, BuyerPaymentAttempt, PaymentEvent, Refund؛ unique provider transaction/event IDs per connection و idempotency |
| عملیات | WebhookInbox, OutboxJob, AuditLog؛ خطای retry، correlation_id، redaction و retention |

هر ردیف دارای داده خصوصی مشتری، در سطح مناسب tenant/project scope دارد. repository یا service API باید context معتبر دریافت کند؛ داده‌های project با tenant رابطه و قید سازگار داشته باشند. FKs و unique indexهای composite متناسب با scope طراحی شوند تا داده‌های دو پروژه ناخواسته مرتبط نشوند. tenant/project از هویت و membership/channel ارتباط معتبر resolve می‌شود، نه از یک شناسه خام دلخواه HTTP. PostgreSQL RLS به‌عنوان دفاع تکمیلی در ADR-03 ارزیابی شود، نه جایگزین کنترل دسترسی. تست دسترسی متقاطع برای هر API حساس الزامی است.

حالت‌های نمونه (پیشنهادی):
- Project: `draft -> provisioning -> active -> suspended`؛ `provisioning_failed` برای بازیابی، `archived` در فرایند مدیریت داده.
- Subscription: `pending_activation -> active -> expired/suspended -> active` در تمدید معتبر. `canceled` و نگهداری داده با سیاست نهایی.
- Order: `pending_payment -> paid -> processing -> fulfilled`؛ وضعیت cancel/refund و fulfillment state با قواعد نوع محصول. Refund مستقل؛ سفارش نباید به‌واسطه callback مرورگر paid شود.
- Draft/Published config جدا؛ publish pointer اتمیک و immutable revision؛ داده‌های سفارش از config rollback حذف نشوند.

## ۹. Telegram، پرداخت و امنیت

### الزامات واقعی Telegram
- `initData` باید در سرور طبق مستند رسمی و token مربوط به همان bot اعتبارسنجی شود، زمان اعتبار بررسی شود و `initDataUnsafe` احراز هویت تلقی نشود. شناسه Telegram به‌تنهایی مجوز مدیریت tenant نیست.
- برای webhook از HTTPS و secret مستقل هر اتصال استفاده شود؛ کنترل header و mapping داخلی اتصال، deduplication بر اساس شناسه اتصال و update ID، پردازش ناکام قابل retry. مرحله توسعه محلی از fixture یا bot تست کنترل‌شده استفاده می‌کند.
- معامله کالا/خدمت دیجیتال در bot یا Mini App از Telegram Stars (`XTR`) تبعیت می‌کند؛ تأیید checkout کافی نیست، موفقیت پرداخت باید توسط رویداد معتبر پردازش شود و شناسه charge برای تطبیق/بازپرداخت ذخیره شود. نوع خدمت با دیجیتال/فیزیکی بودن واقعی تعیین شود، نه صرفاً عنوان آن.
- روش پرداخت اقلام فیزیکی و خدمات فیزیکی از مسیر مجاز مربوط و provider قابل پشتیبانی انتخاب می‌شود. ارائه‌دهنده، بازار هدف و شرایط کسب‌وکار باز است؛ قبل از فعال‌سازی تجاری باید با مستندات Telegram، شرایط provider و ضوابط محل فعالیت تطبیق داده شود. برای خود اشتراک SaaS نیز اگر داخل Telegram فروخته شود، نوع دیجیتال بودن و الزام Stars جداگانه بررسی/رعایت شود.
- آزمایش پرداخت: Adapter آزمایشی فقط در محیط توسعه/preview، سپس محیط آزمایشی معتبر Telegram/provider؛ عملیات مالی واقعی و دسترسی فایل در prod به mock وابسته نباشد. قیمت‌گذاری Star یا provider در این سند تعیین نشده است.

### امنیت و دسترسی پیشنهادی
- نقش‌های پیشنهادی: Platform Admin، Tenant Owner، Store Staff (دسترسی محدود)، Buyer. تفکیک principal و scope؛ عملیات پلتفرم همراه audit و حداقل دسترسی. فعال‌سازی entitlement سمت سرور، نه feature toggle صرف در UI.
- سشن با اعتبار محدود، cookie امن/HttpOnly در وب در صورت انتخاب روش cookie و CSRF mitigation، محدودسازی rate، اعتبارسنجی ورودی، CORS محدود، TLS در محیط واقعی. ورود تلگرام و جلسات متعدد با تست منفی بررسی شوند.
- token ربات، webhook secret و provider credentials فقط در backend/secret storage؛ رمزنگاری at rest با کلید جدا از داده، عدم ثبت در log/URL/frontend/commit، rotation و revoke. مسیر webhook دارای شناسه غیرمحرمانه/opaque است؛ token ربات در URL عمومی قرار نمی‌گیرد.
- فایل‌های دیجیتال در storage خصوصی؛ لینک کوتاه‌عمر فقط پس از بررسی مالکیت سفارش و entitlement، کنترل نوع/اندازه فایل، ضد بدافزار قبل از Pilot و log دسترسی. هیچ public bucket برای فروش فایل خصوصی.
- Idempotency در پرداخت، سفارش، webhook و تحویل؛ outbox/inbox با unique constraints و retry محدود؛ تراکنش DB برای عملیات مالی/موجودی. جلوگیری از fulfillment قبل از commit موفق.
- اطلاعات مشتریان در لاگ redact و policy backup/restore/retention طراحی شود؛ staging جدا از production و تست با داده مصنوعی. برای انتشار عمومی، تهدیدشناسی و تست امنیتی مستقل از صرفاً lint/build لازم است.

منابع رسمی بررسی‌شده در ۲۰۲۶-۱۲-۲۵:
- Telegram Mini Apps / Validating data: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
- Telegram Bot API / setWebhook: https://core.telegram.org/bots/api#setwebhook
- Telegram Payments for Digital Goods and Services: https://core.telegram.org/bots/payments-stars
- Telegram Bot Payments for physical offerings: https://core.telegram.org/bots/payments

## ۱۰. نقشه راه مرحله‌به‌مرحله Codex

هر فاز به یک یا چند task کوچک و قابل آزمون تقسیم می‌شود. Codex فقط فاز دستور داده‌شده را انجام دهد. عبور به فاز بعدی منوط به نتیجه قابل اثبات و تأیید مالک است. هیچ بازه زمانی بدون ظرفیت تیم/نتیجه آزمون وعده داده نمی‌شود.

| فاز | خروجی اصلی | معیار پذیرش و توقف |
|---|---|---|
| 00 — Foundation | Monorepo، app skeleton، PostgreSQL محلی، lint/typecheck/test/build، docs، AGENTS.md | اجرای واقعی دستورها؛ `health/live` و `health/ready` با آزمون؛ README نصب در Windows و Linux؛ عدم نیاز به credential واقعی |
| 01 — Identity & Tenancy | مدل مالکیت و membership، DB migrations، auth/session، RBAC، audit اولیه | دو tenant واقعی تست؛ دسترسی متقاطع، session نامعتبر و نقش ناکافی رد شوند؛ test fixtures بدون credential واقعی |
| 02 — Registry / Forge | سه قالب مستقل، manifest ماژول، config version، Draft، theme و preview | پذیرش هر سه نوع در پروژهٔ مستقل، رد هر سه جفت و ترکیب سه‌تایی در Backend، تغییر Draft بدون تأثیر بر Live؛ renderer مشترک و preview غیرعملیاتی |
| 03 — Telegram / Runtime | channel port، Telegram adapter، webhook، auth Mini App، resolve پروژه، lifecycle provisioning آزمایشی | اتصال bot تست با تأیید مالک یا fixtures؛ webhook تکراری بی‌اثر؛ mapping صحیح tenant؛ نمایش storefront و قطع دسترسی public هنگام تعلیق، mock صرفاً در dev/test |
| 04.A — Commerce Core | CRUD کاتالوگ و دسته، مشتری و سفارش، سبد، پنل و API؛ checkout آزمایشی | سناریو خرید از محصول تا سفارش؛ قیمت server-calculated؛ دسترسی دوسویه مالک/خریدار با scope درست |
| 04.B — Physical | variant/stock، ارسال، مدیریت سفارش فیزیکی | جلوگیری از oversell، آدرس/وضعیت ارسال و رهگیری برای tenant درست؛ checkout تست |
| 04.C — Digital | asset خصوصی، grant و fulfillment بعد از پرداخت معتبر آزمایشی | سفارش پرداخت‌نشده فایل نگیرد؛ کاربر/tenant دیگر رد؛ retry پرداخت و تحویل تکرار نشود |
| 04.D — Services | فرم اختصاصی ساده و پیگیری درخواست/سفارش | validation فرم، وضعیت درخواست، مدیریت مالک؛ رد قلم و عملیات خدمات در پروژهٔ فیزیکی یا دیجیتال |
| 05.A — SaaS Billing | quotes، اشتراک، entitlement، activation/renewal/expiry، مهلت ۷روزه و پنل billing | تست شروع پس از provisioning موفق، خطای activation بدون شروع اشتراک، تمدید/تعلیق، جلوگیری از double activation. قیمت/روش پرداخت prod پس از موافقت مالک |
| 05.B — Buyer Payments | مسیرهای پرداخت مستقل بر اساس نوع کالا/ارز، Telegram Stars و adapter پرداخت سازگار، refund و reconciliation | تست provider sandbox با تأیید مالک؛ رویداد معتبر پرداخت و idempotency، checkout ناسازگار تقسیم یا رد؛ mock در prod ممنوع |
| 06 — Hardening & Pilot | E2E، بررسی امنیت، observability، backup/restore، runbook deploy/rollback، آزمایش محدود با دو فروشگاه | دو پروژه مستقل بدون استقرار کد جدا؛ از registration تا purchase و fulfillment موفق؛ تعلیق/تمدید صحیح؛ تست Telegram واقعی محدود؛ approval انتشار |

وابستگی: `00 → 01 → 02 → 03 → 04.A → 04.B/04.C/04.D → 05.A/05.B → 06`؛ کار روی checkout در 04 با Adapter fake و fixture، نه پول واقعی. در Phase 03 activation آزمایشی از طریق interface محدود به محیط dev/test؛ Phase 05.A رفتار واقعی را جایگزین می‌کند. تنها بخش‌های واقعاً مستقل بعد از تثبیت API می‌توانند موازی اجرا شوند. وجود mock نشانه آمادگی prod نیست.

## ۱۱. معیار موفقیت MVP نهایی

- مالک A و مالک B از یک runtime مشترک دو فروشگاه مستقل با تنظیمات و نوع پروژهٔ مستقل می‌سازند. تلاش هر نقش برای خواندن/نوشتن داده پروژه دیگر با سرور رد می‌شود.
- مالک از انتخاب قالب تا Preview، اتصال ربات، ثبت/تأیید پرداخت اشتراک و فعال‌سازی موفق مطابق سیاست تجاری پیش می‌رود؛ پنل مدیریت پروژه و فروشگاه فعال می‌شود.
- خریدار از طریق bot/Mini App واقعی به storefront صحیح دسترسی دارد و سناریوهای فیزیکی، دیجیتال و خدماتی هرکدام در پروژهٔ مستقل با روش پرداخت مجاز و fulfillment مناسب در محیط آزمایشی معتبر اجرا می‌شوند. در Pilot در صورت تأیید مالک، آزمون محدود واقعی انجام می‌شود.
- هر ماژول غیرمجاز از API و رابط غیرفعال است، نه صرفاً مخفی. پرداخت و پیام تکراری موجب تراکنش یا تحویل دوباره نمی‌شود. قیمت سمت سرور و موجودی سازگار است.
- رویداد انقضا فروشگاه را تعلیق و تمدید معتبر آن را بازیابی می‌کند؛ داده و سیاست نگهداری حفظ می‌شود. backup/restore و rollback به‌صورت واقعی تمرین شده‌اند.
- گزارش آزمون‌ها، شکاف‌ها و تأیید مالک؛ بدون ریسک اعلام‌نشده بحرانی. «آماده MVP آزمایشی» با «آماده عرضه عمومی» متفاوت است.

## ۱۲. تصمیم‌های باز و Gate آن‌ها

| تصمیم | زمان نهایی‌سازی |
|---|---|
| روش ورود Console و چرخه احراز هویت Telegram وب | Phase 01، قبل از implementation auth |
| انتخاب ORM، مهاجرت و ارزیابی RLS | Phase 01 |
| جزئیات قرارداد config/module و رفتار disable با داده موجود | Phase 02، قبل از publish |
| روش اتصال BotFather، URL Mini App و محیط HTTPS آزمایشی | Phase 03؛ نیازمند دسترسی و bot تست |
| سیاست کالا/خدمات فیزیکی یا دیجیتال، سیاست checkout هر نوع، تحویل/مرجوعی و انقضای فایل | قبل از Phase 05؛ قواعد پایه در 04 طراحی شوند |
| قیمت واقعی، طرح، کیف پول/SPX (در صورت بازگشت به دامنه MVP)، ارز و روش تسویه اشتراک و خرید، provider و کشور بازار | قبل از Phase 05؛ با انتخاب مالک و بررسی رسمی شرایط موردنیاز |
| مبدأ ۶۰ روز نگهداری داده، تمدید پس از مهلت ۷ روز، حذف و export | قبل از فعال‌سازی حذف خودکار/Phase 05.A |
| انتخاب هسته لوگو از B-013، طراحی UI نهایی و رنگ خانواده محصول | Phase 02؛ تا آن زمان tokens موقت بدون تغییر نشان مصوب |
| سرویس میزبانی، دامنه، storage، secrets production و ظرفیت | پیش از Phase 06 |

**Phase 00 به هیچ‌یک از گزینه‌های باز وابسته نیست.** پس از تأیید مالک، Codex می‌تواند زیرساخت را محلی آغاز کند. هیچ کد production، حساب واقعی، یا استقرار عمومی در Phase 00 انجام نمی‌شود.
