import { describe, expect, it } from 'vitest';
import { corsCheck, needsPreflight, type ServerReply } from './cors';
import { createJar, registrableDomain, siteOf, defaultPath, pathMatch } from './cookies';

const O = 'https://shop.example';
const API = 'https://api.other.example/orders';
const srv = (pf: ServerReply, res: ServerReply) => {
  const calls: string[] = [];
  const fn = (r: { method: string }) => {
    calls.push(r.method);
    return r.method === 'OPTIONS' ? pf : res;
  };
  return { fn, calls };
};
const allow = { 'access-control-allow-origin': O };

describe('corsCheck', () => {
  it('свой origin — без проверок', () => {
    const s = srv({ status: 404, headers: {} }, { status: 200, headers: { 'x-a': '1' } });
    const r = corsCheck(O, { url: O + '/api', method: 'PUT', headers: { 'Content-Type': 'application/json' } }, s.fn);
    expect(r).toMatchObject({ crossOrigin: false, preflight: false, ok: true });
    expect(s.calls).toEqual(['PUT']);
  });
  it('простой GET без Allow-Origin: запрос ушёл, ответ спрятан', () => {
    const s = srv({ status: 204, headers: {} }, { status: 200, headers: {} });
    const r = corsCheck(O, { url: API, method: 'GET' }, s.fn);
    expect(r).toMatchObject({ preflight: false, sent: true, ok: false, reason: 'origin', failedAt: 'response' });
    expect(r.console).toContain("No 'Access-Control-Allow-Origin'");
  });
  it('JSON: preflight с заголовками, потом запрос', () => {
    const s = srv(
      { status: 204, headers: { ...allow, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'Content-Type' } },
      { status: 201, headers: { ...allow, 'content-type': 'application/json', 'x-total': '5' } },
    );
    const r = corsCheck(O, { url: API, method: 'POST', headers: { 'Content-Type': 'application/json' } }, s.fn);
    expect(s.calls).toEqual(['OPTIONS', 'POST']);
    expect(r.preflightHeaders).toEqual({ origin: O, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' });
    expect(r).toMatchObject({ ok: true, visibleHeaders: ['content-type'] });
  });
  it('preflight 405 — запрос не уходит', () => {
    const s = srv({ status: 405, headers: allow }, { status: 200, headers: allow });
    const r = corsCheck(O, { url: API, method: 'DELETE' }, s.fn);
    expect(r).toMatchObject({ sent: false, reason: 'preflight-status' });
    expect(s.calls).toEqual(['OPTIONS']);
  });
  it('метод и заголовок не разрешены', () => {
    const pf = { status: 204, headers: { ...allow, 'access-control-allow-methods': 'GET, POST' } };
    expect(corsCheck(O, { url: API, method: 'PUT' }, srv(pf, pf).fn).reason).toBe('method');
    const r = corsCheck(O, { url: API, method: 'GET', headers: { 'X-Id': '1' } }, srv(pf, pf).fn);
    expect(r.reason).toBe('header');
    expect(r.console).toContain('Request header field x-id');
  });
  it('звёздочки работают только без credentials, Authorization звёздочкой не покрыт', () => {
    const star = { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': '*', 'access-control-allow-headers': '*' } };
    expect(corsCheck(O, { url: API, method: 'PATCH', headers: { 'X-Id': '1' } }, srv(star, star).fn).ok).toBe(true);
    expect(corsCheck(O, { url: API, method: 'GET', headers: { Authorization: 'Bearer t' } }, srv(star, star).fn).reason).toBe('header');
    expect(corsCheck(O, { url: API, method: 'GET', credentials: 'include' }, srv(star, star).fn).reason).toBe('credentials');
  });
  it('credentials: нужен точный origin и Allow-Credentials: true', () => {
    const noCred = { status: 200, headers: allow };
    expect(corsCheck(O, { url: API, method: 'GET', credentials: 'include' }, srv(noCred, noCred).fn)).toMatchObject({ reason: 'credentials', sent: true });
    const ok = { status: 200, headers: { ...allow, 'access-control-allow-credentials': 'true' } };
    expect(corsCheck(O, { url: API, method: 'GET', credentials: 'include' }, srv(ok, ok).fn).ok).toBe(true);
    const other = { status: 200, headers: { 'access-control-allow-origin': 'https://evil.example' } };
    expect(corsCheck(O, { url: API, method: 'GET' }, srv(other, other).fn).reason).toBe('origin');
  });
  it('Expose-Headers открывает заголовки', () => {
    const res = { status: 200, headers: { ...allow, 'x-total-count': '3', 'access-control-expose-headers': 'X-Total-Count', etag: '"1"' } };
    expect(corsCheck(O, { url: API, method: 'GET' }, srv(res, res).fn).visibleHeaders).toEqual(['x-total-count']);
  });
  it('needsPreflight', () => {
    expect(needsPreflight({ method: 'post', headers: { 'content-type': 'text/plain; charset=utf-8' } })).toBe(false);
    expect(needsPreflight({ method: 'GET', headers: { Authorization: 'x' } })).toBe(true);
  });
});

describe('куки', () => {
  it('сайт: eTLD+1 и схема', () => {
    expect(registrableDomain('a.b.github.io')).toBe('b.github.io');
    expect(registrableDomain('www.shop.co.uk')).toBe('shop.co.uk');
    expect(registrableDomain('api.shop.example')).toBe('shop.example');
    expect(registrableDomain('localhost')).toBe('localhost');
    expect(siteOf('http://shop.example')).not.toBe(siteOf('https://shop.example'));
  });
  it('путь по умолчанию и совпадение пути', () => {
    expect(defaultPath('/account/login')).toBe('/account');
    expect(defaultPath('/login')).toBe('/');
    expect(pathMatch('/admin/users', '/admin')).toBe(true);
    expect(pathMatch('/administrator', '/admin')).toBe(false);
  });
  it('SameSite: Strict, Lax и None на межсайтовых запросах', () => {
    const jar = createJar();
    const url = 'https://bank.example/';
    jar.set('s=1; SameSite=Strict', url, 0);
    jar.set('l=1; SameSite=Lax', url, 0);
    jar.set('d=1', url, 0);
    jar.set('n=1; SameSite=None; Secure', url, 0);
    const base = { url, from: 'https://evil.example/', now: 1 };
    expect(jar.header({ ...base, kind: 'navigation' })).toBe('l=1; d=1; n=1');
    expect(jar.header({ ...base, kind: 'navigation', method: 'POST' })).toBe('n=1');
    expect(jar.header({ ...base, kind: 'subresource' })).toBe('n=1');
    expect(jar.header({ ...base, from: url, kind: 'subresource', method: 'POST' })).toBe('s=1; l=1; d=1; n=1');
  });
  it('отказы при установке и удаление', () => {
    const jar = createJar();
    expect(jar.set('a=1; Domain=other.example', 'https://shop.example/', 0).ok).toBe(false);
    expect(jar.set('a=1; Domain=example', 'https://shop.example/', 0).ok).toBe(false);
    expect(jar.set('a=1; SameSite=None', 'https://shop.example/', 0).ok).toBe(false);
    expect(jar.set('a=1; Secure', 'http://shop.example/', 0).ok).toBe(false);
    jar.set('a=1; Max-Age=60', 'https://shop.example/', 0);
    expect(jar.header({ url: 'https://shop.example/', from: 'https://shop.example/', kind: 'navigation', now: 59 })).toBe('a=1');
    expect(jar.header({ url: 'https://shop.example/', from: 'https://shop.example/', kind: 'navigation', now: 60 })).toBe('');
    jar.set('a=1', 'https://shop.example/', 0);
    jar.set('a=1; Max-Age=0', 'https://shop.example/', 0);
    expect(jar.all()).toEqual([]);
  });
  it('Domain открывает поддомены, без него — только свой хост; HttpOnly скрыт от скрипта', () => {
    const jar = createJar();
    jar.set('wide=1; Domain=shop.example; HttpOnly', 'https://shop.example/', 0);
    jar.set('host=1', 'https://shop.example/', 0);
    const req = { url: 'https://api.shop.example/', from: 'https://shop.example/', kind: 'subresource' as const, now: 1 };
    expect(jar.header(req)).toBe('wide=1');
    expect(jar.header({ ...req, url: 'https://shop.example/', script: true })).toBe('host=1');
  });
});
