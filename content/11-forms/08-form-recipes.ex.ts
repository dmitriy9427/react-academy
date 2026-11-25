import { exercise, playground, quiz } from '../../src/data/types';

// Приёмы форм из практики на React Hook Form 7.92 + zod 4.6 (env 'react'): зависимые списки, форма по конфигурации,
// загрузка файла, маска телефона, отправка только изменённого. Данные — из `@academy/api` (гео, товары, проверка логина).

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 1. Зависимые списки: страна → регион → город
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const GEO_IMPORTS = `
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@academy/api';
`;

const USE_OPTIONS_STARTER = `
// ── hooks/useOptions.js — список вариантов, который зависит от выбранного «родителя» ──────────────────
//   load(parent) возвращает промис со списком; пока parent пустой — списка нет ({ status: 'idle', items: [] }).
//   ТУТ ОШИБКА: ответ устаревшего запроса тоже кладётся в состояние — допиши защиту (флаг в эффекте).
function useOptions(load, parent) {
  const [state, setState] = useState({ status: 'idle', items: [] });
  useEffect(() => {
    if (!parent) {
      setState({ status: 'idle', items: [] });
      return;
    }
    setState({ status: 'loading', items: [] });
    load(parent).then((items) => {
      setState({ status: 'ready', items });
    });
  }, [parent]);
  return state;
}
`;

const USE_OPTIONS_SOLUTION = `
// ── hooks/useOptions.js ───────────────────────────────────────────────────────────────────────────
function useOptions(load, parent) {
  const [state, setState] = useState({ status: 'idle', items: [] });
  useEffect(() => {
    if (!parent) {
      setState({ status: 'idle', items: [] });
      return;
    }
    let ignore = false; // «этот запрос уже не нужен»: родитель сменился или компонент ушёл
    setState({ status: 'loading', items: [] });
    load(parent).then((items) => {
      if (!ignore) setState({ status: 'ready', items });
    });
    return () => {
      ignore = true;
    };
  }, [parent]);
  return state;
}
`;

const ADDRESS_STARTER = `
// ── ui/AddressForm.jsx — три связанных списка ────────────────────────────────────────────────────
//   Допиши: (1) region и city выключены (disabled), пока выше не выбрано; (2) смена страны сбрасывает регион и город,
//   смена региона — город (resetField в опции onChange у register); (3) без выбора города отправить нельзя.
export default function AddressForm({ onSubmit }) {
  const { register, handleSubmit, watch, resetField, formState: { errors } } = useForm({
    defaultValues: { country: '', region: '', city: '' },
  });
  const country = watch('country');
  const region = watch('region');
  const countries = useOptions(() => api.geo.countries(), 'all');
  const regions = useOptions((c) => api.geo.regions(c), country);
  const cities = useOptions((r) => api.geo.cities(r), region);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <label htmlFor="country">Страна</label>
      <select id="country" {...register('country')}>
        <option value="">Выберите страну</option>
        {countries.items.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
      </select>

      <label htmlFor="region">Регион</label>
      <select id="region" {...register('region')}>
        <option value="">Выберите регион</option>
        {regions.items.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
      </select>

      <label htmlFor="city">Город</label>
      <select id="city" {...register('city')}>
        <option value="">Выберите город</option>
        {cities.items.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
      </select>
      {errors.city && <p role="alert">{errors.city.message}</p>}

      <button type="submit">Сохранить</button>
    </form>
  );
}
`;

const ADDRESS_SOLUTION = `
// ── ui/AddressForm.jsx ────────────────────────────────────────────────────────────────────────────
export default function AddressForm({ onSubmit }) {
  const { register, handleSubmit, watch, resetField, formState: { errors } } = useForm({
    defaultValues: { country: '', region: '', city: '' },
  });
  const country = watch('country');
  const region = watch('region');
  const countries = useOptions(() => api.geo.countries(), 'all');
  const regions = useOptions((c) => api.geo.regions(c), country);
  const cities = useOptions((r) => api.geo.cities(r), region);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <label htmlFor="country">Страна</label>
      <select
        id="country"
        {...register('country', {
          onChange: () => {
            resetField('region');
            resetField('city');
          },
        })}
      >
        <option value="">Выберите страну</option>
        {countries.items.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
      </select>

      <label htmlFor="region">Регион</label>
      <select
        id="region"
        disabled={!country}
        {...register('region', { onChange: () => resetField('city') })}
      >
        <option value="">Выберите регион</option>
        {regions.items.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
      </select>

      <label htmlFor="city">Город</label>
      <select id="city" disabled={!region} {...register('city', { required: 'Выберите город' })}>
        <option value="">Выберите город</option>
        {cities.items.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
      </select>
      {errors.city && <p role="alert">{errors.city.message}</p>}

      <button type="submit">Сохранить</button>
    </form>
  );
}
`;

export const dependentSelects = exercise({
  id: 'recipes-dependent-selects',
  title: 'Страна → регион → город: зависимые списки с загрузкой',
  level: 'M',
  env: 'react',
  starter: GEO_IMPORTS + USE_OPTIONS_STARTER + ADDRESS_STARTER,
  solution: GEO_IMPORTS + USE_OPTIONS_SOLUTION + ADDRESS_SOLUTION,
  tests: `
const user = userEvent.setup();
const tOptions = (id) => Array.from(document.getElementById(id).options).map((o) => o.textContent);
const tSeeOption = (name) => screen.findByRole('option', { name }, { timeout: 1500 });

it('страны загружаются, регион и город выключены', async () => {
  render(<AddressForm onSubmit={() => {}} />);
  await tSeeOption('Россия');
  expect(document.getElementById('region').disabled).toBe(true);
  expect(document.getElementById('city').disabled).toBe(true);
});

it('выбор страны открывает регионы этой страны', async () => {
  render(<AddressForm onSubmit={() => {}} />);
  await tSeeOption('Россия');
  await user.selectOptions(document.getElementById('country'), 'ru');
  await tSeeOption('Татарстан');
  expect(tOptions('region')).toEqual(['Выберите регион', 'Москва и область', 'Санкт-Петербург и область', 'Татарстан']);
  expect(document.getElementById('region').disabled).toBe(false);
  expect(document.getElementById('city').disabled).toBe(true);
});

it('смена страны сбрасывает регион и город', async () => {
  render(<AddressForm onSubmit={() => {}} />);
  await tSeeOption('Россия');
  await user.selectOptions(document.getElementById('country'), 'ru');
  await tSeeOption('Москва и область');
  await user.selectOptions(document.getElementById('region'), 'msk');
  await tSeeOption('Подольск');
  await user.selectOptions(document.getElementById('city'), 'msk-2');
  await user.selectOptions(document.getElementById('country'), 'kz');
  await tSeeOption('Астана');
  expect(document.getElementById('region').value).toBe('');
  expect(document.getElementById('city').value).toBe('');
  expect(document.getElementById('city').disabled).toBe(true);
  expect(tOptions('region')).toEqual(['Выберите регион', 'Алматинская область', 'Астана']);
});

it('смена региона сбрасывает только город', async () => {
  render(<AddressForm onSubmit={() => {}} />);
  await tSeeOption('Россия');
  await user.selectOptions(document.getElementById('country'), 'ru');
  await tSeeOption('Татарстан');
  await user.selectOptions(document.getElementById('region'), 'msk');
  await tSeeOption('Подольск');
  await user.selectOptions(document.getElementById('city'), 'msk-1');
  await user.selectOptions(document.getElementById('region'), 'tat');
  await tSeeOption('Казань');
  expect(document.getElementById('country').value).toBe('ru');
  expect(document.getElementById('region').value).toBe('tat');
  expect(document.getElementById('city').value).toBe('');
});

it('ответ устаревшего запроса не затирает список', async () => {
  const original = api.geo.regions;
  api.geo.regions = (country, o) => original(country, { ...o, delay: country === 'ru' ? 250 : 20 });
  try {
    render(<AddressForm onSubmit={() => {}} />);
    await tSeeOption('Россия');
    await user.selectOptions(document.getElementById('country'), 'ru');
    await user.selectOptions(document.getElementById('country'), 'kz');
    await tSeeOption('Астана');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 350)); // «медленный» ответ по России приходит позже
    });
    expect(tOptions('region')).toEqual(['Выберите регион', 'Алматинская область', 'Астана']);
  } finally {
    api.geo.regions = original;
  }
});

it('отправка: без города — ошибка и тишина, с городом — три значения', async () => {
  const sent = [];
  render(<AddressForm onSubmit={(v) => sent.push(v)} />);
  await tSeeOption('Россия');
  await user.selectOptions(document.getElementById('country'), 'kz');
  await tSeeOption('Астана');
  await user.selectOptions(document.getElementById('region'), 'ast');
  await user.click(screen.getByText('Сохранить'));
  expect(await screen.findByText('Выберите город', { selector: 'p' }, { timeout: 1500 })).toBeTruthy();
  expect(sent).toEqual([]);
  await waitFor(() => expect(tOptions('city')).toContain('Астана')); // в списке городов региона
  await user.selectOptions(document.getElementById('city'), 'ast-1');
  await user.click(screen.getByText('Сохранить'));
  await waitFor(() => expect(sent).toEqual([{ country: 'kz', region: 'ast', city: 'ast-1' }]));
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Один список — один хук',
        text: 'Страны, регионы и города устроены одинаково: «покажи список, который зависит от выбранного выше». Это `useOptions(load, parent)`: пока `parent` пуст — списка нет, сменился — грузим заново. Три вызова хука вместо трёх копий эффекта.',
        code: `const regions = useOptions((c) => api.geo.regions(c), country);`,
      },
      {
        title: 'Устаревший ответ',
        text: 'Выбрали Россию, тут же Казахстан. Запрос по России ещё летит; если он вернётся **позже** казахстанского, он перезапишет список регионов, и под Казахстаном окажется Татарстан. Лечит флаг `ignore` в эффекте: функция очистки ставит его в `true`, и ответ запроса, который уже не нужен, выбрасывается.',
        code: `let ignore = false;\nload(parent).then((items) => { if (!ignore) setState(...); });\nreturn () => { ignore = true; };`,
      },
      {
        title: 'Сброс зависимых значений',
        text: 'Список регионов сменился, а в форме всё ещё лежит `region: "msk"` — регион другой страны. У `register` есть опция `onChange`: она срабатывает после изменения поля. В ней `resetField(\'region\')` возвращает значение к начальному (пустому) и убирает пометку «изменено».',
        code: `register('country', { onChange: () => { resetField('region'); resetField('city'); } })`,
      },
      {
        title: 'Выключенные списки и обязательность города',
        text: '`disabled={!country}` не даёт выбирать регион без страны. У города правило `required` — без него «Сохранить» отправит пустую строку. Подумай, почему `required` стоит именно у города, а не у всех трёх.',
      },
    ],
    mistakes: [
      'Не сбрасывать зависимое значение: на экране пусто (в списке нет такого варианта), а в данных формы осталось старое — на сервер уйдёт регион чужой страны (см. задачу-баг ниже).',
      'Грузить без защиты от устаревших ответов: на быстрой сети всё работает, на медленной список «прыгает» назад.',
      'Класть `resetField` в `useEffect` на смену страны: форма успевает показать кадр с чужим регионом и даже отправить его.',
    ],
  },
  hints: [
    'Защита от гонки — переменная `ignore` внутри эффекта и функция очистки, которая её включает.',
    'Опция `onChange` у `register` принимает функцию; внутри вызывай `resetField(\'region\')` и `resetField(\'city\')`.',
    '`disabled={!country}` у региона и `disabled={!region}` у города; `required: \'Выберите город\'` — в `register` города.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 2. Баг: регион остался от другой страны
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const REGION_BUG = `
import { useForm } from 'react-hook-form';

const REGIONS = {
  ru: [['msk', 'Москва и область'], ['spb', 'Санкт-Петербург и область']],
  kz: [['ala', 'Алматинская область'], ['ast', 'Астана']],
};

// БАГ: выбрали Россию → «Москва и область», сменили страну на Казахстан — на экране регион пустой,
// а «Сохранить» отправляет region: 'msk' со страной 'kz'. Найди причину и почини.
export default function RegionForm({ onSubmit }) {
  const { register, handleSubmit, watch } = useForm({
    defaultValues: { country: 'ru', region: '' },
  });
  const country = watch('country');

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <label htmlFor="country">Страна</label>
      <select id="country" {...register('country')}>
        <option value="ru">Россия</option>
        <option value="kz">Казахстан</option>
      </select>

      <label htmlFor="region">Регион (необязательно)</label>
      <select id="region" {...register('region')}>
        <option value="">Не выбран</option>
        {REGIONS[country].map(([id, title]) => <option key={id} value={id}>{title}</option>)}
      </select>

      <button type="submit">Сохранить</button>
    </form>
  );
}
`;

export const staleRegionBug = exercise({
  id: 'recipes-stale-region-bug',
  title: '🐞 Регион остался от другой страны',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: REGION_BUG,
  solution: REGION_BUG.replace(
    `const { register, handleSubmit, watch } = useForm({`,
    `const { register, handleSubmit, watch, resetField } = useForm({`,
  )
    .replace(`{...register('country')}`, `{...register('country', { onChange: () => resetField('region') })}`)
    .replace(`// БАГ: выбрали`, `// (исправлено) выбрали`),
  tests: `
const user = userEvent.setup();
const tSave = async (sent) => {
  await user.click(screen.getByText('Сохранить'));
  await waitFor(() => expect(sent.length).toBe(1));
  return sent[0];
};

it('выбор региона и отправка работают', async () => {
  const sent = [];
  render(<RegionForm onSubmit={(v) => sent.push(v)} />);
  await user.selectOptions(document.getElementById('region'), 'spb');
  expect(await tSave(sent)).toEqual({ country: 'ru', region: 'spb' });
});

it('после смены страны регион пуст в данных формы, а не только на экране', async () => {
  const sent = [];
  render(<RegionForm onSubmit={(v) => sent.push(v)} />);
  await user.selectOptions(document.getElementById('region'), 'msk');
  await user.selectOptions(document.getElementById('country'), 'kz');
  expect(document.getElementById('region').value).toBe('');
  expect(await tSave(sent)).toEqual({ country: 'kz', region: '' });
});

it('после смены страны можно выбрать регион новой страны', async () => {
  const sent = [];
  render(<RegionForm onSubmit={(v) => sent.push(v)} />);
  await user.selectOptions(document.getElementById('region'), 'msk');
  await user.selectOptions(document.getElementById('country'), 'kz');
  await user.selectOptions(document.getElementById('region'), 'ast');
  expect(await tSave(sent)).toEqual({ country: 'kz', region: 'ast' });
});

it('смена страны туда и обратно не оставляет старый регион', async () => {
  const sent = [];
  render(<RegionForm onSubmit={(v) => sent.push(v)} />);
  await user.selectOptions(document.getElementById('region'), 'msk');
  await user.selectOptions(document.getElementById('country'), 'kz');
  await user.selectOptions(document.getElementById('country'), 'ru');
  expect(document.getElementById('region').value).toBe('');
  expect(await tSave(sent)).toEqual({ country: 'ru', region: '' });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Воспроизведи',
        text: 'Выбери Россию → «Москва и область», потом Казахстан. На экране регион пустой (в списке Казахстана нет «msk»), но нажми «Сохранить» — в `onSubmit` прилетит `region: "msk"`. Так бывает, когда экран и данные расходятся. (Если бы регион был обязательным, `required` проверил бы то, что на экране, и поймал бы пустой выбор — случайно; у необязательного поля баг молчит.)',
      },
      {
        title: 'Кто хранит значение',
        text: 'Значение поля лежит в **данных формы** RHF, а не в `<select>`. Браузер при исчезновении варианта просто показывает «пустой» выбор; данные формы он не трогает и RHF об этом не узнаёт — события `change` не было.',
      },
      {
        title: 'Исправление',
        text: 'При смене страны сбросить регион явно: `resetField(\'region\')` в опции `onChange` у `register` страны (подойдёт и `setValue(\'region\', \'\')`). Тогда в данных, как и на экране, пустая строка.',
        code: `register('country', { onChange: () => resetField('region') })`,
      },
    ],
    mistakes: [
      'Доверять глазам: «на экране пусто, значит, пусто». У управляемых библиотекой форм правда — в данных формы.',
      'Сбрасывать в `useEffect([country])` — между сменой страны и эффектом форма живёт один кадр с неверной парой, и быстрый «Enter» успевает отправить её.',
    ],
  },
  hints: [
    'Что хранит RHF в поле `region` после смены страны? Допиши в тест `console.log(getValues())` мысленно или проверь отправкой.',
    'У `register` есть опция `onChange`; в `useForm` возьми `resetField`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 3. 🔧 Форма по конфигурации с сервера
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const DYNAMIC_IMPORTS = `
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
`;

const DYNAMIC_STARTER = `
// Конфигурация приходит с сервера (JSON). Тип поля — 'text' | 'number' | 'select' | 'checkbox':
//   { name: 'age', label: 'Возраст', type: 'number', required: true, min: 18, max: 99 }
//   { name: 'plan', label: 'Тариф', type: 'select', required: true, options: [{ value: 'pro', label: 'Pro' }] }
//
// ── buildSchema(fields) — схема zod строится кодом: z.object({ [name]: правило }) ─────────────────────
//   Поля формы отдают СТРОКИ (чекбокс — boolean), поэтому правила такие:
//   text:     строка с обрезкой пробелов (trim). required → не пусто, иначе «Обязательное поле».
//             min (если задан) — минимум символов, ошибка «Минимум символов: 3»; пустая необязательная строка допустима.
//   number:   строка → число. Пустая: required → «Обязательное поле», иначе значение undefined. Не число → «Введите число».
//             Меньше min → «Не меньше 18», больше max → «Не больше 99». На выходе — число (30, а не '30').
//   select:   значение — одно из options[].value, иначе «Выберите значение». Пустая строка допустима только без required.
//   checkbox: boolean. required → должно быть true, иначе «Нужно согласие».
export function buildSchema(fields) {
  // TODO
  return z.object({});
}

// ── DynamicForm — рисует поля по конфигурации и отправляет значения нужных типов ────────────────────
//   Подпись поля — <label> (у чекбокса подпись оборачивает input), ошибка — <p role="alert"> под полем,
//   кнопка «Отправить». Начальные значения: чекбокс false, остальные ''.
export default function DynamicForm({ fields, onSubmit }) {
  const { register, handleSubmit } = useForm();
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {fields.map((f) => (
        <div key={f.name}>
          <label htmlFor={f.name}>{f.label}</label>
          <input id={f.name} {...register(f.name)} />
        </div>
      ))}
      <button type="submit">Отправить</button>
    </form>
  );
}
`;

const DYNAMIC_SOLUTION = `
// ── buildSchema ──────────────────────────────────────────────────────────────────────────────────
export function buildSchema(fields) {
  const shape = {};
  for (const f of fields) {
    if (f.type === 'checkbox') {
      shape[f.name] = f.required ? z.boolean().refine((v) => v === true, 'Нужно согласие') : z.boolean();
    } else if (f.type === 'select') {
      const values = f.options.map((o) => o.value);
      shape[f.name] = z.string().refine((v) => (v === '' ? !f.required : values.includes(v)), 'Выберите значение');
    } else if (f.type === 'number') {
      shape[f.name] = z
        .string()
        .trim()
        .superRefine((s, ctx) => {
          if (s === '') {
            if (f.required) ctx.addIssue({ code: 'custom', message: 'Обязательное поле' });
            return;
          }
          const n = Number(s);
          if (Number.isNaN(n)) ctx.addIssue({ code: 'custom', message: 'Введите число' });
          else if (f.min !== undefined && n < f.min) ctx.addIssue({ code: 'custom', message: 'Не меньше ' + f.min });
          else if (f.max !== undefined && n > f.max) ctx.addIssue({ code: 'custom', message: 'Не больше ' + f.max });
        })
        .transform((s) => (s === '' ? undefined : Number(s)));
    } else {
      let s = z.string().trim();
      if (f.required) s = s.min(1, 'Обязательное поле');
      if (f.min) s = s.refine((v) => v === '' || v.length >= f.min, 'Минимум символов: ' + f.min);
      shape[f.name] = s;
    }
  }
  return z.object(shape);
}

// ── DynamicForm ──────────────────────────────────────────────────────────────────────────────────
export default function DynamicForm({ fields, onSubmit }) {
  const schema = useMemo(() => buildSchema(fields), [fields]);
  const defaults = Object.fromEntries(fields.map((f) => [f.name, f.type === 'checkbox' ? false : '']));
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {fields.map((f) => (
        <div key={f.name}>
          {f.type === 'checkbox' ? (
            <label>
              <input type="checkbox" {...register(f.name)} /> {f.label}
            </label>
          ) : (
            <>
              <label htmlFor={f.name}>{f.label}</label>
              {f.type === 'select' ? (
                <select id={f.name} {...register(f.name)}>
                  <option value="">Выберите…</option>
                  {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input id={f.name} type={f.type === 'number' ? 'number' : 'text'} {...register(f.name)} />
              )}
            </>
          )}
          {errors[f.name] && <p role="alert">{errors[f.name].message}</p>}
        </div>
      ))}
      <button type="submit">Отправить</button>
    </form>
  );
}
`;

export const dynamicForm = exercise({
  id: 'recipes-dynamic-form',
  title: '🔧 Форма по конфигурации с сервера',
  level: 'S',
  env: 'react',
  starter: DYNAMIC_IMPORTS + DYNAMIC_STARTER,
  solution: DYNAMIC_IMPORTS + DYNAMIC_SOLUTION,
  tests: `
const user = userEvent.setup();
const TCONFIG = [
  { name: 'fullName', label: 'ФИО', type: 'text', required: true, min: 3 },
  { name: 'age', label: 'Возраст', type: 'number', required: true, min: 18, max: 99 },
  { name: 'plan', label: 'Тариф', type: 'select', required: true, options: [{ value: 'basic', label: 'Базовый' }, { value: 'pro', label: 'Pro' }] },
  { name: 'about', label: 'О себе', type: 'text' },
  { name: 'agree', label: 'Согласен с условиями', type: 'checkbox', required: true },
];
const tErr = (schema, value) => {
  const r = schema.safeParse(value);
  return r.success ? null : Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message]));
};
const tOk = { fullName: 'Анна Ким', age: '30', plan: 'pro', about: '', agree: true };

it('buildSchema: текст — обрезка пробелов, обязательность, минимум только у заполненного', () => {
  const s = buildSchema(TCONFIG);
  expect(s.safeParse(tOk).data.fullName).toBe('Анна Ким');
  expect(s.safeParse({ ...tOk, fullName: '  Анна  ' }).data.fullName).toBe('Анна');
  expect(tErr(s, { ...tOk, fullName: '   ' })).toEqual({ fullName: 'Обязательное поле' });
  expect(tErr(s, { ...tOk, fullName: 'Ян' })).toEqual({ fullName: 'Минимум символов: 3' });
  expect(s.safeParse({ ...tOk, fullName: 'Ким' }).success).toBe(true); // ровно минимум — проходит
  const opt = buildSchema([{ name: 'about', label: 'О себе', type: 'text', min: 5 }]);
  expect(tErr(opt, { about: '' })).toBe(null);
  expect(tErr(opt, { about: 'ab' })).toEqual({ about: 'Минимум символов: 5' });
});

it('buildSchema: число — строка превращается в число, границы, пустое', () => {
  const s = buildSchema(TCONFIG);
  expect(s.safeParse(tOk).data.age).toBe(30);
  expect(tErr(s, { ...tOk, age: '' })).toEqual({ age: 'Обязательное поле' });
  expect(tErr(s, { ...tOk, age: 'abc' })).toEqual({ age: 'Введите число' });
  expect(tErr(s, { ...tOk, age: '17' })).toEqual({ age: 'Не меньше 18' });
  expect(tErr(s, { ...tOk, age: '100' })).toEqual({ age: 'Не больше 99' });
  expect(s.safeParse({ ...tOk, age: '18' }).success).toBe(true);
  expect(s.safeParse({ ...tOk, age: '99' }).success).toBe(true);
  const opt = buildSchema([{ name: 'n', label: 'N', type: 'number' }]);
  expect(opt.safeParse({ n: '' }).data).toEqual({ n: undefined });
  expect(opt.safeParse({ n: ' 5 ' }).data).toEqual({ n: 5 });
});

it('buildSchema: список — только значения из options; чекбокс — согласие', () => {
  const s = buildSchema(TCONFIG);
  expect(tErr(s, { ...tOk, plan: 'gold' })).toEqual({ plan: 'Выберите значение' });
  expect(tErr(s, { ...tOk, plan: '' })).toEqual({ plan: 'Выберите значение' });
  expect(tErr(s, { ...tOk, agree: false })).toEqual({ agree: 'Нужно согласие' });
  const opt = buildSchema([
    { name: 'plan', label: 'Т', type: 'select', options: [{ value: 'a', label: 'A' }] },
    { name: 'news', label: 'Н', type: 'checkbox' },
  ]);
  expect(tErr(opt, { plan: '', news: false })).toBe(null);
  expect(tErr(opt, { plan: 'b', news: false })).toEqual({ plan: 'Выберите значение' });
});

it('форма рисует поля по конфигурации, в том числе список и чекбокс', () => {
  render(<DynamicForm fields={TCONFIG} onSubmit={() => {}} />);
  for (const label of ['ФИО', 'Возраст', 'Тариф', 'О себе', 'Согласен с условиями']) {
    expect(screen.getByLabelText(label)).toBeTruthy();
  }
  expect(screen.getByLabelText('Тариф').tagName).toBe('SELECT');
  expect(Array.from(screen.getByLabelText('Тариф').options).map((o) => o.textContent)).toEqual(['Выберите…', 'Базовый', 'Pro']);
  expect(screen.getByLabelText('Возраст').type).toBe('number');
  expect(screen.getByLabelText('Согласен с условиями').type).toBe('checkbox');
});

it('пустая отправка: ошибки у обязательных полей, onSubmit молчит', async () => {
  const sent = [];
  render(<DynamicForm fields={TCONFIG} onSubmit={(v) => sent.push(v)} />);
  await user.click(screen.getByText('Отправить'));
  await screen.findAllByRole('alert', {}, { timeout: 500 });
  expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual([
    'Обязательное поле', 'Обязательное поле', 'Выберите значение', 'Нужно согласие',
  ]);
  expect(sent).toEqual([]);
});

it('верная отправка: значения нужных типов', async () => {
  const sent = [];
  render(<DynamicForm fields={TCONFIG} onSubmit={(v) => sent.push(v)} />);
  await user.type(screen.getByLabelText('ФИО'), 'Анна Ким');
  await user.type(screen.getByLabelText('Возраст'), '30');
  await user.selectOptions(screen.getByLabelText('Тариф'), 'pro');
  await user.click(screen.getByLabelText('Согласен с условиями'));
  await user.click(screen.getByText('Отправить'));
  await waitFor(() => expect(sent).toEqual([{ fullName: 'Анна Ким', age: 30, plan: 'pro', about: '', agree: true }]));
});

it('другая конфигурация — другая форма', () => {
  const view = render(<DynamicForm fields={[{ name: 'city', label: 'Город', type: 'text', required: true }]} onSubmit={() => {}} />);
  expect(screen.getByLabelText('Город')).toBeTruthy();
  expect(screen.queryByLabelText('ФИО')).toBe(null);
  view.unmount();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Конфигурация — это данные',
        text: 'Сервер присылает массив описаний полей. Всё, что форма умеет, должно выражаться этими описаниями. Поэтому и схема, и разметка — функции от конфигурации: `buildSchema(fields)` и цикл `fields.map(...)`.',
      },
      {
        title: 'Схема по полям',
        text: 'Для каждого поля — своё правило по типу, все собираются в `z.object(shape)`. Текст: строка с `trim` и `min`. Список: проверка, что значение — одно из `options`. Чекбокс: `boolean`, а при `required` ещё и `true`.',
        code: `shape[f.name] = z.string().refine((v) => values.includes(v), 'Выберите значение');`,
      },
      {
        title: 'Число: строка → число',
        text: 'Поле формы всегда отдаёт строку. Правило «число от 18 до 99» проверяет строку (`superRefine` добавляет нужную ошибку), а `transform` превращает её в число уже на выходе. Пустое необязательное — `undefined`.',
        code: `.transform((s) => (s === '' ? undefined : Number(s)))`,
      },
      {
        title: 'Форма и схема не ссылаются друг на друга',
        text: '`zodResolver(schema)` подключает схему, `useMemo` не строит её заново на каждый рендер. Разметка берёт `f.type` и рисует нужное поле; ошибка — `errors[f.name]`.',
      },
    ],
    mistakes: [
      'Пытаться вынести «особенные» поля в код формы. Тогда конфигурация перестаёт описывать форму целиком, и каждый новый тип поля требует правки двух мест.',
      'Строить схему внутри компонента без `useMemo`: на каждый рендер новая схема, новый `resolver`.',
      'Доверять конфигурации с сервера слепо: `options` могут быть пустыми, `min` — строкой. В боевом коде конфигурацию тоже проверяют схемой.',
    ],
  },
  hints: [
    'Начни с текстовых полей и двух тестов про них; число и список добавь потом.',
    'Ошибки в `superRefine` добавляет `ctx.addIssue({ code: \'custom\', message })`.',
    'В форме: `zodResolver(schema)` и `defaultValues` из конфигурации: чекбокс `false`, остальные `\'\'`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 4. Загрузка файла: проверка, предпросмотр, освобождение адреса
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const AVATAR_STARTER = `
import { useState, useEffect, useRef } from 'react';

const ALLOWED = ['image/png', 'image/jpeg'];
const MAX_BYTES = 1024 * 1024; // 1 МБ

// Дополни: validateFile(file) → текст ошибки или '' (тип не из ALLOWED — «Только PNG или JPEG»,
// размер больше MAX_BYTES — «Файл больше 1 МБ»); предпросмотр — адрес из URL.createObjectURL(file) и ОБЯЗАТЕЛЬНО
// URL.revokeObjectURL(адрес), когда файл сменился, его убрали или компонент закрылся.
function validateFile(file) {
  return '';
}

export default function AvatarUpload() {
  const [file, setFile] = useState(null);
  const inputRef = useRef(null);
  const error = file ? validateFile(file) : '';
  const previewUrl = file && !error ? URL.createObjectURL(file) : ''; // ← течёт: новый адрес на каждый рендер

  const remove = () => {
    setFile(null);
  };

  return (
    <div>
      <label htmlFor="avatar">Аватар</label>
      <input
        id="avatar"
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
      />
      {error && <p role="alert">{error}</p>}
      {file && !error && (
        <div>
          <img src={previewUrl} alt="Предпросмотр" />
          <p>{file.name} · {Math.round(file.size / 1024)} КБ</p>
          <button type="button" onClick={remove}>Убрать</button>
        </div>
      )}
    </div>
  );
}
`;

const AVATAR_SOLUTION = `
import { useState, useEffect, useRef } from 'react';

const ALLOWED = ['image/png', 'image/jpeg'];
const MAX_BYTES = 1024 * 1024; // 1 МБ

function validateFile(file) {
  if (!ALLOWED.includes(file.type)) return 'Только PNG или JPEG';
  if (file.size > MAX_BYTES) return 'Файл больше 1 МБ';
  return '';
}

export default function AvatarUpload() {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const inputRef = useRef(null);
  const error = file ? validateFile(file) : '';

  useEffect(() => {
    if (!file || error) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url); // файл сменился, убрали или закрыли форму
  }, [file, error]);

  const remove = () => {
    setFile(null);
    if (inputRef.current) inputRef.current.value = ''; // иначе тот же файл второй раз не вызовет change
  };

  return (
    <div>
      <label htmlFor="avatar">Аватар</label>
      <input
        id="avatar"
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
      />
      {error && <p role="alert">{error}</p>}
      {file && !error && previewUrl && (
        <div>
          <img src={previewUrl} alt="Предпросмотр" />
          <p>{file.name} · {Math.round(file.size / 1024)} КБ</p>
          <button type="button" onClick={remove}>Убрать</button>
        </div>
      )}
    </div>
  );
}
`;

export const fileUpload = exercise({
  id: 'recipes-file-upload',
  title: 'Загрузка файла: проверка типа и размера, предпросмотр без утечки',
  level: 'M',
  env: 'react',
  starter: AVATAR_STARTER,
  solution: AVATAR_SOLUTION,
  tests: `
// Счётчики вместо настоящих createObjectURL / revokeObjectURL (в тесте они возвращаются в finally).
const tUrls = { made: [], revoked: [] };
const tMake = URL.createObjectURL;
const tRevoke = URL.revokeObjectURL;
const tInstall = () => {
  tUrls.made = [];
  tUrls.revoked = [];
  URL.createObjectURL = () => {
    const url = 'blob:test-' + (tUrls.made.length + 1);
    tUrls.made.push(url);
    return url;
  };
  URL.revokeObjectURL = (url) => tUrls.revoked.push(url);
};
const tRestore = () => {
  URL.createObjectURL = tMake;
  URL.revokeObjectURL = tRevoke;
};
const tFile = (name, type, size) => new File([new Uint8Array(size)], name, { type });
// accept в userEvent по умолчанию отсеивает «неподходящие» файлы — как диалог выбора; мы проверяем код, а не диалог
const tUser = () => userEvent.setup({ applyAccept: false });

it('верный файл: предпросмотр, имя и размер, один адрес', async () => {
  tInstall();
  try {
    const user = tUser();
    render(<AvatarUpload />);
    await user.upload(screen.getByLabelText('Аватар'), tFile('me.png', 'image/png', 2048));
    expect(screen.getByAltText('Предпросмотр').getAttribute('src')).toBe('blob:test-1');
    expect(screen.getByText('me.png · 2 КБ')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBe(null);
    expect(tUrls.made).toEqual(['blob:test-1']);
  } finally {
    tRestore();
  }
});

it('не тот тип: ошибка, предпросмотра нет, адрес не создаётся', async () => {
  tInstall();
  try {
    const user = tUser();
    render(<AvatarUpload />);
    await user.upload(screen.getByLabelText('Аватар'), tFile('doc.pdf', 'application/pdf', 100));
    expect(screen.getByRole('alert').textContent).toBe('Только PNG или JPEG');
    expect(screen.queryByAltText('Предпросмотр')).toBe(null);
    expect(tUrls.made).toEqual([]);
  } finally {
    tRestore();
  }
});

it('слишком большой: граница ровно 1 МБ проходит, на байт больше — нет', async () => {
  tInstall();
  try {
    const user = tUser();
    render(<AvatarUpload />);
    await user.upload(screen.getByLabelText('Аватар'), tFile('edge.jpg', 'image/jpeg', 1024 * 1024));
    expect(screen.queryByRole('alert')).toBe(null);
    expect(screen.getByAltText('Предпросмотр')).toBeTruthy();
    await user.upload(screen.getByLabelText('Аватар'), tFile('big.jpg', 'image/jpeg', 1024 * 1024 + 1));
    expect(screen.getByRole('alert').textContent).toBe('Файл больше 1 МБ');
    expect(screen.queryByAltText('Предпросмотр')).toBe(null);
  } finally {
    tRestore();
  }
});

it('новый файл освобождает адрес прежнего', async () => {
  tInstall();
  try {
    const user = tUser();
    render(<AvatarUpload />);
    await user.upload(screen.getByLabelText('Аватар'), tFile('a.png', 'image/png', 1024));
    await user.upload(screen.getByLabelText('Аватар'), tFile('b.png', 'image/png', 1024));
    expect(tUrls.made).toEqual(['blob:test-1', 'blob:test-2']);
    expect(tUrls.revoked).toEqual(['blob:test-1']);
    expect(screen.getByAltText('Предпросмотр').getAttribute('src')).toBe('blob:test-2');
  } finally {
    tRestore();
  }
});

it('«Убрать» освобождает адрес и очищает поле выбора', async () => {
  tInstall();
  try {
    const user = tUser();
    render(<AvatarUpload />);
    const input = screen.getByLabelText('Аватар');
    await user.upload(input, tFile('a.png', 'image/png', 1024));
    await user.click(screen.getByText('Убрать'));
    expect(tUrls.revoked).toEqual(['blob:test-1']);
    expect(screen.queryByAltText('Предпросмотр')).toBe(null);
    expect(input.files.length).toBe(0);
  } finally {
    tRestore();
  }
});

it('закрытие формы освобождает адрес, а лишних адресов за время жизни нет', async () => {
  tInstall();
  try {
    const user = tUser();
    const view = render(<AvatarUpload />);
    await user.upload(screen.getByLabelText('Аватар'), tFile('a.png', 'image/png', 1024));
    await user.upload(screen.getByLabelText('Аватар'), tFile('doc.pdf', 'application/pdf', 10));
    expect(tUrls.revoked).toEqual(['blob:test-1']);
    await user.upload(screen.getByLabelText('Аватар'), tFile('c.png', 'image/png', 1024));
    view.unmount();
    expect(tUrls.made.length).toBe(2);
    expect(tUrls.revoked).toEqual(['blob:test-1', 'blob:test-2']);
  } finally {
    tRestore();
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что за адрес',
        text: '`URL.createObjectURL(file)` создаёт временный адрес вида `blob:…`, по которому браузер отдаёт содержимое файла: его можно положить в `<img src>`. Файл при этом **остаётся в памяти**, пока адрес не освободят вызовом `URL.revokeObjectURL(адрес)` (или не закроют вкладку).',
      },
      {
        title: 'Проверка — до предпросмотра',
        text: 'Тип (`file.type`) и размер (`file.size`) известны сразу, читать файл для этого не нужно. `accept` у `<input>` — подсказка диалогу выбора: пользователь может выбрать «Все файлы» или перетащить файл, поэтому код проверяет сам.',
        code: `if (!ALLOWED.includes(file.type)) return 'Только PNG или JPEG';\nif (file.size > MAX_BYTES) return 'Файл больше 1 МБ';`,
      },
      {
        title: 'Адрес — в эффект с очисткой',
        text: 'Создавать адрес прямо в теле компонента нельзя: каждый рендер сделал бы новый, а старые остались бы висеть. В эффекте с зависимостью `[file]` создаём адрес и возвращаем функцию очистки: React вызовет её при смене файла и при закрытии компонента.',
        code: `useEffect(() => {\n  const url = URL.createObjectURL(file);\n  setPreviewUrl(url);\n  return () => URL.revokeObjectURL(url);\n}, [file]);`,
      },
      {
        title: 'Очистить сам input',
        text: 'После «Убрать» нужно обнулить `input.value`. Иначе выбор того же файла снова не вызовет `change` (значение не изменилось), и поле «не реагирует».',
      },
    ],
    mistakes: [
      'Класть `createObjectURL` в тело компонента или в обработчик без `revoke`: утечка памяти, заметная на больших картинках.',
      'Проверять только `accept` и верить ему: перетаскивание и «Все файлы» его обходят.',
      'Проверять тип по расширению имени (`.png`): переименованный файл проходит. Свойство `file.type` надёжнее, хотя и оно задаётся браузером по расширению — на сервере тип проверяют ещё раз.',
    ],
  },
  hints: [
    'Создание и освобождение адреса — парой, в одном `useEffect`; зависимость — `file` (и ошибка).',
    '`validateFile` вернёт строку-ошибку или пустую строку; граница размера — `file.size > MAX_BYTES` (ровно 1 МБ проходит).',
    'В `remove` после `setFile(null)` обнули `inputRef.current.value`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 5. Маска телефона на Controller
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const PHONE_IMPORTS = `
import { useForm, Controller } from 'react-hook-form';
`;

const PHONE_STARTER = `
// ── Маска «+7 (912) 345-67-89». В форме хранятся только ЦИФРЫ НОМЕРА без кода страны: '9123456789'. ─────
//
// toDigits(text): из любого ввода — до 10 национальных цифр.
//   Берём все цифры; если первая — 7 или 8 (код страны), отбрасываем её; оставляем не больше 10.
//   '+7 (912) 345-67-89' → '9123456789';  '8 912 345 67 89' → '9123456789';  'abc' → ''.
function toDigits(text) {
  return text;
}

// formatPhone(digits): цифры → текст маски. Литералы добавляются по мере ввода, без «хвоста» в конце:
//   ''→''   '9'→'+7 (9'   '912'→'+7 (912'   '9123'→'+7 (912) 3'   '9123456'→'+7 (912) 345-6'
//   '912345678'→'+7 (912) 345-67-8'   '9123456789'→'+7 (912) 345-67-89'
function formatPhone(digits) {
  return digits;
}

// ── Поле: Controller связывает управляемый input с формой. Форме отдаём цифры, на экран — маску. ─────
function PhoneField({ control }) {
  return (
    <Controller
      name="phone"
      control={control}
      render={({ field, fieldState }) => (
        <div>
          <label htmlFor="phone">Телефон</label>
          <input
            id="phone"
            inputMode="tel"
            value={field.value}
            onChange={(e) => field.onChange(e.target.value)}
            onBlur={field.onBlur}
          />
          {fieldState.error && <p role="alert">{fieldState.error.message}</p>}
        </div>
      )}
    />
  );
}

export default function PhoneForm({ onSubmit }) {
  const { control, handleSubmit } = useForm({
    defaultValues: { phone: '' },
    mode: 'onTouched',
  });
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <PhoneField control={control} />
      <button type="submit">Сохранить</button>
    </form>
  );
}
`;

const PHONE_SOLUTION = `
// ── Маска телефона ───────────────────────────────────────────────────────────────────────────────
function toDigits(text) {
  let digits = text.replace(/\\D/g, '');
  if (digits[0] === '7' || digits[0] === '8') digits = digits.slice(1);
  return digits.slice(0, 10);
}

function formatPhone(digits) {
  if (!digits) return '';
  let out = '+7 (' + digits.slice(0, 3);
  if (digits.length > 3) out += ') ' + digits.slice(3, 6);
  if (digits.length > 6) out += '-' + digits.slice(6, 8);
  if (digits.length > 8) out += '-' + digits.slice(8, 10);
  return out;
}

function PhoneField({ control }) {
  return (
    <Controller
      name="phone"
      control={control}
      rules={{ validate: (v) => v.length === 10 || 'Введите 10 цифр номера' }}
      render={({ field, fieldState }) => (
        <div>
          <label htmlFor="phone">Телефон</label>
          <input
            id="phone"
            inputMode="tel"
            value={formatPhone(field.value)}
            onChange={(e) => field.onChange(toDigits(e.target.value))}
            onBlur={field.onBlur}
          />
          {fieldState.error && <p role="alert">{fieldState.error.message}</p>}
        </div>
      )}
    />
  );
}

export default function PhoneForm({ onSubmit }) {
  const { control, handleSubmit } = useForm({
    defaultValues: { phone: '' },
    mode: 'onTouched',
  });
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <PhoneField control={control} />
      <button type="submit">Сохранить</button>
    </form>
  );
}
`;

export const phoneMask = exercise({
  id: 'recipes-phone-mask',
  title: 'Маска телефона: цифры в форме, маска на экране',
  level: 'M',
  env: 'react',
  starter: PHONE_IMPORTS + PHONE_STARTER,
  solution: PHONE_IMPORTS + PHONE_SOLUTION,
  tests: `
const user = userEvent.setup();

it('toDigits: любой ввод → до 10 цифр без кода страны', () => {
  expect(toDigits('+7 (912) 345-67-89')).toBe('9123456789');
  expect(toDigits('8 912 345 67 89')).toBe('9123456789');
  expect(toDigits('9123456789')).toBe('9123456789');
  expect(toDigits('+7 (9')).toBe('9');
  expect(toDigits('+7')).toBe('');
  expect(toDigits('abc')).toBe('');
  expect(toDigits('89123456789123')).toBe('9123456789');
  expect(toDigits('')).toBe('');
});

it('formatPhone: ступени маски', () => {
  const steps = {
    '': '',
    '9': '+7 (9',
    '912': '+7 (912',
    '9123': '+7 (912) 3',
    '912345': '+7 (912) 345',
    '9123456': '+7 (912) 345-6',
    '91234567': '+7 (912) 345-67',
    '912345678': '+7 (912) 345-67-8',
    '9123456789': '+7 (912) 345-67-89',
  };
  for (const [digits, text] of Object.entries(steps)) expect(formatPhone(digits)).toBe(text);
});

it('набор цифр превращается в маску', async () => {
  render(<PhoneForm onSubmit={() => {}} />);
  const input = screen.getByLabelText('Телефон');
  await user.type(input, '9123456789');
  expect(input.value).toBe('+7 (912) 345-67-89');
});

it('буквы и лишние цифры игнорируются', async () => {
  render(<PhoneForm onSubmit={() => {}} />);
  const input = screen.getByLabelText('Телефон');
  await user.type(input, '9a1b2');
  expect(input.value).toBe('+7 (912');
  await user.type(input, '345678901234');
  expect(input.value).toBe('+7 (912) 345-67-89');
});

it('Backspace стирает последнюю цифру, а не кусок маски', async () => {
  render(<PhoneForm onSubmit={() => {}} />);
  const input = screen.getByLabelText('Телефон');
  await user.type(input, '912345');
  expect(input.value).toBe('+7 (912) 345');
  await user.type(input, '{Backspace}');
  expect(input.value).toBe('+7 (912) 34');
  await user.type(input, '{Backspace}{Backspace}');
  expect(input.value).toBe('+7 (912');
  await user.type(input, '{Backspace}{Backspace}{Backspace}{Backspace}');
  expect(input.value).toBe('');
});

it('вставка номера в любом написании', async () => {
  render(<PhoneForm onSubmit={() => {}} />);
  const input = screen.getByLabelText('Телефон');
  await user.click(input);
  await user.paste('8 (912) 345-67-89');
  expect(input.value).toBe('+7 (912) 345-67-89');
});

it('в форму уходят цифры, неполный номер не отправляется', async () => {
  const sent = [];
  render(<PhoneForm onSubmit={(v) => sent.push(v)} />);
  const input = screen.getByLabelText('Телефон');
  await user.type(input, '91234');
  await user.click(screen.getByText('Сохранить'));
  expect(await screen.findByText('Введите 10 цифр номера', {}, { timeout: 500 })).toBeTruthy();
  expect(sent).toEqual([]);
  await user.type(input, '56789');
  await user.click(screen.getByText('Сохранить'));
  await waitFor(() => expect(sent).toEqual([{ phone: '9123456789' }]));
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что хранить',
        text: 'Хранить в форме надо **цифры**, а не красивую строку: так сервер получает чистые данные, а маску можно поменять, не трогая данные. На экран цифры превращает `formatPhone`, обратно — `toDigits`.',
      },
      {
        title: 'toDigits',
        text: 'Все цифры из строки; если первая — 7 или 8, это код страны, отбрасываем; оставляем не больше 10. Считаем: `+7 (912) 345-67-89` → цифры `79123456789` (11) → без первой `9123456789` (10).',
        code: `let digits = text.replace(/\\D/g, '');\nif (digits[0] === '7' || digits[0] === '8') digits = digits.slice(1);\nreturn digits.slice(0, 10);`,
      },
      {
        title: 'formatPhone без «хвоста»',
        text: 'Литерал (`) `, `-`) дописывается, только когда за ним есть цифры. Тогда последний символ строки всегда цифра, и Backspace стирает именно её: если бы маска оставляла `-` в конце, пользователь упирался бы в него.',
      },
      {
        title: 'Controller',
        text: 'Управляемое поле: `value={formatPhone(field.value)}`, `onChange` отдаёт форме `toDigits(введённое)`. Буква, которую нечем разобрать, превращается в те же цифры — React перерисует поле прежним текстом, и буква «не нажимается».',
      },
    ],
    mistakes: [
      'Хранить в форме отформатированную строку и вычищать цифры при отправке: две правды о значении.',
      'Дописывать литерал маски при пустом хвосте (`+7 (912) `): Backspace «застревает» на скобке.',
      'Забыть, что вставка может прийти с «8» или «+7» в начале.',
    ],
  },
  hints: [
    '`text.replace(/\\\\D/g, \'\')` оставляет только цифры.',
    'В `formatPhone` каждая «ступень» добавляется условием `digits.length > N`.',
    'В `Controller` форма получает `toDigits(e.target.value)`, а в `value` идёт `formatPhone(field.value)`; правило `validate` — в `rules`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 6. Форма редактирования: отправляем только изменённое
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const EDIT_IMPORTS = `
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@academy/api';

const toForm = (p) => ({ title: p.title, price: p.price, stock: p.stock, description: p.description });
`;

const EDIT_STARTER = `
// pickDirty(values, dirty): из значений формы берёт только изменённое.
//   dirty — формат formState.dirtyFields: { поле: true } или вложенный объект { адрес: { город: true } },
//   у массива — массив пометок (отправляем массив целиком). Ложные пометки (false) пропускаем,
//   вложенный объект без изменений в результат не попадает.
//   pickDirty({ a: 1, b: 2, c: { x: 1, y: 2 } }, { a: true, c: { y: true } }) → { a: 1, c: { y: 2 } }
function pickDirty(values, dirty) {
  return values;
}

// Форма редактирования товара: данные приходят с сервера, отправляется только изменённое (PATCH).
//   1. Загрузили → reset(toForm(товар)): это новое «исходное» состояние, форма не изменена.
//   2. «Сохранить» выключена, пока ничего не менялось (isDirty) и пока идёт отправка.
//   3. Отправка: patch = pickDirty(values, dirtyFields); пустой patch — запроса нет.
//   4. После успеха reset(toForm(ответ сервера)): теперь «исходное» — сохранённое, и пишем «Сохранено».
export default function ProductEditForm({ id }) {
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const { register, handleSubmit, reset, formState: { isDirty, isSubmitting, dirtyFields } } = useForm({
    defaultValues: { title: '', price: 0, stock: 0, description: '' },
  });

  useEffect(() => {
    let ignore = false;
    api.products.get(id).then((p) => {
      if (ignore) return;
      setLoaded(true);
    });
    return () => {
      ignore = true;
    };
  }, [id, reset]);

  const onSave = async (values) => {
    await api.products.update(id, values);
    setMessage('Сохранено');
  };

  if (!loaded) return <p>Загрузка…</p>;
  return (
    <form onSubmit={handleSubmit(onSave)} noValidate>
      <label htmlFor="title">Название</label>
      <input id="title" {...register('title')} />
      <label htmlFor="price">Цена</label>
      <input id="price" type="number" {...register('price', { valueAsNumber: true })} />
      <label htmlFor="stock">Остаток</label>
      <input id="stock" type="number" {...register('stock', { valueAsNumber: true })} />
      <label htmlFor="description">Описание</label>
      <textarea id="description" {...register('description')} />
      <button type="submit" disabled={isSubmitting}>Сохранить</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
`;

const EDIT_SOLUTION = `
function pickDirty(values, dirty) {
  const patch = {};
  for (const key of Object.keys(dirty)) {
    const mark = dirty[key];
    if (!mark) continue;
    if (Array.isArray(mark)) {
      patch[key] = values[key]; // массив — целиком
    } else if (typeof mark === 'object') {
      const nested = pickDirty(values[key], mark);
      if (Object.keys(nested).length > 0) patch[key] = nested;
    } else {
      patch[key] = values[key];
    }
  }
  return patch;
}

export default function ProductEditForm({ id }) {
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const { register, handleSubmit, reset, formState: { isDirty, isSubmitting, dirtyFields } } = useForm({
    defaultValues: { title: '', price: 0, stock: 0, description: '' },
  });

  useEffect(() => {
    let ignore = false;
    api.products.get(id).then((p) => {
      if (ignore) return;
      reset(toForm(p));
      setLoaded(true);
    });
    return () => {
      ignore = true;
    };
  }, [id, reset]);

  const onSave = async (values) => {
    const patch = pickDirty(values, dirtyFields);
    if (Object.keys(patch).length === 0) return;
    const saved = await api.products.update(id, patch);
    reset(toForm(saved));
    setMessage('Сохранено');
  };

  if (!loaded) return <p>Загрузка…</p>;
  return (
    <form onSubmit={handleSubmit(onSave)} noValidate>
      <label htmlFor="title">Название</label>
      <input id="title" {...register('title')} />
      <label htmlFor="price">Цена</label>
      <input id="price" type="number" {...register('price', { valueAsNumber: true })} />
      <label htmlFor="stock">Остаток</label>
      <input id="stock" type="number" {...register('stock', { valueAsNumber: true })} />
      <label htmlFor="description">Описание</label>
      <textarea id="description" {...register('description')} />
      <button type="submit" disabled={!isDirty || isSubmitting}>Сохранить</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
`;

export const dirtyPatch = exercise({
  id: 'recipes-dirty-patch',
  title: 'Форма редактирования: отправляем только изменённые поля',
  level: 'M',
  env: 'react',
  starter: EDIT_IMPORTS + EDIT_STARTER,
  solution: EDIT_IMPORTS + EDIT_SOLUTION,
  tests: `
const user = userEvent.setup();
// Все вызовы update записываем, а в конце возвращаем метод на место.
const tSpy = () => {
  const original = api.products.update;
  const calls = [];
  api.products.update = (...args) => {
    calls.push(args);
    return original(...args);
  };
  return { calls, restore: () => { api.products.update = original; } };
};
const tReady = () => screen.findByLabelText('Название', {}, { timeout: 1500 });

it('pickDirty: плоские поля, вложенные объекты, массивы, ложные пометки', () => {
  expect(pickDirty({ a: 1, b: 2 }, { a: true })).toEqual({ a: 1 });
  expect(pickDirty({ a: 1, b: 2 }, { a: false, b: true })).toEqual({ b: 2 });
  expect(pickDirty({ a: 1, c: { x: 1, y: 2 } }, { a: true, c: { y: true } })).toEqual({ a: 1, c: { y: 2 } });
  expect(pickDirty({ c: { x: 1 } }, { c: {} })).toEqual({});
  expect(pickDirty({ tags: ['a', 'b', 'c'] }, { tags: [undefined, true] })).toEqual({ tags: ['a', 'b', 'c'] });
  expect(pickDirty({ a: 0, b: '' }, { a: true, b: true })).toEqual({ a: 0, b: '' });
  expect(pickDirty({ a: 1 }, {})).toEqual({});
});

it('после загрузки поля заполнены, «Сохранить» выключена', async () => {
  const p = await api.products.get(1);
  render(<ProductEditForm id={1} />);
  const title = await tReady();
  expect(title.value).toBe(p.title);
  expect(screen.getByLabelText('Цена').value).toBe(String(p.price));
  expect(screen.getByText('Сохранить').disabled).toBe(true);
});

it('изменили цену — в запросе только цена', async () => {
  const spy = tSpy();
  try {
    render(<ProductEditForm id={1} />);
    await tReady();
    await user.clear(screen.getByLabelText('Цена'));
    await user.type(screen.getByLabelText('Цена'), '1500');
    expect(screen.getByText('Сохранить').disabled).toBe(false);
    await user.click(screen.getByText('Сохранить'));
    expect(await screen.findByText('Сохранено', {}, { timeout: 500 })).toBeTruthy();
    expect(spy.calls).toEqual([[1, { price: 1500 }]]);
    expect(screen.getByText('Сохранить').disabled).toBe(true);
  } finally {
    spy.restore();
  }
});

it('два поля — два ключа; вернули прежнее значение — изменения нет', async () => {
  const spy = tSpy();
  try {
    const p = await api.products.get(1);
    render(<ProductEditForm id={1} />);
    await tReady();
    await user.type(screen.getByLabelText('Описание'), '!');
    expect(screen.getByText('Сохранить').disabled).toBe(false);
    await user.type(screen.getByLabelText('Описание'), '{Backspace}');
    expect(screen.getByText('Сохранить').disabled).toBe(true);
    await user.type(screen.getByLabelText('Описание'), '!');
    await user.clear(screen.getByLabelText('Остаток'));
    await user.type(screen.getByLabelText('Остаток'), '7');
    await user.click(screen.getByText('Сохранить'));
    expect(await screen.findByText('Сохранено', {}, { timeout: 500 })).toBeTruthy();
    expect(spy.calls).toEqual([[1, { description: p.description + '!', stock: 7 }]]);
  } finally {
    spy.restore();
  }
});

it('после сохранения «исходное» — сохранённое: второй раз цена уже не уходит', async () => {
  const spy = tSpy();
  try {
    const p = await api.products.get(1);
    render(<ProductEditForm id={1} />);
    await tReady();
    await user.clear(screen.getByLabelText('Цена'));
    await user.type(screen.getByLabelText('Цена'), '1500');
    await user.click(screen.getByText('Сохранить'));
    await screen.findByText('Сохранено', {}, { timeout: 500 });
    await user.type(screen.getByLabelText('Название'), '!');
    await user.click(screen.getByText('Сохранить'));
    await waitFor(() => expect(spy.calls.length).toBe(2));
    expect(spy.calls[1][1]).toEqual({ title: p.title + '!' });
  } finally {
    spy.restore();
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем «только изменённое»',
        text: 'Редактируют товар, но поменяли одно поле. Если отправить все, а за это время кто-то другой изменил остаток, ваша форма затрёт его правку старым значением. Запрос `PATCH` с одним полем такого не делает, и он меньше.',
      },
      {
        title: 'Что такое «изменённое»',
        text: 'RHF сравнивает значение поля с **исходным** (`defaultValues` или то, что пришло в последний `reset`). `formState.dirtyFields` — объект с пометками `{ price: true }`; `isDirty` — изменилось ли хоть что-то. Вернул прежнее значение — пометка пропала.',
      },
      {
        title: 'reset после загрузки и после сохранения',
        text: 'Данные пришли — `reset(toForm(товар))`: это новое исходное состояние, форма не изменена. Сохранили — снова `reset(toForm(ответ))`: иначе поля навсегда останутся «изменёнными», и вторая отправка пошлёт и цену, и новое название.',
        code: `reset(toForm(saved));`,
      },
      {
        title: 'pickDirty',
        text: 'Идём по пометкам: `true` — берём значение; вложенный объект — рекурсия; массив — берём целиком (RHF помечает элементы по отдельности, а сервер обычно ждёт массив целиком).',
      },
    ],
    mistakes: [
      'Не делать `reset` после успешного сохранения: форма «грязная» всегда.',
      'Читать `dirtyFields` не из `formState` в рендере, а где-то ещё: свойства `formState` подписываются на изменения, только если обратиться к ним при рендере.',
      'Отправлять пустой PATCH, когда ничего не менялось.',
    ],
  },
  hints: [
    '`pickDirty` — цикл по `Object.keys(dirty)`; три случая: массив, вложенный объект, `true`.',
    'В эффекте после загрузки: `reset(toForm(p))`; в `onSave` после ответа — `reset(toForm(saved))`.',
    'Кнопка: `disabled={!isDirty || isSubmitting}`; пустой `patch` — просто `return`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Квизы
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const raceQuiz = quiz({
  id: 'recipes-race-quiz',
  level: 'M',
  question: 'Пользователь быстро набрал в поле «логин» `ann`, потом `anna`. Запрос по `ann` занял 900 мс, по `anna` — 200 мс. В эффекте нет ни `ignore`, ни отмены. Что покажет поле через секунду?',
  options: [
    { text: 'Проверку по `anna`: она пришла последней по времени ввода', explain: 'Нет: «последний» здесь по времени ответа, а не по времени запроса.' },
    { text: 'Проверку по `ann`: её ответ пришёл позже и перезаписал состояние', correct: true, explain: 'Да. Ответ на `anna` пришёл через 200 мс, ответ на `ann` — через 900 мс, и он затёр более свежий результат. Под логином `anna` написано, что «свободен» результат по `ann`. Лечат флагом `ignore` в эффекте или отменой через `AbortController`.' },
    { text: 'React сам отбросит устаревший ответ', explain: 'Нет: промис не знает, что компонент уже интересуется другим значением. Это забота кода эффекта.' },
    { text: 'Ошибку: два запроса одновременно запрещены', explain: 'Нет, браузер спокойно держит несколько запросов параллельно.' },
  ],
});

export const keyQuiz = quiz({
  id: 'recipes-key-quiz',
  level: 'M',
  question: 'В форме стоит `shouldUnregister: true`. Поле показывается так: `{type === \'person\' ? <input {...register(\'name\')} /> : <input {...register(\'title\')} />}`. Пользователь ввёл имя, переключил тип на «компания». Что будет в данных формы?',
  options: [
    { text: 'Поля `name` не будет: оно размонтировалось', explain: 'Нет. Для React `input` в этом месте дерева остался тем же: он только получил другие свойства. Поле не размонтировано, значит, RHF его не убирает.' },
    { text: '`name` останется со старым значением, а `title` будет записано в ту же строку на экране', correct: true, explain: 'Да. Одинаковый тип элемента на том же месте дерева React переиспользует. RHF видит, что DOM-узел жив, и `name` остаётся. Лечит `key`: `<input key="name" …/>` и `<input key="title" …/>` — тогда узел меняется на новый, старый размонтируется, и `shouldUnregister` его уберёт (проверено запуском).' },
    { text: 'Форма выбросит ошибку: два поля в одном месте', explain: 'Нет, ошибки не будет: это штатное переиспользование элемента.' },
    { text: '`name` станет пустой строкой', explain: 'Нет: пустой строкой его сделал бы `resetField` или `setValue`, сам по себе он не обнуляется.' },
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Песочница: регистрация — проверка логина с debounce и отменой, маска, зависимые списки
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const recipesDemo = playground({
  id: 'recipes-demo',
  env: 'react',
  title: 'Регистрация: логин с debounce и отменой, маска телефона, страна → город',
  code: `import { useState, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { api } from '@academy/api';

api.delay = 700; // чтобы успеть увидеть «проверяем…» и отменённые запросы

// ── Маска (как в задаче) ──────────────────────────────────────────────────────────────────────────
const toDigits = (text) => {
  let d = text.replace(/\\D/g, '');
  if (d[0] === '7' || d[0] === '8') d = d.slice(1);
  return d.slice(0, 10);
};
const formatPhone = (d) => {
  if (!d) return '';
  let out = '+7 (' + d.slice(0, 3);
  if (d.length > 3) out += ') ' + d.slice(3, 6);
  if (d.length > 6) out += '-' + d.slice(6, 8);
  if (d.length > 8) out += '-' + d.slice(8, 10);
  return out;
};

// ── Логин: debounce 400 мс + отмена прошлого запроса ──────────────────────────────────────────────
//   Попробуй занятые: anna, boris, vera. Печатай быстро — в журнале справа один запрос, прошлые отменены.
function useLoginCheck(login) {
  const [state, setState] = useState({ status: 'idle', text: '' });
  useEffect(() => {
    if (login.length < 3) { setState({ status: 'idle', text: '' }); return; }
    setState({ status: 'wait', text: 'ждём, пока вы допишете…' });
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setState({ status: 'check', text: 'проверяем…' });
      api.users.checkLogin(login, { signal: controller.signal })
        .then((r) => setState(r.available ? { status: 'ok', text: 'свободен' } : { status: 'busy', text: 'занят' }))
        .catch((e) => { if (e.name !== 'AbortError') setState({ status: 'error', text: 'не удалось проверить' }); });
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [login]);
  return state;
}

// ── Списки страна → регион → город ────────────────────────────────────────────────────────────────
function useOptions(load, parent) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    if (!parent) { setItems([]); return; }
    let ignore = false;
    load(parent).then((list) => { if (!ignore) setItems(list); });
    return () => { ignore = true; };
  }, [parent]);
  return items;
}

function RegistrationForm() {
  const { register, handleSubmit, control, watch, resetField, formState: { errors } } = useForm({
    defaultValues: { login: '', phone: '', country: '', region: '', city: '' },
  });
  const [sent, setSent] = useState(null);
  const login = watch('login');
  const country = watch('country');
  const region = watch('region');
  const check = useLoginCheck(login);
  const countries = useOptions(() => api.geo.countries(), 'all');
  const regions = useOptions((c) => api.geo.regions(c), country);
  const cities = useOptions((r) => api.geo.cities(r), region);
  const color = { ok: 'green', busy: 'crimson', error: 'crimson' }[check.status] ?? '#666';

  return (
    <form onSubmit={handleSubmit((v) => setSent(v))} noValidate style={{ display: 'grid', gap: 6 }}>
      <label>Логин <input {...register('login', { validate: () => check.status !== 'busy' || 'Логин занят' })} /></label>
      <small style={{ color }}>{check.text}</small>
      {errors.login && <small role="alert" style={{ color: 'crimson' }}>{errors.login.message}</small>}

      <Controller name="phone" control={control} render={({ field }) => (
        <label>Телефон <input value={formatPhone(field.value)} onChange={(e) => field.onChange(toDigits(e.target.value))} inputMode="tel" /></label>
      )} />

      <label>Страна
        <select {...register('country', { onChange: () => { resetField('region'); resetField('city'); } })}>
          <option value="">—</option>
          {countries.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      <label>Регион
        <select disabled={!country} {...register('region', { onChange: () => resetField('city') })}>
          <option value="">—</option>
          {regions.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      </label>
      <label>Город
        <select disabled={!region} {...register('city')}>
          <option value="">—</option>
          {cities.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      <button type="submit">Зарегистрироваться</button>
      {sent && <pre style={{ margin: 0, fontSize: 12 }}>{JSON.stringify(sent)}</pre>}
    </form>
  );
}

// ── Журнал запросов (только для обучения) ─────────────────────────────────────────────────────────
export default function App() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    const id = setInterval(() => {
      setRows(api.log.filter((r) => r.url.includes('logins')).map((r) => r.url.replace('/api', '') + ' → ' + (r.end === -1 ? '…' : r.status === -1 ? 'отменён' : r.status)));
    }, 150);
    return () => clearInterval(id);
  }, []);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, alignItems: 'start' }}>
      <RegistrationForm />
      <div>
        <b>Проверки логина</b>
        <ul style={{ fontSize: 12, paddingLeft: 16 }}>{rows.map((r, i) => <li key={i}>{r}</li>)}</ul>
      </div>
    </div>
  );
}
`,
});
