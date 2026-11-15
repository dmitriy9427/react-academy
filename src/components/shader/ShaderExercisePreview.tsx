// Превью шейдерной задачи: твой шейдер вживую и рядом картинка-цель (решение) — режим «повтори картинку».
// Слайдеры своих uniforms действуют на обе картинки, чтобы сравнивать при одинаковых входах.

import { useState } from 'react';
import type { ExerciseDef } from '../../data/types';
import { isVertexShader } from '../../engine/glsl';
import { MeshCanvas } from './MeshCanvas';
import { ShaderCanvas, type ShaderStatus } from './ShaderCanvas';
import { ShaderErrors, TextureControls, UniformControls, useDebounced, useTextureState, useUniformState } from './ShaderPlayground';

/** Состояние редактора шейдерной задачи: отложенный исходник и ошибки для подсветки строк. */
export function useShaderEditor(code: string | null) {
  const source = useDebounced(code ?? '');
  const [status, setStatus] = useState<ShaderStatus | null>(null);
  const diagnostics =
    code === null
      ? undefined
      : (status?.errors ?? []).filter((e) => e.line).map((e) => ({ line: e.line!, message: e.hint ? `${e.message}\n${e.hint}` : e.message }));
  return { source, status, setStatus, diagnostics };
}

export function ShaderExercisePreview({ data, editor }: { data: ExerciseDef; editor: ReturnType<typeof useShaderEditor> }) {
  // слайдеры — и для uniforms шейдера показа (ping-pong)
  const uniforms = useUniformState([data.solution, data.display !== 'points' && data.display, data.scene].filter(Boolean).join('\n'));
  const showTarget = data.target !== false;
  const tex = useTextureState([data.solution, data.display !== 'points' && data.display, data.scene].filter(Boolean).join('\n'), data.textures);
  if (isVertexShader(data.solution)) {
    const common = { uniforms: uniforms.values, mesh: data.mesh, fragment: data.fragment, wireframe: data.wireframe, aspect: data.aspect ?? 1.3 };
    return (
      <div className="shader-exercise">
        <div className={showTarget ? 'shader-pair' : undefined}>
          <MeshCanvas label="Твой шейдер" source={editor.source} onStatus={editor.setStatus} {...common} />
          {showTarget && <MeshCanvas label="Цель — так должно получиться" source={data.solution.trim()} {...common} />}
        </div>
        <UniformControls controls={uniforms.controls} values={uniforms.values} onChange={uniforms.set} />
        <ShaderErrors status={editor.status} />
      </div>
    );
  }
  return (
    <div className="shader-exercise">
      <div className={showTarget ? 'shader-pair' : undefined}>
        <ShaderCanvas
          label="Твой шейдер"
          source={editor.source}
          uniforms={uniforms.values}
          pixels={data.pixels}
          aspect={data.aspect}
          state={data.state}
          display={data.display}
          steps={data.steps}
          scene={data.scene}
          passes={data.passes}
          textures={tex.active}
          onStatus={editor.setStatus}
        />
        {showTarget && (
          <ShaderCanvas label="Цель — так должно получиться" source={data.solution.trim()} uniforms={uniforms.values} pixels={data.pixels} aspect={data.aspect} state={data.state} display={data.display} steps={data.steps} scene={data.scene} passes={data.passes} textures={tex.active} />
        )}
      </div>
      <TextureControls state={tex} />
      <UniformControls controls={uniforms.controls} values={uniforms.values} onChange={uniforms.set} />
      <ShaderErrors status={editor.status} />
    </div>
  );
}
