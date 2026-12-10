import { describe, expect, it } from 'vitest';
import { createJoinGate, MIN_GAP_MS, sinkIdOf } from './join-sound';

describe('createJoinGate', () => {
  it('новый участник даёт звук', () => {
    const gate = createJoinGate();
    expect(gate.joined('PA_1', 0)).toBe(true);
  });

  it('за тех, кто уже был в комнате, звука нет', () => {
    const gate = createJoinGate();
    gate.present(['PA_1', 'PA_2']);
    expect(gate.joined('PA_1', 0)).toBe(false);
    expect(gate.joined('PA_2', 0)).toBe(false);
    expect(gate.joined('PA_3', 0)).toBe(true);
  });

  it('повторное событие за ту же сессию после переподключения молчит', () => {
    const gate = createJoinGate();
    expect(gate.joined('PA_1', 0)).toBe(true);
    expect(gate.joined('PA_1', MIN_GAP_MS * 10)).toBe(false);
  });

  it('вышел и вернулся с новым sid: звук снова', () => {
    const gate = createJoinGate();
    expect(gate.joined('PA_1', 0)).toBe(true);
    expect(gate.joined('PA_1b', MIN_GAP_MS)).toBe(true);
  });

  it('пачка входов даёт один звук, следующий не раньше MIN_GAP_MS', () => {
    const gate = createJoinGate();
    expect(gate.joined('PA_1', 1000)).toBe(true);
    expect(gate.joined('PA_2', 1100)).toBe(false);
    expect(gate.joined('PA_3', 1000 + MIN_GAP_MS - 1)).toBe(false);
    expect(gate.joined('PA_4', 1000 + MIN_GAP_MS)).toBe(true);
  });

  it('вошедший в паузу между звуками запомнен: после переподключения за него не звеним', () => {
    const gate = createJoinGate();
    expect(gate.joined('PA_1', 0)).toBe(true);
    expect(gate.joined('PA_2', 100)).toBe(false);
    expect(gate.joined('PA_2', MIN_GAP_MS * 10)).toBe(false);
  });
});

describe('sinkIdOf', () => {
  it('системное устройство — пустая строка', () => {
    expect(sinkIdOf(undefined)).toBe('');
    expect(sinkIdOf('')).toBe('');
    expect(sinkIdOf('default')).toBe('');
  });

  it('выбранное устройство уходит как есть', () => {
    expect(sinkIdOf('a1b2c3')).toBe('a1b2c3');
  });
});
