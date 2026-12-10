'use client';

import { createContext, type CSSProperties } from 'react';
import { UserIcon } from '@heroicons/react/24/solid';
import { avatarColors } from '../lib/avatar';

// Свой цвет, выданный сервером вместе с токеном (см. MeetingRoom): атрибуты локального
// участника появляются только после подключения, и аватар бы сменился.
export const OwnAvatarColor = createContext<number | null>(null);

// Схематичный силуэт участника для плитки без видео: квадрат с радиусом 4 и
// иконкой Heroicons Solid. Цвет — номер в палитре lib/avatar.ts, уникальный в комнате.
// Размер считается от плитки, см. .meet-avatar в app/globals.css.
// Имя участника подписано в метаданных плитки.
export default function Avatar({ color }: { color: number }) {
  return (
    <div className="meet-avatar" style={avatarColors(color) as CSSProperties} aria-hidden="true">
      <UserIcon />
    </div>
  );
}
