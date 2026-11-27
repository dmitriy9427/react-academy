// Превью игровой задачи (env 'game'): «Твой код» и «Цель» — код ученика и эталон, к каждому дописан общий `demo`
// (сцена, которая вызывает функции из задачи). Превью перезапускается кнопкой, а не на каждую правку.

import { useState } from 'react';
import type { ExerciseDef } from '../../data/types';
import { GameCanvas } from './GameCanvas';

export function GameExercisePreview({ data, code }: { data: ExerciseDef; code: string }) {
  const demo = data.demo?.trim();
  const [run, setRun] = useState({ code, id: 0 });
  if (!demo) return null;
  const join = (src: string) => `${src}\n;\n${demo}`;
  return (
    <div className="shader-exercise">
      <div className="shader-pair">
        <GameCanvas code={join(run.code)} runId={run.id} size={data.size} pixelated={data.pixelated} fps={data.fps} label="Твой код" />
        {data.target !== false && <GameCanvas code={join(data.solution)} size={data.size} pixelated={data.pixelated} fps={data.fps} label="Цель" />}
      </div>
      <div>
        <button className="btn btn-sm" onClick={() => setRun((r) => ({ code, id: r.id + 1 }))} disabled={run.code === code}>
          Перезапустить превью с моим кодом
        </button>
      </div>
    </div>
  );
}
