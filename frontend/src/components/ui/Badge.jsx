export function Badge({ children, className = 'bg-stone-100 text-stone-700 border-stone-200' }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium leading-4 ${className}`}
    >
      {children}
    </span>
  );
}
