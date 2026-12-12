export function Spinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-8 text-sm text-stone-500">
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent"
      />
      <span>{label}</span>
    </div>
  );
}
