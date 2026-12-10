// События приложения для маскота (components/Mascot.tsx): маскот живёт в корневом layout, вне
// комнаты LiveKit и экранов, поэтому о событиях ему сообщают через window.
export type MascotEvent =
  | { type: 'join' }
  | { type: 'leave' }
  | { type: 'reaction'; emoji: string }
  | { type: 'chat' }
  | { type: 'recording'; on: boolean }
  | { type: 'copied' }
  | { type: 'created' }
  | { type: 'ended' }
  | { type: 'lost' }
  | { type: 'error' };

const EVENT = 'meet-mascot';
// Маскот появляется после гидратации, позже экрана, который о себе сообщил: такие события
// дожидаются его, но недолго, иначе он ответил бы на давно ушедший экран.
const PENDING_MS = 3000;

let listeners = 0;
let pending: { event: MascotEvent; at: number }[] = [];

export function emitMascot(event: MascotEvent): void {
  if (listeners === 0) {
    pending.push({ event, at: performance.now() });
    return;
  }
  window.dispatchEvent(new CustomEvent<MascotEvent>(EVENT, { detail: event }));
}

export function onMascot(handler: (event: MascotEvent) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<MascotEvent>).detail);
  window.addEventListener(EVENT, listener);
  listeners += 1;
  const now = performance.now();
  const fresh = pending.filter((p) => now - p.at < PENDING_MS);
  pending = [];
  fresh.forEach((p) => handler(p.event));
  return () => {
    window.removeEventListener(EVENT, listener);
    listeners -= 1;
  };
}
