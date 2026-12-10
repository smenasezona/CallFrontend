// Идентификатор комнаты: xxx-xxxx-xxx строчными латинскими буквами без l и o,
// их путают с 1 и 0 при диктовке. 24^10 вариантов, подобрать перебором нереально.
const ALPHABET = 'abcdefghijkmnpqrstuvwxyz';
const PATTERN = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;

export function isRoomId(value: string): boolean {
  return PATTERN.test(value) && !/[lo]/.test(value);
}

export function generateRoomId(): string {
  const chars: string[] = [];
  const bytes = new Uint8Array(32);
  while (chars.length < 10) {
    crypto.getRandomValues(bytes);
    for (const b of bytes) {
      // 240 = 10 * 24: отбрасываем хвост, чтобы буквы выпадали равновероятно
      if (b < 240 && chars.length < 10) {
        chars.push(ALPHABET[b % ALPHABET.length]);
      }
    }
  }
  return `${chars.slice(0, 3).join('')}-${chars.slice(3, 7).join('')}-${chars.slice(7, 10).join('')}`;
}
