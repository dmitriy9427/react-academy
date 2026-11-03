# Как прогнать лабу целиком и подставить настоящие выводы (сработало в 24/01–24/03)

1. В `.ex.ts` в каждом `check.sample` пишем шаблон `@@Sn@@` (n — номер шага с единицы; у шагов без `commands` проверка-вопрос, шаблона нет).
2. Генерируем bash-скрипт из самой лабы (файл в корне репозитория, потом удалить; `ИМЯ_ЛАБЫ` и путь к `.ex` заменить):

```ts
// labdump.tmp.mts — запуск: npx vite-node labdump.tmp.mts
import { writeFileSync } from 'node:fs';
import { codemodLab as LAB } from './content/24-quality/03-codemods.ex';
let sh = 'set -u\nOUT="$PWD/out"; mkdir -p "$OUT"\n';   // OUT абсолютный: шаги делают cd
LAB.steps.forEach((s, i) => {
  let block = '';
  if (s.file) block += "cat > '" + s.file.path + "' <<'LABFILE_EOF'\n" + s.file.code + (s.file.code.endsWith('\n') ? '' : '\n') + 'LABFILE_EOF\n';
  if (s.commands) block += s.commands.trim() + '\n';
  if (s.commands) sh += '{\n' + block + '} > "$OUT/S' + (i + 1) + '.txt" 2>&1\n';   // шаги без команд пропускаем: пустой { } ломает bash
  else if (block) sh += block;
});
writeFileSync('<scratchpad>/labrun.sh', sh);
```

3. `rm -rf labfull && mkdir labfull && cd labfull && bash ../labrun.sh` (чистая папка; zsh не делит переменную с командой на слова — в проверках использовать функции).
4. Подстановка: для каждого `out/Sn.txt` убрать ANSI (`\x1b\[[0-9;]*m`), заменить абсолютный путь папки на `/work`, экранировать `\` → `\\`, обратную кавычку → `\``, `${` → `\${`
   и заменить `@@Sn@@` (python: `s.replace('@@S1@@', '\n' + text.rstrip('\n') + '\n')`). Затем `npx vitest run content -t "<модуль>"` — правила `check` проверяются на образцах.
5. Длинные стеки ошибок срезать в самой команде лабы: `2>&1 | grep -v "^    at "`; переменные времени (`Time elapsed`, `25ms`) не включать в правила `re`.
