import {useEffect, useState, type FormEvent} from 'react';
import type {FinishLevel, PropertyStatus, PropertyType} from '../../data/propertiesData';
import type {AdminProperty} from '../types';
import {BilingualField, Drawer, ImageUploader} from '../ui';

const MHF_AREA_SUGGESTIONS = [
  'Lebu',
  'Jemo',
  'Bole',
  'CMC',
  'Gerji',
  'Ayat',
  'Summit',
  'Bulbula',
  'Likanda',
  'Haile Garment',
  'Enkulal Fabrika',
  'Piazza',
  'Arat Kilo',
  'Alem Bank',
  'Legetafo',
  'Adama',
  'Ambo',
  'Welenchiti',
  'Harar',
  'Dire Dawa',
];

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
  yearBuilt: string;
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
  priceETB: 0,
  priceNegotiable: true,
  area: '',
  city: 'Addis Ababa',
  address: {en: '', am: ''},
  bedrooms: 4,
  bathrooms: 3,
  areaSqm: 250,
  plotSqm: '',
  floors: 2,
  parking: 2,
  yearBuilt: '2026',
  finishLevel: 'premium',
  finishedByMHF: true,
  featuresEnText: '',
  featuresAmText: '',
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
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setSubmitError(null);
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
        yearBuilt: editing.yearBuilt > 0 ? String(editing.yearBuilt) : '',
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
    setSubmitError(null);

    if (!form.title.en.trim()) {
      setSubmitError('English listing title is required.');
      return;
    }
    if (!form.area.trim()) {
      setSubmitError('Neighborhood / area is required.');
      return;
    }

    setSaving(true);
    try {
      const splitList = (raw: string) =>
        raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

      const parsedYear = Number(form.yearBuilt.trim());
      const normalizedYear =
        form.type === 'land' || !form.yearBuilt.trim() || !Number.isFinite(parsedYear) || parsedYear < 1900
          ? 0
          : Math.round(parsedYear);

      await onSave({
        title: {
          en: form.title.en.trim(),
          am: form.title.am.trim(),
        },
        type: form.type,
        status: form.status,
        priceETB: Math.max(0, Number(form.priceETB) || 0),
        priceNegotiable: form.priceNegotiable,
        area: form.area.trim(),
        city: form.city.trim() || 'Addis Ababa',
        address: {
          en: form.address.en.trim() || form.area.trim(),
          am: form.address.am.trim(),
        },
        bedrooms: form.type === 'land' ? 0 : Math.max(0, form.bedrooms),
        bathrooms: form.type === 'land' ? 0 : Math.max(0, form.bathrooms),
        areaSqm: Math.max(0, form.areaSqm),
        plotSqm: form.plotSqm.trim() ? Math.max(0, Number(form.plotSqm) || 0) : undefined,
        floors: form.type === 'land' ? 0 : Math.max(0, form.floors),
        parking: Math.max(0, form.parking),
        yearBuilt: normalizedYear,
        finishLevel: form.finishLevel,
        finishedByMHF: form.finishedByMHF,
        features: {
          en: splitList(form.featuresEnText),
          am: splitList(form.featuresAmText),
        },
        description: {
          en: form.description.en.trim(),
          am: form.description.am.trim(),
        },
        images: form.images,
        featured: form.featured,
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save property listing.');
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
            className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-700 dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="property-form"
            disabled={saving}
            className="rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0369A1] disabled:opacity-60 dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            {saving ? 'Saving...' : 'Save Property'}
          </button>
        </>
      }
    >
      <form id="property-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {submitError && (
          <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {submitError}
          </div>
        )}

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
              onChange={(e) => {
                const nextType = e.target.value as PropertyType;
                setForm({
                  ...form,
                  type: nextType,
                  ...(nextType === 'land'
                    ? {bedrooms: 0, bathrooms: 0, areaSqm: 0, floors: 0, yearBuilt: ''}
                    : {}),
                });
              }}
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
              list="mhf-area-suggestions"
              placeholder="e.g. Lebu, Bole, CMC"
              required
              value={form.area}
              onChange={(e) => setForm({...form, area: e.target.value})}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
            <datalist id="mhf-area-suggestions">
              {MHF_AREA_SUGGESTIONS.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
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

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div>
            <label htmlFor="prop-bed" className="mb-1 block text-xs font-semibold">
              Beds
            </label>
            <input
              id="prop-bed"
              type="number"
              min={0}
              disabled={form.type === 'land'}
              value={form.bedrooms}
              onChange={(e) => setForm({...form, bedrooms: Number(e.target.value) || 0})}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-bath" className="mb-1 block text-xs font-semibold">
              Baths
            </label>
            <input
              id="prop-bath"
              type="number"
              min={0}
              disabled={form.type === 'land'}
              value={form.bathrooms}
              onChange={(e) => setForm({...form, bathrooms: Number(e.target.value) || 0})}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-sqm" className="mb-1 block text-xs font-semibold">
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
            <label htmlFor="prop-plot" className="mb-1 block text-xs font-semibold">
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
            <label htmlFor="prop-floors" className="mb-1 block text-xs font-semibold">
              Floors
            </label>
            <input
              id="prop-floors"
              type="number"
              min={0}
              disabled={form.type === 'land'}
              value={form.floors}
              onChange={(e) => setForm({...form, floors: Number(e.target.value) || 0})}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="prop-parking" className="mb-1 block text-xs font-semibold">
              Parking Spaces
            </label>
            <input
              id="prop-parking"
              type="number"
              min={0}
              value={form.parking}
              onChange={(e) => setForm({...form, parking: Number(e.target.value) || 0})}
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div className="col-span-2">
            <label htmlFor="prop-year" className="mb-1 block text-xs font-semibold">
              Year Built {form.type === 'land' ? '(Optional for land)' : ''}
            </label>
            <input
              id="prop-year"
              type="number"
              min={1900}
              max={2100}
              placeholder={form.type === 'land' ? 'N/A' : 'e.g. 2026'}
              value={form.yearBuilt}
              onChange={(e) => setForm({...form, yearBuilt: e.target.value})}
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
              className="h-4 w-4 accent-[#0284C7] dark:accent-[#FACC15]"
            />
            <span>Price Negotiable</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.finishedByMHF}
              onChange={(e) => setForm({...form, finishedByMHF: e.target.checked})}
              className="h-4 w-4 accent-[#0284C7] dark:accent-[#FACC15]"
            />
            <span>Finished by MHF</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm({...form, featured: e.target.checked})}
              className="h-4 w-4 accent-[#0284C7] dark:accent-[#FACC15]"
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
              placeholder="e.g. Gypsum ceiling, Fitted kitchen, Backup tank"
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
              placeholder="ለምሳሌ፡ የጂፕሰም ጣሪያ, ዘመናዊ ኩሽና, የውሃ ታንከር"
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
