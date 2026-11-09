import { describe, expect, it } from 'vitest';
import { connectionPhases, muxTimeline, slowStartRounds, type ConnOptions } from './net';

const base: ConnOptions = { rtt: 100, dnsCached: false, reused: false, proto: 'tls13', serverMs: 0, size: 10_000 };

describe('connectionPhases', () => {
  it('первый заход по TLS 1.3: DNS + TCP + TLS + запрос = 4 круга', () => {
    const r = connectionPhases(base);
    expect(r.phases.map((p) => p.kind)).toEqual(['dns', 'tcp', 'tls', 'wait', 'download']);
    expect(r.ttfb).toBe(400);
    expect(r.rtts).toBe(4);
  });
  it('TLS 1.2 на круг дольше, HTTP без TLS — на круг короче', () => {
    expect(connectionPhases({ ...base, proto: 'tls12' }).ttfb).toBe(500);
    expect(connectionPhases({ ...base, proto: 'http' }).ttfb).toBe(300);
  });
  it('0-RTT убирает круг TLS, HTTP/3 совмещает TCP и TLS', () => {
    expect(connectionPhases({ ...base, proto: 'tls13-0rtt' }).ttfb).toBe(300);
    expect(connectionPhases({ ...base, proto: 'h3' }).ttfb).toBe(300);
    expect(connectionPhases({ ...base, proto: 'h3-0rtt' }).ttfb).toBe(200);
  });
  it('DNS в кэше и открытое соединение', () => {
    expect(connectionPhases({ ...base, dnsCached: true }).ttfb).toBe(300);
    const reused = connectionPhases({ ...base, reused: true, serverMs: 30 });
    expect(reused.phases.map((p) => p.kind)).toEqual(['wait', 'download']);
    expect(reused.ttfb).toBe(130);
  });
  it('фазы идут встык, время сервера входит в ожидание', () => {
    const r = connectionPhases({ ...base, serverMs: 50 });
    r.phases.slice(1).forEach((p, i) => expect(p.start).toBe(r.phases[i].end));
    expect(r.phases[3].end - r.phases[3].start).toBe(150);
  });
  it('медленный старт: 14 600 байт за круг, потом окно удваивается', () => {
    expect(slowStartRounds(14_600)).toBe(1);
    expect(slowStartRounds(14_601)).toBe(2);
    expect(slowStartRounds(43_800)).toBe(2);
    expect(slowStartRounds(100_000)).toBe(3);
    expect(connectionPhases({ ...base, size: 100_000 }).total).toBe(600);
  });
});

describe('muxTimeline', () => {
  it('HTTP/1.1: 12 файлов — два захода по 6 соединениям', () => {
    const r = muxTimeline({ rtt: 100, protocol: 'h1', files: 12, downloadMs: 10 });
    expect(r.connections).toBe(6);
    expect(r.total).toBe(200 + 2 * 110);
    expect(r.rows[6].phases[0].kind).toBe('queue');
  });
  it('HTTP/2: одно соединение, все запросы сразу', () => {
    const r = muxTimeline({ rtt: 100, protocol: 'h2', files: 12, downloadMs: 10 });
    expect(r.connections).toBe(1);
    expect(r.total).toBe(310);
    expect(r.rows.filter((row) => row.phases.some((p) => p.kind === 'tcp'))).toHaveLength(1);
  });
});
