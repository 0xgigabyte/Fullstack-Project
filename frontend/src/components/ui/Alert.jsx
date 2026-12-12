import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const VARIANT_STYLES = {
  error: {
    container: 'border-rose-200 bg-rose-50 text-rose-900',
    icon: AlertCircle,
    iconColor: 'text-rose-700',
  },
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: CheckCircle2,
    iconColor: 'text-emerald-700',
  },
  info: {
    container: 'border-hairline bg-stone-50 text-stone-800',
    icon: Info,
    iconColor: 'text-stone-600',
  },
};

export function Alert({ variant = 'info', title, message, details = [], onDismiss, className = '' }) {
  if (!message && (!details || details.length === 0)) return null;

  const config = VARIANT_STYLES[variant] || VARIANT_STYLES.info;
  const Icon = config.icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`rounded-md border px-3.5 py-2.5 text-sm ${config.container} ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${config.iconColor}`} />
        <div className="min-w-0 flex-1">
          {title && <p className="font-medium leading-5">{title}</p>}
          {message && <p className="leading-5">{message}</p>}
          {details.length > 0 && (
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
              {details.map((item, idx) => (
                <li key={`${item.field || idx}-${idx}`}>
                  {item.field ? <span className="font-medium">{item.field}: </span> : null}
                  {item.message}
                </li>
              ))}
            </ul>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="rounded p-0.5 text-stone-500 transition-colors hover:bg-black/5 hover:text-stone-900"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
