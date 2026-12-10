import { describe, expect, it } from 'vitest';
import { bestCaptionsState, captionsState, isCaptionsAgent } from './captions-agent';

describe('isCaptionsAgent', () => {
  it('узнаёт агента по атрибуту mymeet.role', () => {
    expect(isCaptionsAgent({ 'mymeet.role': 'captions' })).toBe(true);
    expect(isCaptionsAgent({ 'mymeet.role': 'other' })).toBe(false);
    expect(isCaptionsAgent({ avatar: 'abc' })).toBe(false);
    expect(isCaptionsAgent(undefined)).toBe(false);
  });
});

describe('captionsState', () => {
  it('читает здоровье распознавания из атрибута, без него connecting', () => {
    expect(captionsState({ 'mymeet.captions.state': 'ok' })).toBe('ok');
    expect(captionsState({ 'mymeet.captions.state': 'error' })).toBe('error');
    expect(captionsState({ 'mymeet.captions.state': 'connecting' })).toBe('connecting');
    expect(captionsState({ 'mymeet.captions.state': 'weird' })).toBe('connecting');
    expect(captionsState({ 'mymeet.role': 'captions' })).toBe('connecting');
    expect(captionsState(undefined)).toBe('connecting');
  });
});

describe('bestCaptionsState', () => {
  it('по нескольким агентам берёт лучшее состояние', () => {
    expect(bestCaptionsState([])).toBe('connecting');
    expect(bestCaptionsState(['connecting'])).toBe('connecting');
    expect(bestCaptionsState(['ok'])).toBe('ok');
    expect(bestCaptionsState(['error'])).toBe('error');
    expect(bestCaptionsState(['connecting', 'ok'])).toBe('ok');
    expect(bestCaptionsState(['error', 'connecting'])).toBe('connecting');
    expect(bestCaptionsState(['error', 'ok'])).toBe('ok');
  });
});
