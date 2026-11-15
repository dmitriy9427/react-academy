import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractInterview, interviewSection } from './interview';

const lesson = `---
title: x
---
## Теория

**Сильный ответ.** не отсюда

## На собеседовании

{/* комментарий шаблона */}
### «Что такое \`x\`?» (и зачем)

**Сильный ответ.** Первая строка.
- пункт

**Слабый ответ, который часто дают:** «никак».

**Уточнения интервьюера:** «а если…?» — так.

### «Что выведет код?»

\`\`\`js
console.log(1);
\`\`\`

**Сильный ответ.**
- \`1\`

<Callout type="interview" title="Врезка">
**Сильный ответ.** не часть вопроса
</Callout>

<Cheatsheet>
- шпаргалка
</Cheatsheet>
`;

describe('extractInterview', () => {
  const qs = extractInterview('01-js/99-demo', lesson);

  it('находит все вопросы раздела и только их', () => {
    expect(qs.map((q) => q.question)).toEqual(['Что такое `x`?', 'Что выведет код?']);
  });

  it('делит вопрос на части по меткам', () => {
    expect(qs[0]).toMatchObject({
      lessonId: '01-js/99-demo',
      hint: '(и зачем)',
      strong: 'Первая строка.\n- пункт',
      weak: '«никак».',
      followups: '«а если…?» — так.',
    });
    expect(qs[0].prompt).toBeUndefined();
  });

  it('условие до сильного ответа — prompt; слабый ответ и уточнения необязательны', () => {
    expect(qs[1].prompt).toBe('```js\nconsole.log(1);\n```');
    expect(qs[1].strong).toBe('- `1`');
    expect(qs[1].weak).toBeUndefined();
    expect(qs[1].followups).toBeUndefined();
  });

  it('id стабилен и не зависит от порядка вопросов', () => {
    const swapped = lesson.replace('### «Что такое', '### «Иной вопрос»\n\n**Сильный ответ.** а\n\n### «Что такое');
    const again = extractInterview('01-js/99-demo', swapped);
    expect(again.find((q) => q.question === 'Что выведет код?')!.id).toBe(qs[1].id);
    expect(new Set(again.map((q) => q.id)).size).toBe(again.length);
  });

  it('урок без раздела — пустой список; вопрос без сильного ответа — ошибка', () => {
    expect(extractInterview('a/b', '## Теория\n\nтекст')).toEqual([]);
    expect(() => extractInterview('a/b', '## На собеседовании\n\n### «Вопрос»\n\nтекст\n')).toThrow(/Сильный ответ/);
    expect(() => extractInterview('a/b', '## На собеседовании\n\n### Вопрос без ёлочек\n')).toThrow(/ёлочках/);
  });
});

describe('разделы «На собеседовании» в уроках', () => {
  const files = globSync('content/*/*.mdx').sort();
  const all = files.flatMap((file) => {
    const lessonId = file.match(/content\/(.+)\.mdx$/)![1];
    return extractInterview(lessonId, readFileSync(file, 'utf8'));
  });

  it('у каждого урока с разделом 4–6 вопросов в одном формате', () => {
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      if (!interviewSection(src)) continue;
      const n = extractInterview(file, src).length;
      expect(n, file).toBeGreaterThanOrEqual(4);
      expect(n, file).toBeLessThanOrEqual(6);
    }
  });

  it('у вопросов уникальные id', () => {
    expect(all.length).toBeGreaterThan(150);
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
  });

  it('в тексте ответов нет JSX-компонентов (тренажёр показывает чистый markdown)', () => {
    const jsx = all.filter((q) => /^<[A-Z]/m.test([q.prompt, q.strong, q.weak, q.followups].join('\n')));
    expect(jsx.map((q) => q.id)).toEqual([]);
  });
});
