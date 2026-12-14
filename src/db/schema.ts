import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

// 1. users
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: varchar('uid', { length: 128 }).unique(),
    name: varchar('name', { length: 120 }).notNull(),
    email: varchar('email', { length: 191 }).notNull().unique(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull().default('firebase-google-auth'),
    role: varchar('role', { length: 20 }).notNull().default('editor'), // 'owner' | 'editor'
    isActive: boolean('is_active').notNull().default(true),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by'),
    updatedBy: integer('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    index('idx_users_role_active').on(t.role, t.isActive),
    index('idx_users_deleted_at').on(t.deletedAt),
  ],
);

// 2. rate_limits
export const rateLimits = pgTable(
  'rate_limits',
  {
    id: serial('id').primaryKey(),
    rateKey: varchar('rate_key', { length: 191 }).notNull().unique(),
    hits: integer('hits').notNull().default(1),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_rate_limits_window_start').on(t.windowStart)],
);

// 3. activity_log
export const activityLog = pgTable(
  'activity_log',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    action: varchar('action', { length: 30 }).notNull(),
    module: varchar('module', { length: 60 }).notNull(),
    recordId: varchar('record_id', { length: 64 }),
    summary: varchar('summary', { length: 500 }).notNull(),
    ipAddress: varchar('ip_address', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_activity_log_user_id').on(t.userId),
    index('idx_activity_log_created_at').on(t.createdAt),
  ],
);

// 4. media
export const media = pgTable(
  'media',
  {
    id: serial('id').primaryKey(),
    originalName: varchar('original_name', { length: 255 }).notNull(),
    storedKey: varchar('stored_key', { length: 191 }).notNull().unique(),
    storedName: text('stored_name').notNull(),
    mimeType: varchar('mime_type', { length: 80 }).notNull(),
    sizeBytes: integer('size_bytes').notNull().default(0),
    width: integer('width'),
    height: integer('height'),
    altEn: varchar('alt_en', { length: 255 }),
    altAm: varchar('alt_am', { length: 255 }),
    uploadedBy: integer('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_media_deleted_at').on(t.deletedAt)],
);

// 5. settings
export const settings = pgTable(
  'settings',
  {
    id: serial('id').primaryKey(),
    settingKey: varchar('setting_key', { length: 120 }).notNull().unique(),
    settingValue: text('setting_value'),
    settingGroup: varchar('setting_group', { length: 60 }).notNull().default('general'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_settings_group').on(t.settingGroup)],
);

// 6. company_profile
export const companyProfile = pgTable('company_profile', {
  id: serial('id').primaryKey(),
  storyEn: text('story_en').notNull(),
  storyAm: text('story_am'),
  missionEn: text('mission_en').notNull(),
  missionAm: text('mission_am'),
  visionEn: text('vision_en').notNull(),
  visionAm: text('vision_am'),
  yearsExperience: integer('years_experience').notNull().default(18),
  projectsCompleted: integer('projects_completed').notNull().default(120),
  happyClients: integer('happy_clients').notNull().default(110),
  logoMediaId: integer('logo_media_id').references(() => media.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

// 7. team_members
export const teamMembers = pgTable(
  'team_members',
  {
    id: serial('id').primaryKey(),
    name: varchar('name', { length: 120 }).notNull(),
    roleEn: varchar('role_en', { length: 120 }).notNull(),
    roleAm: varchar('role_am', { length: 120 }),
    bioEn: text('bio_en'),
    bioAm: text('bio_am'),
    photoId: integer('photo_id').references(() => media.id, { onDelete: 'set null' }),
    sortOrder: integer('sort_order').notNull().default(0),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_team_members_pub_sort').on(t.isPublished, t.sortOrder)],
);

// 8. services
export const services = pgTable(
  'services',
  {
    id: serial('id').primaryKey(),
    slug: varchar('slug', { length: 80 }).notNull().unique(),
    titleEn: varchar('title_en', { length: 160 }).notNull(),
    titleAm: varchar('title_am', { length: 160 }),
    descriptionEn: text('description_en').notNull(),
    descriptionAm: text('description_am'),
    priceFrom: doublePrecision('price_from'),
    priceTo: doublePrecision('price_to'),
    unit: varchar('unit', { length: 40 }),
    isPublished: boolean('is_published').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_services_pub_sort').on(t.isPublished, t.sortOrder)],
);

// 9. projects
export const projects = pgTable(
  'projects',
  {
    id: serial('id').primaryKey(),
    titleEn: varchar('title_en', { length: 200 }).notNull(),
    titleAm: varchar('title_am', { length: 200 }),
    descriptionEn: text('description_en').notNull(),
    descriptionAm: text('description_am'),
    trade: varchar('trade', { length: 120 }).notNull().default('gypsum'),
    location: varchar('location', { length: 160 }).notNull(),
    areaSqm: doublePrecision('area_sqm'),
    year: integer('year'),
    status: varchar('status', { length: 20 }).notNull().default('draft'), // 'draft' | 'published'
    workStatus: varchar('work_status', { length: 20 }).notNull().default('completed'), // 'completed' | 'ongoing'
    progressPct: integer('progress_pct'),
    currentPhaseEn: varchar('current_phase_en', { length: 160 }),
    currentPhaseAm: varchar('current_phase_am', { length: 160 }),
    isFeatured: boolean('is_featured').notNull().default(false),
    showOnBanner: boolean('show_on_banner').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    coverMediaId: integer('cover_media_id').references(() => media.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    index('idx_projects_status_featured_sort').on(t.status, t.isFeatured, t.sortOrder),
    index('idx_projects_work_status').on(t.workStatus, t.showOnBanner, t.status),
  ],
);

// 10. project_images
export const projectImages = pgTable(
  'project_images',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    mediaId: integer('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_project_images_proj_media').on(t.projectId, t.mediaId),
    index('idx_project_images_project_sort').on(t.projectId, t.sortOrder),
  ],
);

// 11. suppliers
export const suppliers = pgTable(
  'suppliers',
  {
    id: serial('id').primaryKey(),
    nameEn: varchar('name_en', { length: 180 }).notNull(),
    nameAm: varchar('name_am', { length: 180 }),
    descriptionEn: text('description_en'),
    descriptionAm: text('description_am'),
    category: varchar('category', { length: 60 }).notNull().default('cement'),
    linkType: varchar('link_type', { length: 30 }).notNull().default('supplier'),
    phone: varchar('phone', { length: 40 }).notNull().default(''),
    email: varchar('email', { length: 191 }),
    website: varchar('website', { length: 255 }),
    addressEn: varchar('address_en', { length: 255 }),
    addressAm: varchar('address_am', { length: 255 }),
    linkedSince: integer('linked_since'),
    isFeatured: boolean('is_featured').notNull().default(false),
    logoMediaId: integer('logo_media_id').references(() => media.id, { onDelete: 'set null' }),
    status: varchar('status', { length: 20 }).notNull().default('published'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_suppliers_status_featured').on(t.status, t.isFeatured)],
);

// 12. partners
export const partners = pgTable(
  'partners',
  {
    id: serial('id').primaryKey(),
    nameEn: varchar('name_en', { length: 180 }).notNull(),
    nameAm: varchar('name_am', { length: 180 }),
    descriptionEn: text('description_en'),
    descriptionAm: text('description_am'),
    category: varchar('category', { length: 80 }).notNull().default('Real Estate Development'),
    linkType: varchar('link_type', { length: 30 }).notNull().default('partner'),
    phone: varchar('phone', { length: 40 }).notNull().default(''),
    email: varchar('email', { length: 191 }),
    website: varchar('website', { length: 255 }),
    addressEn: varchar('address_en', { length: 255 }),
    addressAm: varchar('address_am', { length: 255 }),
    linkedSince: integer('linked_since'),
    isFeatured: boolean('is_featured').notNull().default(false),
    logoMediaId: integer('logo_media_id').references(() => media.id, { onDelete: 'set null' }),
    status: varchar('status', { length: 20 }).notNull().default('published'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_partners_status_featured').on(t.status, t.isFeatured)],
);

// 13. material_categories
export const materialCategories = pgTable(
  'material_categories',
  {
    id: serial('id').primaryKey(),
    slug: varchar('slug', { length: 60 }).notNull().unique(),
    nameEn: varchar('name_en', { length: 120 }).notNull(),
    nameAm: varchar('name_am', { length: 120 }),
    icon: varchar('icon', { length: 60 }).notNull().default('Boxes'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_material_categories_sort').on(t.sortOrder)],
);

// 14. materials
export const materials = pgTable(
  'materials',
  {
    id: serial('id').primaryKey(),
    categoryId: integer('category_id')
      .notNull()
      .references(() => materialCategories.id, { onDelete: 'restrict' }),
    sku: varchar('sku', { length: 64 }).unique(),
    nameEn: varchar('name_en', { length: 180 }).notNull(),
    nameAm: varchar('name_am', { length: 180 }),
    brand: varchar('brand', { length: 120 }).notNull(),
    specEn: varchar('spec_en', { length: 180 }).notNull(),
    specAm: varchar('spec_am', { length: 180 }),
    unitEn: varchar('unit_en', { length: 40 }).notNull(),
    unitAm: varchar('unit_am', { length: 40 }),
    descriptionEn: text('description_en'),
    descriptionAm: text('description_am'),
    imageInitials: varchar('image_initials', { length: 4 }).notNull().default('MT'),
    imageMediaId: integer('image_media_id').references(() => media.id, { onDelete: 'set null' }),
    status: varchar('status', { length: 20 }).notNull().default('published'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_materials_category_status').on(t.categoryId, t.status)],
);

// 15. material_prices
export const materialPrices = pgTable(
  'material_prices',
  {
    id: serial('id').primaryKey(),
    materialId: integer('material_id')
      .notNull()
      .references(() => materials.id, { onDelete: 'cascade' }),
    supplierId: integer('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    priceEtb: doublePrecision('price_etb').notNull(),
    inStock: boolean('in_stock').notNull().default(true),
    minOrder: integer('min_order').notNull().default(1),
    priceUpdatedAt: timestamp('price_updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('uq_material_prices_pair').on(t.materialId, t.supplierId),
    index('idx_material_prices_supplier').on(t.supplierId),
  ],
);

// 16. price_history
export const priceHistory = pgTable(
  'price_history',
  {
    id: serial('id').primaryKey(),
    materialId: integer('material_id')
      .notNull()
      .references(() => materials.id, { onDelete: 'cascade' }),
    supplierId: integer('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    oldPrice: doublePrecision('old_price'),
    newPrice: doublePrecision('new_price').notNull(),
    changedBy: integer('changed_by').references(() => users.id, { onDelete: 'set null' }),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow(),
    source: varchar('source', { length: 20 }).notNull().default('manual'), // 'manual' | 'import'
  },
  (t) => [index('idx_price_history_mat_sup_time').on(t.materialId, t.supplierId, t.changedAt)],
);

// 17. price_imports
export const priceImports = pgTable(
  'price_imports',
  {
    id: serial('id').primaryKey(),
    supplierId: integer('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    filename: varchar('filename', { length: 255 }).notNull(),
    rowsTotal: integer('rows_total').notNull().default(0),
    rowsApplied: integer('rows_applied').notNull().default(0),
    rowsRejected: integer('rows_rejected').notNull().default(0),
    importedBy: integer('imported_by').references(() => users.id, { onDelete: 'set null' }),
    importedAt: timestamp('imported_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_price_imports_supplier').on(t.supplierId)],
);

// 18. properties
export const properties = pgTable(
  'properties',
  {
    id: serial('id').primaryKey(),
    titleEn: varchar('title_en', { length: 220 }).notNull(),
    titleAm: varchar('title_am', { length: 220 }),
    type: varchar('type', { length: 30 }).notNull().default('apartment'),
    status: varchar('status', { length: 20 }).notNull().default('available'),
    priceEtb: doublePrecision('price_etb').notNull(),
    priceNegotiable: boolean('price_negotiable').notNull().default(false),
    area: varchar('area', { length: 100 }).notNull(),
    city: varchar('city', { length: 80 }).notNull().default('Addis Ababa'),
    addressEn: varchar('address_en', { length: 255 }).notNull(),
    addressAm: varchar('address_am', { length: 255 }),
    bedrooms: integer('bedrooms').notNull().default(0),
    bathrooms: integer('bathrooms').notNull().default(0),
    areaSqm: doublePrecision('area_sqm').notNull().default(0),
    plotSqm: doublePrecision('plot_sqm'),
    floors: integer('floors').notNull().default(1),
    parking: integer('parking').notNull().default(0),
    yearBuilt: integer('year_built'),
    finishLevel: varchar('finish_level', { length: 20 }).notNull().default('standard'),
    finishedByMhf: boolean('finished_by_mhf').notNull().default(false),
    descriptionEn: text('description_en').notNull(),
    descriptionAm: text('description_am'),
    isFeatured: boolean('is_featured').notNull().default(false),
    listedAt: timestamp('listed_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_properties_status_type').on(t.status, t.type)],
);

// 19. property_features
export const propertyFeatures = pgTable(
  'property_features',
  {
    id: serial('id').primaryKey(),
    propertyId: integer('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    featureEn: varchar('feature_en', { length: 180 }).notNull(),
    featureAm: varchar('feature_am', { length: 180 }),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_property_features_prop_sort').on(t.propertyId, t.sortOrder)],
);

// 20. property_images
export const propertyImages = pgTable(
  'property_images',
  {
    id: serial('id').primaryKey(),
    propertyId: integer('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    mediaId: integer('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_property_images_prop_media').on(t.propertyId, t.mediaId),
    index('idx_property_images_prop_sort').on(t.propertyId, t.sortOrder),
  ],
);

// 21. ads
export const ads = pgTable(
  'ads',
  {
    id: serial('id').primaryKey(),
    titleEn: varchar('title_en', { length: 180 }).notNull(),
    titleAm: varchar('title_am', { length: 180 }),
    textEn: text('text_en').notNull(),
    textAm: text('text_am'),
    imageMediaId: integer('image_media_id').references(() => media.id, { onDelete: 'set null' }),
    linkUrl: varchar('link_url', { length: 500 }).notNull().default('/#contact'),
    placement: varchar('placement', { length: 40 }).notNull().default('home_banner'),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_ads_active_placement').on(t.isActive, t.placement)],
);

// 22. social_posts
export const socialPosts = pgTable(
  'social_posts',
  {
    id: serial('id').primaryKey(),
    platform: varchar('platform', { length: 20 }).notNull().default('tiktok'), // 'tiktok' | 'youtube' | 'facebook' | 'direct'
    url: varchar('url', { length: 500 }).notNull(),
    externalId: varchar('external_id', { length: 120 }),
    posterMediaId: integer('poster_media_id').references(() => media.id, { onDelete: 'set null' }),
    captionEn: varchar('caption_en', { length: 300 }).notNull(),
    captionAm: varchar('caption_am', { length: 300 }),
    isFeatured: boolean('is_featured').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    status: varchar('status', { length: 20 }).notNull().default('published'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_social_posts_status_sort').on(t.status, t.isFeatured, t.sortOrder)],
);

// 23. faqs
export const faqs = pgTable(
  'faqs',
  {
    id: serial('id').primaryKey(),
    category: varchar('category', { length: 30 }).notNull().default('timelines'),
    questionEn: varchar('question_en', { length: 500 }).notNull(),
    questionAm: varchar('question_am', { length: 500 }).notNull(),
    answerEn: text('answer_en').notNull(),
    answerAm: text('answer_am').notNull(),
    highlightEn: varchar('highlight_en', { length: 300 }).notNull().default(''),
    highlightAm: varchar('highlight_am', { length: 300 }).notNull().default(''),
    actionType: varchar('action_type', { length: 30 }).notNull().default('none'),
    sortOrder: integer('sort_order').notNull().default(0),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [index('idx_faqs_published').on(t.deletedAt, t.isPublished, t.sortOrder)],
);

// 24. estimator_trades
export const estimatorTrades = pgTable(
  'estimator_trades',
  {
    id: serial('id').primaryKey(),
    tradeKey: varchar('trade_key', { length: 100 }).notNull().unique(),
    labelEn: varchar('label_en', { length: 160 }).notNull(),
    labelAm: varchar('label_am', { length: 160 }).notNull(),
    laborMinPerDay: doublePrecision('labor_min_per_day').notNull().default(600),
    laborMaxPerDay: doublePrecision('labor_max_per_day').notNull().default(1000),
    baseDays: integer('base_days').notNull().default(10),
    crewSize: integer('crew_size').notNull().default(3),
    laborMinPerSqm: doublePrecision('labor_min_per_sqm').notNull().default(500),
    laborMaxPerSqm: doublePrecision('labor_max_per_sqm').notNull().default(800),
    laborBillingMode: varchar('labor_billing_mode', { length: 20 }).notNull().default('per_day'),
    sortOrder: integer('sort_order').notNull().default(1),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [index('idx_estimator_trades_active').on(t.deletedAt, t.isActive, t.sortOrder)],
);

// 25. estimator_trade_materials
export const estimatorTradeMaterials = pgTable(
  'estimator_trade_materials',
  {
    id: serial('id').primaryKey(),
    estimatorTradeId: integer('estimator_trade_id')
      .notNull()
      .references(() => estimatorTrades.id, { onDelete: 'cascade' }),
    materialId: integer('material_id').references(() => materials.id, { onDelete: 'set null' }),
    categoryFallback: varchar('category_fallback', { length: 40 }).notNull().default('cement'),
    unitsPerSqm: doublePrecision('units_per_sqm').notNull().default(1),
    sortOrder: integer('sort_order').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_etm_trade').on(t.estimatorTradeId, t.sortOrder)],
);

// 26. inquiries
export const inquiries = pgTable(
  'inquiries',
  {
    id: serial('id').primaryKey(),
    referenceCode: varchar('reference_code', { length: 32 }).notNull().unique(),
    type: varchar('type', { length: 30 }).notNull().default('quote'),
    status: varchar('status', { length: 20 }).notNull().default('new'),
    isRead: boolean('is_read').notNull().default(false),
    customerName: varchar('customer_name', { length: 160 }).notNull(),
    phone: varchar('phone', { length: 40 }).notNull(),
    email: varchar('email', { length: 191 }),
    propertyType: varchar('property_type', { length: 80 }),
    areaSqm: varchar('area_sqm', { length: 40 }),
    message: text('message').notNull(),
    materialId: integer('material_id').references(() => materials.id, { onDelete: 'set null' }),
    supplierId: integer('supplier_id').references(() => suppliers.id, { onDelete: 'set null' }),
    quotedPrice: doublePrecision('quoted_price'),
    propertyId: integer('property_id').references(() => properties.id, { onDelete: 'set null' }),
    sourcePage: varchar('source_page', { length: 191 }),
    ipAddress: varchar('ip_address', { length: 64 }),
    userAgentHash: varchar('user_agent_hash', { length: 64 }),
    assignedTo: integer('assigned_to').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('idx_inquiries_status_read_created').on(t.status, t.isRead, t.createdAt)],
);

// 27. inquiry_trades
export const inquiryTrades = pgTable(
  'inquiry_trades',
  {
    id: serial('id').primaryKey(),
    inquiryId: integer('inquiry_id')
      .notNull()
      .references(() => inquiries.id, { onDelete: 'cascade' }),
    trade: varchar('trade', { length: 80 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('uq_inquiry_trades_pair').on(t.inquiryId, t.trade)],
);

// 28. inquiry_notes
export const inquiryNotes = pgTable(
  'inquiry_notes',
  {
    id: serial('id').primaryKey(),
    inquiryId: integer('inquiry_id')
      .notNull()
      .references(() => inquiries.id, { onDelete: 'cascade' }),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    note: text('note').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_inquiry_notes_inquiry_created').on(t.inquiryId, t.createdAt)],
);

// 29. notification_log
export const notificationLog = pgTable(
  'notification_log',
  {
    id: serial('id').primaryKey(),
    inquiryId: integer('inquiry_id').references(() => inquiries.id, { onDelete: 'set null' }),
    toEmail: varchar('to_email', { length: 191 }).notNull(),
    subject: varchar('subject', { length: 255 }).notNull(),
    status: varchar('status', { length: 20 }).notNull().default('sent'),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_notification_log_inquiry').on(t.inquiryId)],
);

// Drizzle Relations
export const projectsRelations = relations(projects, ({ one, many }) => ({
  coverMedia: one(media, { fields: [projects.coverMediaId], references: [media.id] }),
  images: many(projectImages),
}));

export const projectImagesRelations = relations(projectImages, ({ one }) => ({
  project: one(projects, { fields: [projectImages.projectId], references: [projects.id] }),
  media: one(media, { fields: [projectImages.mediaId], references: [media.id] }),
}));

export const propertiesRelations = relations(properties, ({ many }) => ({
  features: many(propertyFeatures),
  images: many(propertyImages),
}));

export const propertyFeaturesRelations = relations(propertyFeatures, ({ one }) => ({
  property: one(properties, { fields: [propertyFeatures.propertyId], references: [properties.id] }),
}));

export const propertyImagesRelations = relations(propertyImages, ({ one }) => ({
  property: one(properties, { fields: [propertyImages.propertyId], references: [properties.id] }),
  media: one(media, { fields: [propertyImages.mediaId], references: [media.id] }),
}));

export const inquiriesRelations = relations(inquiries, ({ many }) => ({
  trades: many(inquiryTrades),
  notes: many(inquiryNotes),
}));

export const inquiryTradesRelations = relations(inquiryTrades, ({ one }) => ({
  inquiry: one(inquiries, { fields: [inquiryTrades.inquiryId], references: [inquiries.id] }),
}));

export const inquiryNotesRelations = relations(inquiryNotes, ({ one }) => ({
  inquiry: one(inquiries, { fields: [inquiryNotes.inquiryId], references: [inquiries.id] }),
  author: one(users, { fields: [inquiryNotes.userId], references: [users.id] }),
}));

export const estimatorTradesRelations = relations(estimatorTrades, ({ many }) => ({
  materials: many(estimatorTradeMaterials),
}));

export const estimatorTradeMaterialsRelations = relations(estimatorTradeMaterials, ({ one }) => ({
  trade: one(estimatorTrades, {
    fields: [estimatorTradeMaterials.estimatorTradeId],
    references: [estimatorTrades.id],
  }),
  material: one(materials, {
    fields: [estimatorTradeMaterials.materialId],
    references: [materials.id],
  }),
}));
