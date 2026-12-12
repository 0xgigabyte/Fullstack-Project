export function Input({
  id,
  label,
  error,
  hint,
  className = '',
  required = false,
  ...rest
}) {
  const inputId = id || rest.name;

  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-stone-700">
          {label}
          {required && <span className="ml-0.5 text-rose-700">*</span>}
        </label>
      )}
      <input
        id={inputId}
        className={`block h-9 w-full rounded-md border bg-white px-3 text-sm text-stone-900 placeholder:text-stone-400 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500 ${
          error
            ? 'border-rose-400 focus:border-rose-600 focus:ring-rose-100'
            : 'border-hairline focus:border-accent focus:ring-accent/15'
        } ${className}`}
        aria-invalid={Boolean(error)}
        {...rest}
      />
      {error ? (
        <p className="text-xs text-rose-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-stone-500">{hint}</p>
      ) : null}
    </div>
  );
}
