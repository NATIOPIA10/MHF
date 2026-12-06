-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- Creates the bilingual `faqs` table and seeds initial customer FAQs for
-- Project Timelines, Material Sourcing, and Payment Terms.
-- Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================

USE `mhf_db`;

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `faqs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category` ENUM('timelines', 'materials', 'payment') NOT NULL DEFAULT 'timelines',
  `question_en` VARCHAR(500) NOT NULL,
  `question_am` VARCHAR(500) NOT NULL,
  `answer_en` TEXT NOT NULL,
  `answer_am` TEXT NOT NULL,
  `highlight_en` VARCHAR(300) NOT NULL DEFAULT '',
  `highlight_am` VARCHAR(300) NOT NULL DEFAULT '',
  `action_type` ENUM('none', 'contact', 'materials') NOT NULL DEFAULT 'none',
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` TIMESTAMP NULL DEFAULT NULL,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_faqs_published` (`deleted_at`, `is_published`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'timelines',
  'How long does an apartment, villa, or commercial finishing project take?',
  'የአፓርትመንት፣ የቪላ ወይም የንግድ ህንፃ ፊኒሺንግ ሥራ ምን ያህል ጊዜ ይወስዳል?',
  'Timelines depend on floor area (m²), the number of finishing trades included, and whether structural plastering and screed are already cured. Single-trade packages (such as gypsum ceiling or decorative painting) are typically completed within weeks, while full multi-trade turnkey finishing for apartments, villas, or G+ commercial floors follows a confirmed trade-by-trade calendar set right after site measurement.',
  'የፕሮጀክት ቆይታ የሚወሰነው በቤቱ ስፋት (ካሬ ሜትር)፣ በሚከናወኑት የስራ ዘርፎች ብዛት እና የግድግዳና ወለል ዝግጅት ሁኔታ ላይ ነው። ነጠላ የስራ ዘርፎች (እንደ ጂፕሰም ኮርኒስ ወይም ዲኮሬቲቭ ቀለም) በጥቂት ሳምንታት ውስጥ ሲጠናቀቁ፣ ሙሉ የአፓርትመንት፣ የቪላ ወይም የንግድ ህንፃ ፊኒሺንግ ደግሞ ከቦታ ልኬት በኋላ በሚጸድቅ ግልጽ የጊዜ ሰሌዳ ይመራል።',
  'Written trade schedule · Dedicated on-site supervision · Confirmed handover date',
  'በጽሑፍ የጸደቀ የስራ መርሐግብር · የቅርብ የቦታ ክትትል · የተረጋገጠ ርክክብ',
  'contact',
  1,
  1
WHERE NOT EXISTS (SELECT 1 FROM `faqs` LIMIT 1);

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'timelines',
  'Can we book individual trades only, and do you execute outside Addis Ababa?',
  'የተወሰኑ የስራ ዘርፎችን ብቻ ማሰራት ይቻላል? ከአዲስ አበባ ውጭስ ትሰራላችሁ?',
  'Yes. You can contract us for a single specialty—aluminum & metal works, decorative painting, gypsum ceilings, electrical, plumbing, or tiling—or combine everything under one turnkey agreement. Beyond Addis Ababa, our mobile finishing teams mobilize directly to Adama, Ambo, Welenchiti, Harar, and Dire Dawa with synchronized material dispatch.',
  'አዎን። ከአልሙኒየምና ብረታ ብረት፣ ከዲኮሬቲቭ ቀለም፣ ከጂፕሰም ኮርኒስ፣ ከኤሌክትሪክ፣ ከቧንቧ ወይም ከንጣፍ አንዱን ብቻ መምረጥ ወይም ሁሉንም በአንድ ኮንትራት ማሰራት ይችላሉ። ከአዲስ አበባ በተጨማሪ በአዳማ፣ አምቦ፣ ወለንጪቲ፣ ሐረር እና ድሬዳዋ ፕሮጀክቶችን በቀጥታ እናከናውናለን።',
  'Single-trade or full turnkey · Addis Ababa & regional sites',
  'ነጠላ ወይም ሙሉ ፊኒሺንግ · አዲስ አበባ እና የክልል ከተሞች',
  'none',
  2,
  1
WHERE (SELECT COUNT(*) FROM `faqs`) = 1;

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'materials',
  'Do you supply the finishing materials, or can clients provide their own?',
  'የፊኒሺንግ ቁሳቁሶችን ድርጅቱ ያቀርባል ወይስ ደንበኛው ራሱ ማቅረብ ይችላል?',
  'We support both models transparently. With material-plus-labor turnkey supply, we source verified finishes—including Turkish & Italian decorative paints, Contextra/Jotun/Granite textures, marble, porcelain tiles, aluminum profiles, and electrical/sanitary fittings—from vetted suppliers. If you already purchased materials or prefer supplying directly, we execute on a clear labor-only agreement.',
  'ሁለቱንም አማራጮች በግልጽነት እንሰራለን። ቁሳቁስና የእጅ ዋጋ አካቶ በሚሰራ ስምምነት የተረጋገጡ የቱርክና የጣሊያን ዲኮሬቲቭ ቀለሞችን፣ ኮንቴክስትራ፣ ጆተን፣ ግራናይት፣ ሴራሚክ፣ አልሙኒየም እና የኤሌክትሪክ/ቧንቧ እቃዎችን ከታመኑ አቅራቢዎች እናቀርባለን። ቁሳቁስ ራስዎ ማቅረብ ከፈለጉም በእጅ ዋጋ ብቻ በጥራት እንሰራለን።',
  'Material + labor turnkey OR labor-only · Vetted Addis Ababa & imported brands',
  'ሙሉ አቅርቦት ወይም የእጅ ዋጋ ብቻ · የተመረጡ የሀገር ውስጥና የውጭ ምርቶች',
  'materials',
  3,
  1
WHERE (SELECT COUNT(*) FROM `faqs`) = 2;

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'materials',
  'How are material quality, brand specifications, and market prices verified upfront?',
  'የቁሳቁስ ጥራት፣ የምርት አይነት እና የገበያ ዋጋ ከሥራ በፊት እንዴት ይረጋገጣል?',
  'Before mobilization, we inspect the site, present sample finishes and supplier options, and issue an itemized Bill of Quantities (BoQ) listing exact material specifications and unit rates separately from workmanship. You can also browse current reference ETB pricing and partner showrooms in our Materials Directory before finalizing your selection.',
  'ሥራ ከመጀመሩ በፊት ቦታውን በመመልከት የቀለምና የቁሳቁስ ናሙናዎችን እናቀርባለን፤ እንዲሁም የእቃውን ዝርዝርና የሥራ ዋጋውን በግልጽ የሚለይ Bill of Quantities (BoQ) እናዘጋጃለን። ውሳኔ ከመስጠትዎ በፊትም በድረ-ገጻችን የቁሳቁስ ዋጋ ዝርዝር ውስጥ የገበያ መረጃን ማየት ይችላሉ።',
  'Sample board review · Itemized BoQ · Transparent ETB supplier benchmarks',
  'የናሙና ምርጫ · ዝርዝር የBoQ ሰነድ · ግልጽ የገበያ ዋጋ መረጃ',
  'materials',
  4,
  1
WHERE (SELECT COUNT(*) FROM `faqs`) = 3;

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'payment',
  'How are payment installments scheduled from signing to final handover?',
  'ከስምምነት ጀምሮ እስከ መጨረሻ ርክክብ ድረስ ክፍያ እንዴት ይከፈላል?',
  'Payments are structured in clear, inspection-linked milestones written into your contract rather than unverified upfront lumps. After site measurement and BoQ sign-off, an initial mobilization installment starts material procurement and crew deployment; subsequent installments align with completed stage handovers (rough-in, gypsum & tiling, final finishing), with final settlement upon walk-through approval.',
  'ክፍያዎች በውሉ ላይ በተቀመጠ ግልጽ የሥራ ደረጃ (Milestone) ላይ ተመስርተው ይፈጸማሉ። ከቦታ ልኬትና ከዋጋ ስምምነት በኋላ የቅድመ ዝግጅት ክፍያ ሲፈጸም፣ ቀሪዎቹ ክፍያዎች እያንዳንዱ የሥራ ምዕራፍ (የውስጥ መስመሮች፣ ጂፕሰምና ንጣፍ፣ ቀለምና ማጠናቀቂያ) ተረጋግጦ ሲጠናቀቅ፣ የመጨረሻው ደግሞ በርክክብ ጊዜ ይከፈላል።',
  'Milestone-based schedule · Stage inspection prior to payment · Written contract',
  'በሥራ ደረጃ የተከፋፈለ ክፍያ · በፍተሻ የተረጋገጠ · በሕጋዊ ውል የተደገፈ',
  'contact',
  5,
  1
WHERE (SELECT COUNT(*) FROM `faqs`) = 4;

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'payment',
  'Is the site assessment free, and how are mid-project design changes priced?',
  'የቦታ ጉብኝትና ግምት ነፃ ነው? በሥራ መሀል ለውጥ ቢኖርስ እንዴት ይታሰባል?',
  'Office consultations at our Lebu Medhane Alem office and Addis Ababa site visits for measurement and quotation are arranged directly with our engineering team. All agreed scopes carry locked unit pricing; if you decide to add extra works or upgrade finishes mid-project, we issue a written variation cost sheet for your approval before executing the change.',
  'በለቡ መድኃኔዓለም ቢሯችን የሚደረግ ምክክር እና በአዲስ አበባ ውስጥ ለዋጋ ግምት የሚደረግ የቦታ ልኬት በቀጥታ ከምህንድስና ቡድናችን ጋር ይመቻቻል። በውሉ የተካተቱ ሥራዎች በተስማማንበት ዋጋ የሚከናወኑ ሲሆን፣ በሥራ መሀል ተጨማሪ ሥራ ወይም የማቴሪያል ለውጥ ሲጠየቅ ዋጋው በጽሑፍ ቀርቦ በፈቃድዎ ይጸድቃል።',
  'Direct engineering measurement · Written variation approval · Zero hidden charges',
  'ቀጥታ የመሐንዲስ ልኬት · በጽሑፍ የሚጸድቅ የለውጥ ዋጋ · ምንም የተደበቀ ክፍያ የለም',
  'contact',
  6,
  1
WHERE (SELECT COUNT(*) FROM `faqs`) = 5;
