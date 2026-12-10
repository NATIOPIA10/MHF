import {useEffect, useState} from 'react';
import {formatPrice} from '../../utils/formatters';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import type {PriceHistoryEntry} from '../types';
import {Modal, StatusBadge} from '../ui';

interface PriceHistoryModalProps {
  open: boolean;
  onClose: () => void;
  materialId: string | null;
  materialName: string;
  supplierId: string | null;
  supplierName: string;
}

export function PriceHistoryModal({
  open,
  onClose,
  materialId,
  materialName,
  supplierId,
  supplierName,
}: PriceHistoryModalProps) {
  const {user} = useAdminAuth();
  const [entries, setEntries] = useState<PriceHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !user || !materialId || !supplierId) return;
    let active = true;
    setLoading(true);
    void adminApi.prices
      .getHistory(user, {materialId, supplierId})
      .then((res) => {
        if (active) setEntries(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [materialId, open, supplierId, user]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Price History"
      subtitle={`${materialName} · ${supplierName}`}
      size="lg"
    >
      {loading ? (
        <p className="py-6 text-center text-xs text-stone-500">Loading price history...</p>
      ) : entries.length === 0 ? (
        <p className="py-6 text-center text-xs text-stone-500">
          No recorded price changes for this material and supplier yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-gradient-to-r from-[#E0F2FE]/55 via-stone-50 to-[#FEF3C7]/55 text-stone-600 uppercase dark:border-stone-800 dark:from-[#FACC15]/[0.07] dark:via-stone-900 dark:to-[#38BDF8]/[0.07] dark:text-stone-400">
                <th className="px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Old Price</th>
                <th className="px-3 py-2.5">New Price</th>
                <th className="px-3 py-2.5">Updated By</th>
                <th className="px-3 py-2.5">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
              {entries.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2.5 text-stone-500 tabular-nums dark:text-stone-400">
                    {new Date(item.changedAt).toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {item.oldPriceETB !== null ? formatPrice(item.oldPriceETB, 'en') : 'Initial'}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-[#0369A1] tabular-nums dark:text-[#FACC15]">
                    {formatPrice(item.newPriceETB, 'en')}
                  </td>
                  <td className="px-3 py-2.5">{item.changedByName}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge
                      label={item.source === 'csv_import' ? 'CSV Import' : 'Manual'}
                      variant={item.source === 'csv_import' ? 'blue' : 'gold'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
