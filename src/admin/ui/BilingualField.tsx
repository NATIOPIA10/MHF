import {useId, useState} from 'react';
import type {BilingualText} from '../types';

interface BilingualFieldProps {
  label: string;
  value: BilingualText;
  onChange: (next: BilingualText) => void;
  multiline?: boolean;
  rows?: number;
  requiredEn?: boolean;
  placeholderEn?: string;
  placeholderAm?: string;
  error?: string;
}

export function BilingualField({
  label,
  value,
  onChange,
  multiline = false,
  rows = 3,
  requiredEn = false,
  placeholderEn,
  placeholderAm,
  error,
}: BilingualFieldProps) {
  const baseId = useId();
  const [mobileTab, setMobileTab] = useState<'en' | 'am'>('en');
  const amMissing = value.en.trim().length > 0 && value.am.trim().length === 0;

  const inputClass =
    'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 shadow-xs transition focus:border-[#CA8A04] focus:outline-none focus:ring-2 focus:ring-[#CA8A04]/25 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:focus:border-[#FACC15] dark:focus:ring-[#FACC15]/25';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
          {label}
          {requiredEn && <span className="ml-1 text-red-600 dark:text-red-400">*</span>}
        </span>

        {/* Mobile EN/AM switcher */}
        <div className="inline-flex rounded-md border border-stone-300 p-0.5 text-[11px] font-semibold md:hidden dark:border-stone-700">
          <button
            type="button"
            onClick={() => setMobileTab('en')}
            className={`rounded px-2 py-0.5 transition ${
              mobileTab === 'en'
                ? 'bg-[#CA8A04] text-white dark:bg-[#FACC15] dark:text-stone-950'
                : 'text-stone-600 dark:text-stone-300'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('am')}
            className={`rounded px-2 py-0.5 transition ${
              mobileTab === 'am'
                ? 'bg-[#CA8A04] text-white dark:bg-[#FACC15] dark:text-stone-950'
                : 'text-stone-600 dark:text-stone-300'
            }`}
          >
            AM
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className={mobileTab === 'en' ? 'block' : 'hidden md:block'}>
          <label
            htmlFor={`${baseId}-en`}
            className="mb-1 block text-[11px] font-medium text-stone-500 dark:text-stone-400"
          >
            English (EN)
          </label>
          {multiline ? (
            <textarea
              id={`${baseId}-en`}
              rows={rows}
              value={value.en}
              required={requiredEn}
              placeholder={placeholderEn}
              onChange={(e) => onChange({...value, en: e.target.value})}
              className={inputClass}
            />
          ) : (
            <input
              id={`${baseId}-en`}
              type="text"
              value={value.en}
              required={requiredEn}
              placeholder={placeholderEn}
              onChange={(e) => onChange({...value, en: e.target.value})}
              className={inputClass}
            />
          )}
        </div>

        <div className={mobileTab === 'am' ? 'block' : 'hidden md:block'}>
          <label
            htmlFor={`${baseId}-am`}
            className="mb-1 block text-[11px] font-medium text-stone-500 dark:text-stone-400"
          >
            Amharic (አማርኛ)
          </label>
          {multiline ? (
            <textarea
              id={`${baseId}-am`}
              rows={rows}
              value={value.am}
              placeholder={placeholderAm}
              onChange={(e) => onChange({...value, am: e.target.value})}
              className={inputClass}
            />
          ) : (
            <input
              id={`${baseId}-am`}
              type="text"
              value={value.am}
              placeholder={placeholderAm}
              onChange={(e) => onChange({...value, am: e.target.value})}
              className={inputClass}
            />
          )}
        </div>
      </div>

      {amMissing && (
        <p className="text-[11px] text-amber-700 dark:text-amber-400">
          Amharic is blank — public Amharic mode will fall back to English until filled.
        </p>
      )}
      {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
