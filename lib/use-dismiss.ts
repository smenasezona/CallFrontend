import { useEffect, type RefObject } from 'react';

/**
 * Закрывает поповер (меню устройств, палитру реакций) по клику вне root и по Escape.
 * onDismiss должен быть стабильным (useCallback или setState), иначе подписка
 * пересоздаётся на каждый рендер.
 */
export function useDismiss(
  open: boolean,
  root: RefObject<HTMLElement | null>,
  onDismiss: () => void,
): void {
  useEffect(() => {
    if (!open) {
      return;
    }
    const onClick = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) {
        onDismiss();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, root, onDismiss]);
}
