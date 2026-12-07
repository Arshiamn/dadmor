/* Work samples index: every published sample on the site, verbatim
   from the page data it already lives in (the /work/ list, the UI/UX
   service page's design sample, the documentation handover packages).
   Only the presentation moved into React so the /work/ index can
   filter by service category and every sample can carry its own
   detail page under /work/<slug>/. Copy is the site's real published
   text; the Ghazal sample is titled by its project (a portfolio
   website), never "sample + name" (owner order 2026-12-04). */

export type WorkCategory = 'website' | 'uiux' | 'documentation'

export interface WorkImage {
  src: string
  alt: string
  webp?: string
  w?: number
  h?: number
}

export interface WorkSample {
  slug: string
  category: WorkCategory
  title: string
  kind: string
  desc: string
  labels: string[]
  images: WorkImage[]
  external?: string
  pdf?: string
  featured?: boolean
}

export interface WorkIndexData {
  categories: Record<WorkCategory, string>
  all: string
  view: string
  verified: string
  note: string
  liveSite: string
  pdfBtn: string
  back: string
  samples: WorkSample[]
}

export const WORK_INDEX: Record<'fa' | 'en', WorkIndexData> = {
  fa: {
    categories: { website: 'ساخت وب‌سایت', uiux: 'طراحی رابط و تجربه کاربری', documentation: 'مستندسازی' },
    all: 'همه',
    view: 'دیدن نمونه کار',
    verified: 'بررسی و تحویل شده',
    note: 'نشانه نقطه‌ای کنار هر مورد یعنی آن کار بررسی و تحویل شده است.',
    liveSite: 'دیدن سایت زنده',
    pdfBtn: 'دانلود PDF بسته تحویل',
    back: 'برگشت به نمونه کارها',
    samples: [
    {
      slug: 'ghazalalidoost',
      category: 'website',
      title: "وب‌سایت پورتفولیوی غزل علی‌دوست",
      kind: "کار مشتری · وب‌سایت پورتفولیو",
      desc: "سایت شخصی غزل علی دوست، تنها سایت مشتری واقعی در این صفحه و همین حالا آنلاین: دو زبانه به فارسی و انگلیسی، با حالت شب و روز و گالری عکس کارها، تا هر کار تازه ای که می کند همان جا دیده شود.",
      labels: [],
      external: "https://ghazalalidoost.art",
      featured: true,
      images: [{ src: "/img/ghazal-home-dark-en.jpg", alt: "صفحه اصلی وب سایت غزل علی دوست — حالت شب، زبان انگلیسی", webp: "/img/ghazal-home-dark-en.webp", w: 1280, h: 800 }],
    },
    {
      slug: 'mahoor',
      category: 'website',
      title: "ماهور",
      kind: "قالب دادمور · سامانه رزرو و نوبت دهی برای سالن و کلینیک",
      desc: "ماهور یک سالن زیبایی کامل است در قالب یک سیستم رزرو: مشتری در پنج قدم نوبتش را می بندد و سالن، همه رزروها را از یک پنل مدیریت می کند.",
      labels: ["رزرو آنلاین نوبت در پنج قدم: انتخاب خدمت، متخصص، روز در تقویم جلالی، ساعت های خالی واقعی و مشخصات مشتری، با کد پیگیری برای هر رزرو", "صفحه خدمات و متخصصان با قیمت و مدت هر خدمت، و صفحه پیگیری رزرو با شماره موبایل و کد پیگیری", "پنل مدیریت رزروها برای سالن: فهرست رزروها، فیلتر وضعیت و تاریخ، تایید، لغو و ثبت انجام"],
      images: [{ src: "/img/mahoor-home.jpg", alt: "صفحه اصلی ماهور، سامانه رزرو نوبت سالن زیبایی", webp: "/img/mahoor-home.webp", w: 1280, h: 800 }, { src: "/img/mahoor-booking.jpg", alt: "رزرو نوبت در ماهور، قدم اول: انتخاب خدمت", webp: "/img/mahoor-booking.webp", w: 1280, h: 800 }, { src: "/img/mahoor-specialists.jpg", alt: "متخصصان سالن در صفحه اصلی ماهور", webp: "/img/mahoor-specialists.webp", w: 1280, h: 800 }],
    },
    {
      slug: 'liana',
      category: 'website',
      title: "لیانا",
      kind: "قالب دادمور · فروشگاه اینترنتی لوازم آرایشی و زیبایی",
      desc: "لیانا فروشگاه آرایشی کاملی است که از روز اول برای فروش ساخته شده: کاتالوگ واقعی، سبد و تسویه کامل و پیگیری سفارش، در دنیای گلام رزگلد و آلویی که کارت هر محصولش تناژ، قیمت خط خورده و قیمت نهایی را کنار هم نشان می دهد.",
      labels: ["کاتالوگ ۲۰ محصول از ۱۵ برند بین المللی با فیلتر دسته و برند، جستجو و مرتب سازی، و انتخاب تناژ روی صفحه هر محصول", "سبد خرید و تسویه کامل، با کد پیگیری برای هر سفارش و صفحه پیگیری سفارش با شماره موبایل", "بخش لوک های آرایشی و مجله زیبایی لیانا، راهنمای روتین مراقبت پوست و پرسش های پرتکرار"],
      images: [{ src: "/img/liana-home.jpg", alt: "صفحه اصلی لیانا، فروشگاه اینترنتی لوازم آرایشی و زیبایی", webp: "/img/liana-home.webp", w: 1280, h: 800 }, { src: "/img/liana-shop.jpg", alt: "فروشگاه لیانا، فهرست محصولات با برند، تناژ و قیمت", webp: "/img/liana-shop.webp", w: 1280, h: 800 }, { src: "/img/liana-product.jpg", alt: "صفحه محصول در لیانا، انتخاب تناژ و افزودن به سبد خرید", webp: "/img/liana-product.webp", w: 1280, h: 800 }],
    },
    {
      slug: 'shokoufeh',
      category: 'website',
      title: "شکوفه",
      kind: "قالب دادمور · بوتیک گل و اشتراک گل هفتگی",
      desc: "شکوفه یک بوتیک گل به سبک فرانسوی است: دسته گل را می شود شاخه به شاخه ساخت، برای هر مناسبت فیلتر کرد، یا اشتراک گل هفتگی گرفت تا هر هفته در روز و ساعت ثابت برسد.",
      labels: ["فروشگاه گل با فیلتر دسته و مناسبت: تولد، سالگرد، عروسی، عذرخواهی و بقیه مناسبت ها، با مرتب سازی و قیمت هر دسته گل", "اشتراک گل هفتگی در سه پلن اقتصادی، کلاسیک و لوکس، با تحویل در روز و ساعت ثابت دلخواه و یک هفته توقف رایگان در ماه", "ساخت دسته گل دلخواه شاخه به شاخه با پیش نمایش و قیمت لحظه ای، سفارش عروسی و مراسم، سبد خرید و تسویه کامل و پیگیری سفارش با شماره موبایل و کد پیگیری"],
      images: [{ src: "/img/shokoufeh-home.jpg", alt: "صفحه اصلی شکوفه، بوتیک گل در تهران", webp: "/img/shokoufeh-home.webp", w: 1280, h: 800 }, { src: "/img/shokoufeh-shop.jpg", alt: "فروشگاه شکوفه، دسته گل ها با فیلتر مناسبت و قیمت", webp: "/img/shokoufeh-shop.webp", w: 1280, h: 800 }, { src: "/img/shokoufeh-subscription.jpg", alt: "پلن های اشتراک گل هفتگی شکوفه: اقتصادی، کلاسیک و لوکس", webp: "/img/shokoufeh-subscription.webp", w: 1280, h: 800 }],
    },
    {
      slug: 'diba',
      category: 'website',
      title: "دیبا",
      kind: "قالب دادمور · آتلیه عروس و استودیو عکس و فیلم",
      desc: "دیبا آتلیه عروسی است که با فیلم شروع می شود: ورودی تمام صفحه با فیلم عروس، بعد لوک بوک سه لاین مزون و رزرو جلسه پرو با شمارش معکوس تا روز عروسی.",
      labels: ["ورودی تمام صفحه با فیلم عروس و لوک بوک تعاملی سه لاین مزون یاس، پرنیان و شیدا، با اجاره لباس، سایزها و قیمت اجاره هر لاین", "نمونه کار عروسی های واقعی با اسلایدر قبل و بعد درجه بندی رنگ روی یک قاب، تایم لاین روز عروس و نامه های عروس ها", "پکیج های عکاسی و فیلم برداری، رزرو جلسه پرو و مشاوره با شمارش معکوس تا روز عروسی و کد پیگیری، و صفحه پیگیری رزرو"],
      images: [{ src: "/img/diba-home.jpg", alt: "صفحه اصلی دیبا، ورودی تمام صفحه با فیلم عروس", webp: "/img/diba-home.webp", w: 1280, h: 800 }, { src: "/img/diba-word.jpg", alt: "واژه عروس با حروف بسیار بزرگ در صفحه اصلی دیبا", webp: "/img/diba-word.webp", w: 1280, h: 800 }, { src: "/img/diba-lookbook.jpg", alt: "لوک بوک مزون دیبا، لاین یاس با تور دانتل در قاب طلایی", webp: "/img/diba-lookbook.webp", w: 1280, h: 800 }, { src: "/img/diba-booking.jpg", alt: "رزرو جلسه در دیبا، شمارش معکوس تا روز عروسی", webp: "/img/diba-booking.webp", w: 1280, h: 800 }],
    },
    {
      slug: 'tehran-poster-biennale',
      category: 'uiux',
      title: "دوسالانه‌ی پوستر تهران",
      kind: "هویت بصری و تجربه‌ی دیجیتال جشنواره",
      desc: "هویت بصری و وب‌سایت هشتمین دوره‌ی بین‌المللی دوسالانه‌ی پوستر تهران: صفحه‌ی اصلی جشنواره با تایپوگرافی در مقیاس پوستر، برنامه‌ی ده روز رویداد در قالب جدول پوستر و نمایه‌ی هنرمندان دوره؛ ۴۸۰ پوستر از ۳۲ کشور، اسفند ۱۴۰۳.",
      labels: ["صفحه‌ی اصلی: تیتر پوستری «پوستر، صدای خیابان است»، نوار رشته‌های جشنواره و تاریخ دوره در همان نگاه اول", "برنامه‌ی روزها و نمایه‌ی هنرمندان با همان زبان گرافیکی طراحی شده‌اند؛ جدول‌ها خوانا می‌مانند و به فرم‌های اداری تبدیل نمی‌شوند"],
      images: [{ src: "/samples/ui-ux/tehran-poster-biennale/hero.png", alt: "صفحه‌ی اصلی وب‌سایت دوسالانه‌ی پوستر تهران", w: 3528, h: 2205 }, { src: "/samples/ui-ux/tehran-poster-biennale/programme.png", alt: "برنامه‌ی روز اول دوسالانه‌ی پوستر تهران", w: 3712, h: 2320 }, { src: "/samples/ui-ux/tehran-poster-biennale/artists.png", alt: "نمایه‌ی هنرمندان دوسالانه‌ی پوستر تهران", w: 3712, h: 2320 }],
    },
    {
      slug: 'obscura',
      category: 'uiux',
      title: "ابسکورا",
      kind: "نمونه طراحی رابط و تجربه کاربری · فروشگاه اینترنتی لباس",
      desc: "ابسکورا یک نمونه طراحی رابط و تجربه کاربری برای یک فروشگاه اینترنتی لباس است: دنیای تیره و آینده‌گرا با تایپوگرافی بسیار بزرگ، صفحه اصلی با تصویر قهرمان تمام‌صفحه، بخش دراپ با دو استایل و نسخه موبایل با همان زبان بصری. این یک نمونه طراحی است، نه کار مشتری.",
      labels: ["صفحه اصلی با تیتر بسیار بزرگ، تصویر قهرمان تمام‌صفحه و نوار متحرک در دنیای تیره و آینده‌گرا", "بخش دراپ با کارت محصول، انتخاب سایز، تعداد و افزودن به سبد خرید", "نسخه موبایل با همان زبان بصری، تیتر بزرگ و ناوبری پایین صفحه"],
      images: [{ src: "/img/obscura-home-fa.jpg", alt: "صفحه اصلی ابسکورا، فروشگاه اینترنتی لباس در دنیای تیره و آینده‌گرا", webp: "/img/obscura-home-fa.webp", w: 1280, h: 853 }, { src: "/img/obscura-drop-fa.jpg", alt: "صفحه دراپ ابسکورا، دراپ ۰۰۸ با انتخاب سایز و افزودن به سبد خرید", webp: "/img/obscura-drop-fa.webp", w: 1280, h: 853 }, { src: "/img/obscura-home-mobile-fa.jpg", alt: "نسخه موبایل صفحه اصلی ابسکورا", webp: "/img/obscura-home-mobile-fa.webp", w: 390, h: 600 }],
    },
    {
      slug: 'clinic',
      category: 'documentation',
      title: "کلینیک دندان‌پزشکی لبخند",
      kind: "بسته تحویل مستندسازی",
      desc: "بسته تحویل سامانه نوبت‌دهی کلینیک لبخند: سند Scope پروژه و راهنمای کاربر پذیرش، از ثبت نوبت و انتخاب پزشک تا لیست انتظار و پیامک تایید.",
      labels: [],
      pdf: "/samples/documentation/clinic-package.pdf",
      images: [{ src: "/samples/documentation/clinic.png", alt: "برش از بسته تحویل سامانه نوبت‌دهی کلینیک لبخند: سند Scope پروژه و راهنمای کاربر پذیرش", w: 1560, h: 1233 }],
    },
    {
      slug: 'honey-shop',
      category: 'documentation',
      title: "فروشگاه عسل و خشکبار کندو",
      kind: "بسته تحویل مستندسازی",
      desc: "بسته تحویل فروشگاه کندو: سند Scope پروژه و راهنمای کاربر مدیریت سفارش‌ها، از ثبت سفارش و پرداخت تا آماده‌سازی و تحویل به پیک.",
      labels: [],
      pdf: "/samples/documentation/honey-shop-package.pdf",
      images: [{ src: "/samples/documentation/honey-shop.png", alt: "برش از بسته تحویل فروشگاه عسل و خشکبار کندو: سند Scope پروژه و راهنمای کاربر مدیریت سفارش‌ها", w: 1560, h: 1233 }],
    },
    {
      slug: 'salon',
      category: 'documentation',
      title: "سالن زیبایی مروارید",
      kind: "بسته تحویل مستندسازی",
      desc: "بسته تحویل سامانه رزرو سالن مروارید: سند Scope پروژه و راهنمای کاربر پذیرش سالن، از رزرو نوبت و تقویم متخصص‌ها تا مرخصی و جابه‌جایی نوبت.",
      labels: [],
      pdf: "/samples/documentation/salon-package.pdf",
      images: [{ src: "/samples/documentation/salon.png", alt: "برش از بسته تحویل سامانه رزرو سالن زیبایی مروارید: سند Scope پروژه و راهنمای کاربر پذیرش", w: 1560, h: 1233 }],
    },
    {
      slug: 'language-institute',
      category: 'documentation',
      title: "آموزشگاه زبان گویش",
      kind: "بسته تحویل مستندسازی",
      desc: "بسته تحویل سامانه ثبت‌نام آموزشگاه گویش: سند Scope پروژه و راهنمای کاربر کارشناس ثبت‌نام، از تعیین سطح و تشکیل کلاس تا ثبت‌نام و پرداخت شهریه.",
      labels: [],
      pdf: "/samples/documentation/language-institute-package.pdf",
      images: [{ src: "/samples/documentation/language-institute.png", alt: "برش از بسته تحویل سامانه ثبت‌نام آموزشگاه زبان گویش: سند Scope پروژه و راهنمای کاربر ثبت‌نام", w: 1560, h: 1233 }],
    },
    ],
  },
  en: {
    categories: { website: 'Website building', uiux: 'UI/UX design', documentation: 'Documentation' },
    all: 'All',
    view: 'View the sample',
    verified: 'Verified and handed over',
    note: 'The dot marker next to each item means that work was verified and handed over.',
    liveSite: 'Visit the live site',
    pdfBtn: 'Download the handover package (PDF, in Persian)',
    back: 'Back to all work',
    samples: [
    {
      slug: 'ghazalalidoost',
      category: 'website',
      title: "Ghazal Alidoust's portfolio website",
      kind: "Client work · Portfolio website",
      desc: "Ghazal Alidoust's own portfolio website, the one real client site on this page and live right now: bilingual in Persian and English, with dark and light modes and a photo gallery of her work, so every new project she does shows up in the same place.",
      labels: [],
      external: "https://ghazalalidoost.art",
      featured: true,
      images: [{ src: "/img/ghazal-home-dark-en.jpg", alt: "Ghazal Alidoust's website home page — dark mode, English", webp: "/img/ghazal-home-dark-en.webp", w: 1280, h: 800 }],
    },
    {
      slug: 'mahoor',
      category: 'website',
      title: "Mahoor",
      kind: "Dadmor template · Booking and appointment system for salons and clinics",
      desc: "Mahoor is a complete beauty salon inside a booking system: clients book in five steps, and the salon runs every appointment from a single admin panel.",
      labels: ["Online booking in five steps: pick a service, a specialist, a day on the Jalali calendar, a real free time slot and your details, with a tracking code for every booking", "Services and specialists pages with the price and duration of each service, plus a booking tracking page by mobile number and tracking code", "Bookings admin panel for the salon: booking list, status and date filters, confirm, cancel and mark as done"],
      images: [{ src: "/img/mahoor-home.jpg", alt: "Mahoor home page, a beauty salon booking system", webp: "/img/mahoor-home.webp", w: 1280, h: 800 }, { src: "/img/mahoor-booking.jpg", alt: "Booking an appointment in Mahoor, step one: choosing a service", webp: "/img/mahoor-booking.webp", w: 1280, h: 800 }, { src: "/img/mahoor-specialists.jpg", alt: "The salon specialists on the Mahoor home page", webp: "/img/mahoor-specialists.webp", w: 1280, h: 800 }],
    },
    {
      slug: 'liana',
      category: 'website',
      title: "Liana",
      kind: "Dadmor template · Online cosmetics and beauty store",
      desc: "Liana is a full cosmetics store built to sell from day one: a real catalog, cart and checkout with order tracking, wrapped in a rose gold and plum glam world whose product cards put shade, struck price and final price side by side.",
      labels: ["A catalog of 20 products from 15 international brands with category and brand filters, search and sorting, and shade selection on every product page", "Full cart and checkout, with a tracking code for every order and an order tracking page by mobile number", "Makeup looks and the Liana beauty magazine, a skincare routine guide and frequently asked questions"],
      images: [{ src: "/img/liana-home.jpg", alt: "Liana home page, an online cosmetics store", webp: "/img/liana-home.webp", w: 1280, h: 800 }, { src: "/img/liana-shop.jpg", alt: "The Liana shop, product grid with brands, shades and prices", webp: "/img/liana-shop.webp", w: 1280, h: 800 }, { src: "/img/liana-product.jpg", alt: "A product page in Liana, shade selection and add to cart", webp: "/img/liana-product.webp", w: 1280, h: 800 }],
    },
    {
      slug: 'shokoufeh',
      category: 'website',
      title: "Shokoufeh",
      kind: "Dadmor template · Flower boutique and weekly flower subscription",
      desc: "Shokoufeh is a French style flower boutique: build a bouquet stem by stem, filter by occasion, or take a weekly flower subscription that arrives on your chosen day and hour.",
      labels: ["A flower shop with category and occasion filters: birthday, anniversary, wedding, apology and more, with sorting and the price of every bouquet", "Weekly flower subscription in three plans, Essentielle, Classique and Signature, delivered on a fixed day and time of your choice with one free pause week every month", "A build your own bouquet tool, stem by stem with a live preview and price, wedding and events orders, full cart and checkout, and order tracking by mobile number and tracking code"],
      images: [{ src: "/img/shokoufeh-home.jpg", alt: "Shokoufeh home page, a flower boutique in Tehran", webp: "/img/shokoufeh-home.webp", w: 1280, h: 800 }, { src: "/img/shokoufeh-shop.jpg", alt: "The Shokoufeh shop, bouquets with occasion filters and prices", webp: "/img/shokoufeh-shop.webp", w: 1280, h: 800 }, { src: "/img/shokoufeh-subscription.jpg", alt: "Shokoufeh weekly flower subscription plans: Essentielle, Classique and Signature", webp: "/img/shokoufeh-subscription.webp", w: 1280, h: 800 }],
    },
    {
      slug: 'diba',
      category: 'website',
      title: "Diba",
      kind: "Dadmor template · Bridal atelier and photo and film studio",
      desc: "Diba is a bridal atelier that opens with film: a full screen bride film at the door, then the lookbook of three maison lines and fitting bookings with a countdown to the wedding day.",
      labels: ["A full-screen film entry with the bride’s film, and an interactive lookbook of the three maison lines Yas, Parnian and Shida, with dress rental, sizes and the rental price of each line", "A real weddings portfolio with a before and after colour grading slider on a single frame, a wedding day timeline and letters from brides", "Photo and film packages, booking a fitting and consultation session with a countdown to the wedding day and a tracking code, and a booking tracking page"],
      images: [{ src: "/img/diba-home.jpg", alt: "Diba home page, a full-screen film entry with the bride’s film", webp: "/img/diba-home.webp", w: 1280, h: 800 }, { src: "/img/diba-word.jpg", alt: "The word Aroos, meaning bride, set at a giant scale on the Diba home page", webp: "/img/diba-word.webp", w: 1280, h: 800 }, { src: "/img/diba-lookbook.jpg", alt: "The Diba maison lookbook, the Yas line with a lace veil in a gold arch frame", webp: "/img/diba-lookbook.webp", w: 1280, h: 800 }, { src: "/img/diba-booking.jpg", alt: "Booking a session in Diba, the countdown to the wedding day", webp: "/img/diba-booking.webp", w: 1280, h: 800 }],
    },
    {
      slug: 'tehran-poster-biennale',
      category: 'uiux',
      title: "Tehran Poster Biennale",
      kind: "Festival visual identity and digital experience",
      desc: "Visual identity and website for the eighth international edition of the Tehran Poster Biennale: a festival homepage with poster-scale typography, the ten-day programme set as a poster table, and the artist index of the edition; 480 posters from 32 countries, Esfand 1403.",
      labels: ["Homepage: the poster headline \"Poster is the voice of the street\", the festival strands marquee, and the edition dates at first glance", "The day-by-day programme and the artist index are designed in the same graphic language; the tables stay readable and never turn into admin forms"],
      images: [{ src: "/samples/ui-ux/tehran-poster-biennale/hero.png", alt: "Homepage of the Tehran Poster Biennale website", w: 3528, h: 2205 }, { src: "/samples/ui-ux/tehran-poster-biennale/programme.png", alt: "Day one programme of the Tehran Poster Biennale", w: 3712, h: 2320 }, { src: "/samples/ui-ux/tehran-poster-biennale/artists.png", alt: "Artist index of the Tehran Poster Biennale", w: 3712, h: 2320 }],
    },
    {
      slug: 'obscura',
      category: 'uiux',
      title: "OBSCURA",
      kind: "UI/UX design sample · Fashion e-commerce",
      desc: "OBSCURA is a UI/UX design sample for a fashion e-commerce store: a dark, futuristic world with oversized typography, a full-screen hero, a drop section with two looks, and a mobile version in the same visual language. This is a design sample, not a client project.",
      labels: ["Homepage with oversized type, a full-screen hero and a moving marquee in a dark, futuristic world", "Drop section with a product card, size selection, quantity and add to cart", "Mobile version in the same visual language, with oversized type and bottom navigation"],
      images: [{ src: "/img/obscura-home.jpg", alt: "OBSCURA home page, a fashion e-commerce store in a dark, futuristic world", webp: "/img/obscura-home.webp", w: 1280, h: 853 }, { src: "/img/obscura-drop.jpg", alt: "OBSCURA drop page, drop 008 with size selection and add to cart", webp: "/img/obscura-drop.webp", w: 1280, h: 853 }, { src: "/img/obscura-home-mobile.jpg", alt: "OBSCURA home page on mobile", webp: "/img/obscura-home-mobile.webp", w: 390, h: 600 }],
    },
    {
      slug: 'clinic',
      category: 'documentation',
      title: "Labkhand Dental Clinic",
      kind: "Documentation handover package",
      desc: "Handover package for the Labkhand clinic appointment system: the project Scope document and the reception user guide, from booking an appointment to the waiting list and confirmation texts.",
      labels: [],
      pdf: "/samples/documentation/clinic-package.pdf",
      images: [{ src: "/samples/documentation/clinic.png", alt: "Pages from the Labkhand clinic appointment system handover package: the Scope document and the reception user guide", w: 1560, h: 1233 }],
    },
    {
      slug: 'honey-shop',
      category: 'documentation',
      title: "Kandoo Honey and Dry Fruits Shop",
      kind: "Documentation handover package",
      desc: "Handover package for the Kandoo shop: the project Scope document and the order management user guide, from order placement and payment to packing and courier handoff.",
      labels: [],
      pdf: "/samples/documentation/honey-shop-package.pdf",
      images: [{ src: "/samples/documentation/honey-shop.png", alt: "Pages from the Kandoo honey and dry fruits shop handover package: the Scope document and the order management user guide", w: 1560, h: 1233 }],
    },
    {
      slug: 'salon',
      category: 'documentation',
      title: "Morvarid Beauty Salon",
      kind: "Documentation handover package",
      desc: "Handover package for the Morvarid salon booking system: the project Scope document and the salon reception user guide, from booking and specialist calendars to leave and rescheduling.",
      labels: [],
      pdf: "/samples/documentation/salon-package.pdf",
      images: [{ src: "/samples/documentation/salon.png", alt: "Pages from the Morvarid beauty salon booking system handover package: the Scope document and the reception user guide", w: 1560, h: 1233 }],
    },
    {
      slug: 'language-institute',
      category: 'documentation',
      title: "Goyesh Language Institute",
      kind: "Documentation handover package",
      desc: "Handover package for the Goyesh institute enrolment system: the project Scope document and the admissions user guide, from placement tests and class setup to enrolment and tuition payments.",
      labels: [],
      pdf: "/samples/documentation/language-institute-package.pdf",
      images: [{ src: "/samples/documentation/language-institute.png", alt: "Pages from the Goyesh language institute enrolment system handover package: the Scope document and the admissions user guide", w: 1560, h: 1233 }],
    },
    ],
  },
}
