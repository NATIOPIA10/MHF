export type PropertyType =
  | 'villa'
  | 'apartment'
  | 'condominium'
  | 'townhouse'
  | 'land'
  | 'commercial';

export type PropertyStatus = 'available' | 'reserved' | 'sold';

export type FinishLevel = 'basic' | 'standard' | 'premium';

export interface Property {
  id: string;
  title: {en: string; am: string};
  type: PropertyType;
  status: PropertyStatus;
  priceETB: number;
  priceNegotiable: boolean;
  location: {area: string; city: string};
  address: {en: string; am: string};
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  plotSqm?: number;
  floors: number;
  parking: number;
  yearBuilt: number;
  finishLevel: FinishLevel;
  finishedByMHF: boolean;
  features: {en: string[]; am: string[]};
  description: {en: string; am: string};
  images: string[];
  featured: boolean;
  listedAt: string;
}

export const PROPERTY_TYPE_LABELS: Record<PropertyType, {en: string; am: string}> = {
  villa: {en: 'Villa', am: 'ቪላ'},
  apartment: {en: 'Apartment', am: 'አፓርትመንት'},
  condominium: {en: 'Condominium', am: 'ኮንዶሚኒየም'},
  townhouse: {en: 'Townhouse', am: 'ታውንሀውስ'},
  land: {en: 'Land / Plot', am: 'መሬት / ቦታ'},
  commercial: {en: 'Commercial', am: 'የንግድ ህንጻ'},
};

export const PROPERTY_STATUS_LABELS: Record<PropertyStatus, {en: string; am: string}> = {
  available: {en: 'Available', am: 'ይሸጣል'},
  reserved: {en: 'Reserved', am: 'ተይዟል'},
  sold: {en: 'Sold', am: 'ተሽጧል'},
};

export const FINISH_LEVEL_LABELS: Record<FinishLevel, {en: string; am: string}> = {
  basic: {en: 'Basic Shell', am: 'መሰረታዊ'},
  standard: {en: 'Standard Finish', am: 'መደበኛ ፊኒሺንግ'},
  premium: {en: 'Premium Finish', am: 'ፕሪሚየም ፊኒሺንግ'},
};

// SAMPLE DATA - replace with real listings from the company owner
export const PROPERTIES: Property[] = [
  {
    id: 'mhf-prop-01',
    title: {
      en: 'Bole Medhanialem 4-Bedroom Signature Villa',
      am: 'ቦሌ መድኃኔዓለም ባለ 4 መኝታ ዘመናዊ ቪላ',
    },
    type: 'villa',
    status: 'available',
    priceETB: 48500000,
    priceNegotiable: true,
    location: {area: 'Bole', city: 'Addis Ababa'},
    address: {
      en: 'Bole Medhanialem Residential Street, Bole Sub-City, Addis Ababa',
      am: 'ቦሌ መድኃኔዓለም መኖሪያ መንደር፣ ቦሌ ክፍለ ከተማ፣ አዲስ አበባ',
    },
    bedrooms: 4,
    bathrooms: 5,
    areaSqm: 340,
    plotSqm: 280,
    floors: 2,
    parking: 3,
    yearBuilt: 2026,
    finishLevel: 'premium',
    finishedByMHF: true,
    features: {
      en: [
        'Sculpted gypsum ceilings with warm cove LED',
        'Bookmatched Calacatta porcelain floors',
        'Walnut fitted kitchen & quartz island',
        '5,000L reserve water tank & booster pump',
        'Dedicated guard house & motorized gate',
      ],
      am: [
        'ዘመናዊ የጂፕሰም ጣሪያ ከተደበቀ የኤልኢዲ መብራት ጋር',
        'ትላልቅ የካላካታ ፖርሴሊን ወለል ንጣፍ',
        'የዋልነት ኪችን ካቢኔት እና የኳርትዝ ጠረጴዛ',
        '5,000 ሊትር የውሃ ታንከር እና ፓምፕ',
        'የዘበኛ ቤት እና በሪሞት የሚከፈት በር',
      ],
    },
    description: {
      en: 'Freshly completed G+1 luxury residence featuring full interior finishing by Modern Home Finishing. Designed around double-height living spaces, natural travertine stairs, custom built-in wardrobes, and a sunny landscaped courtyard.',
      am: 'በሞደርን ሆም ፊኒሺንግ ሙሉ የውስጥ ዲዛይን እና ፊኒሺንግ ስራ የተጠናቀቀ ባለ G+1 ዘመናዊ ቪላ። ሰፊ ሳሎን፣ የትራቨርቲን ደረጃዎች፣ በትዕዛዝ የተሰሩ ቁምሳጥኖች እና ማራኪ የግቢ ውበት አለው።',
    },
    images: [
      '/src/assets/images/hero_modern_living_1796114248612.jpg',
      '/src/assets/images/gallery_exterior_facade_1796234340737.jpg',
      '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
      '/src/assets/images/gallery_master_bedroom_1796234338215.jpg',
    ],
    featured: true,
    listedAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'mhf-prop-02',
    title: {
      en: 'CMC Michael G+2 Corner Family Townhouse',
      am: 'ሲኤምሲ ሚካኤል ባለ G+2 ዘመናዊ ታውንሀውስ',
    },
    type: 'townhouse',
    status: 'available',
    priceETB: 26800000,
    priceNegotiable: true,
    location: {area: 'CMC', city: 'Addis Ababa'},
    address: {
      en: 'CMC Michael Residential Compound, Yeka Sub-City, Addis Ababa',
      am: 'ሲኤምሲ ሚካኤል የመኖሪያ መንደር፣ የካ ክፍለ ከተማ፣ አዲስ አበባ',
    },
    bedrooms: 4,
    bathrooms: 4,
    areaSqm: 245,
    plotSqm: 175,
    floors: 3,
    parking: 2,
    yearBuilt: 2025,
    finishLevel: 'premium',
    finishedByMHF: true,
    features: {
      en: [
        'Linear shadow-gap gypsum ceilings',
        'Walk-in wardrobe with smoked glass doors',
        'Waterproofed porcelain bathrooms',
        'Backup inverter wiring & solar water heater',
        '24/7 gated compound security',
      ],
      am: [
        'ሊኒየር የጂፕሰም ጣሪያ እና ስፖትላይት',
        'ዘመናዊ የልብስ መለወጫ ቁምሳጥን',
        'ውሃ የማያስገባ የመታጠቢያ ቤት ሴራሚክ',
        'የባትሪ ኢንቨርተር ዝርጋታ እና የፀሃይ ውሃ ማሞቂያ',
        '24 ሰዓት ጥበቃ ያለው የተከበበ ግቢ',
      ],
    },
    description: {
      en: 'Bright three-level corner townhouse inside a quiet family compound near CMC. MHF completed every floor from acoustic ceiling planes and walnut TV feature walls to bespoke kitchen joinery.',
      am: 'በሲኤምሲ አካባቢ ጸጥ ባለ የመኖሪያ ግቢ ውስጥ የሚገኝ ብሩህ ባለ ሶስት ፎቅ ታውንሀውስ። ከጂፕሰም ጣሪያ እስከ ኪችን ካቢኔት ድረስ በMHF በጥራት የተጠናቀቀ ቤት ነው።',
    },
    images: [
      '/src/assets/images/gallery_tv_feature_wall_1796234339468.jpg',
      '/src/assets/images/gallery_staircase_marble_1796234339579.jpg',
      '/src/assets/images/gallery_walkin_wardrobe_1796234339184.jpg',
      '/src/assets/images/project_ceramic_bath_1796114249995.jpg',
    ],
    featured: true,
    listedAt: '2026-11-29T09:00:00Z',
  },
  {
    id: 'mhf-prop-03',
    title: {
      en: 'Summit Safari 3-Bedroom Modern Apartment',
      am: 'ሰሚት ሳፋሪ ባለ 3 መኝታ ዘመናዊ አፓርትመንት',
    },
    type: 'apartment',
    status: 'available',
    priceETB: 15400000,
    priceNegotiable: false,
    location: {area: 'Summit', city: 'Addis Ababa'},
    address: {
      en: 'Summit Safari Main Road, Bole Sub-City, Addis Ababa',
      am: 'ሰሚት ሳፋሪ ዋና መንገድ፣ ቦሌ ክፍለ ከተማ፣ አዲስ አበባ',
    },
    bedrooms: 3,
    bathrooms: 3,
    areaSqm: 158,
    floors: 1,
    parking: 1,
    yearBuilt: 2026,
    finishLevel: 'premium',
    finishedByMHF: true,
    features: {
      en: [
        'Curved gypsum ceiling & warm LED strips',
        'Washable satin paint throughout',
        'Fitted graphite kitchen with quartz counter',
        'Elevator access & standby generator',
        'Basement dedicated parking bay',
      ],
      am: [
        'ክብ ቅርጽ ያለው የጂፕሰም ጣሪያ ከኤልኢዲ ጋር',
        'የሚታጠብ ዘመናዊ የግድግዳ ቀለም',
        'ዘመናዊ የኪችን ካቢኔት እና የድንጋይ ጠረጴዛ',
        'ሊፍት እና ተጠባባቂ ጀነሬተር',
        'የመሬት ውስጥ የመኪና ማቆሚያ',
      ],
    },
    description: {
      en: 'Fourth-floor corner apartment flooded with morning light and finished with calm warm neutrals. Ready for immediate move-in with clean digital title deed and zero renovation hassle.',
      am: 'በአራተኛ ፎቅ ላይ የሚገኝ ብሩህ እና ምቹ ባለ 3 መኝታ አፓርትመንት። ምንም ተጨማሪ ስራ የማይፈልግ እና ሙሉ የባለቤትነት ካርታ ያለው ለመግባት ዝግጁ የሆነ ቤት ነው።',
    },
    images: [
      '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg',
      '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
      '/src/assets/images/ivory_silk_curtain_1796290423425.jpg',
    ],
    featured: true,
    listedAt: '2026-12-02T14:00:00Z',
  },
  {
    id: 'mhf-prop-04',
    title: {
      en: 'Gerji Imperial 2-Bedroom Finished Condominium',
      am: 'ገርጂ ኢምፔሪያል ባለ 2 መኝታ የተጠናቀቀ ኮንዶሚኒየም',
    },
    type: 'condominium',
    status: 'available',
    priceETB: 8200000,
    priceNegotiable: true,
    location: {area: 'Gerji', city: 'Addis Ababa'},
    address: {
      en: 'Gerji Imperial Site, Bole Sub-City, Addis Ababa',
      am: 'ገርጂ ኢምፔሪያል፣ ቦሌ ክፍለ ከተማ፣ አዲስ አበባ',
    },
    bedrooms: 2,
    bathrooms: 1,
    areaSqm: 84,
    floors: 1,
    parking: 1,
    yearBuilt: 2024,
    finishLevel: 'standard',
    finishedByMHF: true,
    features: {
      en: [
        'Gypsum board ceiling & recessed spotlights',
        'Slip-resistant matte ceramic floor tiles',
        'Upgraded copper electrical wiring & breakers',
        'Built-in bedroom closet & kitchen cabinets',
        'Overhead water reservoir line',
      ],
      am: [
        'የጂፕሰም ጣሪያ እና ስፖትላይት መብራቶች',
        'የማያዳልጥ ዘመናዊ የሴራሚክ ወለል ንጣፍ',
        'አዲስ የተዘረጋ የመዳብ ኤሌክትሪክ መስመር',
        'በትዕዛዝ የተሰሩ ቁምሳጥን እና ኪችን ካቢኔቶች',
        'የጣሪያ ላይ ተጠባባቂ የውሃ መስመር',
      ],
    },
    description: {
      en: 'Completely upgraded second-floor condominium unit renovated from bare shell to modern turn-key condition. Ideal for young families or strong rental yield near Bole Airport and Gerji.',
      am: 'ከባዶ ግድግዳ ወደ ዘመናዊ መኖሪያ ቤት ሙሉ በሙሉ የታደሰ በሁለተኛ ፎቅ ላይ የሚገኝ ኮንዶሚኒየም። ለቤተሰብ መኖሪያም ሆነ ለኪራይ ገቢ እጅግ ተመራጭ ነው።',
    },
    images: [
      '/src/assets/images/project_lighting_paint_1796114249306.jpg',
      '/src/assets/images/white_linen_curtain_1796289823215.jpg',
      '/src/assets/images/project_ceramic_bath_1796114249995.jpg',
    ],
    featured: false,
    listedAt: '2026-11-26T11:30:00Z',
  },
  {
    id: 'mhf-prop-05',
    title: {
      en: 'Lebu Mebrat Hail 500 m² Corner Residential Plot',
      am: 'ለቡ መብራት ኃይል 500 ካ.ሜ የኮርነር መኖሪያ ቦታ',
    },
    type: 'land',
    status: 'available',
    priceETB: 29500000,
    priceNegotiable: true,
    location: {area: 'Lebu', city: 'Addis Ababa'},
    address: {
      en: 'Lebu Mebrat Hail Asphalt Access, Nifas Silk-Lafto Sub-City, Addis Ababa',
      am: 'ለቡ መብራት ኃይል አስፋልት ዳር፣ ንፋስ ስልክ ላፍቶ ክፍለ ከተማ፣ አዲስ አበባ',
    },
    bedrooms: 0,
    bathrooms: 0,
    areaSqm: 500,
    plotSqm: 500,
    floors: 0,
    parking: 4,
    yearBuilt: 2026,
    finishLevel: 'basic',
    finishedByMHF: false,
    features: {
      en: [
        'Wide dual-street corner asphalt frontage',
        'G+3 residential zoning clearance',
        'Existing perimeter stone boundary wall',
        '3-phase electricity & municipal water at gate',
        'Verified digital title deed ready for transfer',
      ],
      am: [
        'በሁለት አስፋልት መንገድ የሚዋሰን ኮርነር ቦታ',
        'እስከ G+3 ለመገንባት የተፈቀደ የመኖሪያ ዞን',
        'የተሰራ ጠንካራ የድንጋይ አጥር',
        'ባለ ሶስት ፌዝ ኤሌክትሪክ እና የውሃ መስመር በር ላይ ያለው',
        'ለስም ዝውውር ዝግጁ የሆነ ዲጂታል ካርታ',
      ],
    },
    description: {
      en: 'Prime flat 500 m² corner plot just two minutes off the Lebu main boulevard. Suitable for a custom private villa or boutique apartment build with optional turnkey design and finishing support from our team.',
      am: 'ከለቡ ዋና መንገድ በ2 ደቂቃ ርቀት ላይ የሚገኝ ጠፍጣፋ 500 ካሬ ሜትር የኮርነር መሬት። ለቪላ ወይም ለአፓርትመንት ግንባታ እጅግ አመቺ ቦታ ነው።',
    },
    images: [
      '/src/assets/images/gallery_exterior_facade_1796234340737.jpg',
      '/src/assets/images/gallery_staircase_marble_1796234339579.jpg',
    ],
    featured: false,
    listedAt: '2026-11-23T08:45:00Z',
  },
  {
    id: 'mhf-prop-06',
    title: {
      en: 'Ayat Tafo Executive 3-Bedroom Apartment',
      am: 'አያት ጣፎ ባለ 3 መኝታ ሰፊ አፓርትመንት',
    },
    type: 'apartment',
    status: 'reserved',
    priceETB: 13200000,
    priceNegotiable: false,
    location: {area: 'Ayat', city: 'Addis Ababa'},
    address: {
      en: 'Ayat Zone 3 Boulevard, Lemi Kura Sub-City, Addis Ababa',
      am: 'አያት ዞን 3 ዋና መንገድ፣ ለሚ ኩራ ክፍለ ከተማ፣ አዲስ አበባ',
    },
    bedrooms: 3,
    bathrooms: 2,
    areaSqm: 142,
    floors: 1,
    parking: 1,
    yearBuilt: 2025,
    finishLevel: 'standard',
    finishedByMHF: false,
    features: {
      en: [
        'Spacious open-plan living & dining balcony',
        'Pre-installed gypsum cornice ceiling',
        'En-suite master bedroom with fitted closet',
        'Shared standby generator & water tank',
        'Close to LRT station and supermarkets',
      ],
      am: [
        'ሰፊ ሳሎን እና የመመገቢያ ክፍል ከበረንዳ ጋር',
        'የተገጠመ የጂፕሰም ጣሪያ ዲዛይን',
        'ዋና መኝታ ቤት ከራሱ መታጠቢያ እና ቁምሳጥን ጋር',
        'የጋራ ጀነሬተር እና ትልቅ የውሃ ታንከር',
        'ለባቡር ጣቢያ እና ለሱቆች ቅርብ',
      ],
    },
    description: {
      en: 'Well-proportioned third-floor apartment located along Ayat Zone 3 with wide balcony views. Currently under reservation agreement; inquiries remain open for backup viewing.',
      am: 'በአያት ዞን 3 የሚገኝ ሰፊ በረንዳ ያለው በሶስተኛ ፎቅ ላይ የሚገኝ ባለ 3 መኝታ አፓርትመንት። በአሁኑ ወቅት በቀብድ ተይዟል፤ ነገር ግን ተጠባባቂ ጥያቄዎችን መቀበል ይቻላል።',
    },
    images: [
      '/src/assets/images/gallery_master_bedroom_1796234338215.jpg',
      '/src/assets/images/ivory_silk_curtain_1796290423425.jpg',
      '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg',
    ],
    featured: false,
    listedAt: '2026-11-18T12:00:00Z',
  },
  {
    id: 'mhf-prop-07',
    title: {
      en: 'Bole Atlas Ground + Mezzanine Showroom & Office',
      am: 'ቦሌ አትላስ የንግድ ሾውሩም እና ቢሮ',
    },
    type: 'commercial',
    status: 'available',
    priceETB: 42000000,
    priceNegotiable: true,
    location: {area: 'Bole', city: 'Addis Ababa'},
    address: {
      en: 'Bole Atlas Commercial Corridor, Bole Sub-City, Addis Ababa',
      am: 'ቦሌ አትላስ የንግድ መስመር፣ ቦሌ ክፍለ ከተማ፣ አዲስ አበባ',
    },
    bedrooms: 0,
    bathrooms: 3,
    areaSqm: 265,
    floors: 2,
    parking: 4,
    yearBuilt: 2026,
    finishLevel: 'premium',
    finishedByMHF: true,
    features: {
      en: [
        'Frameless tempered glass storefront facade',
        'Architectural track & anti-glare ceiling lights',
        'Fluted oak acoustic executive partition',
        'Double-height marble reception staircase',
        '4 dedicated front-court customer parking spots',
      ],
      am: [
        'ዘመናዊ ሙሉ መስታወት የውጭ ገጽታ',
        'ዓይን የማይጎዱ የቢሮ ጣሪያ መብራቶች',
        'ድምጽ የሚከላከል የእንጨት ስላት መከፋፈያ',
        'የማርብል የመቀበያ ደረጃ እና ፍሬም አልባ መስታወት',
        '4 የደንበኞች የመኪና ማቆሚያ ቦታዎች',
      ],
    },
    description: {
      en: 'High-visibility ground and mezzanine commercial space tailored for clinics, design studios, or flagship retail showrooms. Custom finished by Modern Home Finishing with acoustic paneling and 3-phase power.',
      am: 'ለክሊኒኮች፣ ለዲዛይን ቢሮዎች ወይም ለትላልቅ መሸጫ ሱቆች የሚሆን በቦሌ አትላስ የሚገኝ ዘመናዊ የንግድ ቦታ። በMHF ሙሉ ፊኒሺንግ የተሰራ እና የራሱ የደንበኞች ፓርኪንግ ያለው ነው።',
    },
    images: [
      '/src/assets/images/gallery_staircase_marble_1796234339579.jpg',
      '/src/assets/images/project_lighting_paint_1796114249306.jpg',
      '/src/assets/images/gallery_tv_feature_wall_1796234339468.jpg',
    ],
    featured: true,
    listedAt: '2026-11-30T16:15:00Z',
  },
  {
    id: 'mhf-prop-08',
    title: {
      en: 'CMC Ayat Junction 3-Bedroom Villa Shell + Finish',
      am: 'ሲኤምሲ ባለ 3 መኝታ ቪላ ከሙሉ ፊኒሺንግ ጋር',
    },
    type: 'villa',
    status: 'reserved',
    priceETB: 36500000,
    priceNegotiable: true,
    location: {area: 'CMC', city: 'Addis Ababa'},
    address: {
      en: 'CMC Ayat Road, Lemi Kura Sub-City, Addis Ababa',
      am: 'ሲኤምሲ ወደ አያት መንገድ፣ ለሚ ኩራ ክፍለ ከተማ፣ አዲስ አበባ',
    },
    bedrooms: 3,
    bathrooms: 4,
    areaSqm: 260,
    plotSqm: 250,
    floors: 2,
    parking: 2,
    yearBuilt: 2026,
    finishLevel: 'premium',
    finishedByMHF: true,
    features: {
      en: [
        'Travertine exterior cladding & terrace glass',
        'Concealed bathroom plumbing & rain showers',
        'Fitted laundry utility & service quarters',
        'Custom walnut staircase & media console',
        'Front garden lawn & 3,000L underground tank',
      ],
      am: [
        'የውጭ ግድግዳ ትራቨርቲን ድንጋይ እና የበረንዳ መስታወት',
        'የተደበቁ የመታጠቢያ ቤት ቧንቧዎች',
        'የልብስ ማጠቢያ ክፍል እና የሰራተኛ ክፍል',
        'የዋልነት ቲቪ ካቢኔት እና ደረጃ',
        'የፊት ለፊት አረንጓዴ ቦታ እና 3,000 ሊትር የመሬት ውስጥ ታንከር',
      ],
    },
    description: {
      en: 'Independent G+1 family villa on a 250 m² plot combining weather-shield exterior finishing with warm timber interiors. Currently reserved while buyer completes bank transfer.',
      am: 'በ250 ካሬ ሜትር መሬት ላይ ያረፈ ሙሉ የውጭ እና የውስጥ ፊኒሺንግ የተጠናቀቀለት ባለ G+1 ቪላ። በአሁኑ ጊዜ በገዢ ቀብድ ተይዟል።',
    },
    images: [
      '/src/assets/images/gallery_exterior_facade_1796234340737.jpg',
      '/src/assets/images/hero_modern_living_1796114248612.jpg',
      '/src/assets/images/gallery_walkin_wardrobe_1796234339184.jpg',
    ],
    featured: false,
    listedAt: '2026-11-12T10:00:00Z',
  },
  {
    id: 'mhf-prop-09',
    title: {
      en: 'Gerji Unity University 1-Bedroom Studio Condo',
      am: 'ገርጂ ዩኒቲ አካባቢ ባለ 1 መኝታ ኮንዶሚኒየም',
    },
    type: 'condominium',
    status: 'sold',
    priceETB: 5900000,
    priceNegotiable: false,
    location: {area: 'Gerji', city: 'Addis Ababa'},
    address: {
      en: 'Near Gerji Unity Square, Bole Sub-City, Addis Ababa',
      am: 'ገርጂ ዩኒቲ አደባባይ አካባቢ፣ ቦሌ ክፍለ ከተማ፣ አዲስ አበባ',
    },
    bedrooms: 1,
    bathrooms: 1,
    areaSqm: 56,
    floors: 1,
    parking: 1,
    yearBuilt: 2024,
    finishLevel: 'standard',
    finishedByMHF: true,
    features: {
      en: [
        'Minimalist white linen wall palette',
        'Compact soft-close kitchenette',
        'Recessed ceiling lighting & porcelain floor',
        'New brass interior door hardware',
      ],
      am: [
        'ነጭ እና ዘመናዊ የግድግዳ ቀለም',
        'በቀስታ የሚዘጋ የኪችን ካቢኔት',
        'ስፖትላይት መብራት እና የፖርሴሊን ወለል',
        'አዲስ የብራስ የበር እጀታ እና ቁልፍ',
      ],
    },
    description: {
      en: 'Compact one-bedroom condominium transformed with MHF standard finishing package for bright everyday living. This unit has been sold and handed over to its new owner.',
      am: 'በMHF መደበኛ የፊኒሺንግ ፓኬጅ የታደሰ ዘመናዊ ባለ 1 መኝታ ኮንዶሚኒየም። ይህ ቤት ተሽጦ ለአዲሱ ባለቤት ተረክቧል።',
    },
    images: [
      '/src/assets/images/white_linen_curtain_1796289823215.jpg',
      '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
    ],
    featured: false,
    listedAt: '2026-10-25T09:00:00Z',
  },
];
