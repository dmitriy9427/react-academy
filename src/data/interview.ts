// Сборщик вопросов тренажёра: разбирает раздел «На собеседовании» урока.
// Вызывается при сборке (плагин `virtual:interview` в vite.config.ts) — в браузер уходит готовый HTML.
//
// Формат раздела (docs/TEMPLATE.md):
//   ## На собеседовании
//   ### «Вопрос» (необязательное пояснение)
//   …условие (код и т. п.) — необязательно…
//   **Сильный ответ.** …
//   **Слабый ответ, который часто дают:** …
//   **Уточнения интервьюера:** …
//   <Cheatsheet> — конец раздела (или следующий заголовок ##); врезки <Callout> внутри раздела пропускаются

/** Вопрос в исходном виде: поля — markdown. */
export interface RawInterviewQuestion {
  /** Стабильный ключ прогресса: «01-js/02-closures#k3x9a» — хэш текста вопроса. */
  id: string;
  lessonId: string;
  /** Текст вопроса без кавычек-ёлочек. */
  question: string;
  /** Пояснение после закрывающей «»», например «(и/или „свой Promise“)». */
  hint?: string;
  /** Условие между заголовком и сильным ответом (код «что выведет?»). */
  prompt?: string;
  strong: string;
  weak?: string;
  followups?: string;
}

const LABELS = {
  strong: /^\*\*Сильный ответ\.\*\*[ \t]*/m,
  weak: /^\*\*Слабый ответ, который часто дают:\*\*[ \t]*/m,
  followups: /^\*\*Уточнения интервьюера:\*\*[ \t]*/m,
} as const;

/** Короткий стабильный хэш (djb2) — id вопроса не зависит от его места в разделе. */
function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** Текст раздела «На собеседовании» без заголовка или null, если раздела нет. */
export function interviewSection(source: string): string | null {
  const start = source.search(/^## На собеседовании[ \t]*$/m);
  if (start < 0) return null;
  const body = source.slice(start).replace(/^.*\n/, '');
  const end = body.search(/^## |^<Cheatsheet/m);
  return (end < 0 ? body : body.slice(0, end))
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    // врезки (<Callout>…</Callout>) в разделе — для урока, а не часть ответа
    .replace(/^<([A-Z]\w*)[\s\S]*?^<\/\1>[ \t]*$/gm, '')
    .replace(/^<[A-Z][^\n]*\/>[ \t]*$/gm, '');
}

export function extractInterview(lessonId: string, source: string): RawInterviewQuestion[] {
  const section = interviewSection(source);
  if (!section) return [];
  const blocks = section.split(/^### /m).slice(1);
  return blocks.map((block) => {
    const nl = block.indexOf('\n');
    const heading = (nl < 0 ? block : block.slice(0, nl)).trim();
    const body = nl < 0 ? '' : block.slice(nl + 1);
    const title = heading.match(/^«(.+)»\s*(.*)$/);
    if (!title) throw new Error(`${lessonId}: вопрос должен быть в «ёлочках»: ### ${heading}`);

    // Позиции меток; текст части — от её метки до следующей.
    const found = (Object.keys(LABELS) as (keyof typeof LABELS)[])
      .map((key) => {
        const m = LABELS[key].exec(body);
        return m ? { key, at: m.index, from: m.index + m[0].length } : null;
      })
      .filter((x) => x !== null)
      .sort((a, b) => a.at - b.at);
    const part: Partial<Record<keyof typeof LABELS, string>> = {};
    found.forEach((f, i) => {
      part[f.key] = body.slice(f.from, found[i + 1]?.at ?? body.length).trim();
    });
    if (!part.strong) throw new Error(`${lessonId}: нет «**Сильный ответ.**» в вопросе «${title[1]}»`);

    const prompt = body.slice(0, found[0].at).trim();
    return {
      id: `${lessonId}#${hash(title[1])}`,
      lessonId,
      question: title[1],
      ...(title[2] ? { hint: title[2] } : {}),
      ...(prompt ? { prompt } : {}),
      strong: part.strong,
      ...(part.weak ? { weak: part.weak } : {}),
      ...(part.followups ? { followups: part.followups } : {}),
    };
  });
}
