import {assertPermission} from '../auth/permissions';
import type {AdminApi, StalePriceItem} from './AdminApi';
import {buildPriceImportPreview} from './csvParser';
import {
  cloneResult,
  loadDb,
  makeId,
  nowIso,
  persistDb,
  pushActivity,
  simulateDelay,
} from './mockDb';

export function createMockCatalogApi(): Pick<
  AdminApi,
  'projects' | 'suppliers' | 'partners' | 'materialCategories' | 'materials' | 'prices'
> {
  return {
    projects: {
      async list(actor, includeDeleted = false) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        const db = loadDb();
        return cloneResult(
          db.projects
            .filter((p) => includeDeleted || !p.deletedAt)
            .sort((a, b) => a.galleryOrder - b.galleryOrder),
        );
      },
      async get(actor, id) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        const item = loadDb().projects.find((p) => p.id === id) ?? null;
        return cloneResult(item);
      },
      async create(actor, input) {
        assertPermission(actor, 'projects:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const created = {
          ...cloneResult(input),
          id: makeId('prj'),
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        };
        db.projects.push(created);
        pushActivity(db, actor, 'create', 'projects', created.id, `Created project "${created.title.en}"`);
        persistDb(db);
        return cloneResult(created);
      },
      async update(actor, id, patch) {
        assertPermission(actor, 'projects:write');
        await simulateDelay();
        const db = loadDb();
        const idx = db.projects.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error('Project not found.');
        db.projects[idx] = {
          ...db.projects[idx],
          ...cloneResult(patch),
          updatedAt: nowIso(),
        };
        pushActivity(db, actor, 'update', 'projects', id, `Updated project "${db.projects[idx].title.en}"`);
        persistDb(db);
        return cloneResult(db.projects[idx]);
      },
      async remove(actor, id) {
        assertPermission(actor, 'projects:write');
        await simulateDelay();
        const db = loadDb();
        const target = db.projects.find((p) => p.id === id);
        if (!target) throw new Error('Project not found.');
        target.deletedAt = nowIso();
        target.updatedAt = target.deletedAt;
        pushActivity(db, actor, 'delete', 'projects', id, `Soft-deleted project "${target.title.en}"`);
        persistDb(db);
      },
      async restore(actor, id) {
        assertPermission(actor, 'projects:write');
        await simulateDelay();
        const db = loadDb();
        const target = db.projects.find((p) => p.id === id);
        if (!target) throw new Error('Project not found.');
        target.deletedAt = null;
        target.updatedAt = nowIso();
        pushActivity(db, actor, 'restore', 'projects', id, `Restored project "${target.title.en}"`);
        persistDb(db);
        return cloneResult(target);
      },
    },

    suppliers: {
      async list(actor, includeDeleted = false) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(loadDb().suppliers.filter((s) => includeDeleted || !s.deletedAt));
      },
      async get(actor, id) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(loadDb().suppliers.find((s) => s.id === id) ?? null);
      },
      async countLinkedPrices(actor, supplierId) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay(120, 200);
        return loadDb().prices.filter((p) => !p.deletedAt && p.supplierId === supplierId).length;
      },
      async create(actor, input) {
        assertPermission(actor, 'suppliers:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const created = {
          ...cloneResult(input),
          id: makeId('sup'),
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        };
        db.suppliers.unshift(created);
        pushActivity(db, actor, 'create', 'suppliers', created.id, `Created supplier "${created.name.en}"`);
        persistDb(db);
        return cloneResult(created);
      },
      async update(actor, id, patch) {
        assertPermission(actor, 'suppliers:write');
        await simulateDelay();
        const db = loadDb();
        const idx = db.suppliers.findIndex((s) => s.id === id);
        if (idx === -1) throw new Error('Supplier not found.');
        const merged = {...db.suppliers[idx], ...cloneResult(patch), updatedAt: nowIso()};
        db.suppliers[idx] = {
          ...merged,
          website: merged.website || undefined,
          logo: merged.logo || undefined,
        };
        pushActivity(db, actor, 'update', 'suppliers', id, `Updated supplier "${db.suppliers[idx].name.en}"`);
        persistDb(db);
        return cloneResult(db.suppliers[idx]);
      },
      async remove(actor, id) {
        assertPermission(actor, 'suppliers:delete');
        await simulateDelay();
        const db = loadDb();
        const target = db.suppliers.find((s) => s.id === id);
        if (!target) throw new Error('Supplier not found.');
        target.deletedAt = nowIso();
        target.updatedAt = target.deletedAt;
        pushActivity(db, actor, 'delete', 'suppliers', id, `Soft-deleted supplier "${target.name.en}"`);
        persistDb(db);
      },
      async restore(actor, id) {
        assertPermission(actor, 'suppliers:delete');
        await simulateDelay();
        const db = loadDb();
        const target = db.suppliers.find((s) => s.id === id);
        if (!target) throw new Error('Supplier not found.');
        target.deletedAt = null;
        target.updatedAt = nowIso();
        pushActivity(db, actor, 'restore', 'suppliers', id, `Restored supplier "${target.name.en}"`);
        persistDb(db);
        return cloneResult(target);
      },
    },

    partners: {
      async list(actor, includeDeleted = false) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(loadDb().partners.filter((p) => includeDeleted || !p.deletedAt));
      },
      async get(actor, id) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(loadDb().partners.find((p) => p.id === id) ?? null);
      },
      async create(actor, input) {
        assertPermission(actor, 'partners:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const created = {
          ...cloneResult(input),
          id: makeId('ptr'),
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        };
        db.partners.unshift(created);
        pushActivity(db, actor, 'create', 'partners', created.id, `Created partner "${created.name.en}"`);
        persistDb(db);
        return cloneResult(created);
      },
      async update(actor, id, patch) {
        assertPermission(actor, 'partners:write');
        await simulateDelay();
        const db = loadDb();
        const idx = db.partners.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error('Partner not found.');
        const merged = {...db.partners[idx], ...cloneResult(patch), updatedAt: nowIso()};
        db.partners[idx] = {
          ...merged,
          website: merged.website || undefined,
          logo: merged.logo || undefined,
        };
        pushActivity(db, actor, 'update', 'partners', id, `Updated partner "${db.partners[idx].name.en}"`);
        persistDb(db);
        return cloneResult(db.partners[idx]);
      },
      async remove(actor, id) {
        assertPermission(actor, 'partners:write');
        await simulateDelay();
        const db = loadDb();
        const target = db.partners.find((p) => p.id === id);
        if (!target) throw new Error('Partner not found.');
        target.deletedAt = nowIso();
        target.updatedAt = target.deletedAt;
        pushActivity(db, actor, 'delete', 'partners', id, `Soft-deleted partner "${target.name.en}"`);
        persistDb(db);
      },
      async restore(actor, id) {
        assertPermission(actor, 'partners:write');
        await simulateDelay();
        const db = loadDb();
        const target = db.partners.find((p) => p.id === id);
        if (!target) throw new Error('Partner not found.');
        target.deletedAt = null;
        target.updatedAt = nowIso();
        pushActivity(db, actor, 'restore', 'partners', id, `Restored partner "${target.name.en}"`);
        persistDb(db);
        return cloneResult(target);
      },
    },

    materialCategories: {
      async list(actor) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay(150, 240);
        return cloneResult(
          loadDb()
            .materialCategories.filter((c) => !c.deletedAt)
            .sort((a, b) => a.sortOrder - b.sortOrder),
        );
      },
      async create(actor, input) {
        assertPermission(actor, 'materials:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const created = {
          ...cloneResult(input),
          id: input.slug.trim().toLowerCase() || makeId('cat'),
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        };
        db.materialCategories.push(created);
        pushActivity(
          db,
          actor,
          'create',
          'materials',
          created.id,
          `Added material category "${created.name.en}"`,
        );
        persistDb(db);
        return cloneResult(created);
      },
      async update(actor, id, patch) {
        assertPermission(actor, 'materials:write');
        await simulateDelay();
        const db = loadDb();
        const idx = db.materialCategories.findIndex((c) => c.id === id);
        if (idx === -1) throw new Error('Category not found.');
        db.materialCategories[idx] = {
          ...db.materialCategories[idx],
          ...cloneResult(patch),
          updatedAt: nowIso(),
        };
        pushActivity(
          db,
          actor,
          'update',
          'materials',
          id,
          `Updated material category "${db.materialCategories[idx].name.en}"`,
        );
        persistDb(db);
        return cloneResult(db.materialCategories[idx]);
      },
      async reorder(actor, orderedIds) {
        assertPermission(actor, 'materials:write');
        await simulateDelay();
        const db = loadDb();
        orderedIds.forEach((id, idx) => {
          const cat = db.materialCategories.find((c) => c.id === id);
          if (cat) {
            cat.sortOrder = idx + 1;
            cat.updatedAt = nowIso();
          }
        });
        pushActivity(db, actor, 'update', 'materials', 'categories', 'Reordered material categories');
        persistDb(db);
        return cloneResult(
          db.materialCategories.filter((c) => !c.deletedAt).sort((a, b) => a.sortOrder - b.sortOrder),
        );
      },
    },

    materials: {
      async list(actor, includeDeleted = false) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(loadDb().materials.filter((m) => includeDeleted || !m.deletedAt));
      },
      async get(actor, id) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(loadDb().materials.find((m) => m.id === id) ?? null);
      },
      async create(actor, input) {
        assertPermission(actor, 'materials:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const created = {
          ...cloneResult(input),
          id: makeId('mat'),
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        };
        db.materials.unshift(created);
        pushActivity(db, actor, 'create', 'materials', created.id, `Created material "${created.name.en}"`);
        persistDb(db);
        return cloneResult(created);
      },
      async update(actor, id, patch) {
        assertPermission(actor, 'materials:write');
        await simulateDelay();
        const db = loadDb();
        const idx = db.materials.findIndex((m) => m.id === id);
        if (idx === -1) throw new Error('Material not found.');
        db.materials[idx] = {...db.materials[idx], ...cloneResult(patch), updatedAt: nowIso()};
        pushActivity(db, actor, 'update', 'materials', id, `Updated material "${db.materials[idx].name.en}"`);
        persistDb(db);
        return cloneResult(db.materials[idx]);
      },
      async remove(actor, id) {
        assertPermission(actor, 'materials:write');
        await simulateDelay();
        const db = loadDb();
        const target = db.materials.find((m) => m.id === id);
        if (!target) throw new Error('Material not found.');
        target.deletedAt = nowIso();
        target.updatedAt = target.deletedAt;
        pushActivity(db, actor, 'delete', 'materials', id, `Soft-deleted material "${target.name.en}"`);
        persistDb(db);
      },
      async restore(actor, id) {
        assertPermission(actor, 'materials:write');
        await simulateDelay();
        const db = loadDb();
        const target = db.materials.find((m) => m.id === id);
        if (!target) throw new Error('Material not found.');
        target.deletedAt = null;
        target.updatedAt = nowIso();
        pushActivity(db, actor, 'restore', 'materials', id, `Restored material "${target.name.en}"`);
        persistDb(db);
        return cloneResult(target);
      },
    },

    prices: {
      async listBySupplier(actor, supplierId) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(
          loadDb().prices.filter((p) => !p.deletedAt && p.supplierId === supplierId),
        );
      },
      async listAll(actor) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(loadDb().prices.filter((p) => !p.deletedAt));
      },
      async upsertPrice(actor, input) {
        assertPermission(actor, 'prices:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const existing = db.prices.find(
          (p) => !p.deletedAt && p.materialId === input.materialId && p.supplierId === input.supplierId,
        );
        const oldPrice = existing ? existing.priceETB : null;

        let saved;
        if (existing) {
          existing.priceETB = input.priceETB;
          existing.inStock = input.inStock;
          existing.minOrder = input.minOrder;
          existing.updatedAt = ts;
          saved = existing;
        } else {
          saved = {
            id: makeId('prc'),
            materialId: input.materialId,
            supplierId: input.supplierId,
            priceETB: input.priceETB,
            inStock: input.inStock,
            minOrder: input.minOrder,
            createdAt: ts,
            updatedAt: ts,
            deletedAt: null,
          };
          db.prices.push(saved);
        }

        db.priceHistory.unshift({
          id: makeId('ph'),
          materialId: input.materialId,
          supplierId: input.supplierId,
          oldPriceETB: oldPrice,
          newPriceETB: input.priceETB,
          changedById: actor.id,
          changedByName: actor.name,
          changedAt: ts,
          source: 'manual',
        });

        const mat = db.materials.find((m) => m.id === input.materialId);
        pushActivity(
          db,
          actor,
          'update',
          'prices',
          saved.id,
          `Set ${mat?.name.en ?? input.materialId} price to ${input.priceETB} ETB`,
        );
        persistDb(db);
        return cloneResult(saved);
      },
      async removePrice(actor, id) {
        assertPermission(actor, 'prices:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.prices.find((p) => !p.deletedAt && p.id === id);
        if (!item) throw new Error('Price entry not found.');
        item.deletedAt = nowIso();
        item.updatedAt = item.deletedAt;
        const mat = db.materials.find((m) => m.id === item.materialId);
        const sup = db.suppliers.find((s) => s.id === item.supplierId);
        pushActivity(
          db,
          actor,
          'delete',
          'prices',
          id,
          `Removed ${mat?.name.en ?? item.materialId} price from ${sup?.name.en ?? item.supplierId}`,
        );
        persistDb(db);
      },
      async previewCsvImport(actor, supplierId, csvText) {
        assertPermission(actor, 'prices:write');
        await simulateDelay();
        const db = loadDb();
        return buildPriceImportPreview(csvText, supplierId, db.materials, db.prices);
      },
      async applyCsvImport(actor, supplierId, rows) {
        assertPermission(actor, 'prices:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        let updatedCount = 0;
        let createdCount = 0;
        let skippedCount = 0;

        for (const row of rows) {
          if (
            row.matchStatus !== 'matched' ||
            !row.materialId ||
            typeof row.newPriceETB !== 'number'
          ) {
            skippedCount += 1;
            continue;
          }
          const existing = db.prices.find(
            (p) => !p.deletedAt && p.supplierId === supplierId && p.materialId === row.materialId,
          );
          const oldPriceETB = existing ? existing.priceETB : null;
          if (existing) {
            existing.priceETB = row.newPriceETB;
            existing.inStock = row.inStock ?? true;
            existing.minOrder = row.minOrder ?? 1;
            existing.updatedAt = ts;
            updatedCount += 1;
          } else {
            db.prices.push({
              id: makeId('prc'),
              materialId: row.materialId,
              supplierId,
              priceETB: row.newPriceETB,
              inStock: row.inStock ?? true,
              minOrder: row.minOrder ?? 1,
              createdAt: ts,
              updatedAt: ts,
              deletedAt: null,
            });
            createdCount += 1;
          }
          db.priceHistory.unshift({
            id: makeId('ph'),
            materialId: row.materialId,
            supplierId,
            oldPriceETB,
            newPriceETB: row.newPriceETB,
            changedById: actor.id,
            changedByName: actor.name,
            changedAt: ts,
            source: 'csv_import',
          });
        }

        const sup = db.suppliers.find((s) => s.id === supplierId);
        pushActivity(
          db,
          actor,
          'import',
          'prices',
          supplierId,
          `Imported CSV prices for ${sup?.name.en ?? supplierId}: ${updatedCount} updated, ${createdCount} added, ${skippedCount} skipped`,
        );
        persistDb(db);
        return {updatedCount, createdCount, skippedCount};
      },
      async getHistory(actor, filter) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay(150, 250);
        const list = loadDb().priceHistory.filter((entry) => {
          if (filter?.materialId && entry.materialId !== filter.materialId) return false;
          if (filter?.supplierId && entry.supplierId !== filter.supplierId) return false;
          return true;
        });
        return cloneResult(list);
      },
      async listStale(actor, olderThanDays) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        const db = loadDb();
        const nowMs = Date.now();
        const results: StalePriceItem[] = [];
        for (const price of db.prices) {
          if (price.deletedAt) continue;
          const mat = db.materials.find((m) => !m.deletedAt && m.id === price.materialId);
          const sup = db.suppliers.find((s) => !s.deletedAt && s.id === price.supplierId);
          if (!mat || !sup) continue;
          const ageDays = Math.floor((nowMs - Date.parse(price.updatedAt)) / 86400000);
          if (ageDays >= olderThanDays) {
            results.push({price: cloneResult(price), material: cloneResult(mat), supplier: cloneResult(sup), ageDays});
          }
        }
        return results.sort((a, b) => b.ageDays - a.ageDays);
      },
    },
  };
}
