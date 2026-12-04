// Global switch to enable or disable all advertisements across the site in one place.
export const SHOW_ADS = true;

export type AdPlacement =
  | 'announcement_bar'
  | 'home_banner'
  | 'between_sections'
  | 'materials_page';

export interface Ad {
  id: string;
  title: {en: string; am: string};
  text: {en: string; am: string};
  badge?: {en: string; am: string};
  ctaLabel: {en: string; am: string};
  linkUrl: string;
  image: string;
  placement: AdPlacement;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  priority: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function relativeIsoDate(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * DAY_MS).toISOString();
}

// SAMPLE DATA - replace with real ads from the company owner. Only ads that are active AND inside their start/end dates are shown.
export const ADS: Ad[] = [
  // 1. Live announcement bar promo
  {
    id: 'ad-announcement-gypsum-package',
    title: {
      en: 'Seasonal Gypsum & LED Ceiling Package',
      am: 'ወቅታዊ የጂፕሰም እና ኤልኢዲ ጣሪያ ጥቅል',
    },
    text: {
      en: 'Book full-home gypsum ceiling & recessed lighting finishing this month and get a free 3D design layout.',
      am: 'በዚህ ወር ሙሉ የጂፕሰም ጣሪያ እና የተደበቀ መብራት ስራ ሲያስጀምሩ የ3D ዲዛይን በነጻ ያገኛሉ።',
    },
    badge: {
      en: 'Limited offer',
      am: 'ውስን ቅናሽ',
    },
    ctaLabel: {
      en: 'Claim Offer',
      am: 'ቅናሹን ያግኙ',
    },
    linkUrl: '#contact',
    image: '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg',
    placement: 'announcement_bar',
    startsAt: relativeIsoDate(-4),
    endsAt: relativeIsoDate(18),
    isActive: true,
    priority: 100,
  },

  // 2. Live home banner #1 (highest priority)
  {
    id: 'ad-banner-turnkey-villa',
    title: {
      en: 'Turnkey Interior Finishing With Verified Material Pricing',
      am: 'ሙሉ የቤት ፊኒሺንግ ስራ በተረጋገጠ የቁሳቁስ ዋጋ',
    },
    text: {
      en: 'Lock in factory-direct porcelain, gypsum, and cabinetry rates for your Addis Ababa apartment or villa.',
      am: 'በአዲስ አበባ ላለዎት አፓርትመንት ወይም ቪላ የሴራሚክ፣ የጂፕሰም እና የካቢኔት ዋጋዎችን ከአቅራቢዎቻችን ጋር በቀጥታ ያረጋግጡ።',
    },
    badge: {
      en: '15% off design',
      am: '15% የዲዛይን ቅናሽ',
    },
    ctaLabel: {
      en: 'Request Site Visit',
      am: 'የቦታ ጉብኝት ይጠይቁ',
    },
    linkUrl: '#contact',
    image: '/src/assets/images/hero_modern_living_1796114248612.jpg',
    placement: 'home_banner',
    startsAt: relativeIsoDate(-7),
    endsAt: relativeIsoDate(21),
    isActive: true,
    priority: 100,
  },

  // 3. Live home banner #2
  {
    id: 'ad-banner-custom-kitchen',
    title: {
      en: 'Bespoke Walnut & Quartz Kitchen Studio',
      am: 'በትዕዛዝ የሚሰራ ዘመናዊ የኪችን ካቢኔት ስቱዲዮ',
    },
    text: {
      en: 'Moisture-resistant MDF carcasses, soft-close European hinges, and precision quartz countertops installed in 21 days.',
      am: 'እርጥበት የማያበላሸው ቦርድ፣ ዘመናዊ ማጠፊያዎች እና የኳርትዝ ጠረጴዛ በ21 ቀናት ውስጥ ተገጥሞ ይረከባሉ።',
    },
    badge: {
      en: 'New',
      am: 'አዲስ',
    },
    ctaLabel: {
      en: 'Compare Material Rates',
      am: 'የቁሳቁስ ዋጋ ያወዳድሩ',
    },
    linkUrl: '/materials',
    image: '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
    placement: 'home_banner',
    startsAt: relativeIsoDate(-3),
    endsAt: relativeIsoDate(27),
    isActive: true,
    priority: 80,
  },

  // 4. Live between-sections promo #1 (Gallery <-> TikTok)
  {
    id: 'ad-between-porcelain-bath',
    title: {
      en: 'Complete Ceramic & Waterproof Bathroom Bundle',
      am: 'ሙሉ የመታጠቢያ ቤት ሴራሚክ እና የቧንቧ ጥቅል',
    },
    text: {
      en: 'Large-format stone porcelain, concealed mixers, and membrane waterproofing managed by our senior plumbing crew.',
      am: 'ትላልቅ የሴራሚክ ንጣፎች፣ የተደበቁ የቧንቧ ዝርጋታዎች እና የውሃ መከላከያ ስራ በባለሙያዎቻችን በአንድ ጊዜ ይከናወናሉ።',
    },
    badge: {
      en: '20% off labor',
      am: '20% የእጅ ዋጋ ቅናሽ',
    },
    ctaLabel: {
      en: 'Book Free Estimate',
      am: 'ነጻ የዋጋ ግምት ይጠይቁ',
    },
    linkUrl: '#contact',
    image: '/src/assets/images/project_ceramic_bath_1796114249995.jpg',
    placement: 'between_sections',
    startsAt: relativeIsoDate(-6),
    endsAt: relativeIsoDate(16),
    isActive: true,
    priority: 90,
  },

  // 5. Live between-sections promo #2 (Services <-> Contact)
  {
    id: 'ad-between-move-in-homes',
    title: {
      en: 'Move-In Ready Homes Finished by Modern Home Finishing',
      am: 'በሞደርን ሆም ፊኒሺንግ የተጠናቀቁ ለመኖሪያ ዝግጁ ቤቶች',
    },
    text: {
      en: 'Inspect newly finished villas and apartments across Bole, CMC, and Summit with documented material standards.',
      am: 'በቦሌ፣ ሲኤምሲ እና ሰሚት በጥራት የተጠናቀቁ ቪላዎችን እና አፓርትመንቶችን ይጎብኙ።',
    },
    badge: {
      en: 'Featured',
      am: 'ተመራጭ',
    },
    ctaLabel: {
      en: 'Browse Houses for Sale',
      am: 'ቤቶችን ይመልከቱ',
    },
    linkUrl: '/properties',
    image: '/src/assets/images/gallery_tv_feature_wall_1796234339468.jpg',
    placement: 'between_sections',
    startsAt: relativeIsoDate(-2),
    endsAt: relativeIsoDate(30),
    isActive: true,
    priority: 70,
  },

  // 6. Live materials-page grid promo card
  {
    id: 'ad-materials-bulk-procurement',
    title: {
      en: 'Bulk Finishing Material Procurement & Site Delivery',
      am: 'የጅምላ ቁሳቁስ አቅርቦት እና ወደ ስራ ቦታ ማድረስ',
    },
    text: {
      en: 'Ordering cement, gypsum boards, or ceramic slabs for an entire floor? Get contractor-tier pricing from our linked suppliers.',
      am: 'ለሙሉ ወለል ሲሚንቶ፣ ጂፕሰም ወይም ሴራሚክ እየገዙ ነው? ከአጋር አቅራቢዎቻችን ልዩ የኮንትራክተር ዋጋ ያግኙ።',
    },
    badge: {
      en: 'Contractor rate',
      am: 'የጅምላ ዋጋ',
    },
    ctaLabel: {
      en: 'Request Bulk Quote',
      am: 'የጅምላ ዋጋ ይጠይቁ',
    },
    linkUrl: '/#contact',
    image: '/src/assets/images/gallery_staircase_marble_1796234339579.jpg',
    placement: 'materials_page',
    startsAt: relativeIsoDate(-5),
    endsAt: relativeIsoDate(24),
    isActive: true,
    priority: 85,
  },

  // 7. EXPIRED sample ad (excluded automatically by date filtering)
  {
    id: 'ad-expired-rainy-season-paint',
    title: {
      en: 'Past Rainy Season Exterior Waterproofing Offer',
      am: 'ያለፈው የክረምት ወቅት የውጭ ግድግዳ ቀለም ቅናሽ',
    },
    text: {
      en: 'Seasonal elastomeric facade paint and damp-proofing discount that has already ended.',
      am: 'ጊዜው ያለፈበት የክረምት የውጭ ግድግዳ ቀለም እና የውሃ መከላከያ ቅናሽ።',
    },
    badge: {
      en: 'Ended',
      am: 'ያበቃ',
    },
    ctaLabel: {
      en: 'View Services',
      am: 'አገልግሎቶችን ይመልከቱ',
    },
    linkUrl: '#services',
    image: '/src/assets/images/project_lighting_paint_1796114249306.jpg',
    placement: 'home_banner',
    startsAt: relativeIsoDate(-40),
    endsAt: relativeIsoDate(-5),
    isActive: true,
    priority: 120,
  },

  // 8. SCHEDULED future sample ad (excluded automatically until startsAt arrives)
  {
    id: 'ad-scheduled-holiday-wardrobe',
    title: {
      en: 'Upcoming Wardrobe & Lighting Upgrade Campaign',
      am: 'በቅርቡ የሚጀመር የቁምሳጥን እና መብራት ማሻሻያ ዘመቻ',
    },
    text: {
      en: 'Scheduled promotion launching next week for custom walk-in closets and warm ambient bedroom lighting.',
      am: 'በሚቀጥለው ሳምንት የሚጀመር የመኝታ ቤት ቁምሳጥን እና የመብራት ዲዛይን ቅናሽ።',
    },
    badge: {
      en: 'Coming soon',
      am: 'በቅርቡ',
    },
    ctaLabel: {
      en: 'Ask About Closets',
      am: 'ስለ ቁምሳጥን ይጠይቁ',
    },
    linkUrl: '#contact',
    image: '/src/assets/images/gallery_master_bedroom_1796234338215.jpg',
    placement: 'between_sections',
    startsAt: relativeIsoDate(7),
    endsAt: relativeIsoDate(37),
    isActive: true,
    priority: 110,
  },
];
