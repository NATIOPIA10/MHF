export type ServiceCategory =
  | 'all'
  | 'gypsum'
  | 'ceramic'
  | 'furniture'
  | 'paint-electrical';

export interface ProjectItem {
  id: string;
  title: string;
  titleAm: string;
  category: Exclude<ServiceCategory, 'all'>;
  categoryLabel: string;
  categoryLabelAm: string;
  location: string;
  year: string;
  area: string;
  image: string;
  featured?: boolean;
  summary: string;
  summaryAm: string;
  trades: string[];
}

export interface TikTokReel {
  id: string;
  index: string;
  title: string;
  titleAm: string;
  category: string;
  categoryAm: string;
  location: string;
  description: string;
  descriptionAm: string;
  url: string;
  embedUrl: string;
  posterImage: string;
  isChannelCard?: boolean;
}

export interface ServiceOffering {
  number: string;
  key: Exclude<ServiceCategory, 'all'> | 'plumbing';
  title: string;
  titleAm: string;
  description: string;
  descriptionAm: string;
  deliverables: string[];
}

export const BRAND_INFO = {
  name: 'Modern Home Finishing',
  shortName: 'Modern Home Finishing',
  amharicTagline: 'ሞደርን አጠቃላይ ፊኒሺንግ ስራዎች',
  handle: '@modernfinishing2026',
  tiktokProfileUrl: 'https://www.tiktok.com/@modernfinishing2026',
  telegramChannelUrl: 'https://t.me/Homefinishing',
  telegramDisplay: 't.me/Homefinishing',
  phoneDisplay: '0960 13 10 20',
  phoneRaw: '0960131020',
  officeAddressEn: 'Bole Sub-City, Addis Ababa, Ethiopia',
  officeAddressAm: 'ቦሌ ክፍለ ከተማ፣ አዲስ አበባ፣ ኢትዮጵያ',
  officeHoursEn: 'Mon – Sat · 8:30 AM – 6:00 PM',
  officeHoursAm: 'ሰኞ – ቅዳሜ · ከጠዋቱ 2:30 – ምሽቱ 12:00',
  followers: '29.6K',
  likes: '180.5K',
};

export type SocialPlatformId =
  | 'tiktok'
  | 'youtube'
  | 'facebook'
  | 'telegram'
  | 'instagram';

export interface SocialLink {
  id: SocialPlatformId;
  label: {en: string; am: string};
  url: string;
  enabled: boolean;
}

// Set enabled: true and paste the real URL for each platform; only enabled links are shown.
export const SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'tiktok',
    label: {
      en: `Visit our TikTok page (${BRAND_INFO.handle})`,
      am: `የTikTok ገጻችንን ይጎብኙ (${BRAND_INFO.handle})`,
    },
    url: BRAND_INFO.tiktokProfileUrl,
    enabled: true,
  },
  {
    id: 'telegram',
    label: {
      en: `Join our Telegram channel (${BRAND_INFO.telegramDisplay})`,
      am: `የTelegram ቻናላችንን ይቀላቀሉ (${BRAND_INFO.telegramDisplay})`,
    },
    url: BRAND_INFO.telegramChannelUrl,
    enabled: true,
  },
  {
    id: 'youtube',
    label: {
      en: 'Visit our YouTube channel (sample)',
      am: 'የYouTube ቻናላችንን ይጎብኙ (ናሙና)',
    },
    // Sample URL — replace with your real YouTube channel URL
    url: 'https://www.youtube.com/@modernhomefinishing',
    enabled: true,
  },
  {
    id: 'facebook',
    label: {
      en: 'Visit our Facebook page (sample)',
      am: 'የFacebook ገጻችንን ይጎብኙ (ናሙና)',
    },
    // Sample URL — replace with your real Facebook page URL
    url: 'https://www.facebook.com/modernhomefinishing',
    enabled: true,
  },
  {
    id: 'instagram',
    label: {
      en: 'Visit our Instagram profile (@modernhomefinishing)',
      am: 'የInstagram ገጻችንን ይጎብኙ (@modernhomefinishing)',
    },
    url: 'https://www.instagram.com/modernhomefinishing',
    enabled: true,
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    id: 'bole-residence-living',
    title: 'Sculpted Gypsum & Walnut Living Suite',
    titleAm: 'ዘመናዊ የጂፕሰም ጣሪያ እና የሳሎን ፈርኒቸር',
    category: 'gypsum',
    categoryLabel: 'Gypsum & Ceilings',
    categoryLabelAm: 'የጂፕሰም ቦርድ ስራ',
    location: 'Bole Medhanialem',
    year: '2026',
    area: '185 m²',
    image: '/src/assets/images/hero_modern_living_1796114248612.jpg',
    featured: true,
    summary:
      'Multi-tier curved gypsum board ceiling with concealed warm LED cove illumination, travertine porcelain flooring, and floor-to-ceiling custom walnut media cabinetry.',
    summaryAm:
      'ዘመናዊ ባለብዙ ደረጃ የጂፕሰም ቦርድ ጣሪያ ከውስጥ የኤልኢዲ መብራት ጋር፣ የሴራሚክ ወለል እና በትዕዛዝ የተሰራ የሳሎን ፈርኒቸር።',
    trades: ['Gypsum Board', 'Concealed LED', 'Porcelain Tiling', 'Custom Cabinetry'],
  },
  {
    id: 'calacatta-tv-feature-wall',
    title: 'Bookmatched Porcelain & Fluted Walnut Wall',
    titleAm: 'የማርብል ሴራሚክ እና የእንጨት ቲቪ ግድግዳ',
    category: 'gypsum',
    categoryLabel: 'Gypsum & Ceilings',
    categoryLabelAm: 'የጂፕሰም ቦርድ ስራ',
    location: 'Bole Atlas',
    year: '2026',
    area: '110 m²',
    image: '/src/assets/images/gallery_tv_feature_wall_1796234339468.jpg',
    featured: true,
    summary:
      'Bookmatched large-format Calacatta porcelain slab framed by vertical walnut timber slats, floating media console, and warm perimeter cove lighting.',
    summaryAm:
      'ትልቅ የማርብል ሴራሚክ ከእንጨት ማስዋቢያ ፓኔል፣ ተንጠልጣይ የቲቪ ካቢኔት እና የተደበቀ የጂፕሰም መብራት ጋር።',
    trades: ['Porcelain Slabs', 'Fluted Joinery', 'Gypsum Cove', 'LED Backlighting'],
  },
  {
    id: 'architectural-linear-ceiling',
    title: 'Linear Shadow-Gap Ceiling Architecture',
    titleAm: 'ሊኒየር የጂፕሰም ጣሪያና የመብራት ዲዛይን',
    category: 'gypsum',
    categoryLabel: 'Gypsum & Ceilings',
    categoryLabelAm: 'የጂፕሰም ቦርድ ስራ',
    location: 'CMC Residence',
    year: '2026',
    area: '140 m²',
    image: '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg',
    summary:
      'Crisp geometric suspended gypsum planes engineered with recessed linear profiles, shadow-gap perimeters, and acoustic plaster smoothing.',
    summaryAm:
      'በጥንቃቄ የተሰራ ባለዘመናዊ ዲዛይን የጂፕሰም ጣሪያ ከተደበቀ የኤልኢዲ መብራት እና ለስላሳ የቀለም ፊኒሺንግ ጋር።',
    trades: ['Gypsum Framing', 'Linear Lighting', 'Satin Plaster Paint'],
  },
  {
    id: 'master-suite-gypsum',
    title: 'Cove-Lit Master Bedroom & Headboard',
    titleAm: 'ዘመናዊ የመኝታ ቤት ጂፕሰም እና ቁምሳጥን',
    category: 'gypsum',
    categoryLabel: 'Gypsum & Ceilings',
    categoryLabelAm: 'የጂፕሰም ቦርድ ስራ',
    location: 'Sarbet Villa',
    year: '2026',
    area: '58 m²',
    image: '/src/assets/images/gallery_master_bedroom_1796234338215.jpg',
    summary:
      'Organic curved gypsum ceiling, vertical timber headboard paneling with warm sconce wiring, limewash matte walls, and fitted bedroom wardrobes.',
    summaryAm:
      'ክብ ቅርጽ ያለው የጂፕሰም ጣሪያ፣ የእንጨት አልጋ ጀርባ ማስዋቢያ፣ ለስላሳ የግድግዳ ቀለም እና ሙሉ ቁምሳጥን።',
    trades: ['Curved Gypsum', 'Wall Sconce Wiring', 'Matte Limewash', 'Built-In Closets'],
  },
  {
    id: 'marble-ceramic-bath',
    title: 'Large-Format Porcelain & Concealed Bath',
    titleAm: 'የሴራሚክ እና የቧንቧ መታጠቢያ ቤት ስራ',
    category: 'ceramic',
    categoryLabel: 'Ceramic & Bath',
    categoryLabelAm: 'የሴራሚክና ቧንቧ ስራ',
    location: 'Old Airport',
    year: '2026',
    area: '28 m²',
    image: '/src/assets/images/project_ceramic_bath_1796114249995.jpg',
    summary:
      'Full wet-area waterproofing, laser-leveled large-format stone ceramic slabs, concealed matte-black plumbing valves, and backlit vanity mirror wiring.',
    summaryAm:
      'ውሃ የማያስገባ መከላከያ፣ ትላልቅ የሴራሚክ ንጣፎች፣ የተደበቁ ዘመናዊ የቧንቧ መስመሮች እና የመታጠቢያ ካቢኔት ስራ።',
    trades: ['Ceramic Tiling', 'Concealed Plumbing', 'Floating Oak Vanity', 'Backlit Mirror'],
  },
  {
    id: 'travertine-staircase-foyer',
    title: 'Honed Travertine Staircase & Glass Foyer',
    titleAm: 'የደረጃ ድንጋይ ንጣፍ እና የመብራት ስራ',
    category: 'ceramic',
    categoryLabel: 'Ceramic & Bath',
    categoryLabelAm: 'የሴራሚክና ቧንቧ ስራ',
    location: 'Bole Bulbula',
    year: '2026',
    area: '74 m²',
    image: '/src/assets/images/gallery_staircase_marble_1796234339579.jpg',
    summary:
      'Precision-cut natural travertine stair treads with recessed under-step warm LED strips, frameless glass balustrades, and double-height plaster finish.',
    summaryAm:
      'በጥንቃቄ የተነጠፉ የትራቨርቲን ደረጃዎች ከተደበቀ የእርከን መብራት እና የመስታወት መደገፊያ ጋር።',
    trades: ['Travertine Steps', 'Under-Step LED', 'Glass Balustrade', 'Skim Coat Plaster'],
  },
  {
    id: 'walnut-graphite-kitchen',
    title: 'Walnut & Graphite Fitted Kitchen',
    titleAm: 'ዘመናዊ የኪችን ካቢኔት እና ፈርኒቸር',
    category: 'furniture',
    categoryLabel: 'Kitchen & Furniture',
    categoryLabelAm: 'የፈርኒቸርና ካቢኔት ስራ',
    location: 'Summit Villa',
    year: '2025',
    area: '42 m²',
    image: '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
    summary:
      'Bespoke soft-close kitchen cabinetry in matte graphite and warm walnut veneer, integrated appliance housing, quartz worktops, and under-cabinet LED task lighting.',
    summaryAm:
      'በጥራት የተሰሩ የኪችን ካቢኔቶች፣ የድንጋይ ጠረጴዛ፣ የሴራሚክ ግድግዳ ንጣፍ እና የኤሌክትሪክ መብራት ዝርጋታ።',
    trades: ['Custom Furniture', 'Stone Countertop', 'Backsplash Tiling', 'Electrical'],
  },
  {
    id: 'smoked-glass-wardrobe',
    title: 'Walnut & Fluted-Glass Walk-In Closet',
    titleAm: 'የልብስ መለወጫ ክፍል እና ዘመናዊ ቁምሳጥን',
    category: 'furniture',
    categoryLabel: 'Kitchen & Furniture',
    categoryLabelAm: 'የፈርኒቸርና ካቢኔት ስራ',
    location: 'Ayat Regency',
    year: '2026',
    area: '34 m²',
    image: '/src/assets/images/gallery_walkin_wardrobe_1796234339184.jpg',
    summary:
      'Custom walk-in wardrobe system featuring fluted bronze-glass doors, integrated vertical shelf lighting, marble-topped center island, and glossy floor porcelain.',
    summaryAm:
      'በትዕዛዝ የተሰራ የልብስ መለወጫ ክፍል በመስታወት በሮች፣ የውስጥ ኤልኢዲ መብራት እና የመሃል ካቢኔት።',
    trades: ['Walk-In Cabinetry', 'Internal Shelf LED', 'Stone Island', 'Porcelain Flooring'],
  },
  {
    id: 'foyer-timber-lighting',
    title: 'Decorative Paint, Timber Slats & Lighting',
    titleAm: 'የቀለም፣ የእንጨት ፓኔል እና የኤሌክትሪክ ስራ',
    category: 'paint-electrical',
    categoryLabel: 'Paint & Electrical',
    categoryLabelAm: 'የቀለምና ኤሌክትሪክ ስራ',
    location: 'Kazanchis Penthouse',
    year: '2025',
    area: '96 m²',
    image: '/src/assets/images/project_lighting_paint_1796114249306.jpg',
    summary:
      'Charcoal matte wall finishing, custom vertical oak divider slats, recessed anti-glare electrical downlights, and mirror-gloss porcelain floor installation.',
    summaryAm:
      'ዘመናዊ የግድግዳ ቀለም፣ የእንጨት ማስዋቢያ፣ የተመጣጠነ የኤሌክትሪክ ስፖትላይት ዝርጋታ እና የሚያብረቀርቅ የሴራሚክ ወለል።',
    trades: ['Interior Painting', 'Electrical Wiring', 'Timber Joinery', 'Floor Tiling'],
  },
  {
    id: 'villa-exterior-facade',
    title: 'Weather-Shield Facade & Stone Cladding',
    titleAm: 'የውጭ ግድግዳ ቀለም፣ ድንጋይ ንጣፍ እና መብራት',
    category: 'paint-electrical',
    categoryLabel: 'Paint & Electrical',
    categoryLabelAm: 'የቀለምና ኤሌክትሪክ ስራ',
    location: 'CMC Michael',
    year: '2026',
    area: '320 m²',
    image: '/src/assets/images/gallery_exterior_facade_1796234340737.jpg',
    summary:
      'Complete exterior villa finishing with weather-resistant smooth plaster paint, natural travertine column cladding, architectural wall sconces, and balcony glass.',
    summaryAm:
      'የውጭ ግድግዳ ዘመናዊ ቀለም፣ የተፈጥሮ ድንጋይ ንጣፍ፣ የውጭ የግድግዳ መብራቶች እና የበረንዳ መስታወት ስራ።',
    trades: ['Exterior Paint', 'Travertine Cladding', 'Facade Sconces', 'Terrace Glass'],
  },
];

export const TIKTOK_REELS: TikTokReel[] = [
  {
    id: '7714012297848540434',
    index: '01',
    title: 'Gypsum & Cove Lighting Reveal',
    titleAm: 'የጂፕሰም ቦርድና የመብራት ስራ ቪዲዮ',
    category: 'Gypsum & Lighting',
    categoryAm: 'ጂፕሰም እና መብራት',
    location: 'Bole Medhanialem, Addis Ababa',
    description:
      'Step inside a freshly completed multi-tier gypsum ceiling installation featuring recessed warm LED coves and satin plaster finishing.',
    descriptionAm:
      'ዘመናዊ ባለብዙ ደረጃ የጂፕሰም ጣሪያ ከውስጥ የኤልኢዲ መብራት እና ለስላሳ የቀለም ፊኒሺንግ ጋር በቦሌ።',
    url: 'https://www.tiktok.com/@modernfinishing2026/video/7714012297848540434?is_from_webapp=1&sender_device=pc&web_id=7714248263184647700',
    embedUrl: 'https://www.tiktok.com/player/v1/7714012297848540434?music_info=1&description=1&autoplay=1',
    posterImage: '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg',
  },
  {
    id: '7713648979119983878',
    index: '02',
    title: 'Ceramic & Modern Bath Finish',
    titleAm: 'የሴራሚክና የመታጠቢያ ቤት ፊኒሺንግ',
    category: 'Ceramic & Plumbing',
    categoryAm: 'ሴራሚክ እና ቧንቧ',
    location: 'Old Airport, Addis Ababa',
    description:
      'Laser-leveled large-format porcelain wall slabs, concealed matte-black sanitary mixers, and floating vanity detailing.',
    descriptionAm:
      'በትክክለኛ ልኬት የተነጠፉ የሴራሚክ ንጣፎች፣ የተደበቁ የቧንቧ መስመሮች እና ዘመናዊ የመታጠቢያ ካቢኔት።',
    url: 'https://www.tiktok.com/@modernfinishing2026/video/7713648979119983878?is_from_webapp=1&sender_device=pc&web_id=7714248263184647700',
    embedUrl: 'https://www.tiktok.com/player/v1/7713648979119983878?music_info=1&description=1&autoplay=1',
    posterImage: '/src/assets/images/project_ceramic_bath_1796114249995.jpg',
  },
  {
    id: '7504332906156788998',
    index: '03',
    title: 'Custom Kitchen & Joinery',
    titleAm: 'የፈርኒቸር እና የኪችን ካቢኔት ስራ',
    category: 'Custom Furniture',
    categoryAm: 'የፈርኒቸር ስራ',
    location: 'Summit Villa, Addis Ababa',
    description:
      'Tailored walnut and matte-graphite kitchen cabinetry with soft-close hardware, stone countertops, and under-cabinet LED strips.',
    descriptionAm:
      'በትዕዛዝ የተሰሩ ዘመናዊ የኪችን ካቢኔቶች፣ የድንጋይ ጠረጴዛ እና የውስጥ ኤልኢዲ መብራት ገጠማ።',
    url: 'https://www.tiktok.com/@modernfinishing2026/video/7504332906156788998?is_from_webapp=1&sender_device=pc&web_id=7714248263184647700',
    embedUrl: 'https://www.tiktok.com/player/v1/7504332906156788998?music_info=1&description=1&autoplay=1',
    posterImage: '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
  },
  {
    id: '7701747716820454664',
    index: '04',
    title: 'Turnkey Paint & Electrical',
    titleAm: 'የቀለምና የኤሌክትሪክ አጠቃላይ ስራ',
    category: 'Paint & Electrical',
    categoryAm: 'ቀለም እና ኤሌክትሪክ',
    location: 'Kazanchis, Addis Ababa',
    description:
      'Full living space transformation pairing washable charcoal wall paint, vertical timber slats, and precision recessed spotlights.',
    descriptionAm:
      'የውስጥ ግድግዳ ቀለም፣ የእንጨት ማስዋቢያ ፓኔል እና የተመጣጠነ የኤሌክትሪክ ስፖትላይት ዝርጋታ።',
    url: 'https://www.tiktok.com/@modernfinishing2026/video/7701747716820454664?is_from_webapp=1&sender_device=pc&web_id=7714248263184647700',
    embedUrl: 'https://www.tiktok.com/player/v1/7701747716820454664?music_info=1&description=1&autoplay=1',
    posterImage: '/src/assets/images/project_lighting_paint_1796114249306.jpg',
  },
  {
    id: 'channel-modernfinishing2026',
    index: '05',
    title: '@modernfinishing2026 Feed',
    titleAm: 'ሙሉ የቲክቶክ ቻናላችንን ይጎብኙ',
    category: '29.6K Followers · 180.5K Likes',
    categoryAm: '29.6K ተከታዮች · 180.5K ላይክ',
    location: 'Bole Sub-City, Addis Ababa',
    description:
      'Watch daily site walkthroughs, material comparisons, and before-and-after home finishing reveals from our Addis Ababa crew.',
    descriptionAm:
      'በየቀኑ የሚለቀቁ የስራ ቦታ ቪዲዮዎችን እና የፊኒሺንግ ለውጦችን በኦፊሴላዊ የቲክቶክ ገጻችን ይመልከቱ።',
    url: 'https://www.tiktok.com/@modernfinishing2026',
    embedUrl: '',
    posterImage: '/src/assets/images/hero_modern_living_1796114248612.jpg',
    isChannelCard: true,
  },
];

export const SERVICES: ServiceOffering[] = [
  {
    number: '01',
    key: 'gypsum',
    title: 'Modern Gypsum Board Ceilings',
    titleAm: 'ዘመናዊ የጂፕሰም ቦርድ ስራዎች',
    description:
      'Custom recessed ceiling designs, shadow-gap perimeters, TV feature walls, and moisture-resistant board framing built to exact laser levels.',
    descriptionAm:
      'ባለብዙ ደረጃ የጂፕሰም ጣሪያዎች፣ የቲቪ ግድግዳ ዲዛይኖች እና ውሃ መቋቋም የሚችሉ ዘመናዊ የቦርድ ስራዎች።',
    deliverables: ['Suspended Ceilings', 'Hidden LED Coves', 'Partition Walls'],
  },
  {
    number: '02',
    key: 'ceramic',
    title: 'Ceramic & Porcelain Tiling',
    titleAm: 'የሴራሚክ እና የፖርሴሊን ንጣፍ ስራ',
    description:
      'Large-format floor and wall tiling with precision mitered edges, waterproof bathroom membranes, and uniform minimal grout lines.',
    descriptionAm:
      'ትላልቅ እና ዘመናዊ የሴራሚክ ንጣፎች ለወለል፣ ለግድግዳ እና ለመታጠቢያ ቤት በጥራት እና በትክክለኛ ልኬት።',
    deliverables: ['Floor & Wall Porcelain', 'Bathroom Waterproofing', 'Granite & Marble Steps'],
  },
  {
    number: '03',
    key: 'paint-electrical',
    title: 'Interior & Exterior Painting',
    titleAm: 'ዘመናዊ የቀለም ስራዎች',
    description:
      'Multi-coat putty preparation, smooth matte and washable satin finishes, decorative textures, and weather-shield exterior coatings.',
    descriptionAm:
      'ለስላሳ የግድግዳ ዝግጅት፣ የሚታጠብ ዘመናዊ የውስጥ ቀለም፣ ዲኮሬቲቭ ቀለም እና የውጭ ግድግዳ ቅብ።',
    deliverables: ['Fine Skim Coating', 'Matte & Satin Finishes', 'Decorative Feature Walls'],
  },
  {
    number: '04',
    key: 'plumbing',
    title: 'Electrical & Plumbing Installations',
    titleAm: 'የኤሌክትሪክ እና የቧንቧ ስራዎች',
    description:
      'Safe full-home conduit wiring, breaker panels, architectural LED lighting layouts, concealed sanitary piping, and fixture mounting.',
    descriptionAm:
      'ደህንነቱ የተጠበቀ የኤሌክትሪክ መስመር ዝርጋታ፣ ስፖትላይቶች፣ የተደበቁ የውሃና ፍሳሽ ቧንቧዎች እና የሳኒተሪ ገጠማ።',
    deliverables: ['Distribution Panels', 'Recessed Lighting', 'Concealed Sanitary Lines'],
  },
  {
    number: '05',
    key: 'furniture',
    title: 'Custom Built-In Furniture',
    titleAm: 'የፈርኒቸር እና የካቢኔት ስራዎች',
    description:
      'Tailored kitchen cabinets, walk-in closets, floating bathroom vanities, and solid-wood wall paneling crafted to fit every room.',
    descriptionAm:
      'ዘመናዊ የኪችን ካቢኔቶች፣ ቁምሳጥኖች፣ የመታጠቢያ ካቢኔቶች እና የሳሎን የእንጨት ስራዎች በትዕዛዝ።',
    deliverables: ['Fitted Kitchens', 'Wardrobe Systems', 'TV & Media Consoles'],
  },
];

export type SupplierCategory =
  | 'cement'
  | 'tiles'
  | 'paint'
  | 'gypsum'
  | 'electrical'
  | 'plumbing'
  | 'wood'
  | 'hardware';

export interface Supplier {
  id: string;
  name: {en: string; am: string};
  category: SupplierCategory;
  description: {en: string; am: string};
  materials: {en: string[]; am: string[]};
  linkType: 'supplier' | 'subcontractor' | 'partner';
  phone: string;
  email: string;
  website?: string;
  address: {en: string; am: string};
  since: number;
  featured: boolean;
}

// SAMPLE DATA - replace with real suppliers from the company owner
export const SUPPLIERS: Supplier[] = [
  {
    id: 'sample-cement-plc',
    name: {
      en: 'Sample Sheba Cement PLC',
      am: 'ሳምፕል ሸባ ሲሚንቶ ኃ.የተ.የግ.ማ',
    },
    category: 'cement',
    description: {
      en: 'Bulk and bagged structural cement, finishing mortars, and self-leveling floor screeds delivered directly to active Addis Ababa project sites.',
      am: 'ለአዲስ አበባ የግንባታ እና የፊኒሺንግ ቦታዎች ጥራት ያለው ሲሚንቶ፣ የወለል ማስተካከያ ሞርታር እና የሴራሚክ ማጣበቂያ የሚያቀርብ ድርጅት።',
    },
    materials: {
      en: [
        'OPC 42.5 Structural Cement',
        'PPC Finishing Cement',
        'Dry-Mix Tile Adhesive',
        'Self-Leveling Screed',
      ],
      am: [
        'OPC 42.5 ሲሚንቶ',
        'PPC የፊኒሺንግ ሲሚንቶ',
        'ደረቅ የሴራሚክ ማጣበቂያ',
        'የወለል ማስተካከያ ሞርታር',
      ],
    },
    linkType: 'supplier',
    phone: '+251 900 000 001',
    email: 'sales@samplecement.example',
    website: 'https://samplecement.example',
    address: {
      en: 'Kality Industrial Zone, Addis Ababa',
      am: 'ቃሊቲ ኢንዱስትሪ መንደር፣ አዲስ አበባ',
    },
    since: 2021,
    featured: true,
  },
  {
    id: 'sample-abyssinia-ceramics',
    name: {
      en: 'Sample Abyssinia Ceramics',
      am: 'ሳምፕል አቢሲኒያ ሴራሚክስ',
    },
    category: 'tiles',
    description: {
      en: 'Architectural porcelain slabs, bookmatched marble-look wall tiles, and natural travertine stair treads curated for modern residential interiors.',
      am: 'ዘመናዊ ትላልቅ የፖርሴሊን ንጣፎች፣ የግድግዳ ሴራሚኮች እና የተፈጥሮ ትራቨርቲን የደረጃ ድንጋዮችን የሚያቀርብ ድርጅት።',
    },
    materials: {
      en: [
        'Large-Format Porcelain Slabs',
        'Calacatta Matte Wall Tiles',
        'Travertine Stair Treads',
        'Epoxy Grout & Spacers',
      ],
      am: [
        'ትላልቅ የፖርሴሊን ንጣፎች',
        'ካላካታ የግድግዳ ሴራሚክ',
        'የትራቨርቲን ደረጃ ድንጋይ',
        'ኢፖክሲ ግራውትና ማስተካከያ',
      ],
    },
    linkType: 'supplier',
    phone: '+251 900 000 002',
    email: 'orders@sampleceramics.example',
    website: 'https://sampleceramics.example',
    address: {
      en: 'Bole Medhanialem, Addis Ababa',
      am: 'ቦሌ መድኃኔዓለም፣ አዲስ አበባ',
    },
    since: 2020,
    featured: true,
  },
  {
    id: 'sample-chromatic-paints',
    name: {
      en: 'Sample Chromatic Paints PLC',
      am: 'ሳምፕል ክሮማቲክ ቀለም ፋብሪካ',
    },
    category: 'paint',
    description: {
      en: 'Custom-tinted washable interior emulsions, fine acrylic wall putty, and weather-resistant exterior coatings formulated for Ethiopian highland climates.',
      am: 'የሚታጠቡ ዘመናዊ የውስጥ ቀለሞች፣ ለስላሳ የግድግዳ ፑቲ እና የውጭ ግድግዳ መከላከያ ቀለሞችን የሚያመርት አጋር ድርጅት።',
    },
    materials: {
      en: [
        'Washable Satin Interior Paint',
        'Weather-Shield Exterior Coat',
        'Fine Acrylic Wall Putty',
        'Limewash Decorative Texture',
      ],
      am: [
        'የሚታጠብ የውስጥ ቀለም',
        'የውጭ ግድግዳ መከላከያ ቀለም',
        'ለስላሳ የግድግዳ ፑቲ',
        'ዲኮሬቲቭ ቀለም',
      ],
    },
    linkType: 'partner',
    phone: '+251 900 000 003',
    email: 'hello@samplepaints.example',
    website: 'https://samplepaints.example',
    address: {
      en: 'Gurd Shola, Addis Ababa',
      am: 'ጉርድ ሾላ፣ አዲስ አበባ',
    },
    since: 2022,
    featured: true,
  },
  {
    id: 'sample-highland-gypsum',
    name: {
      en: 'Sample Highland Gypsum Systems',
      am: 'ሳምፕል ሃይላንድ ጂፕሰም',
    },
    category: 'gypsum',
    description: {
      en: 'Specialist framing partner supplying moisture-resistant gypsum boards, galvanized channels, and shadow-gap trims for multi-tier ceiling installations.',
      am: 'ውሃ የሚቋቋሙ የጂፕሰም ቦርዶችን፣ የጣሪያ ብረት ፕሮፋይሎችን እና የሻዶው-ጋፕ አልሙኒየም ጠርዞችን የሚያቀርብና የሚተባበር ድርጅት።',
    },
    materials: {
      en: [
        'Moisture-Resistant Gypsum Board',
        'Galvanized Steel Profiles',
        'Shadow-Gap Aluminum Trim',
        'Joint Compound & Fiber Tape',
      ],
      am: [
        'ውሃ መቋቋም የሚችል ጂፕሰም ቦርድ',
        'የጣሪያ ብረት ፕሮፋይሎች',
        'የሻዶው-ጋፕ አልሙኒየም ጠርዝ',
        'የጂፕሰም መገጣጠሚያ ፕላስተር',
      ],
    },
    linkType: 'subcontractor',
    phone: '+251 900 000 004',
    email: 'desk@samplegypsum.example',
    website: 'https://samplegypsum.example',
    address: {
      en: 'CMC Michael, Addis Ababa',
      am: 'ሲኤምሲ ሚካኤል፣ አዲስ አበባ',
    },
    since: 2021,
    featured: true,
  },
  {
    id: 'sample-lumina-electrical',
    name: {
      en: 'Sample Lumina Electrical Trading',
      am: 'ሳምፕል ሉሚና ኤሌክትሪክ',
    },
    category: 'electrical',
    description: {
      en: 'Architectural cove LED strips, anti-glare recessed spotlights, and certified distribution breaker panels for safe residential wiring.',
      am: 'የተደበቁ የኤልኢዲ ስትሪፕ መብራቶች፣ የጣሪያ ስፖትላይቶች እና ደህንነታቸው የተረጋገጠ የኤሌክትሪክ ብሬከር ሳጥኖችን የሚያቀርብ ድርጅት።',
    },
    materials: {
      en: [
        '2700K Recessed LED Coves',
        'Anti-Glare Ceiling Spotlights',
        'Distribution Breaker Panels',
        'Fire-Retardant Copper Conduit',
      ],
      am: [
        'የተደበቀ ኤልኢዲ ስትሪፕ መብራት',
        'ስፖትላይት አምፖሎች',
        'ዋና የኤሌክትሪክ ብሬከር ሳጥን',
        'ጥራት ያለው የመዳብ ሽቦ',
      ],
    },
    linkType: 'supplier',
    phone: '+251 900 000 005',
    email: 'lighting@sampleelectrical.example',
    website: 'https://sampleelectrical.example',
    address: {
      en: 'Kazanchis, Addis Ababa',
      am: 'ካዛንቺስ፣ አዲስ አበባ',
    },
    since: 2023,
    featured: true,
  },
  {
    id: 'sample-hydroflow-plumbing',
    name: {
      en: 'Sample HydroFlow Sanitary',
      am: 'ሳምፕል ሃይድሮፍሎው ሳኒተሪ',
    },
    category: 'plumbing',
    description: {
      en: 'Concealed sanitary valve systems, thermal PPR piping, and wet-area waterproofing teams supporting MHF bathroom and kitchen installations.',
      am: 'የተደበቁ የመታጠቢያ ቤት ቫልቮችን፣ የፒፒአር የውሃ ቧንቧዎችን እና ውሃ የማያስገባ መከላከያ ስራዎችን የሚያቀርብ ባለሙያ ድርጅት።',
    },
    materials: {
      en: [
        'PPR Thermal Water Piping',
        'Concealed Cistern & Valves',
        'Matte-Black Basin Mixers',
        'Liquid Wet-Area Membrane',
      ],
      am: [
        'የሙቅና ቀዝቃዛ ውሃ ፒፒአር ቧንቧ',
        'የተደበቁ የመታጠቢያ ቫልቮች',
        'ዘመናዊ የቧንቧ ቀዳዳዎች',
        'ውሃ የማያስገባ መከላከያ',
      ],
    },
    linkType: 'subcontractor',
    phone: '+251 900 000 006',
    email: 'support@sampleplumbing.example',
    address: {
      en: 'Megenagna, Addis Ababa',
      am: 'መገናኛ፣ አዲስ አበባ',
    },
    since: 2022,
    featured: true,
  },
  {
    id: 'sample-entoto-wood',
    name: {
      en: 'Sample Entoto Timber & Veneer',
      am: 'ሳምፕል እንጦጦ እንጨት እና ቬኒር',
    },
    category: 'wood',
    description: {
      en: 'Kiln-dried walnut veneers, moisture-resistant MDF boards, and precision-milled fluted oak wall slats for bespoke kitchens and wardrobes.',
      am: 'የደረቁ የዋልነት እንጨት ቬኒሮች፣ ውሃ የሚቋቋሙ ኤምዲኤፍ ቦርዶች እና የግድግዳ የእንጨት ማስዋቢያዎችን የሚያቀርብ አጋር ድርጅት።',
    },
    materials: {
      en: [
        'Kiln-Dried Walnut Veneer',
        'Moisture-Resistant MDF Core',
        'Fluted Oak Wall Slats',
        'Engineered Quartz Worktops',
      ],
      am: [
        'የዋልነት እንጨት ቬኒር',
        'ውሃ የሚቋቋም ኤምዲኤፍ ቦርድ',
        'የተሰነጠቀ የኦክ ግድግዳ ፓኔል',
        'የኪችን ኳርትዝ ጠረጴዛ',
      ],
    },
    linkType: 'partner',
    phone: '+251 900 000 007',
    email: 'joinery@samplewood.example',
    website: 'https://samplewood.example',
    address: {
      en: 'Sarbet, Addis Ababa',
      am: 'ሳርቤት፣ አዲስ አበባ',
    },
    since: 2020,
    featured: false,
  },
  {
    id: 'sample-merkato-hardware',
    name: {
      en: 'Sample Merkato Pro Hardware',
      am: 'ሳምፕል መርካቶ ሃርድዌር',
    },
    category: 'hardware',
    description: {
      en: 'Soft-close European cabinetry hinges, heavy-duty drawer slides, stainless architectural handles, and precision anchor fasteners.',
      am: 'በቀስታ የሚዘጉ የካቢኔት ማጠፊያዎችን፣ የመሳቢያ ሀዲዶችን እና ጥራት ያላቸውን የበር እጀታዎችን የሚያቀርብ ድርጅት።',
    },
    materials: {
      en: [
        'Soft-Close Cabinet Hinges',
        'Heavy-Duty Drawer Runners',
        'Stainless Door Handles',
        'Laser Anchors & Fasteners',
      ],
      am: [
        'በቀስታ የሚዘጋ የካቢኔት ማጠፊያ',
        'የመሳቢያ ሀዲዶች',
        'የማይዝግ የበር እጀታዎች',
        'የግንባታ ማያያዣ ብሎኖች',
      ],
    },
    linkType: 'supplier',
    phone: '+251 900 000 008',
    email: 'orders@samplehardware.example',
    address: {
      en: 'Merkato, Addis Ababa',
      am: 'መርካቶ፣ አዲስ አበባ',
    },
    since: 2024,
    featured: false,
  },
];

