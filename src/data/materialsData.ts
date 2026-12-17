import {SUPPLIERS, type SupplierCategory} from './finishingData';

export type MaterialIconName =
  | 'Layers'
  | 'Grid2x2'
  | 'Paintbrush'
  | 'Sparkles'
  | 'Zap'
  | 'Droplets'
  | 'Trees'
  | 'Wrench';

export interface MaterialCategory {
  id: SupplierCategory;
  name: {en: string; am: string};
  icon: MaterialIconName;
}

export interface Material {
  id: string;
  categoryId: SupplierCategory;
  name: {en: string; am: string};
  brand: string;
  spec: {en: string; am: string};
  unit: {en: string; am: string};
  description: {en: string; am: string};
  imageInitials: string;
  image?: string;
}

export interface SupplierPrice {
  materialId: string;
  supplierId: string;
  priceETB: number;
  inStock: boolean;
  minOrder: number;
  updatedAt: string;
}

// Re-export supplier reference lookup map sourced directly from SUPPLIERS in finishingData.ts
export const SUPPLIER_BY_ID = Object.fromEntries(
  SUPPLIERS.map((supplier) => [supplier.id, supplier]),
);

// SAMPLE DATA - replace with real supplier prices
export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  {id: 'cement', name: {en: 'Cement', am: 'ሲሚንቶ'}, icon: 'Layers'},
  {id: 'tiles', name: {en: 'Tiles', am: 'ሴራሚክ'}, icon: 'Grid2x2'},
  {id: 'paint', name: {en: 'Paint', am: 'ቀለም'}, icon: 'Paintbrush'},
  {id: 'gypsum', name: {en: 'Gypsum', am: 'ጂፕሰም'}, icon: 'Sparkles'},
  {id: 'electrical', name: {en: 'Electrical', am: 'ኤሌክትሪክ'}, icon: 'Zap'},
  {id: 'plumbing', name: {en: 'Plumbing', am: 'ቧንቧ'}, icon: 'Droplets'},
  {id: 'wood', name: {en: 'Wood', am: 'እንጨት'}, icon: 'Trees'},
  {id: 'hardware', name: {en: 'Hardware', am: 'ሃርድዌር'}, icon: 'Wrench'},
];

// SAMPLE DATA - replace with real supplier prices
export const MATERIALS: Material[] = [
  // Cement (3)
  {
    id: 'mat-opc-425',
    categoryId: 'cement',
    name: {en: 'OPC 42.5 Structural Cement', am: 'OPC 42.5 ጠንካራ ሲሚንቶ'},
    brand: 'Sample Sheba',
    spec: {en: '50 kg bag, CEM I 42.5N', am: '50 ኪ.ግ ከረጢት፣ CEM I 42.5N'},
    unit: {en: 'bag', am: 'ከረጢት'},
    description: {
      en: 'High-early-strength Ordinary Portland Cement suited for structural slabs, screeds, and heavy ceramic base beds.',
      am: 'ለጠንካራ የወለል ንጣፍ፣ የኮንክሪት ስራ እና ለከባድ የግንባታ መሰረት የሚውል ከፍተኛ ጥራት ያለው ሲሚንቶ።',
    },
    imageInitials: 'OP',
  },
  {
    id: 'mat-ppc-finishing',
    categoryId: 'cement',
    name: {en: 'PPC Finishing Mortar Cement', am: 'PPC የፊኒሺንግ ሲሚንቶ'},
    brand: 'Sample Highland',
    spec: {en: '50 kg bag, CEM II/B-P 32.5R', am: '50 ኪ.ግ ከረጢት፣ CEM II 32.5R'},
    unit: {en: 'bag', am: 'ከረጢት'},
    description: {
      en: 'Smooth-troweling pozzolanic cement formulated for interior plastering, masonry rendering, and crack-resistant skim bases.',
      am: 'ለውስጥ ግድግዳ ፕላስተር እና ለስላሳ ልስን የሚውል በቀላሉ የሚሰራ የፊኒሺንግ ሲሚንቶ።',
    },
    imageInitials: 'PP',
  },
  {
    id: 'mat-c2-tile-adhesive',
    categoryId: 'cement',
    name: {en: 'Polymer-Modified Tile Adhesive C2', am: 'ፖሊመር የሴራሚክ ማጣበቂያ C2'},
    brand: 'Sample FixBond',
    spec: {en: '25 kg bag, grey flexible C2TE', am: '25 ኪ.ግ ከረጢት፣ ግራጫ C2TE'},
    unit: {en: 'bag', am: 'ከረጢት'},
    description: {
      en: 'Non-slip flexible adhesive engineered for large-format porcelain slabs and wet bathroom walls.',
      am: 'ለትላልቅ የፖርሴሊን ንጣፎች እና ለእርጥበት ቦታዎች የተዘጋጀ ጠንካራ የሴራሚክ ማጣበቂያ።',
    },
    imageInitials: 'TA',
  },

  // Tiles (3)
  {
    id: 'mat-calacatta-porcelain',
    categoryId: 'tiles',
    name: {en: 'Calacatta Satin Porcelain Tile', am: 'ካላካታ የፖርሴሊን ሴራሚክ'},
    brand: 'Sample Abyssinia',
    spec: {en: '60×120 cm, rectified satin finish', am: '60×120 ሴ.ሜ፣ ሳቲን ፊኒሺንግ'},
    unit: {en: 'm²', am: 'ካ.ሜ'},
    description: {
      en: 'Rectified marble-veined porcelain slab with minimal grout-joint edges for living rooms, lobbies, and feature walls.',
      am: 'ለሳሎን ወለልና ግድግዳ የሚውል የማርብል መልክ ያለው ትልቅ ዘመናዊ የፖርሴሊን ንጣፍ።',
    },
    imageInitials: 'CA',
  },
  {
    id: 'mat-matte-floor-tile',
    categoryId: 'tiles',
    name: {en: 'Warm Limestone Matte Floor Tile', am: 'ማት የወለል ሴራሚክ'},
    brand: 'Sample CeramicPro',
    spec: {en: '60×60 cm, R10 slip-resistant', am: '60×60 ሴ.ሜ፣ የማያዳልጥ ማት'},
    unit: {en: 'm²', am: 'ካ.ሜ'},
    description: {
      en: 'Matte-surface porcelain floor tile ideal for kitchens, hallways, and high-traffic family living areas.',
      am: 'ለኩሽና፣ ለኮሪደር እና ለሳሎን ወለል የሚውል የማያዳልጥ ዘመናዊ ሴራሚክ።',
    },
    imageInitials: 'LM',
  },
  {
    id: 'mat-travertine-tread',
    categoryId: 'tiles',
    name: {en: 'Honed Travertine Stair Tread', am: 'የትራቨርቲን የደረጃ ድንጋይ'},
    brand: 'Sample StoneCraft',
    spec: {en: '120×33×3 cm, bullnose edge', am: '120×33×3 ሴ.ሜ፣ የተስተካከለ ጠርዝ'},
    unit: {en: 'piece', am: 'ፍሬ'},
    description: {
      en: 'Precision-cut natural honed travertine tread slab ready for interior villa staircases and under-step LED strips.',
      am: 'ለቤት ውስጥ ደረጃዎችና ከስር ለሚገጠም የኤልኢዲ መብራት የተዘጋጀ የተፈጥሮ ትራቨርቲን ድንጋይ።',
    },
    imageInitials: 'TR',
  },

  // Paint (3)
  {
    id: 'mat-washable-satin',
    categoryId: 'paint',
    name: {en: 'Washable Silk Interior Emulsion', am: 'የሚታጠብ የውስጥ ሳቲን ቀለም'},
    brand: 'Sample Chromatic',
    spec: {en: '20 L bucket, low-VOC silk finish', am: '20 ሊትር ባልዲ፣ የሚታጠብ ሲልክ'},
    unit: {en: 'bucket', am: 'ባልዲ'},
    description: {
      en: 'Scrub-resistant premium interior wall paint delivering uniform coverage and soft light reflectance.',
      am: 'በቀላሉ የሚታጠብና ሽታው ቀላል የሆነ ጥራት ያለው የውስጥ ግድግዳ ቀለም።',
    },
    imageInitials: 'WS',
  },
  {
    id: 'mat-weather-shield',
    categoryId: 'paint',
    name: {en: 'Weather-Shield Exterior Acrylic', am: 'የውጭ ግድግዳ መከላከያ ቀለም'},
    brand: 'Sample Chromatic',
    spec: {en: '20 L bucket, UV & rain resistant', am: '20 ሊትር ባልዲ፣ ፀሃይና ዝናብ መከላከያ'},
    unit: {en: 'bucket', am: 'ባልዲ'},
    description: {
      en: 'Elastomeric exterior facade coating built to resist intense Addis Ababa UV exposure and seasonal rain.',
      am: 'ለውጭ ግድግዳ ፀሃይንና ዝናብን ለመቋቋም የተዘጋጀ ዘላቂ የአክሪሊክ ቀለም።',
    },
    imageInitials: 'EX',
  },
  {
    id: 'mat-acrylic-putty',
    categoryId: 'paint',
    name: {en: 'Fine Acrylic Interior Wall Putty', am: 'ለስላሳ የግድግዳ ፑቲ'},
    brand: 'Sample CoatBase',
    spec: {en: '25 kg pail, ready-mixed paste', am: '25 ኪ.ግ ባልዲ፣ የተዘጋጀ ፑቲ'},
    unit: {en: 'pail', am: 'ባልዲ'},
    description: {
      en: 'Ultra-fine skim-coat putty for mirror-smooth plaster preparation prior to matte or satin topcoats.',
      am: 'ከቀለም በፊት ግድግዳን በጣም ለስላሳ እና ቀጥ ያለ ለማድረግ የሚያገለግል የተዘጋጀ ፑቲ።',
    },
    imageInitials: 'AP',
  },

  // Gypsum (3)
  {
    id: 'mat-moisture-gypsum',
    categoryId: 'gypsum',
    name: {en: 'Moisture-Resistant Gypsum Board', am: 'ውሃ መቋቋም የሚችል ጂፕሰም ቦርድ'},
    brand: 'Sample Highland',
    spec: {en: '120×240 cm, 12.5 mm green core', am: '120×240 ሴ.ሜ፣ 12.5 ሚ.ሜ አረንጓዴ'},
    unit: {en: 'sheet', am: 'ሉክ'},
    description: {
      en: 'Green-core moisture-resistant drywall sheet suited for suspended ceilings, bathroom soffits, and kitchen bulkheads.',
      am: 'ለጣሪያ፣ ለመታጠቢያ ቤት እና ለኩሽና እርጥበትን መቋቋም የሚችል አረንጓዴ የጂፕሰም ቦርድ።',
    },
    imageInitials: 'GB',
  },
  {
    id: 'mat-ceiling-channel',
    categoryId: 'gypsum',
    name: {en: 'Galvanized Ceiling Furring Channel', am: 'የጂፕሰም ጣሪያ ጋልቫናይዝድ ቻናል'},
    brand: 'Sample MetalFrame',
    spec: {en: '3.0 m length, 0.55 mm steel', am: '3.0 ሜትር ርዝመት፣ 0.55 ሚ.ሜ'},
    unit: {en: 'piece', am: 'ፍሬ'},
    description: {
      en: 'Rust-resistant galvanized C-profile steel framing channel for laser-leveled suspended gypsum ceiling grids.',
      am: 'የማይዝግ የጂፕሰም ጣሪያ መሸከሚያ ጠንካራ የብረት ፕሮፋይል።',
    },
    imageInitials: 'GC',
  },
  {
    id: 'mat-shadow-trim',
    categoryId: 'gypsum',
    name: {en: 'Anodized Shadow-Gap Aluminum Trim', am: 'የሻዶው-ጋፕ አልሙኒየም ጠርዝ'},
    brand: 'Sample EdgeLine',
    spec: {en: '2.5 m length, 15 mm shadow reveal', am: '2.5 ሜትር፣ 15 ሚ.ሜ ሻዶው ጋፕ'},
    unit: {en: 'piece', am: 'ፍሬ'},
    description: {
      en: 'Architectural perimeter shadow-gap profile creating crisp recessed ceiling-to-wall junctions without cornices.',
      am: 'በጣሪያና በግድግዳ መገናኛ ላይ ንጹህና ዘመናዊ ክፍተት ለመፍጠር የሚያገለግል የአልሙኒየም ፕሮፋይል።',
    },
    imageInitials: 'SG',
  },

  // Electrical (3)
  {
    id: 'mat-led-cove-strip',
    categoryId: 'electrical',
    name: {en: '2700K Warm LED Cove Strip', am: '2700K የተደበቀ ኤልኢዲ ስትሪፕ መብራት'},
    brand: 'Sample Lumina',
    spec: {en: '5 m roll, 24V, 14.4W/m CRI90', am: '5 ሜትር ጥቅል፣ 24V CRI90'},
    unit: {en: 'roll', am: 'ጥቅል'},
    description: {
      en: 'High-CRI warm architectural LED strip engineered for spotless gypsum ceiling coves and wardrobe backlighting.',
      am: 'ለጂፕሰም ጣሪያ እና ለቁምሳጥን ውስጥ የሚገጠም ዓይን የማይጎዳ ሞቅ ያለ የኤልኢዲ ስትሪፕ መብራት።',
    },
    imageInitials: 'LD',
  },
  {
    id: 'mat-recessed-spotlight',
    categoryId: 'electrical',
    name: {en: 'Anti-Glare Recessed Downlight', am: 'ስፖትላይት የጣሪያ መብራት'},
    brand: 'Sample Lumina',
    spec: {en: '12W, 3000K, matte black baffle', am: '12W፣ 3000K፣ ጥቁር ፍሬም'},
    unit: {en: 'piece', am: 'ፍሬ'},
    description: {
      en: 'Deep-baffle recessed ceiling spotlight minimizing glare while highlighting living spaces and feature walls.',
      am: 'ብርሃኑ በቀጥታ ዓይን ውስጥ ሳይገባ ሳሎንንና ግድግዳን በሚያምር ሁኔታ የሚያበራ የጣሪያ ስፖትላይት።',
    },
    imageInitials: 'DL',
  },
  {
    id: 'mat-copper-cable',
    categoryId: 'electrical',
    name: {en: 'Flame-Retardant Copper Cable 2.5mm²', am: '2.5 ሚ.ሜ የመዳብ ኤሌክትሪክ ገመድ'},
    brand: 'Sample VoltSafe',
    spec: {en: '100 m coil, pure copper PVC', am: '100 ሜትር ጥቅል፣ ንጹህ መዳብ'},
    unit: {en: 'roll', am: 'ጥቅል'},
    description: {
      en: 'Certified pure-copper single-core conduit wiring for residential socket rings and lighting circuits.',
      am: 'ለቤት ውስጥ ሶኬት እና የመብራት መስመር ዝርጋታ የሚውል እሳት የሚቋቋም ንጹህ የመዳብ ሽቦ።',
    },
    imageInitials: 'CC',
  },

  // Plumbing (3)
  {
    id: 'mat-ppr-pipe',
    categoryId: 'plumbing',
    name: {en: 'PN20 Thermal PPR Water Pipe', am: 'PN20 የሙቅና ቀዝቃዛ ውሃ ፒፒአር ቧንቧ'},
    brand: 'Sample HydroFlow',
    spec: {en: '4 m length, 25 mm diameter', am: '4 ሜትር ርዝመት፣ 25 ሚ.ሜ ስፋት'},
    unit: {en: 'piece', am: 'ፍሬ'},
    description: {
      en: 'Pressure-rated hot and cold PPR plumbing pipe for concealed wall chases and bathroom distribution manifolds.',
      am: 'ለተደበቁ የውስጥ ግድግዳ የሙቅና ቀዝቃዛ ውሃ መስመሮች የሚውል ጠንካራ የፒፒአር ቧንቧ።',
    },
    imageInitials: 'PR',
  },
  {
    id: 'mat-concealed-mixer',
    categoryId: 'plumbing',
    name: {en: 'Matte-Black Concealed Shower Mixer', am: 'የተደበቀ የሻወር ቧንቧ ማቀላቀያ'},
    brand: 'Sample HydroFlow',
    spec: {en: 'Brass valve body, 2-way diverter', am: 'ብራስ ቫልቭ፣ ባለሁለት መስመር'},
    unit: {en: 'set', am: 'ሴት'},
    description: {
      en: 'Flush-mounted concealed shower valve set with solid brass rough-in box and brushed matte-black trim.',
      am: 'በግድግዳ ውስጥ የሚቀበር ዘመናዊ ጥቁር የሻወር ቫልቭ እና ቀላቃይ ሴት።',
    },
    imageInitials: 'SM',
  },
  {
    id: 'mat-wet-membrane',
    categoryId: 'plumbing',
    name: {en: 'Elastic Wet-Area Waterproofing Membrane', am: 'ውሃ የማያስገባ የመታጠቢያ መከላከያ'},
    brand: 'Sample SealGuard',
    spec: {en: '15 kg bucket, 2-coat brush/roller', am: '15 ኪ.ግ ባልዲ፣ 2 ንብርብር'},
    unit: {en: 'bucket', am: 'ባልዲ'},
    description: {
      en: 'Flexible liquid waterproofing barrier applied beneath bathroom floor and shower wall ceramics to prevent damp leaks.',
      am: 'በመታጠቢያ ቤት ሴራሚክ ስር የውሃ መፍሰስንና እርጥበትን ሙሉ ለሙሉ የሚከላከል ፈሳሽ መከላከያ።',
    },
    imageInitials: 'WP',
  },

  // Wood (3)
  {
    id: 'mat-walnut-mdf',
    categoryId: 'wood',
    name: {en: 'Walnut Veneered Moisture-Resistant MDF', am: 'የዋልነት ቬኒር ኤምዲኤፍ ቦርድ'},
    brand: 'Sample Entoto',
    spec: {en: '122×244 cm, 18 mm HMR core', am: '122×244 ሴ.ሜ፣ 18 ሚ.ሜ'},
    unit: {en: 'sheet', am: 'ሉክ'},
    description: {
      en: 'Architectural walnut-faced moisture-resistant board engineered for custom kitchen cabinetry and walk-in wardrobes.',
      am: 'ለኪችን ካቢኔት እና ለቁምሳጥን ስራ የሚውል እርጥበት የሚቋቋም የዋልነት ቬኒር ኤምዲኤፍ ቦርድ።',
    },
    imageInitials: 'WM',
  },
  {
    id: 'mat-fluted-oak',
    categoryId: 'wood',
    name: {en: 'Fluted Oak Acoustic Wall Panel', am: 'የተሰነጠቀ የኦክ ግድግዳ ፓኔል'},
    brand: 'Sample Entoto',
    spec: {en: '60×240 cm, acoustic felt backing', am: '60×240 ሴ.ሜ፣ የድምጽ መምጠጫ ያለው'},
    unit: {en: 'panel', am: 'ፓኔል'},
    description: {
      en: 'Pre-finished vertical oak slat wall panel backed with acoustic felt for TV feature walls and bedroom headboards.',
      am: 'ለቲቪ ግድግዳ እና ለመኝታ ቤት አልጋ ጀርባ ማስዋቢያ የተዘጋጀ ዘመናዊ የእንጨት ስላት ፓኔል።',
    },
    imageInitials: 'FO',
  },
  {
    id: 'mat-quartz-slab',
    categoryId: 'wood',
    name: {en: 'Engineered Quartz Kitchen Countertop', am: 'የኪችን ኳርትዝ ጠረጴዛ'},
    brand: 'Sample StoneCraft',
    spec: {en: '20 mm thick, stain-resistant white vein', am: '20 ሚ.ሜ ውፍረት፣ ቆሻሻ የማይዝ'},
    unit: {en: 'm²', am: 'ካ.ሜ'},
    description: {
      en: 'Non-porous engineered quartz worktop slab custom-cut for modern kitchen islands, sinks, and floating vanities.',
      am: 'ለዘመናዊ የኪችን ካቢኔት እና የመታጠቢያ ጠረጴዛ የሚውል ዘላቂ የኳርትዝ ስላብ።',
    },
    imageInitials: 'QZ',
  },

  // Hardware (3)
  {
    id: 'mat-soft-hinge',
    categoryId: 'hardware',
    name: {en: 'Soft-Close Concealed Cabinet Hinge', am: 'በቀስታ የሚዘጋ የካቢኔት ማጠፊያ'},
    brand: 'Sample MerkatoPro',
    spec: {en: '110° clip-on hydraulic damper', am: '110° ሃይድሮሊክ ሶፍት-ክሎዝ'},
    unit: {en: 'pair', am: 'ጥንድ'},
    description: {
      en: 'Precision steel hydraulic hinge pair providing silent, cushioned closing for kitchen and wardrobe doors.',
      am: 'የኪችን እና የቁምሳጥን በሮች ድምጽ ሳያሰሙ በቀስታ እንዲዘጉ የሚያደርግ ጠንካራ ማጠፊያ።',
    },
    imageInitials: 'SH',
  },
  {
    id: 'mat-drawer-runner',
    categoryId: 'hardware',
    name: {en: 'Full-Extension Soft-Close Drawer Slide', am: 'የመሳቢያ ሀዲድ ሶፍት-ክሎዝ'},
    brand: 'Sample MerkatoPro',
    spec: {en: '450 mm length, 45 kg load rating', am: '450 ሚ.ሜ ርዝመት፣ 45 ኪ.ግ አቅም'},
    unit: {en: 'pair', am: 'ጥንድ'},
    description: {
      en: 'Heavy-duty ball-bearing drawer runner pair supporting full extension and smooth soft-return motion.',
      am: 'መሳቢያዎች ሙሉ በሙሉ እንዲወጡና በቀስታ እንዲመለሱ የሚያስችል ከባድ ሸክም የሚሸከም ሀዲድ።',
    },
    imageInitials: 'DR',
  },
  {
    id: 'mat-door-handle',
    categoryId: 'hardware',
    name: {en: 'Brushed Brass Interior Door Handle Set', am: 'የብራስ የቤት ውስጥ በር እጀታ'},
    brand: 'Sample MerkatoPro',
    spec: {en: '304 stainless steel + mortise lock', am: '304 የማይዝግ ብረት ከቁልፍ ጋር'},
    unit: {en: 'set', am: 'ሴት'},
    description: {
      en: 'Minimalist brushed-brass lever handle and magnetic latch set designed for contemporary interior timber doors.',
      am: 'ለዘመናዊ የቤት ውስጥ የእንጨት በሮች የሚውል የማይዝግ የብራስ እጀታ እና ቁልፍ ሴት።',
    },
    imageInitials: 'DH',
  },
];

// SAMPLE DATA - replace with real supplier prices
// Dates vary across recent (1-6 days), mid-age (10-20 days), and stale (30+ days) relative to 2026-12-03
export const SUPPLIER_PRICES: SupplierPrice[] = [
  // 1. OPC 42.5 Cement
  {
    materialId: 'mat-opc-425',
    supplierId: 'sample-cement-plc',
    priceETB: 1420,
    inStock: true,
    minOrder: 20,
    updatedAt: '2026-12-02T09:00:00Z',
  },
  {
    materialId: 'mat-opc-425',
    supplierId: 'sample-merkato-hardware',
    priceETB: 1490,
    inStock: true,
    minOrder: 10,
    updatedAt: '2026-11-30T14:00:00Z',
  },
  {
    materialId: 'mat-opc-425',
    supplierId: 'sample-highland-gypsum',
    priceETB: 1465,
    inStock: false,
    minOrder: 25,
    updatedAt: '2026-11-16T10:00:00Z',
  },

  // 2. PPC Finishing Cement
  {
    materialId: 'mat-ppc-finishing',
    supplierId: 'sample-cement-plc',
    priceETB: 1290,
    inStock: true,
    minOrder: 20,
    updatedAt: '2026-12-01T11:30:00Z',
  },
  {
    materialId: 'mat-ppc-finishing',
    supplierId: 'sample-merkato-hardware',
    priceETB: 1340,
    inStock: true,
    minOrder: 10,
    updatedAt: '2026-11-28T08:00:00Z',
  },

  // 3. Polymer Tile Adhesive C2
  {
    materialId: 'mat-c2-tile-adhesive',
    supplierId: 'sample-abyssinia-ceramics',
    priceETB: 980,
    inStock: true,
    minOrder: 15,
    updatedAt: '2026-12-02T15:00:00Z',
  },
  {
    materialId: 'mat-c2-tile-adhesive',
    supplierId: 'sample-cement-plc',
    priceETB: 940,
    inStock: true,
    minOrder: 20,
    updatedAt: '2026-11-29T10:00:00Z',
  },
  {
    materialId: 'mat-c2-tile-adhesive',
    supplierId: 'sample-merkato-hardware',
    priceETB: 1020,
    inStock: true,
    minOrder: 5,
    updatedAt: '2026-11-14T12:00:00Z',
  },

  // 4. Calacatta Satin Porcelain Tile
  {
    materialId: 'mat-calacatta-porcelain',
    supplierId: 'sample-abyssinia-ceramics',
    priceETB: 3450,
    inStock: true,
    minOrder: 12,
    updatedAt: '2026-12-02T10:00:00Z',
  },
  {
    materialId: 'mat-calacatta-porcelain',
    supplierId: 'sample-entoto-wood',
    priceETB: 3680,
    inStock: true,
    minOrder: 10,
    updatedAt: '2026-11-28T09:30:00Z',
  },
  {
    materialId: 'mat-calacatta-porcelain',
    supplierId: 'sample-cement-plc',
    priceETB: 3590,
    inStock: false,
    minOrder: 20,
    updatedAt: '2026-10-30T11:00:00Z',
  },

  // 5. Warm Limestone Matte Floor Tile
  {
    materialId: 'mat-matte-floor-tile',
    supplierId: 'sample-abyssinia-ceramics',
    priceETB: 2650,
    inStock: true,
    minOrder: 15,
    updatedAt: '2026-12-01T14:00:00Z',
  },
  {
    materialId: 'mat-matte-floor-tile',
    supplierId: 'sample-merkato-hardware',
    priceETB: 2790,
    inStock: true,
    minOrder: 10,
    updatedAt: '2026-11-29T16:00:00Z',
  },

  // 6. Honed Travertine Stair Tread
  {
    materialId: 'mat-travertine-tread',
    supplierId: 'sample-abyssinia-ceramics',
    priceETB: 4200,
    inStock: true,
    minOrder: 8,
    updatedAt: '2026-11-30T12:00:00Z',
  },
  {
    materialId: 'mat-travertine-tread',
    supplierId: 'sample-entoto-wood',
    priceETB: 4450,
    inStock: true,
    minOrder: 6,
    updatedAt: '2026-11-17T09:00:00Z',
  },

  // 7. Washable Silk Interior Emulsion
  {
    materialId: 'mat-washable-satin',
    supplierId: 'sample-chromatic-paints',
    priceETB: 8400,
    inStock: true,
    minOrder: 2,
    updatedAt: '2026-12-03T08:00:00Z',
  },
  {
    materialId: 'mat-washable-satin',
    supplierId: 'sample-merkato-hardware',
    priceETB: 8750,
    inStock: true,
    minOrder: 1,
    updatedAt: '2026-11-29T13:00:00Z',
  },
  {
    materialId: 'mat-washable-satin',
    supplierId: 'sample-highland-gypsum',
    priceETB: 8600,
    inStock: true,
    minOrder: 3,
    updatedAt: '2026-11-15T10:00:00Z',
  },

  // 8. Weather-Shield Exterior Acrylic
  {
    materialId: 'mat-weather-shield',
    supplierId: 'sample-chromatic-paints',
    priceETB: 9650,
    inStock: true,
    minOrder: 2,
    updatedAt: '2026-12-01T09:00:00Z',
  },
  {
    materialId: 'mat-weather-shield',
    supplierId: 'sample-cement-plc',
    priceETB: 9900,
    inStock: true,
    minOrder: 4,
    updatedAt: '2026-11-28T11:00:00Z',
  },

  // 9. Fine Acrylic Interior Wall Putty
  {
    materialId: 'mat-acrylic-putty',
    supplierId: 'sample-chromatic-paints',
    priceETB: 2850,
    inStock: true,
    minOrder: 4,
    updatedAt: '2026-12-02T11:00:00Z',
  },
  {
    materialId: 'mat-acrylic-putty',
    supplierId: 'sample-highland-gypsum',
    priceETB: 2920,
    inStock: true,
    minOrder: 5,
    updatedAt: '2026-11-27T15:00:00Z',
  },
  {
    materialId: 'mat-acrylic-putty',
    supplierId: 'sample-merkato-hardware',
    priceETB: 2790,
    inStock: false,
    minOrder: 6,
    updatedAt: '2026-10-28T10:00:00Z',
  },

  // 10. Moisture-Resistant Gypsum Board
  {
    materialId: 'mat-moisture-gypsum',
    supplierId: 'sample-highland-gypsum',
    priceETB: 1850,
    inStock: true,
    minOrder: 10,
    updatedAt: '2026-12-02T14:00:00Z',
  },
  {
    materialId: 'mat-moisture-gypsum',
    supplierId: 'sample-cement-plc',
    priceETB: 1940,
    inStock: true,
    minOrder: 15,
    updatedAt: '2026-11-30T09:00:00Z',
  },
  {
    materialId: 'mat-moisture-gypsum',
    supplierId: 'sample-merkato-hardware',
    priceETB: 1990,
    inStock: true,
    minOrder: 5,
    updatedAt: '2026-11-18T12:00:00Z',
  },

  // 11. Galvanized Ceiling Furring Channel
  {
    materialId: 'mat-ceiling-channel',
    supplierId: 'sample-highland-gypsum',
    priceETB: 620,
    inStock: true,
    minOrder: 20,
    updatedAt: '2026-12-01T10:00:00Z',
  },
  {
    materialId: 'mat-ceiling-channel',
    supplierId: 'sample-merkato-hardware',
    priceETB: 660,
    inStock: true,
    minOrder: 15,
    updatedAt: '2026-11-28T14:00:00Z',
  },

  // 12. Anodized Shadow-Gap Aluminum Trim
  {
    materialId: 'mat-shadow-trim',
    supplierId: 'sample-highland-gypsum',
    priceETB: 910,
    inStock: true,
    minOrder: 12,
    updatedAt: '2026-11-29T11:00:00Z',
  },
  {
    materialId: 'mat-shadow-trim',
    supplierId: 'sample-entoto-wood',
    priceETB: 960,
    inStock: true,
    minOrder: 10,
    updatedAt: '2026-11-16T08:00:00Z',
  },

  // 13. 2700K Warm LED Cove Strip
  {
    materialId: 'mat-led-cove-strip',
    supplierId: 'sample-lumina-electrical',
    priceETB: 2150,
    inStock: true,
    minOrder: 4,
    updatedAt: '2026-12-02T16:00:00Z',
  },
  {
    materialId: 'mat-led-cove-strip',
    supplierId: 'sample-highland-gypsum',
    priceETB: 2290,
    inStock: true,
    minOrder: 4,
    updatedAt: '2026-11-29T10:00:00Z',
  },
  {
    materialId: 'mat-led-cove-strip',
    supplierId: 'sample-merkato-hardware',
    priceETB: 2240,
    inStock: true,
    minOrder: 2,
    updatedAt: '2026-11-17T14:00:00Z',
  },

  // 14. Anti-Glare Recessed Downlight
  {
    materialId: 'mat-recessed-spotlight',
    supplierId: 'sample-lumina-electrical',
    priceETB: 1180,
    inStock: true,
    minOrder: 10,
    updatedAt: '2026-12-01T13:00:00Z',
  },
  {
    materialId: 'mat-recessed-spotlight',
    supplierId: 'sample-merkato-hardware',
    priceETB: 1250,
    inStock: true,
    minOrder: 6,
    updatedAt: '2026-11-28T10:00:00Z',
  },

  // 15. Flame-Retardant Copper Cable
  {
    materialId: 'mat-copper-cable',
    supplierId: 'sample-lumina-electrical',
    priceETB: 11400,
    inStock: true,
    minOrder: 2,
    updatedAt: '2026-12-02T09:30:00Z',
  },
  {
    materialId: 'mat-copper-cable',
    supplierId: 'sample-merkato-hardware',
    priceETB: 11850,
    inStock: true,
    minOrder: 1,
    updatedAt: '2026-11-27T11:00:00Z',
  },

  // 16. PN20 Thermal PPR Pipe
  {
    materialId: 'mat-ppr-pipe',
    supplierId: 'sample-hydroflow-plumbing',
    priceETB: 780,
    inStock: true,
    minOrder: 10,
    updatedAt: '2026-12-02T12:00:00Z',
  },
  {
    materialId: 'mat-ppr-pipe',
    supplierId: 'sample-merkato-hardware',
    priceETB: 825,
    inStock: true,
    minOrder: 5,
    updatedAt: '2026-11-29T09:00:00Z',
  },

  // 17. Matte-Black Concealed Shower Mixer
  {
    materialId: 'mat-concealed-mixer',
    supplierId: 'sample-hydroflow-plumbing',
    priceETB: 14800,
    inStock: true,
    minOrder: 1,
    updatedAt: '2026-12-01T15:00:00Z',
  },
  {
    materialId: 'mat-concealed-mixer',
    supplierId: 'sample-abyssinia-ceramics',
    priceETB: 15600,
    inStock: true,
    minOrder: 1,
    updatedAt: '2026-11-16T11:00:00Z',
  },

  // 18. Elastic Wet-Area Waterproofing Membrane
  {
    materialId: 'mat-wet-membrane',
    supplierId: 'sample-hydroflow-plumbing',
    priceETB: 6400,
    inStock: true,
    minOrder: 2,
    updatedAt: '2026-11-30T10:00:00Z',
  },
  {
    materialId: 'mat-wet-membrane',
    supplierId: 'sample-chromatic-paints',
    priceETB: 6750,
    inStock: true,
    minOrder: 2,
    updatedAt: '2026-11-28T13:00:00Z',
  },
  {
    materialId: 'mat-wet-membrane',
    supplierId: 'sample-cement-plc',
    priceETB: 6250,
    inStock: false,
    minOrder: 4,
    updatedAt: '2026-10-26T09:00:00Z',
  },

  // 19. Walnut Veneered Moisture-Resistant MDF
  {
    materialId: 'mat-walnut-mdf',
    supplierId: 'sample-entoto-wood',
    priceETB: 7200,
    inStock: true,
    minOrder: 4,
    updatedAt: '2026-12-02T11:30:00Z',
  },
  {
    materialId: 'mat-walnut-mdf',
    supplierId: 'sample-merkato-hardware',
    priceETB: 7550,
    inStock: true,
    minOrder: 2,
    updatedAt: '2026-11-29T15:00:00Z',
  },

  // 20. Fluted Oak Acoustic Wall Panel
  {
    materialId: 'mat-fluted-oak',
    supplierId: 'sample-entoto-wood',
    priceETB: 5400,
    inStock: true,
    minOrder: 4,
    updatedAt: '2026-12-01T10:00:00Z',
  },
  {
    materialId: 'mat-fluted-oak',
    supplierId: 'sample-highland-gypsum',
    priceETB: 5750,
    inStock: true,
    minOrder: 4,
    updatedAt: '2026-11-15T14:00:00Z',
  },

  // 21. Engineered Quartz Kitchen Countertop
  {
    materialId: 'mat-quartz-slab',
    supplierId: 'sample-entoto-wood',
    priceETB: 16500,
    inStock: true,
    minOrder: 3,
    updatedAt: '2026-11-30T16:00:00Z',
  },
  {
    materialId: 'mat-quartz-slab',
    supplierId: 'sample-abyssinia-ceramics',
    priceETB: 17200,
    inStock: true,
    minOrder: 3,
    updatedAt: '2026-11-27T12:00:00Z',
  },

  // 22. Soft-Close Concealed Cabinet Hinge
  {
    materialId: 'mat-soft-hinge',
    supplierId: 'sample-merkato-hardware',
    priceETB: 420,
    inStock: true,
    minOrder: 10,
    updatedAt: '2026-12-02T13:00:00Z',
  },
  {
    materialId: 'mat-soft-hinge',
    supplierId: 'sample-entoto-wood',
    priceETB: 460,
    inStock: true,
    minOrder: 10,
    updatedAt: '2026-11-29T10:00:00Z',
  },

  // 23. Full-Extension Soft-Close Drawer Slide
  {
    materialId: 'mat-drawer-runner',
    supplierId: 'sample-merkato-hardware',
    priceETB: 1650,
    inStock: true,
    minOrder: 6,
    updatedAt: '2026-12-01T11:00:00Z',
  },
  {
    materialId: 'mat-drawer-runner',
    supplierId: 'sample-entoto-wood',
    priceETB: 1780,
    inStock: true,
    minOrder: 6,
    updatedAt: '2026-11-18T10:00:00Z',
  },

  // 24. Brushed Brass Interior Door Handle Set
  {
    materialId: 'mat-door-handle',
    supplierId: 'sample-merkato-hardware',
    priceETB: 3100,
    inStock: true,
    minOrder: 4,
    updatedAt: '2026-12-02T10:00:00Z',
  },
  {
    materialId: 'mat-door-handle',
    supplierId: 'sample-entoto-wood',
    priceETB: 3350,
    inStock: true,
    minOrder: 4,
    updatedAt: '2026-11-28T16:00:00Z',
  },
  {
    materialId: 'mat-door-handle',
    supplierId: 'sample-abyssinia-ceramics',
    priceETB: 3290,
    inStock: false,
    minOrder: 5,
    updatedAt: '2026-10-29T10:00:00Z',
  },
];
