import {useEffect, useState, type FormEvent} from 'react';
import type {FinishLevel, PropertyStatus, PropertyType} from '../../data/propertiesData';
import type {AdminProperty} from '../types';
import {BilingualField, Drawer, ImageUploader} from '../ui';

export type PropertyFormState = {
  title: {en: string; am: string};
  type: PropertyType;
  status: PropertyStatus;
  priceETB: number;
  priceNegotiable: boolean;
  area: string;
  city: string;
  address: {en: string; am: string};
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  plotSqm: string;
  floors: number;
  parking: number;
  yearBuilt: number;
  finishLevel: FinishLevel;
  finishedByMHF: boolean;
  featuresEnText: string;
  featuresAmText: string;
  description: {en: string; am: string};
  images: string[];
  featured: boolean;
};

const EMPTY_FORM: PropertyFormState = {
  title: {en: '', am: ''},
  type: 'villa',
  status: 'available',
  priceETB: 25000000,
  priceNegotiable: true,
  area: 'Bole',
  city: 'Addis Ababa',
  address: {en: '', am: ''},
  bedrooms: 4,
  bathrooms: 3,
  areaSqm: 260,
  plotSqm: '',
  floors: 2,
  parking: 2,
  yearBuilt: 2025,
  finishLevel: 'premium',
  finishedByMHF: true,
  featuresEnText: 'Gypsum board ceilings, Fitted kitchen, Backup water tank',
  featuresAmText: 'የጂፕሰም ጣሪያ, ዘመናዊ ኩሽና, የውሃ ታንከር',
  description: {en: '', am: ''},
  images: [],
  featured: false,
};

interface PropertyFormDrawerProps {
  open: boolean;
  editing: AdminProperty | null;
  onClose: () => void;
  onSave: (payload: Omit<AdminProperty, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>) => Promise<void>;
}

export function PropertyFormDrawer({
  open,
  editing,
  onClose,
  onSave,
}: PropertyFormDrawerProps) {
  const [form, setForm] = useState<PropertyFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) {
      setForm({
        title: {...editing.title},
        type: editing.type,
        status: editing.status,
        priceETB: editing.priceETB,
        priceNegotiable: editing.priceNegotiable,
        area: editing.area,
        city: editing.city,
        address: {...editing.address},
        bedrooms: editing.bedrooms,
        bathrooms: editing.bathrooms,
        areaSqm: editing.areaSqm,
        plotSqm: editing.plotSqm ? String(editing.plotSqm) : '',
        floors: editing.floors,
        parking: editing.parking,
        yearBuilt: editing.yearBuilt,
        finishLevel: editing.finishLevel,
        finishedByMHF: editing.finishedByMHF,
        featuresEnText: editing.features.en.join(', '),
        featuresAmText: editing.features.am.join(', '),
        description: {...editing.description},
        images: [...editing.images],
        featured: editing.featured,
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [editing, open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const splitList = (raw: string) =>
        raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

      await onSave({
        title: form.title,
        type: form.type,
        status: form.status,
        priceETB: form.priceETB,
        priceNegotiable: form.priceNegotiable,
        area: form.area.trim(),
        city: form.city.trim() || 'Addis Ababa',
        address: form.address,
        bedrooms: form.bedrooms,
        bathrooms: form.bathrooms,
        areaSqm: form.areaSqm,
        plotSqm: form.plotSqm.trim() ? Number(form.plotSqm) : undefined,
        floors: form.floors,
        parking: form.parking,
        yearBuilt: form.yearBuilt,
        finishLevel: form.finishLevel,
        finishedByMHF: form.finishedByMHF,
        features: {
          en: splitList(form.featuresEnText),
          am: splitList(form.featuresAmText),
        },
        description: form.description,
        images: form.images,
        featured: form.featured,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Property Listing' : 'Add Property Listing'}
      size="xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:text-stone-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="property-form"
            disabled={saving}
            className="rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white dark:bg-[#FACC15] dark:text-stone-950"
          >
            {saving ? 'Saving...' : 'Save Property'}
          </button>
        </>
      }
    >
      <form id="property-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <BilingualField
          label="Listing Title"
          value={form.title}
          onChange={(title) => setForm({...form, title})}
          requiredEn
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="prop-type" className="mb-1 block text-xs font-semibold">
              Property Type
            </label>
            <select
              id="prop-type"
              value={form.type}
              onChange={(e) => setForm({...form, type: e.target.value as PropertyType})}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="villa">Villa</option>
              <option value="apartment">Apartment</option>
              <option value="condominium">Condominium</option>
              <option value="townhouse">Townhouse</option>
              <option value="land">Land / Plot</option>
              <option value="commercial">Commercial</option>
            </select>
          </div>
          <div>
            <label htmlFor="prop-status" className="mb-1 block text-xs font-semibold">
              Status
            </label>
            <select
              id="prop-status"
              value={form.status}
              onChange={(e) => setForm({...form, status: e.target.value as PropertyStatus})}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              <option value="sold">Sold</option>
            </select>
          </div>
          <div>
            <label htmlFor="prop-finish" className="mb-1 block text-xs font-semibold">
              Finish Level
            </label>
            <select
              id="prop-finish"
              value={form.finishLevel}
              onChange={(e) => setForm({...form, finishLevel: e.target.value as FinishLevel})}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="basic">Basic Shell</option>
              <option value="standard">Standard Finish</option>
              <option value="premium">Premium Finish</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="col-span-2">
            <label htmlFor="prop-price" className="mb-1 block text-xs font-semibold">
              Price (ETB)
            </label>
            <input
              id="prop-price"
              type="number"
              min={0}
              required
              value={form.priceETB}
              onChange={(e) => setForm({...form, priceETB: Number(e.target.value) || 0})}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-area-loc" className="mb-1 block text-xs font-semibold">
              Area (Neighborhood)
            </label>
            <input
              id="prop-area-loc"
              type="text"
              required
              value={form.area}
              onChange={(e) => setForm({...form, area: e.target.value})}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-city" className="mb-1 block text-xs font-semibold">
              City
            </label>
            <input
              id="prop-city"
              type="text"
              value={form.city}
              onChange={(e) => setForm({...form, city: e.target.value})}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
        </div>

        <BilingualField
          label="Street Address"
          value={form.address}
          onChange={(address) => setForm({...form, address})}
        />

        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
          <div>
            <label htmlFor="prop-bed" className="mb-1 block text-[11px] font-semibold">
              Beds
            </label>
            <input
              id="prop-bed"
              type="number"
              min={0}
              value={form.bedrooms}
              onChange={(e) => setForm({...form, bedrooms: Number(e.target.value) || 0})}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-bath" className="mb-1 block text-[11px] font-semibold">
              Baths
            </label>
            <input
              id="prop-bath"
              type="number"
              min={0}
              value={form.bathrooms}
              onChange={(e) => setForm({...form, bathrooms: Number(e.target.value) || 0})}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-sqm" className="mb-1 block text-[11px] font-semibold">
              Built m²
            </label>
            <input
              id="prop-sqm"
              type="number"
              min={0}
              value={form.areaSqm}
              onChange={(e) => setForm({...form, areaSqm: Number(e.target.value) || 0})}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-plot" className="mb-1 block text-[11px] font-semibold">
              Plot m²
            </label>
            <input
              id="prop-plot"
              type="number"
              min={0}
              value={form.plotSqm}
              onChange={(e) => setForm({...form, plotSqm: e.target.value})}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-floors" className="mb-1 block text-[11px] font-semibold">
              Floors
            </label>
            <input
              id="prop-floors"
              type="number"
              min={0}
              value={form.floors}
              onChange={(e) => setForm({...form, floors: Number(e.target.value) || 0})}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-year" className="mb-1 block text-[11px] font-semibold">
              Year
            </label>
            <input
              id="prop-year"
              type="number"
              value={form.yearBuilt}
              onChange={(e) => setForm({...form, yearBuilt: Number(e.target.value) || 2025})}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 text-xs font-semibold">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.priceNegotiable}
              onChange={(e) => setForm({...form, priceNegotiable: e.target.checked})}
              className="h-4 w-4 accent-[#CA8A04]"
            />
            <span>Price Negotiable</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.finishedByMHF}
              onChange={(e) => setForm({...form, finishedByMHF: e.target.checked})}
              className="h-4 w-4 accent-[#CA8A04]"
            />
            <span>Finished by MHF</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm({...form, featured: e.target.checked})}
              className="h-4 w-4 accent-[#CA8A04]"
            />
            <span>Featured Listing</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="prop-feat-en" className="mb-1 block text-xs font-semibold">
              Features EN (comma separated)
            </label>
            <input
              id="prop-feat-en"
              type="text"
              value={form.featuresEnText}
              onChange={(e) => setForm({...form, featuresEnText: e.target.value})}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-feat-am" className="mb-1 block text-xs font-semibold">
              Features AM (comma separated)
            </label>
            <input
              id="prop-feat-am"
              type="text"
              value={form.featuresAmText}
              onChange={(e) => setForm({...form, featuresAmText: e.target.value})}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
        </div>

        <BilingualField
          label="Property Description"
          value={form.description}
          onChange={(description) => setForm({...form, description})}
          multiline
          rows={3}
        />

        <ImageUploader
          label="Property Photos (up to 12)"
          images={form.images}
          maxImages={12}
          onChange={(images) => setForm({...form, images})}
        />
      </form>
    </Drawer>
  );
}
