// Звук «кто-то вошёл» в комнате. Файла нет: два коротких тона синтезирует Web Audio, поэтому
// нечего грузить и нечему не успеть к первому входу. Подписка на комнату и жизнь AudioContext
// в components/JoinSound.tsx, здесь правило «когда играть» и сам звук.

/** Чаще этого не играем: пачка входов (начало большой встречи) даёт один сигнал, а не трель. */
export const MIN_GAP_MS = 1500;

/**
 * Решает, играть ли звук на событие ParticipantConnected.
 *
 * Участника узнаём по sid его сессии, и за одну сессию звук один. Это нужно из-за полного
 * переподключения: после него livekit-client заново присылает ParticipantConnected за всех, кто
 * и так был в комнате, а sid у них прежний. Кто вышел и вернулся, получает новый sid и звук.
 */
export function createJoinGate(minGapMs: number = MIN_GAP_MS) {
  const known = new Set<string>();
  let lastPlayed = -Infinity;

  return {
    /** Уже в комнате на момент нашего входа: события за них не было, звука тоже не будет. */
    present(sids: Iterable<string>): void {
      for (const sid of sids) {
        known.add(sid);
      }
    },
    /** Пришло событие входа в момент now (мс): true, если пора играть. */
    joined(sid: string, now: number): boolean {
      if (known.has(sid)) {
        return false;
      }
      known.add(sid);
      if (now - lastPlayed < minGapMs) {
        return false;
      }
      lastPlayed = now;
      return true;
    },
  };
}

/**
 * Устройство вывода комнаты в виде sinkId для AudioContext. Системное устройство у него пустая
 * строка: 'default' из списка устройств Chrome, с которым работают аудиоэлементы, он не принимает.
 */
export function sinkIdOf(deviceId: string | undefined): string {
  return !deviceId || deviceId === 'default' ? '' : deviceId;
}

// Ми и ля второй октавы: восходящая кварта читается как «пришёл», а не как ошибка.
const NOTES_HZ = [659.25, 880];
const NOTE_STEP_S = 0.12;
const NOTE_LENGTH_S = 0.35;
// Заметно тише голоса: сигнал не должен перебивать говорящего.
const PEAK_GAIN = 0.15;
const ATTACK_S = 0.01;

/** Ставит звук в очередь контекста. Контекст должен быть в состоянии running. */
export function playJoinSound(ctx: AudioContext): void {
  const start = ctx.currentTime + 0.02;
  NOTES_HZ.forEach((hz, i) => {
    const at = start + i * NOTE_STEP_S;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = hz;
    // Короткая атака вместо скачка, иначе в начале ноты слышен щелчок.
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(PEAK_GAIN, at + ATTACK_S);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + NOTE_LENGTH_S);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(at);
    oscillator.stop(at + NOTE_LENGTH_S);
  });
}
