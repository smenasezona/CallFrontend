'use client';

import { useId, type SVGProps } from 'react';

// В Heroicons нет перечёркнутого микрофона. Собран из MicrophoneIcon (solid) и косой
// черты в том же стиле, что у VideoCameraSlashIcon: черта толщиной 1.5 с просветом
// вокруг, просвет вырезан маской из самого микрофона.
export default function MicrophoneSlashIcon(props: SVGProps<SVGSVGElement>) {
  const mask = useId();
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <mask id={mask}>
        <rect width="24" height="24" fill="white" />
        <path d="M3 3l18 18" stroke="black" strokeWidth="4.5" strokeLinecap="round" />
      </mask>
      <g mask={`url(#${mask})`}>
        <path d="M8.25 4.5a3.75 3.75 0 1 1 7.5 0v8.25a3.75 3.75 0 1 1-7.5 0V4.5Z" />
        <path d="M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.751 6.751 0 0 1-6 6.709v2.291h3a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5h3v-2.291a6.751 6.751 0 0 1-6-6.709v-1.5A.75.75 0 0 1 6 10.5Z" />
      </g>
      <path d="M2.47 2.47a.75.75 0 0 1 1.06 0l18 18a.75.75 0 1 1-1.06 1.06l-18-18a.75.75 0 0 1 0-1.06Z" />
    </svg>
  );
}
