import { CheckCircle2, Info, X, AlertCircle, AlertTriangle } from 'lucide-react';
import type { ToastMessage } from '../types/bugsight';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      id="toast-container"
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2 sm:right-6 sm:bottom-6"
    >
      {toasts.map((toast) => {
        const tone = toast.tone ?? 'success';
        const Icon =
          tone === 'error'
            ? AlertCircle
            : tone === 'warning'
              ? AlertTriangle
              : tone === 'info'
                ? Info
                : CheckCircle2;

        const toneClass =
          tone === 'error'
            ? 'border-rose-500/40 bg-[#18131A] text-rose-100'
            : tone === 'warning'
              ? 'border-amber-500/45 bg-[#1B1710] text-amber-100'
              : tone === 'info'
                ? 'border-sky-500/40 bg-[#111923] text-sky-100'
                : 'border-emerald-500/40 bg-[#101C18] text-emerald-100';

        const iconClass =
          tone === 'error'
            ? 'text-rose-400'
            : tone === 'warning'
              ? 'text-amber-400'
              : tone === 'info'
                ? 'text-sky-400'
                : 'text-emerald-400';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md ${toneClass}`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${iconClass}`} />
            <div className="min-w-0">
              <p className="font-semibold">{toast.text}</p>
              {toast.detail && (
                <p className="mt-0.5 text-xs text-slate-200">{toast.detail}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="ml-1 rounded p-0.5 opacity-70 hover:bg-white/10 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
