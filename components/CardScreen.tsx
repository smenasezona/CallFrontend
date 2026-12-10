import type { ReactNode } from 'react';
import Logo from './Logo';

// Экран-карточка по центру: «Вы вышли», «Встреча закрыта», «Такой встречи нет», ошибка.
// Логотип сверху, заголовок и содержимое в карточке border-only без тени.
export default function CardScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 sm:px-8">
      <header className="flex h-20 w-full max-w-[1120px] items-center">
        <Logo />
      </header>
      <div className="flex w-full max-w-[1120px] flex-1 items-center justify-center py-16">
        <div className="w-full max-w-md rounded border border-line bg-canvas p-8">
          <h1 className="text-h2-sm">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
