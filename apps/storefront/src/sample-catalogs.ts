import type { StorefrontModel } from "./model.ts";

type Theme = StorefrontModel["storefront"];
type Catalog = StorefrontModel["catalog"];
type Home = NonNullable<Theme["homePreset"]>;

const campaignEndsAt = Date.now() + (47 * 3600 + 23 * 60 + 8) * 1000;

export const sampleCatalogs = {
  essential: {
    name: "نوشتار",
    description: "فروشگاه لوازم تحریر و نوشت‌افزار",
    catalog: {
      banner: {
        title: "دفترهای یادداشت نوشتار",
        description: "همراه هر فکر و ایده",
        action: "مشاهده و خرید",
        categoryId: "notebooks",
        asset: "essential-hero",
      },
      categories: [
        { id: "notebooks", name: "دفتر و دفترچه", asset: "notebooks" },
        { id: "writing", name: "خودکار و قلم", asset: "writing" },
        { id: "desk", name: "لوازم میز", asset: "desk" },
        { id: "paper", name: "کاغذ و برگه", asset: "beige" },
      ],
      items: [
        {
          id: "green",
          name: "دفتر یادداشت کلاسیک",
          description: "۱۰۰ برگ، کاغذ باکیفیت",
          categoryId: "notebooks",
          asset: "essential-notebook",
          priceLabel: "۱۲۹٬۰۰۰ تومان",
        },
        {
          id: "pen",
          name: "خودنویس فلزی نوشتار",
          description: "نوک روان، بدنه مقاوم",
          categoryId: "writing",
          asset: "essential-pen",
          priceLabel: "۱۴۹٬۰۰۰ تومان",
        },
        {
          id: "holder",
          name: "جامدادی رومیزی",
          categoryId: "desk",
          asset: "holder",
          priceLabel: "۱۹۹٬۰۰۰ تومان",
        },
        {
          id: "beige",
          name: "دفتر یادداشت کرم",
          categoryId: "paper",
          asset: "beige",
          priceLabel: "۱۳۸٬۰۰۰ تومان",
        },
      ],
    },
  },
  premium: {
    name: "آورا",
    description: "فروشگاه تخصصی مراقبت از پوست و زیبایی",
    catalog: {
      banner: {
        title: "مراقبت حرفه‌ای برای پوستی درخشان",
        description: "با انتخاب‌های تخصصی آورا",
        action: "مشاهده محصولات",
        categoryId: "skin",
        asset: "beauty-hero",
      },
      categories: [
        { id: "skin", name: "مراقبت پوست", asset: "beauty-cream" },
        { id: "makeup", name: "آرایش", asset: "beauty-brush" },
        { id: "fragrance", name: "عطر و خوشبوکننده", asset: "beauty-perfume" },
      ],
      items: [
        {
          id: "cream",
          categoryId: "skin",
          name: "کرم مرطوب‌کننده آورا",
          description: "مناسب پوست خشک و حساس",
          asset: "beauty-cream",
          priceLabel: "۵۴۹٬۰۰۰ تومان",
        },
        {
          id: "serum",
          categoryId: "skin",
          name: "سرم هیالورونیک اسید آورا",
          description: "آبرسان و تقویت‌کننده پوست",
          asset: "beauty-serum",
          priceLabel: "۶۹۹٬۰۰۰ تومان",
        },
        {
          id: "brush",
          categoryId: "makeup",
          name: "براش آرایش آورا",
          asset: "beauty-brush",
          priceLabel: "۲۱۹٬۰۰۰ تومان",
        },
        {
          id: "perfume",
          categoryId: "fragrance",
          name: "عطر آورا",
          asset: "beauty-perfume",
          priceLabel: "۷۹۹٬۰۰۰ تومان",
        },
      ],
      feature: {
        title: "پیشنهاد ویژه آورا",
        description: "منتخب مراقبت روزانه پوست",
        asset: "beauty-hero",
        categoryId: "skin",
      },
    },
  },
  marketplace: {
    name: "تک‌زون",
    description: "فروشگاه آنلاین کالای دیجیتال",
    catalog: {
      categories: [
        { id: "audio", name: "هدفون", asset: "tech-earbuds" },
        { id: "phone", name: "موبایل", asset: "tech-phone" },
        { id: "accessory", name: "لوازم جانبی", asset: "tech-charger" },
      ],
      notice: "ارسال به سراسر کشور",
      items: [
        {
          id: "phone",
          categoryId: "phone",
          name: "موبایل تک‌زون X7",
          description: "حافظه ۲۵۶ گیگابایت",
          asset: "tech-phone",
          priceLabel: "۲۴٬۹۰۰٬۰۰۰ تومان",
        },
        {
          id: "earbuds",
          categoryId: "audio",
          name: "هدفون بی‌سیم T3",
          description: "کیفیت صدای شفاف، شارژ طولانی",
          asset: "tech-earbuds",
          priceLabel: "۱٬۴۶۹٬۰۰۰ تومان",
        },
        {
          id: "watch",
          categoryId: "accessory",
          name: "ساعت هوشمند S6",
          description: "پایش فعالیت روزانه",
          asset: "tech-watch",
          priceLabel: "۲٬۹۹۰٬۰۰۰ تومان",
        },
        {
          id: "charger",
          categoryId: "accessory",
          name: "شارژر سریع ۳۰ وات",
          description: "مناسب موبایل و تبلت",
          asset: "tech-charger",
          priceLabel: "۳۴۹٬۰۰۰ تومان",
        },
      ],
    },
  },
  campaign: {
    name: "استایل‌نو",
    description: "پوشاک و کفش مردانه و زنانه",
    catalog: {
      banner: {
        title: "جشنواره فصل جدید",
        description: "انواع پوشاک و کفش",
        action: "مشاهده مجموعه",
        asset: "fashion-hero",
        categoryId: "jacket",
      },
      campaign: { badge: "تا ۴۰٪ تخفیف", endsAt: campaignEndsAt },
      categories: [
        { id: "jacket", name: "کت و ژاکت", asset: "fashion-jacket" },
        { id: "hoodie", name: "هودی", asset: "fashion-hoodie" },
        { id: "jeans", name: "شلوار", asset: "fashion-jeans" },
        { id: "shoes", name: "کفش", asset: "fashion-shoes" },
      ],
      items: [
        {
          id: "hoodie",
          categoryId: "hoodie",
          name: "هودی سبز جدید",
          description: "تا ۴۰٪ تخفیف",
          asset: "fashion-hoodie",
          priceLabel: "۸۹۰٬۰۰۰ تومان",
        },
        {
          id: "shoes",
          categoryId: "shoes",
          name: "کفش روزمره سفید",
          description: "تا ۳۰٪ تخفیف",
          asset: "fashion-shoes",
          priceLabel: "۱٬۲۹۰٬۰۰۰ تومان",
        },
        {
          id: "jacket",
          categoryId: "jacket",
          name: "ژاکت روزمره",
          asset: "fashion-jacket",
          priceLabel: "۱٬۵۹۰٬۰۰۰ تومان",
        },
        {
          id: "jeans",
          categoryId: "jeans",
          name: "شلوار جین آبی",
          asset: "fashion-jeans",
          priceLabel: "۹۹۰٬۰۰۰ تومان",
        },
      ],
    },
  },
  boutique: {
    name: "زرآرا",
    description: "گالری طلا و جواهر",
    catalog: {
      banner: {
        title: "ظرافت در هر جزئیات",
        description: "مجموعه‌ای از طلا و جواهر خاص و ماندگار",
        action: "مشاهده مجموعه",
        asset: "gold-necklace",
        categoryId: "necklace",
      },
      categories: [
        { id: "necklace", name: "گردنبند", asset: "gold-necklace" },
        { id: "bracelet", name: "دستبند", asset: "gold-bracelet" },
        { id: "ring", name: "انگشتر", asset: "gold-ring" },
        { id: "earrings", name: "گوشواره", asset: "gold-earrings" },
      ],
      items: [
        {
          id: "ring",
          categoryId: "ring",
          name: "انگشتر طلای ۱۸ عیار",
          description: "طراحی کلاسیک و ماندگار",
          asset: "gold-ring",
          priceLabel: "۲۸٬۹۰۰٬۰۰۰ تومان",
        },
        {
          id: "necklace",
          categoryId: "necklace",
          name: "گردنبند گل زرآرا",
          asset: "gold-necklace",
          priceLabel: "۱۹٬۹۰۰٬۰۰۰ تومان",
        },
        {
          id: "bracelet",
          categoryId: "bracelet",
          name: "دستبند زنجیری",
          asset: "gold-bracelet",
          priceLabel: "۲۲٬۹۰۰٬۰۰۰ تومان",
        },
        {
          id: "earrings",
          categoryId: "earrings",
          name: "گوشواره حلقه‌ای",
          asset: "gold-earrings",
          priceLabel: "۱۷٬۹۰۰٬۰۰۰ تومان",
        },
      ],
    },
  },
} satisfies Record<
  Home,
  { name: string; description: string; catalog: Catalog }
>;
