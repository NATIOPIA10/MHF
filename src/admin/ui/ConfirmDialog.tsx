import {AlertTriangle} from 'lucide-react';
import {Modal} from './DrawerModal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="min-h-[42px] rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] disabled:opacity-50 sm:min-h-[38px] dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={loading}
            className={`min-h-[42px] rounded-lg px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-50 sm:min-h-[38px] ${
              destructive
                ? 'bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500'
                : 'bg-[#CA8A04] hover:bg-[#0284C7] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        {destructive && (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
            <AlertTriangle className="h-4 w-4" />
          </div>
        )}
        <p className="text-sm leading-relaxed text-stone-700 dark:text-stone-300">{message}</p>
      </div>
    </Modal>
  );
}

interface ConfirmDeleteProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  itemLabel: string;
  warningText?: string;
  permanent?: boolean;
  loading?: boolean;
}

export function ConfirmDelete({
  open,
  onClose,
  onConfirm,
  itemLabel,
  warningText,
  permanent = false,
  loading = false,
}: ConfirmDeleteProps) {
  const baseMessage = permanent
    ? `Permanently delete "${itemLabel}"? This action cannot be undone.`
    : `Move "${itemLabel}" to archive? You can restore soft-deleted items later.`;
  const message = warningText ? `${warningText} ${baseMessage}` : baseMessage;

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={onConfirm}
      title={permanent ? 'Confirm permanent delete' : 'Confirm delete'}
      message={message}
      confirmLabel={permanent ? 'Delete permanently' : 'Delete'}
      destructive
      loading={loading}
    />
  );
}
