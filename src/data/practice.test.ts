import { describe, expect, it } from 'vitest';
import { BACKEND_BASE, BACKEND_TRACKS } from './backend';
import { ALL_MODULES } from './curriculum';
import { PRACTICE_PROJECTS } from './practice';

const slugs = new Set(ALL_MODULES.map((m) => m.slug));

describe('страницы «Практика» и «Бэкенд»', () => {
  it('модули проектов есть в учебном плане', () => {
    expect(PRACTICE_PROJECTS.flatMap((p) => p.modules).filter((s) => !slugs.has(s))).toEqual([]);
  });
  it('модули этапов бэкенда есть в учебном плане', () => {
    const used = [...BACKEND_BASE, ...BACKEND_TRACKS.flatMap((t) => t.stages.flatMap((s) => s.modules ?? []))];
    expect(used.filter((s) => !slugs.has(s))).toEqual([]);
  });
  it('у источников — https-ссылки', () => {
    const urls = BACKEND_TRACKS.flatMap((t) => t.stages.flatMap((s) => s.resources.map((r) => r.url)));
    expect(urls.filter((u) => !u.startsWith('https://'))).toEqual([]);
  });
});
