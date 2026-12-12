const VARIANTS = {
  primary:
    'bg-accent text-white border-accent hover:bg-accent-hover focus-visible:ring-accent disabled:opacity-50',
  secondary:
    'bg-white text-stone-800 border-hairline hover:bg-stone-50 focus-visible:ring-stone-400 disabled:bg-stone-100 disabled:text-stone-400',
  danger:
    'bg-rose-700 text-white border-rose-700 hover:bg-rose-800 focus-visible:ring-rose-600 disabled:opacity-50',
  ghost:
    'bg-transparent text-stone-700 border-transparent hover:bg-stone-100 hover:text-stone-900 focus-visible:ring-stone-400',
};

const SIZES = {
  sm: 'h-8 px-2.5 text-xs',
  md: 'h-9 px-3.5 text-sm',
  lg: 'h-10 px-4 text-sm',
};

export function Button({
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
