# Modern Home Finishing (MHF) — Entity-Relationship Diagram

## Mermaid ERD

```mermaid
erDiagram
    users ||--o{ password_resets : "owns"
    users ||--o{ activity_log : "logs"
    users ||--o{ media : "uploads"
    users ||--o{ inquiries : "assigned_to"
    users ||--o{ inquiry_notes : "authors"
    users ||--o{ price_history : "changes"
    users ||--o{ price_imports : "imports"

    media ||--o{ team_members : "photo"
    media ||--o{ company_profile : "logo"
    media ||--o{ projects : "cover"
    media ||--o{ project_images : "gallery_item"
    media ||--o{ suppliers : "logo"
    media ||--o{ partners : "logo"
    media ||--o{ materials : "image"
    media ||--o{ property_images : "photo"
    media ||--o{ ads : "banner"

    projects ||--o{ project_images : "has"

    material_categories ||--o{ materials : "categorizes"
    materials ||--o{ material_prices : "priced_at"
    suppliers ||--o{ material_prices : "quotes"
    materials ||--o{ price_history : "tracks"
    suppliers ||--o{ price_history : "tracks"
    suppliers ||--o{ price_imports : "imports_for"

    properties ||--o{ property_features : "has"
    properties ||--o{ property_images : "has"

    materials ||--o{ inquiries : "referenced_in"
    suppliers ||--o{ inquiries : "referenced_in"
    properties ||--o{ inquiries : "referenced_in"

    inquiries ||--o{ inquiry_trades : "requests"
    inquiries ||--o{ inquiry_notes : "contains"
    inquiries ||--o{ notification_log : "triggers"
```

---

## Table Directory (28 Tables + 4 Views)

### Access & Security
1. **`users`** — Admin portal accounts (`owner`, `editor`), password hashes, and login lockout counters.
2. **`password_resets`** — Hashed one-time password reset tokens with expiration and consumption timestamps.
3. **`login_attempts`** — Per-email and per-IP authentication attempt log used for brute-force rate limiting.
4. **`rate_limits`** — Fixed-window hit counters throttling public contact and inquiry submissions.
5. **`activity_log`** — Insert-only audit trail recording logins, edits, deletes, restores, imports, and setting updates.

### Site Content & Media
6. **`media`** — Registry of uploaded image files with dimensions, MIME type, random stored filename, and bilingual alt text.
7. **`settings`** — Key-value configuration pairs grouped by section (contact, social, hero, notifications, pricing).
8. **`company_profile`** — Single-row company story, mission, vision, logo reference, and headline portfolio counters.
9. **`team_members`** — Published company leadership and finishing specialists displayed on the profile section.
10. **`services`** — Finishing service offerings with bilingual descriptions and optional ETB price guide ranges.
11. **`projects`** — Portfolio projects showing trade, location, area, year, cover image, featured flag, and gallery order.
12. **`project_images`** — Ordered multi-image gallery rows linking projects to `media`.

### Suppliers & Materials
13. **`suppliers`** — Building material suppliers linked to MHF with contact details, specialty category, and logo.
14. **`partners`** — Non-material partner companies (design studios, consultants, subcontractors).
15. **`material_categories`** — Ordered bilingual categories (`cement`, `tiles`, `paint`, `gypsum`, `electrical`, `plumbing`, `wood`, `hardware`).
16. **`materials`** — Catalog of building materials with brand, SKU, bilingual specifications, and unit labels.
17. **`material_prices`** — Active supplier quote (`price_etb`, stock status, minimum order) unique per material and supplier.
18. **`price_history`** — Insert-only ledger of historical manual and CSV-imported supplier price changes.
19. **`price_imports`** — Audit log summarizing each supplier CSV price import batch (total, applied, rejected rows).

### Properties, Promotions & Social
20. **`properties`** — Houses, villas, apartments, condominiums, townhouses, land, and commercial listings marketed by MHF.
21. **`property_features`** — Normalized bilingual property amenity highlights sorted per listing.
22. **`property_images`** — Ordered photo gallery rows linking properties to `media`.
23. **`ads`** — Scheduled promotional banners (`home_banner`, `materials_page`, `between_sections`) with active dates.
24. **`social_posts`** — Curated TikTok, YouTube, and Facebook posts with external IDs and bilingual captions.

### Customers & Notifications
25. **`inquiries`** — Customer leads (`quote`, `material_price`, `property`, `general`) with unique `reference_code` (`MF-YYYY-NNNN`).
26. **`inquiry_trades`** — Normalized finishing trades requested inside a quote inquiry.
27. **`inquiry_notes`** — Internal follow-up notes added by admin staff on customer inquiries.
28. **`notification_log`** — Delivery status log for outbound SMTP inquiry alert emails.

### Views
- **`v_material_best_price`** — Returns the lowest in-stock published supplier price and supplier details per published material.
- **`v_stale_prices`** — Lists active supplier price rows whose `price_updated_at` is older than 14 days.
- **`v_inquiry_summary`** — Aggregates active inquiry totals and unread counts grouped by type and workflow status.
- **`v_active_ads`** — Filters `ads` down to currently active, non-deleted promotions within their start/end window.
