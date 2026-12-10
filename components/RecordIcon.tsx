// В Heroicons нет значка записи; рисуем в том же стиле (solid, 24×24): кольцо с точкой.
export default function RecordIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        d="M12 2.25a9.75 9.75 0 1 0 0 19.5 9.75 9.75 0 0 0 0-19.5ZM4.5 12a7.5 7.5 0 1 1 15 0 7.5 7.5 0 0 1-15 0Z"
        clipRule="evenodd"
      />
      <circle cx="12" cy="12" r="4.5" />
    </svg>
  );
}
