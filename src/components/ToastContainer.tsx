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
            ? 'border-red-500/45 bg-[#111720] text-red-100 shadow-[0_12px_28px_-8px_rgba(127,29,29,0.5)]'
            : tone === 'warning'
              ? 'border-amber-500/45 bg-[#111720] text-amber-100 shadow-[0_12px_28px_-8px_rgba(120,53,15,0.45)]'
              : tone === 'info'
                ? 'border-slate-700 bg-[#111720] text-slate-100 shadow-[0_12px_28px_-8px_rgba(6,78,59,0.35)]'
                : 'border-emerald-500/45 bg-[#111720] text-emerald-100 shadow-[0_12px_28px_-8px_rgba(6,78,59,0.5)]';

        const iconClass =
          tone === 'error'
            ? 'text-red-400'
            : tone === 'warning'
              ? 'text-amber-300'
              : tone === 'info'
                ? 'text-emerald-400'
                : 'text-emerald-400';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${toneClass}`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${iconClass}`} />
            <div className="min-w-0">
              <p className="font-semibold text-slate-50">{toast.text}</p>
              {toast.detail && (
                <p className="mt-0.5 text-xs text-slate-200">{toast.detail}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="ml-1 inline-flex min-h-[28px] min-w-[28px] shrink-0 items-center justify-center rounded text-slate-300 transition-colors hover:bg-slate-800 hover:text-white motion-reduce:transition-none cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
