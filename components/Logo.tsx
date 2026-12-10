/* eslint-disable @next/next/no-img-element */
// Готовый SVG-логотип mymeet.ai из дизайн-системы, не перерисовывать.
export default function Logo({ height = 24 }: { height?: number }) {
  return (
    <img
      src="/logo.svg"
      alt="mymeet.ai"
      height={height}
      style={{ height, width: 'auto' }}
      draggable={false}
    />
  );
}
