import {useRef, useState} from 'react';
import {Download, FileSpreadsheet, Upload} from 'lucide-react';
import {formatPrice} from '../../utils/formatters';
import {buildSampleCsvTemplate} from '../api/csvParser';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminMaterial, CsvImportPreviewRow} from '../types';
import {Modal, StatusBadge} from '../ui';

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
  supplierId: string;
  supplierName: string;
  materials: AdminMaterial[];
  onImported: () => Promise<void>;
}

export function CsvImportModal({
  open,
  onClose,
  supplierId,
  supplierName,
  materials,
  onImported,
}: CsvImportModalProps) {
  const {user, refreshBadges} = useAdminAuth();
  const {showToast} = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [csvText, setCsvText] = useState('');
  const [previewRows, setPreviewRows] = useState<CsvImportPreviewRow[]>([]);
  const [previewing, setPreviewing] = useState(false);
  const [applying, setApplying] = useState(false);

  const handleDownloadTemplate = () => {
    const csv = buildSampleCsvTemplate(materials);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mhf-supplier-prices-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('CSV file exceeds 2 MB limit.', 'error');
      return;
    }
    const text = await file.text();
    setCsvText(text);
    setPreviewRows([]);
  };

  const handlePreview = async () => {
    if (!user || !csvText.trim()) return;
    setPreviewing(true);
    try {
      const rows = await adminApi.prices.previewCsvImport(user, supplierId, csvText);
      setPreviewRows(rows);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to parse CSV.', 'error');
    } finally {
      setPreviewing(false);
    }
  };

  const matchedCount = previewRows.filter((r) => r.matchStatus === 'matched').length;

  const handleApply = async () => {
    if (!user || matchedCount === 0) return;
    setApplying(true);
    try {
      const summary = await adminApi.prices.applyCsvImport(user, supplierId, previewRows);
      await onImported();
      await refreshBadges();
      showToast(
        `CSV applied: ${summary.updatedCount} updated, ${summary.createdCount} added, ${summary.skippedCount} skipped.`,
      );
      setPreviewRows([]);
      setCsvText('');
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import Supplier Prices (CSV)"
      subtitle={`Target supplier: ${supplierName}`}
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
            type="button"
            disabled={!csvText.trim() || previewing}
            onClick={() => void handlePreview()}
            className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-45 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          >
            {previewing ? 'Parsing...' : 'Preview Import'}
          </button>
          <button
            type="button"
            disabled={matchedCount === 0 || applying}
            onClick={() => void handleApply()}
            className="rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A16207] disabled:opacity-45 dark:bg-[#FACC15] dark:text-stone-950"
          >
            {applying ? 'Applying...' : `Apply ${matchedCount} Matched Row(s)`}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs dark:border-stone-800 dark:bg-stone-900/60">
          <div className="space-y-0.5 text-stone-600 dark:text-stone-300">
            <p className="font-semibold text-stone-900 dark:text-white">
              Columns: materialId (or exact English material name), priceETB, inStock, minOrder
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Leading formula characters (=, +, -, @) are neutralized automatically. Excel (.xlsx) import will be added in a future release.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV Template</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-stone-700"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload .csv</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleFilePick(e.target.files?.[0])}
              className="sr-only"
              aria-label="Choose CSV file"
            />
          </div>
        </div>

        <div>
          <label htmlFor="csv-paste-input" className="mb-1 block text-xs font-semibold">
            CSV Content (upload or paste directly)
          </label>
          <textarea
            id="csv-paste-input"
            rows={5}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setPreviewRows([]);
            }}
            placeholder={'materialId,priceETB,inStock,minOrder\nmat-dangote-opc,1480,true,20'}
            className="w-full rounded-lg border border-stone-300 bg-white p-3 font-mono text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          />
        </div>

        {previewRows.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <FileSpreadsheet className="h-4 w-4 text-[#CA8A04] dark:text-[#FACC15]" />
              <span>Preview ({previewRows.length} rows parsed)</span>
            </div>
            <div className="max-h-64 overflow-auto rounded-xl border border-stone-200 dark:border-stone-800">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50 text-stone-600 uppercase dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Material</th>
                    <th className="px-3 py-2">Old</th>
                    <th className="px-3 py-2">New</th>
                    <th className="px-3 py-2">Change</th>
                    <th className="px-3 py-2">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                  {previewRows.map((row) => (
                    <tr key={row.rowNumber}>
                      <td className="px-3 py-2 tabular-nums">{row.rowNumber}</td>
                      <td className="px-3 py-2">
                        <p className="font-semibold">{row.materialName ?? row.rawIdentifier}</p>
                        {row.reason && (
                          <p className="text-[11px] text-red-600 dark:text-red-400">{row.reason}</p>
                        )}
                      </td>
                      <td className="px-3 py-2 tabular-nums">
                        {typeof row.oldPriceETB === 'number'
                          ? formatPrice(row.oldPriceETB, 'en')
                          : '—'}
                      </td>
                      <td className="px-3 py-2 font-semibold tabular-nums">
                        {typeof row.newPriceETB === 'number'
                          ? formatPrice(row.newPriceETB, 'en')
                          : '—'}
                      </td>
                      <td className="px-3 py-2 tabular-nums">
                        {typeof row.changePercent === 'number'
                          ? `${row.changePercent > 0 ? '+' : ''}${row.changePercent}%`
                          : '—'}
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge
                          label={row.matchStatus}
                          variant={
                            row.matchStatus === 'matched'
                              ? 'green'
                              : row.matchStatus === 'unmatched'
                                ? 'amber'
                                : 'red'
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
