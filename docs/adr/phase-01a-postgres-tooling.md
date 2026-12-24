# Phase 01.A — ORM و Migration

**وضعیت** Accepted · انتخاب Drizzle ORM/Kit با pg به دستور سپهر در Phase 01.B. نسخه‌های آزموده‌شده ORM 0.45.4، Kit 0.31.11 و pg 8.16.3 هستند.

## پیشنهاد

Drizzle ORM با adapter موجود `node-postgres` و Drizzle Kit، روی PostgreSQL 17 فعلی. دسترسی تایپ‌شده در ماژول‌های Backend می‌ماند. تراکنش و SQL پارامتری برای قیود و سیاست‌های PostgreSQL در دسترس‌اند. انتخاب نسخه پس از بررسی نسخهٔ پایدار و سازگاری با Nodeهای اعلام‌شده در `package.json` انجام می‌شود. مستندات جاری Drizzle نمونه‌های RC هم دارند. قابلیت‌های مورد نیاز باید روی نسخهٔ پایدار منتخب اثبات شوند.

| گزینه                | مزیت                                                                                  | هزینه                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Drizzle + Kit        | مدل TypeScript نزدیک SQL، استفاده از pg موجود، تولید و بازبینی SQL و migration سفارشی | نگهداری هماهنگی schema TypeScript، snapshot و SQL دستی و آزمون drift                                          |
| Prisma ORM + Migrate | client تولیدشده و گردش migration مستند، امکان سفارشی‌سازی SQL                         | schema و codegen مجزا، SQL دست‌نویس برای جزئیات خارج از مدل Prisma، Node 26 در ماتریس فعلی Prisma v7 درج نشده |
| Kysely + migrator    | query builder تایپ‌شده و کنترل صریح تراکنش و SQL                                      | migration و همگامی تایپ‌ها کار بیشتری می‌خواهد                                                                |
| pg + node-pg-migrate | کنترل مستقیم SQL و کوچک‌ترین تغییر نسبت به فاز صفر                                    | هزینهٔ بیشتر در mapping و نگهداری تایپ و قرارداد پرس‌وجو                                                      |

## گردش پیشنهادی

1. مدل در Backend، SQL ترتیبی و metadata تولیدشده کنار هم در Git. تولید با `drizzle-kit generate` در توسعه و بررسی SQL پیش از اعمال. برای grant، نقش، RLS یا قیود خارج از پوشش نسخهٔ منتخب، migration سفارشی در همان تاریخچه. SQL ثبت‌شده قرارداد اجرایی DB است.
2. اعمال با `drizzle-kit migrate` در مرحلهٔ مستقل و سریالی با credential مخصوص migration و ثبت نسخه و نتیجه. API با نقش محدود اجرا می‌شود. اجرای هم‌زمان چند migration runner در pipeline ممنوع است. `push` برای DB مشترک و production در این گردش جایی ندارد.
3. Migration اعمال‌شده immutable. تغییر ناسازگار با expand، backfill قابل تکرار، سپس contract پس از بررسی سازگاری و اجازهٔ جداگانه برای تغییر مخرب. پیش از انتشار، زمان lock و امکان توقف/بازیابی بررسی شود. پیش‌فرض بازیابی اصلاح روبه‌جلو و برای عملیات مخرب برنامهٔ backup/restore آزموده است.
4. Gate انتخاب نسخه و پیاده‌سازی: migration روی DB خالی و ارتقا با دادهٔ مصنوعی حفظ‌شده، اجرای دوباره، شکست عمدی و تطابق history/schema، بررسی drift شامل grants/policies از کاتالوگ PostgreSQL، و اثبات scope تراکنشی روی همان client با pg. اجرای readiness فاز صفر نیز باید حفظ شود.

**نتیجهٔ Phase 01.B** انتخاب ابزار تأیید و نسخه‌های پایدار روی PostgreSQL 17.7 آزموده شدند. نحوهٔ اجرای job سریالی در استقرار آینده در Gate همان محیط تعیین می‌شود.

## منابع رسمی بررسی‌شده

- [Drizzle و PostgreSQL](https://orm.drizzle.team/docs/get-started-postgresql)، [generate](https://orm.drizzle.team/docs/drizzle-kit-generate)، [migrate](https://orm.drizzle.team/docs/drizzle-kit-migrate)، [RLS در Drizzle](https://orm.drizzle.team/docs/rls)
- [Prisma Migrate](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/customizing-migrations)، [سازگاری Prisma](https://www.prisma.io/docs/orm/v7/reference/system-requirements)
- [Kysely migrations](https://kysely.dev/docs/migrations)، [node-pg-migrate](https://salsita.github.io/node-pg-migrate/)، [تراکنش node-postgres](https://node-postgres.com/features/transactions)

شواهد اجرای این فاز در [گزارش پیشرفت](../progress.md) و [راهنمای زیرساخت پایگاه داده](../phase-01b-database.md) ثبت شده‌اند.
