import { describe, expect, it } from 'vitest';
import { initTabs, runOp } from './storage-tabs';

describe('storage-tabs', () => {
  it('setItem в A: B получает событие, A — нет', () => {
    const r = runOp(initTabs(2), { tab: 0, area: 'local', kind: 'set', key: 'auth', value: 'u42' });
    expect(r.receivers).toEqual([1]);
    expect(r.state.logs[0]).toEqual([]);
    expect(r.state.logs[1]).toEqual([{ key: 'auth', oldValue: null, newValue: 'u42', area: 'local' }]);
  });
  it('то же значение — тишина с причиной', () => {
    const a = runOp(initTabs(2), { tab: 0, area: 'local', kind: 'set', key: 'k', value: 'a' }).state;
    const r = runOp(a, { tab: 1, area: 'local', kind: 'set', key: 'k', value: 'a' });
    expect(r.changed).toBe(false);
    expect(r.state).toBe(a);
    expect(r.silentReason).toMatch('не изменилось');
  });
  it('removeItem и clear', () => {
    let s = runOp(initTabs(2), { tab: 0, area: 'local', kind: 'set', key: 'k', value: 'a' }).state;
    expect(runOp(s, { tab: 1, area: 'local', kind: 'remove', key: 'нет' }).changed).toBe(false);
    s = runOp(s, { tab: 1, area: 'local', kind: 'remove', key: 'k' }).state;
    expect(s.logs[0]).toEqual([{ key: 'k', oldValue: 'a', newValue: null, area: 'local' }]);
    expect(runOp(s, { tab: 0, area: 'local', kind: 'clear' }).changed).toBe(false);
    s = runOp(s, { tab: 0, area: 'local', kind: 'set', key: 'x', value: '1' }).state;
    const r = runOp(s, { tab: 0, area: 'local', kind: 'clear' });
    expect(r.event).toEqual({ key: null, oldValue: null, newValue: null, area: 'local' });
    expect(r.state.local).toEqual([]);
  });
  it('sessionStorage у вкладки свой, событий нет', () => {
    const r = runOp(initTabs(2), { tab: 1, area: 'session', kind: 'set', key: 'f', value: '1' });
    expect(r.state.session).toEqual([[], [['f', '1']]]);
    expect(r.receivers).toEqual([]);
    expect(r.state.logs).toEqual([[], []]);
  });
});
