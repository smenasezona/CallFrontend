/* eslint-disable @next/next/no-img-element */
// Готовый SVG-логотип mymeet.ai из дизайн-системы, не перерисовывать.
// logo-dark.svg — тот же файл, надпись цветом ink тёмной темы (tailwind.config.ts).
export default function Logo({ height = 24 }: { height?: number }) {
  return (
    <picture>
      <source srcSet="/logo-dark.svg" media="(prefers-color-scheme: dark)" />
      <img
        src="/logo.svg"
        alt="mymeet.ai"
        height={height}
        style={{ height, width: 'auto' }}
        draggable={false}
      />
    </picture>
  );
}
