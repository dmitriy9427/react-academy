// Превью задачи «голого» WebGL (env 'webgl'): «Твой код» и «Цель» — код ученика и эталон на холстах того же размера,
// что в тестах. Если у задачи есть demo (ученик пишет только функцию), оно дописывается к обоим кодам — вызывает
// функцию и показывает результат; тесты demo не видят. Журнал у своего кода свёрнут (раскрывается сам, если есть ошибки WebGL). Перезапуск — кнопкой.

import { useState } from 'react';
import type { ExerciseDef } from '../../data/types';
import { WebglCanvas } from './WebglCanvas';

export function WebglExercisePreview({ data, code }: { data: ExerciseDef; code: string }) {
  const [run, setRun] = useState({ code, id: 0 });
  const withDemo = (c: string) => (data.demo ? `${c}\n${data.demo}` : c);
  const size = data.size ?? [64, 64];
  const pixelated = Math.max(...size) <= 96;
  return (
    <div className="shader-exercise">
      <div className="shader-pair">
        <WebglCanvas code={withDemo(run.code)} runId={run.id} size={size} pixelated={pixelated} label="Твой код" journalOpen={false} />
        {data.target !== false && <WebglCanvas code={withDemo(data.solution)} size={size} pixelated={pixelated} label="Цель" journalOpen={false} />}
      </div>
      <div>
        <button className="btn btn-sm" onClick={() => setRun((r) => ({ code, id: r.id + 1 }))} disabled={run.code === code}>
          Перезапустить превью с моим кодом
        </button>
      </div>
    </div>
  );
}
