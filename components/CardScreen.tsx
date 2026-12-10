import type { ReactNode } from 'react';
import Logo from './Logo';

// Экран-карточка по центру: «Вы вышли», «Встреча закрыта», «Такой встречи нет», ошибка.
// Логотип сверху, заголовок и содержимое в карточке border-only без тени.
export default function CardScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8">
      <div className="w-full max-w-[960px]">
        <Logo />
      </div>
      <div className="flex w-full max-w-[960px] flex-1 items-center justify-center py-16">
        <div className="w-full max-w-md rounded border border-line bg-canvas p-8">
          <h1 className="text-[32px] font-medium leading-[1.2] tracking-[-0.02em]">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
