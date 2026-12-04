-- =============================================================================
-- LOCAL TESTING ONLY - never import on the live database.
-- Modern Home Finishing (MHF) - Fictional Sample Seed Data
-- Prerequisite: Run 001_schema.sql and 002_seed_reference.sql first.
-- Contains NO admin users and NO passwords.
-- =============================================================================

USE `mhf_db`;

SET NAMES utf8mb4;

-- -----------------------------------------------------------------------------
-- 1. 6 Fictional Suppliers (fake phone numbers & example.test emails)
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `suppliers` (
  `id`, `name_en`, `name_am`, `description_en`, `description_am`,
  `category`, `link_type`, `phone`, `email`, `website`,
  `address_en`, `address_am`, `linked_since`, `is_featured`, `status`
) VALUES
  (1, 'Sample Horizon Cement Depot', 'ሳምፕል ሆራይዘን ሲሚንቶ', 'Fictional bulk cement and dry-mix mortar distributor for Addis Ababa.', 'ለሙከራ የተዘጋጀ የሲሚንቶ አቅራቢ።', 'cement', 'supplier', '+251 900 000 101', 'orders@horizon-sample.example.test', 'https://horizon-sample.example.test', 'Kality Area, Addis Ababa', 'ቃሊቲ፣ አዲስ አበባ', 2021, 1, 'published'),
  (2, 'Sample Blue Nile Ceramics', 'ሳምፕል ብሉ ናይል ሴራሚክ', 'Fictional porcelain floor tiles, granite treads, and tile adhesives.', 'ለሙከራ የተዘጋጀ የሴራሚክ ንጣፍ አቅራቢ።', 'tiles', 'supplier', '+251 900 000 102', 'sales@bluenile-sample.example.test', 'https://bluenile-sample.example.test', 'Bole Bulbula, Addis Ababa', 'ቦሌ ቡልቡላ፣ አዲስ አበባ', 2020, 1, 'published'),
  (3, 'Sample Entoto Paints PLC', 'ሳምፕል እንጦጦ ቀለም', 'Fictional interior emulsions, primers, and exterior weather coatings.', 'ለሙከራ የተዘጋጀ የቀለም አምራች።', 'paint', 'partner', '+251 900 000 103', 'hello@entotopaint-sample.example.test', 'https://entotopaint-sample.example.test', 'Gurd Shola, Addis Ababa', 'ጉርድ ሾላ፣ አዲስ አበባ', 2022, 1, 'published'),
  (4, 'Sample Rift Valley Gypsum', 'ሳምፕል ሪፍት ቫሊ ጂፕሰም', 'Fictional gypsum boards, galvanized profiles, and ceiling accessories.', 'ለሙከራ የተዘጋጀ የጂፕሰም ጣሪያ አቅራቢ።', 'gypsum', 'subcontractor', '+251 900 000 104', 'desk@riftgypsum-sample.example.test', 'https://riftgypsum-sample.example.test', 'CMC Michael, Addis Ababa', 'ሲኤምሲ ሚካኤል፣ አዲስ አበባ', 2021, 1, 'published'),
  (5, 'Sample Zemen Electro & Pipe', 'ሳምፕል ዘመን ኤሌክትሪክ እና ቧንቧ', 'Fictional copper cabling, LED fixtures, PPR piping, and sanitary ware.', 'ለሙከራ የተዘጋጀ የኤሌክትሪክ እና ቧንቧ አቅራቢ።', 'electrical', 'supplier', '+251 900 000 105', 'quote@zemen-sample.example.test', 'https://zemen-sample.example.test', 'Megenagna, Addis Ababa', 'መገናኛ፣ አዲስ አበባ', 2023, 1, 'published'),
  (6, 'Sample Cedar Timber & Hardware', 'ሳምፕል ሲዳር እንጨት እና ሃርድዌር', 'Fictional laminated MDF, solid wood doors, hinges, and mortise locks.', 'ለሙከራ የተዘጋጀ የእንጨት እና ሃርድዌር አቅራቢ።', 'wood', 'supplier', '+251 900 000 106', 'timber@cedar-sample.example.test', 'https://cedar-sample.example.test', 'Lebu Area, Addis Ababa', 'ለቡ፣ አዲስ አበባ', 2022, 0, 'published');

-- -----------------------------------------------------------------------------
-- 2. 24 Sample Building Materials (3 per category)
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `materials` (
  `id`, `category_id`, `sku`, `name_en`, `name_am`, `brand`,
  `spec_en`, `spec_am`, `unit_en`, `unit_am`,
  `description_en`, `description_am`, `image_initials`, `status`
) VALUES
  (1,  1, 'MAT-CEM-01', 'Sample OPC 42.5 Cement',          'ሳምፕል OPC 42.5 ሲሚንቶ',      'Sheba Sample',    '50 kg bag',               '50 ኪ.ግ ከረጢት',     'bag',   'ከረጢት', 'Structural Portland cement for slab and beam work.',   'ለጠንካራ ግንባታ የሚሆን ሲሚንቶ።', 'OC', 'published'),
  (2,  1, 'MAT-CEM-02', 'Sample PPC Finishing Cement',     'ሳምፕል PPC የፊኒሺንግ ሲሚንቶ',   'Abyssinia Sample','50 kg bag',               '50 ኪ.ግ ከረጢት',     'bag',   'ከረጢት', 'Smooth plastering and screed cement.',               'ለልስን እና ወለል ማስተካከያ።',     'PC', 'published'),
  (3,  1, 'MAT-CEM-03', 'Sample Flex Tile Adhesive',       'ሳምፕል የሴራሚክ ማጣበቂያ',         'BondFix Sample',  '25 kg dry-mix bag',       '25 ኪ.ግ ከረጢት',     'bag',   'ከረጢት', 'Polymer-modified ceramic and porcelain adhesive.',     'ለሴራሚክ እና ፖርሴሊን ማጣበቂያ።',  'TA', 'published'),

  (4,  2, 'MAT-TIL-01', 'Sample Matte Porcelain 60x60',    'ሳምፕል ማት ፖርሴሊን 60x60',     'NileCeram',       '60x60 cm, 9mm matte',     '60x60 ሴ.ሜ ማት',      'm2',    'ካሬ ሜትር','High-traffic living room floor porcelain.',          'ለሳሎን ወለል የሚሆን ፖርሴሊን።',   'MP', 'published'),
  (5,  2, 'MAT-TIL-02', 'Sample Glossy Wall Ceramic',      'ሳምፕል የግድግዳ ሴራሚክ',          'NileCeram',       '30x60 cm, white marble',  '30x60 ሴ.ሜ ነጭ',      'm2',    'ካሬ ሜትር','Easy-clean bathroom and kitchen wall tile.',         'ለመታጠቢያ እና ኩሽና ግድግዳ።',     'WC', 'published'),
  (6,  2, 'MAT-TIL-03', 'Sample Travertine Stair Tread',   'ሳምፕል ትራቨርቲን የደረጃ ድንጋይ',  'StoneCraft',      '120x33 cm, 3cm bullnose', '120x33 ሴ.ሜ፣ 3 ሴ.ሜ', 'piece', 'ቁራጭ',   'Honed natural stone stair tread.',                   'የተፈጥሮ ድንጋይ ደረጃ።',         'TS', 'published'),

  (7,  3, 'MAT-PNT-01', 'Sample Washable Satin Emulsion',  'ሳምፕል የሚታጠብ የውስጥ ቀለም',      'Entoto Sample',   '20 liter bucket',         '20 ሊትር ባልዲ',      'bucket','ባልዲ',   'Low-odor washable interior satin wall paint.',       'የሚታጠብ ዘመናዊ የውስጥ ቀለም።',  'WS', 'published'),
  (8,  3, 'MAT-PNT-02', 'Sample Exterior Weather Shield',  'ሳምፕል የውጭ ግድግዳ ቀለም',        'Entoto Sample',   '20 liter bucket',         '20 ሊትር ባልዲ',      'bucket','ባልዲ',   'UV and rain resistant facade coating.',              'ጸሐይና ዝናብ መከላከያ ቀለም።',    'EW', 'published'),
  (9,  3, 'MAT-PNT-03', 'Sample Fine Acrylic Wall Putty',  'ሳምፕል የግድግዳ ፑቲ',             'CoatPro',         '25 kg pail',              '25 ኪ.ግ ባልዲ',       'pail',  'ባልዲ',   'Smooth skim coat putty prior to priming.',           'ግድግዳን ለማለስለስ የሚሆን ፑቲ።', 'AP', 'published'),

  (10, 4, 'MAT-GYP-01', 'Sample Standard Gypsum Board',    'ሳምፕል መደበኛ ጂፕሰም ቦርድ',     'RiftGypsum',      '120x240 cm, 12.5mm',      '120x240 ሴ.ሜ፣ 12.5ሚ.ሜ','sheet','ሉክ',   'Interior ceiling and partition plasterboard.',       'ለውስጥ ጣሪያ እና ክፍልፋይ።',      'GB', 'published'),
  (11, 4, 'MAT-GYP-02', 'Sample Moisture Gypsum Board',    'ሳምፕል ውሃ መቋቋም ጂፕሰም ቦርድ',  'RiftGypsum',      '120x240 cm, green MR',    '120x240 ሴ.ሜ አረንጓዴ', 'sheet','ሉክ',   'Moisture-resistant board for wet areas.',            'ለመታጠቢያ እና ኩሽና ጣሪያ።',      'MG', 'published'),
  (12, 4, 'MAT-GYP-03', 'Sample Galvanized C-Channel',     'ሳምፕል የጣሪያ C-ቻናል ብረት',     'SteelFrame',      '3.0m x 0.6mm profile',    '3.0 ሜትር፣ 0.6 ሚ.ሜ', 'piece', 'ቁራጭ',   'Galvanized steel ceiling framing profile.',          'የጂፕሰም ጣሪያ መሸከሚያ ብረት።',   'CC', 'published'),

  (13, 5, 'MAT-ELC-01', 'Sample 2.5mm Copper Wire Coil',   'ሳምፕል 2.5 ሚ.ሜ የመዳብ ሽቦ',    'ZemenCable',      '100m coil, PVC insulated','100 ሜትር ጥቅል',      'roll',  'ጥቅል',   'Pure copper house wiring for sockets.',             'ለሶኬት መስመር የመዳብ ሽቦ።',     'CW', 'published'),
  (14, 5, 'MAT-ELC-02', 'Sample 12W Recessed LED Panel',   'ሳምፕል 12W LED የጣሪያ መብራት',   'LumenPlus',       '3000K warm white, round', '3000K ሙቅ ነጭ',      'piece', 'ቁራጭ',   'Slim recessed gypsum ceiling downlight.',            'ለጂፕሰም ጣሪያ የተሰራ መብራት።',    'LD', 'published'),
  (15, 5, 'MAT-ELC-03', 'Sample 12-Way Distribution Box',  'ሳምፕል 12-መንገድ የብሬከር ሳጥን',  'VoltGuard',       'Flush mount with door',   'ግድግዳ ውስጥ የሚገባ',  'piece', 'ቁራጭ',   'DIN-rail MCB distribution board.',                   'የብሬከር መቆጣጠሪያ ሳጥን።',       'DB', 'published'),

  (16, 6, 'MAT-PLM-01', 'Sample PPR Pipe 20mm PN20',       'ሳምፕል 20 ሚ.ሜ PPR ቧንቧ',       'FlowTech',        '4.0m length, hot/cold',   '4.0 ሜትር ርዝመት',     'piece', 'ቁራጭ',   'Pressure-rated PPR water supply pipe.',              'ለሙቅ እና ቀዝቃዛ ውሃ PPR ቧንቧ።', 'PP', 'published'),
  (17, 6, 'MAT-PLM-02', 'Sample Ceramic Concealed WC',     'ሳምፕል ዘመናዊ የመጸዳጃ ቤት ኮሞድ', 'SanitaSample',    'Rimless soft-close seat', 'ለስላሳ ክዳን ያለው',   'set',   'ሴት',    'Modern two-piece water-saving WC set.',              'ውሃ ቆጣቢ የመጸዳጃ ቤት እቃ።',    'WC', 'published'),
  (18, 6, 'MAT-PLM-03', 'Sample Stainless Kitchen Sink',   'ሳምፕል የኩሽና እቃ ማጠቢያ ሲንክ',   'SanitaSample',    '80x50 cm double bowl',    '80x50 ሴ.ሜ ባለ ሁለት','set',   'ሴት',    'Brushed 304 stainless steel kitchen sink.',          'ዝገት የማይዝ የኩሽና ማጠቢያ።',    'KS', 'published'),

  (19, 7, 'MAT-WOD-01', 'Sample Laminated MDF 18mm',       'ሳምፕል 18 ሚ.ሜ ላሚኔትድ MDF',   'CedarSample',     '122x244 cm walnut finish','122x244 ሴ.ሜ ዎልነት', 'sheet', 'ሉክ',   'Scratch-resistant cabinetry panel.',                 'ለኪችን እና ቁምሳጥን MDF ቦርድ።',  'MD', 'published'),
  (20, 7, 'MAT-WOD-02', 'Sample Wanza Interior Door Leaf', 'ሳምፕል የዋንዛ ውስጣዊ በር',        'CedarSample',     '90x210 cm solid core',    '90x210 ሴ.ሜ',        'piece', 'ቁራጭ',   'Kiln-dried finished interior timber door.',          'የደረቀ የዋንዛ እንጨት በር።',      'WD', 'published'),
  (21, 7, 'MAT-WOD-03', 'Sample AC4 Laminate Flooring',    'ሳምፕል AC4 የእንጨት ወለል',        'NordFloor',       '8mm click-lock oak',      '8 ሚ.ሜ ኦክ ዲዛይን',   'm2',    'ካሬ ሜትር','Click-lock residential laminate flooring.',          'በቀላሉ የሚገጣጠም ፓርኬ ወለል።',   'LF', 'published'),

  (22, 8, 'MAT-HDW-01', 'Sample Soft-Close Cabinet Hinge', 'ሳምፕል ሶፍት-ክሎዝ የካቢኔት ማጠፊያ','HingePro',        '110-deg concealed clip',  'የተደበቀ ማጠፊያ',      'pair',  'ጥንድ',   'Hydraulic soft-close kitchen cabinet hinge.',        'ቀስ ብሎ የሚዘጋ የካቢኔት ማጠፊያ።', 'CH', 'published'),
  (23, 8, 'MAT-HDW-02', 'Sample Brass Mortise Lockset',    'ሳምፕል የበር ቁልፍ እጀታ ሴት',      'LockGuard',       'Brushed brass + cylinder','ብራሽድ ብራስ ቁልፍ',   'set',   'ሴት',    'Heavy-duty interior door handle & lock.',            'ጠንካራ የበር ቁልፍ እና እጀታ።',    'ML', 'published'),
  (24, 8, 'MAT-HDW-03', 'Sample Gypsum Drywall Screws',    'ሳምፕል የጂፕሰም ዊቲ ብሎን',        'FastenAll',       '3.5x25 mm, 1000-pc box',  '3.5x25 ሚ.ሜ 1000 ፍሬ','box',  'ሳጥን',   'Phosphate black fine-thread drywall screws.',        'ለጂፕሰም ቦርድ መግጠሚያ ዊቲ።',    'DS', 'published');

-- -----------------------------------------------------------------------------
-- 3. Supplier Prices (2-4 suppliers per material, including >14d stale prices)
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `material_prices` (
  `material_id`, `supplier_id`, `price_etb`, `in_stock`, `min_order`, `price_updated_at`
) VALUES
  (1, 1, 1480.00, 1, 20, NOW()),
  (1, 2, 1525.00, 1, 10, DATE_SUB(NOW(), INTERVAL 19 DAY)),
  (1, 4, 1510.00, 1, 15, DATE_SUB(NOW(), INTERVAL 4 DAY)),
  (2, 1, 1390.00, 1, 20, DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (2, 4, 1420.00, 1, 10, DATE_SUB(NOW(), INTERVAL 24 DAY)),
  (3, 1, 890.00,  1, 10, DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (3, 2, 860.00,  1, 5,  NOW()),
  (4, 2, 2350.00, 1, 15, NOW()),
  (4, 1, 2480.00, 1, 20, DATE_SUB(NOW(), INTERVAL 18 DAY)),
  (5, 2, 1790.00, 1, 10, DATE_SUB(NOW(), INTERVAL 5 DAY)),
  (5, 3, 1840.00, 1, 10, DATE_SUB(NOW(), INTERVAL 16 DAY)),
  (6, 2, 4200.00, 1, 6,  DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (6, 6, 4350.00, 0, 4,  DATE_SUB(NOW(), INTERVAL 28 DAY)),
  (7, 3, 6400.00, 1, 2,  NOW()),
  (7, 4, 6550.00, 1, 2,  DATE_SUB(NOW(), INTERVAL 6 DAY)),
  (8, 3, 7200.00, 1, 2,  DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (8, 1, 7450.00, 1, 4,  DATE_SUB(NOW(), INTERVAL 22 DAY)),
  (9, 3, 1950.00, 1, 4,  NOW()),
  (9, 4, 2020.00, 1, 5,  DATE_SUB(NOW(), INTERVAL 7 DAY)),
  (10, 4, 1180.00, 1, 10, NOW()),
  (10, 1, 1240.00, 1, 15, DATE_SUB(NOW(), INTERVAL 20 DAY)),
  (11, 4, 1560.00, 1, 8,  DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (11, 2, 1610.00, 1, 8,  DATE_SUB(NOW(), INTERVAL 17 DAY)),
  (12, 4, 490.00,  1, 20, NOW()),
  (12, 6, 515.00,  1, 20, DATE_SUB(NOW(), INTERVAL 8 DAY)),
  (13, 5, 9600.00, 1, 2,  NOW()),
  (13, 4, 9850.00, 1, 2,  DATE_SUB(NOW(), INTERVAL 15 DAY)),
  (14, 5, 620.00,  1, 10, DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (14, 3, 660.00,  1, 10, DATE_SUB(NOW(), INTERVAL 25 DAY)),
  (15, 5, 3400.00, 1, 1,  DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (15, 6, 3550.00, 1, 1,  DATE_SUB(NOW(), INTERVAL 19 DAY)),
  (16, 5, 440.00,  1, 10, NOW()),
  (16, 2, 465.00,  1, 10, DATE_SUB(NOW(), INTERVAL 5 DAY)),
  (17, 5, 16800.00,1, 1,  DATE_SUB(NOW(), INTERVAL 4 DAY)),
  (17, 2, 17200.00,1, 1,  DATE_SUB(NOW(), INTERVAL 21 DAY)),
  (18, 5, 11400.00,1, 1,  NOW()),
  (18, 6, 11750.00,1, 1,  DATE_SUB(NOW(), INTERVAL 9 DAY)),
  (19, 6, 5900.00, 1, 4,  NOW()),
  (19, 4, 6100.00, 1, 5,  DATE_SUB(NOW(), INTERVAL 26 DAY)),
  (20, 6, 24500.00,1, 1,  DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (20, 3, 25200.00,0, 1,  DATE_SUB(NOW(), INTERVAL 18 DAY)),
  (21, 6, 3150.00, 1, 10, NOW()),
  (21, 2, 3290.00, 1, 12, DATE_SUB(NOW(), INTERVAL 6 DAY)),
  (22, 6, 380.00,  1, 10, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (22, 5, 410.00,  1, 10, DATE_SUB(NOW(), INTERVAL 23 DAY)),
  (23, 6, 2650.00, 1, 4,  NOW()),
  (23, 5, 2790.00, 1, 2,  DATE_SUB(NOW(), INTERVAL 5 DAY)),
  (24, 4, 920.00,  1, 5,  DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (24, 6, 950.00,  1, 5,  DATE_SUB(NOW(), INTERVAL 16 DAY));

INSERT IGNORE INTO `price_history` (`material_id`, `supplier_id`, `old_price`, `new_price`, `changed_at`, `source`) VALUES
  (1, 1, 1420.00, 1480.00, DATE_SUB(NOW(), INTERVAL 12 DAY), 'manual'),
  (4, 2, 2250.00, 2350.00, DATE_SUB(NOW(), INTERVAL 10 DAY), 'import'),
  (7, 3, 6150.00, 6400.00, DATE_SUB(NOW(), INTERVAL 7 DAY),  'manual'),
  (10, 4, 1120.00, 1180.00, DATE_SUB(NOW(), INTERVAL 5 DAY), 'import'),
  (13, 5, 9200.00, 9600.00, DATE_SUB(NOW(), INTERVAL 3 DAY), 'manual'),
  (19, 6, 5750.00, 5900.00, DATE_SUB(NOW(), INTERVAL 2 DAY), 'manual');

-- -----------------------------------------------------------------------------
-- 4. 5 Sample Finishing Projects
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `projects` (
  `id`, `title_en`, `title_am`, `description_en`, `description_am`,
  `trade`, `location`, `area_sqm`, `year`, `status`, `is_featured`, `sort_order`
) VALUES
  (1, 'Sample Bole Recessed Gypsum Ceiling', 'ሳምፕል ቦሌ የጂፕሰም ጣሪያ', 'Two-tier cove LED gypsum board ceiling with shadow-gap perimeter.', 'ባለ ሁለት ደረጃ የጂፕሰም ጣሪያ ከLED መብራት ጋር።', 'gypsum', 'Bole, Addis Ababa', 180.00, 2025, 'published', 1, 1),
  (2, 'Sample CMC Porcelain & Stair Finish', 'ሳምፕል ሲኤምሲ ፖርሴሊን ንጣፍ', 'Large-format matte floor tiling and honed travertine staircase.', 'ትላልቅ የፖርሴሊን ንጣፍ እና የድንጋይ ደረጃ።', 'ceramic', 'CMC, Addis Ababa', 240.00, 2025, 'published', 1, 2),
  (3, 'Sample Summit Walnut Kitchen Cabinetry', 'ሳምፕል ሰሚት ዘመናዊ ኩሽና', 'Floor-to-ceiling laminated MDF cabinetry with soft-close hardware.', 'ሙሉ ቁመት ያለው ዘመናዊ የኩሽና ካቢኔት።', 'furniture', 'Summit, Addis Ababa', 95.00, 2026, 'published', 1, 3),
  (4, 'Sample Ayat Full Villa Paint & Lighting', 'ሳምፕል አያት ቀለም እና ኤሌክትሪክ', 'Washable satin emulsion, skim putty prep, and warm LED downlights.', 'የሚታጠብ የውስጥ ቀለም እና የመብራት ስራ።', 'paint-electrical', 'Ayat, Addis Ababa', 310.00, 2026, 'published', 0, 4),
  (5, 'Sample Lebu Apartment Sanitary Retrofit', 'ሳምፕል ለቡ መታጠቢያ ቤት እድሳት', 'PPR plumbing upgrade, concealed WC, and frameless shower enclosure.', 'የቧንቧ እና የመታጠቢያ ቤት ሙሉ እድሳት።', 'plumbing', 'Lebu, Addis Ababa', 135.00, 2026, 'draft', 0, 5);

-- -----------------------------------------------------------------------------
-- 5. 9 Sample Properties + Features
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `properties` (
  `id`, `title_en`, `title_am`, `type`, `status`, `price_etb`, `price_negotiable`,
  `area`, `city`, `address_en`, `address_am`, `bedrooms`, `bathrooms`,
  `area_sqm`, `plot_sqm`, `floors`, `parking`, `year_built`,
  `finish_level`, `finished_by_mhf`, `description_en`, `description_am`, `is_featured`
) VALUES
  (1, 'Sample Bole 4-Bedroom Modern Villa', 'ሳምፕል ቦሌ ባለ 4 መኝታ ቪላ', 'villa', 'available', 46500000.00, 1, 'Bole', 'Addis Ababa', 'Sample Street 12, Bole', 'ሳምፕል መንገድ 12፣ ቦሌ', 4, 5, 320.00, 260.00, 2, 2, 2025, 'premium', 1, 'Sample turnkey villa finished with custom gypsum ceilings and fitted cabinetry.', 'ለሙከራ የቀረበ ዘመናዊ ቪላ።', 1),
  (2, 'Sample CMC 3-Bedroom Apartment', 'ሳምፕል ሲኤምሲ ባለ 3 መኝታ አፓርትመንት', 'apartment', 'available', 18900000.00, 1, 'CMC', 'Addis Ababa', 'Sample Block B, CMC', 'ሳምፕል ህንጻ B፣ ሲኤምሲ', 3, 3, 155.00, NULL, 1, 1, 2025, 'premium', 1, 'Bright corner apartment featuring acoustic gypsum ceilings and porcelain floors.', 'ሰፊ እና ብርሃናማ አፓርትመንት።', 1),
  (3, 'Sample Summit 2-Bedroom Condo', 'ሳምፕል ሰሚት ባለ 2 መኝታ ኮንዶሚኒየም', 'condominium', 'available', 9400000.00, 0, 'Summit', 'Addis Ababa', 'Sample Zone 4, Summit', 'ሳምፕል ዞን 4፣ ሰሚት', 2, 2, 92.00, NULL, 1, 1, 2024, 'standard', 1, 'Renovated condominium with modern kitchen cabinets and ceramic tiling.', 'በዘመናዊ ሁኔታ የታደሰ ኮንዶሚኒየም።', 0),
  (4, 'Sample Ayat 5-Bedroom Townhouse', 'ሳምፕል አያት ባለ 5 መኝታ ታውንሀውስ', 'townhouse', 'reserved', 34000000.00, 1, 'Ayat', 'Addis Ababa', 'Sample Ring Road, Ayat', 'ሳምፕል ቀለበት መንገድ፣ አያት', 5, 4, 275.00, 200.00, 3, 2, 2025, 'premium', 1, 'Gated family townhouse currently reserved after inspection.', 'ለቤተሰብ ምቹ የሆነ ታውንሀውስ።', 1),
  (5, 'Sample Gerji Corner Commercial Unit', 'ሳምፕል ገርጂ የንግድ ቦታ', 'commercial', 'available', 29500000.00, 1, 'Gerji', 'Addis Ababa', 'Sample Avenue, Gerji', 'ሳምፕል ጎዳና፣ ገርጂ', 0, 2, 210.00, NULL, 1, 3, 2025, 'standard', 0, 'Ground-floor showroom space with double-height glazing.', 'ለቢሮ ወይም ሾውሩም የሚሆን ቦታ።', 0),
  (6, 'Sample Lebu 3-Bedroom Residence', 'ሳምፕል ለቡ ባለ 3 መኝታ ቤት', 'apartment', 'available', 15600000.00, 1, 'Lebu', 'Addis Ababa', 'Sample Mebrat Hail, Lebu', 'ሳምፕል መብራት ኃይል፣ ለቡ', 3, 2, 138.00, NULL, 1, 1, 2024, 'standard', 1, 'Ready-to-move family apartment close to main transit.', 'ለመኖሪያ ዝግጁ የሆነ አፓርትመንት።', 0),
  (7, 'Sample Bole 500sqm Residential Plot', 'ሳምፕል ቦሌ 500 ካሬ መሬት', 'land', 'available', 52000000.00, 1, 'Bole', 'Addis Ababa', 'Sample Subdivision, Bole', 'ሳምፕል ሰፈር፣ ቦሌ', 0, 0, 0.00, 500.00, 0, 0, NULL, 'basic', 0, 'Sample cleared residential plot with asphalt road frontage.', 'ለግንባታ የተዘጋጀ ቦታ።', 0),
  (8, 'Sample Old Airport Luxury Villa', 'ሳምፕል ኦልድ ኤርፖርት ቪላ', 'villa', 'sold', 68000000.00, 0, 'Old Airport', 'Addis Ababa', 'Sample Embassy Row', 'ሳምፕል ኤምባሲ ሰፈር', 5, 6, 420.00, 350.00, 2, 3, 2024, 'premium', 1, 'Completed signature residence sold via MHF property desk.', 'በMHF የተሸጠ ዘመናዊ ቪላ።', 0),
  (9, 'Sample Kazanchis Studio Suite', 'ሳምፕል ካዛንቺስ ስቱዲዮ አፓርትመንት', 'apartment', 'available', 11200000.00, 0, 'Kazanchis', 'Addis Ababa', 'Sample Business District', 'ሳምፕል ቢዝነስ መንደር', 1, 1, 68.00, NULL, 1, 1, 2026, 'premium', 1, 'Compact executive apartment finished to hotel standards.', 'ዘመናዊ የከተማ መኖሪያ ስቱዲዮ።', 0);

INSERT IGNORE INTO `property_features` (`property_id`, `feature_en`, `feature_am`, `sort_order`) VALUES
  (1, 'Recessed LED gypsum ceilings', 'የጂፕሰም ጣሪያ ከLED ጋር', 1),
  (1, 'Fitted walnut kitchen', 'ዘመናዊ ኩሽና ካቢኔት', 2),
  (1, '5,000L reserve water tank', '5,000 ሊትር የውሃ ታንከር', 3),
  (2, 'Porcelain floor tiling', 'የፖርሴሊን ወለል ንጣፍ', 1),
  (2, 'Basement parking bay', 'የመኪና ማቆሚያ', 2),
  (4, 'Private courtyard garden', 'የግል የግቢ አትክልት', 1);

-- -----------------------------------------------------------------------------
-- 6. 4 Sample Ads (Live, Scheduled, Expired, Paused)
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `ads` (
  `id`, `title_en`, `title_am`, `text_en`, `text_am`, `link_url`, `placement`, `starts_at`, `ends_at`, `is_active`
) VALUES
  (1, 'Sample Dry-Season Finishing Discount', 'ሳምፕል የፊኒሺንግ ቅናሽ', '10% off full gypsum and paint labor packages this month.', 'በዚህ ወር 10% የስራ ቅናሽ።', '/#contact', 'home_banner', DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), 1),
  (2, 'Sample Bulk Tile & Adhesive Bundle', 'ሳምፕል የሴራሚክ እና ማጣበቂያ ጥቅል', 'Compare verified supplier prices on porcelain and adhesive.', 'የሴራሚክ ዋጋዎችን ያወዳድሩ።', '/materials', 'materials_page', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 15 DAY), 1),
  (3, 'Sample Upcoming Spring Villa Open House', 'ሳምፕል ቀጣይ የቪላ ጉብኝት', 'Reserve a private walkthrough for upcoming Bole villas.', 'ቀጠሮ ይያዙ።', '/properties', 'between_sections', DATE_ADD(NOW(), INTERVAL 7 DAY), DATE_ADD(NOW(), INTERVAL 45 DAY), 1),
  (4, 'Sample Past Holiday Promotion', 'ሳምፕል ያለፈ ማስታወቂያ', 'Archived sample promo kept paused for testing.', 'ያለፈ የሙከራ ማስታወቂያ።', '/', 'home_banner', DATE_SUB(NOW(), INTERVAL 40 DAY), DATE_SUB(NOW(), INTERVAL 10 DAY), 0);

-- -----------------------------------------------------------------------------
-- 7. 6 Sample Social Posts
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `social_posts` (
  `id`, `platform`, `url`, `external_id`, `caption_en`, `caption_am`, `is_featured`, `sort_order`, `status`
) VALUES
  (1, 'tiktok',   'https://www.tiktok.com/@example_demo/video/7000000000000000001', '7000000000000000001', 'Sample living room gypsum ceiling timelapse.', 'ሳምፕል የሳሎን ጂፕሰም ጣሪያ ስራ።', 1, 1, 'published'),
  (2, 'tiktok',   'https://www.tiktok.com/@example_demo/video/7000000000000000002', '7000000000000000002', 'Sample 60x60 porcelain leveling clip installation.', 'ሳምፕል የፖርሴሊን ንጣፍ አገጣጠም።', 1, 2, 'published'),
  (3, 'youtube',  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',                        'dQw4w9WgXcQ',         'Sample full apartment handover tour in Bole.', 'ሳምፕል የተጠናቀቀ ቤት ጉብኝት።', 1, 3, 'published'),
  (4, 'youtube',  'https://www.youtube.com/watch?v=M7lc1UVf-VE',                        'M7lc1UVf-VE',         'Sample kitchen cabinetry material guide.', 'ሳምፕል የኩሽና ካቢኔት መረጃ።', 0, 4, 'published'),
  (5, 'facebook', 'https://www.facebook.com/exampledemo/posts/100000000001',           '100000000001',        'Sample before-and-after bedroom renovation.', 'ሳምፕል የመኝታ ቤት እድሳት።', 1, 5, 'published'),
  (6, 'tiktok',   'https://www.tiktok.com/@example_demo/video/7000000000000000006', '7000000000000000006', 'Sample draft reel pending audio review.', 'ረቂቅ ቪዲዮ።', 0, 6, 'draft');

-- -----------------------------------------------------------------------------
-- 8. 14 Sample Inquiries + Trades + Notification Log
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `inquiries` (
  `id`, `reference_code`, `type`, `status`, `is_read`, `customer_name`, `phone`, `email`,
  `property_type`, `area_sqm`, `message`, `material_id`, `supplier_id`, `quoted_price`, `property_id`,
  `source_page`, `created_at`
) VALUES
  (1,  'MF-2026-0001', 'quote',          'new',       0, 'Sample Customer A', '+251 900 111 001', 'cust1@example.test', 'Villa',       '280', 'Need gypsum ceiling and painting quote.', NULL, NULL, NULL, NULL, '/#contact',        DATE_SUB(NOW(), INTERVAL 36 HOUR)),
  (2,  'MF-2026-0002', 'material_price', 'new',       0, 'Sample Customer B', '+251 900 111 002', 'cust2@example.test', 'Apartment',   '120', 'Checking bulk price for 80 bags of OPC cement.', 1, 1, 1480.00, NULL, '/materials', DATE_SUB(NOW(), INTERVAL 30 HOUR)),
  (3,  'MF-2026-0003', 'property',       'new',       0, 'Sample Customer C', '+251 900 111 003', 'cust3@example.test', 'Villa',       '320', 'Requesting viewing for Bole 4-bedroom villa.', NULL, NULL, NULL, 1, '/properties/1', DATE_SUB(NOW(), INTERVAL 12 HOUR)),
  (4,  'MF-2026-0004', 'quote',          'contacted', 1, 'Sample Customer D', '+251 900 111 004', NULL,                 'Condominium', '90',  'Kitchen cabinet and tiling estimate.', NULL, NULL, NULL, NULL, '/#contact',        DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (5,  'MF-2026-0005', 'material_price', 'quoted',    1, 'Sample Customer E', '+251 900 111 005', 'cust5@example.test', 'Commercial',  '200', 'Quote needed for 150 m2 porcelain tiles.', 4, 2, 2350.00, NULL, '/materials', DATE_SUB(NOW(), INTERVAL 5 DAY)),
  (6,  'MF-2026-0006', 'general',        'won',       1, 'Sample Customer F', '+251 900 111 006', 'cust6@example.test', 'Villa',       '300', 'Site inspection scheduled and contract signed.', NULL, NULL, NULL, NULL, '/', DATE_SUB(NOW(), INTERVAL 8 DAY)),
  (7,  'MF-2026-0007', 'property',       'contacted', 1, 'Sample Customer G', '+251 900 111 007', NULL,                 'Apartment',   '155', 'Asking about installment schedule for CMC unit.', NULL, NULL, NULL, 2, '/properties/2', DATE_SUB(NOW(), INTERVAL 9 DAY)),
  (8,  'MF-2026-0008', 'quote',          'quoted',    1, 'Sample Customer H', '+251 900 111 008', 'cust8@example.test', 'Apartment',   '140', 'Full electrical and LED ceiling package.', NULL, NULL, NULL, NULL, '/#contact', DATE_SUB(NOW(), INTERVAL 11 DAY)),
  (9,  'MF-2026-0009', 'material_price', 'closed',    1, 'Sample Customer I', '+251 900 111 009', NULL,                 'Townhouse',   '180', 'Price check on 18mm laminated MDF sheets.', 19, 6, 5900.00, NULL, '/materials', DATE_SUB(NOW(), INTERVAL 14 DAY)),
  (10, 'MF-2026-0010', 'general',        'new',       1, 'Sample Customer J', '+251 900 111 010', 'cust10@example.test','Office',      '110', 'Looking for subcontractor partnership details.', NULL, NULL, NULL, NULL, '/partners', DATE_SUB(NOW(), INTERVAL 16 DAY)),
  (11, 'MF-2026-0011', 'quote',          'won',       1, 'Sample Customer K', '+251 900 111 011', NULL,                 'Villa',       '260', 'Exterior weather shield repainting.', NULL, NULL, NULL, NULL, '/#contact', DATE_SUB(NOW(), INTERVAL 20 DAY)),
  (12, 'MF-2026-0012', 'property',       'closed',    1, 'Sample Customer L', '+251 900 111 012', 'cust12@example.test','Villa',       '420', 'Follow up on Old Airport property availability.', NULL, NULL, NULL, 8, '/properties/8', DATE_SUB(NOW(), INTERVAL 23 DAY)),
  (13, 'MF-2026-0013', 'material_price', 'contacted', 1, 'Sample Customer M', '+251 900 111 013', NULL,                 'Apartment',   '95',  'PPR plumbing pipe quote for bathroom remodel.', 16, 5, 440.00, NULL, '/materials', DATE_SUB(NOW(), INTERVAL 27 DAY)),
  (14, 'MF-2026-0014', 'quote',          'quoted',    1, 'Sample Customer N', '+251 900 111 014', 'cust14@example.test','Condominium', '85',  'Laminate flooring and door leaf installation.', NULL, NULL, NULL, NULL, '/#contact', DATE_SUB(NOW(), INTERVAL 32 DAY));

INSERT IGNORE INTO `inquiry_trades` (`inquiry_id`, `trade`) VALUES
  (1, 'gypsum'),
  (1, 'paint'),
  (4, 'furniture'),
  (4, 'ceramic'),
  (8, 'electrical'),
  (8, 'gypsum'),
  (11, 'paint'),
  (14, 'furniture');

INSERT IGNORE INTO `notification_log` (`inquiry_id`, `to_email`, `subject`, `status`) VALUES
  (1, 'alerts@example.test', '[MF-2026-0001] New quote inquiry from Sample Customer A', 'sent'),
  (2, 'alerts@example.test', '[MF-2026-0002] New material_price inquiry from Sample Customer B', 'sent'),
  (3, 'alerts@example.test', '[MF-2026-0003] New property inquiry from Sample Customer C', 'sent');
