import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FXAAPass } from "three/addons/postprocessing/FXAAPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { CopyShader } from "three/addons/shaders/CopyShader.js";
import type { Pass } from "three/addons/postprocessing/Pass.js";
import {
  DRAWS_INTO,
  lintPipeline,
  simulateComposer,
  traceComposer,
  type Kind,
  type TracePass,
} from "./composer";

/**
 * Подставной рендерер: вместо пикселей у каждого буфера список «что нарисовано». Сцена рисует ['сцена'];
 * полноэкранный квад берёт содержимое буфера из своей текстуры-uniform и добавляет метку текущего прохода;
 * AdditiveBlending (финал UnrealBloomPass) дописывает метку к тому, что уже лежит в цели.
 */
function makeRenderer() {
  const content = new Map<THREE.WebGLRenderTarget | null, string[]>();
  const owner = new Map<THREE.Texture, THREE.WebGLRenderTarget>();
  let cur: THREE.WebGLRenderTarget | null = null;
  let label = "";
  const get = (t: THREE.WebGLRenderTarget | null) => content.get(t) ?? [];
  const renderer = {
    autoClear: true,
    autoClearColor: true,
    autoClearDepth: true,
    autoClearStencil: true,
    toneMapping: THREE.NoToneMapping,
    toneMappingExposure: 1,
    outputColorSpace: THREE.SRGBColorSpace,
    state: { buffers: { stencil: { setTest() {} } } },
    getSize: (v: THREE.Vector2) => v.set(400, 300),
    getPixelRatio: () => 1,
    getRenderTarget: () => cur,
    setRenderTarget(t: THREE.WebGLRenderTarget | null) {
      if (t) owner.set(t.texture, t);
      cur = t;
    },
    getClearColor: (c: THREE.Color) => c.set(0),
    getClearAlpha: () => 1,
    setClearColor() {},
    setClearAlpha() {},
    clear() {},
    render(obj: THREE.Object3D) {
      if ((obj as THREE.Scene).isScene) {
        content.set(cur, [label]);
        return;
      }
      const mat = (obj as THREE.Mesh).material as THREE.ShaderMaterial;
      if (mat.blending === THREE.AdditiveBlending) {
        const was = get(cur);
        content.set(cur, was[was.length - 1] === label ? was : [...was, label]);
        return;
      }
      // ShaderMaterial — текстура в uniform (tDiffuse и др.), MeshBasicMaterial (копия в UnrealBloomPass) — в map
      const texs = [
        ...Object.values(mat.uniforms ?? {}).map((u) => u.value),
        (mat as unknown as THREE.MeshBasicMaterial).map,
      ];
      const tex = texs.find((t) => t?.isTexture && owner.has(t));
      const src = tex ? get(owner.get(tex)!) : [];
      content.set(cur, src[src.length - 1] === label ? src : [...src, label]);
    },
  };
  return { renderer, get, setLabel: (l: string) => (label = l) };
}

function makePass(kind: Kind): Pass {
  if (kind === "render")
    return new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  if (kind === "bloom")
    return new UnrealBloomPass(new THREE.Vector2(400, 300), 1, 0.4, 1);
  if (kind === "output") return new OutputPass();
  if (kind === "fxaa") return new FXAAPass();
  return new ShaderPass(CopyShader);
}
const ADDS: Partial<Record<Kind, string>> = {
  render: "сцена",
  bloom: "свечение",
  effect: "зерно",
  output: "sRGB",
  fxaa: "FXAA",
};

/** Прогон настоящего EffectComposer r187: после каждого прохода — содержимое rt1, rt2 и экрана. */
function runReal(chain: TracePass[]) {
  const { renderer, get, setLabel } = makeRenderer();
  const composer = new EffectComposer(
    renderer as unknown as THREE.WebGLRenderer,
  );
  const log: {
    pass: string;
    rt1: string[];
    rt2: string[];
    screen: string[];
  }[] = [];
  for (const p of chain) {
    const pass = makePass(p.kind);
    pass.enabled = p.enabled;
    pass.needsSwap = p.needsSwap;
    const orig = pass.render.bind(pass);
    pass.render = (...args: Parameters<Pass["render"]>) => {
      setLabel(p.adds);
      orig(...args);
      log.push({
        pass: p.name,
        rt1: get(composer.renderTarget1),
        rt2: get(composer.renderTarget2),
        screen: get(null),
      });
    };
    composer.addPass(pass);
  }
  composer.render(0.016);
  return log;
}

const KINDS: Kind[] = ["render", "bloom", "effect", "output", "fxaa"];
const tp = (kind: Kind, extra: Partial<TracePass> = {}): TracePass => ({
  name: kind,
  kind,
  adds: ADDS[kind]!,
  needsSwap: DRAWS_INTO[kind] === "write",
  enabled: true,
  ...extra,
});

describe("composer: модель против настоящего EffectComposer r187", () => {
  it("needsSwap по умолчанию и куда проход рисует, когда он не последний", () => {
    for (const kind of KINDS) {
      const pass = makePass(kind);
      expect(pass.needsSwap, kind).toBe(DRAWS_INTO[kind] === "write");
      const { renderer } = makeRenderer();
      const read = new THREE.WebGLRenderTarget(4, 4);
      const write = new THREE.WebGLRenderTarget(4, 4);
      const targets: (THREE.WebGLRenderTarget | null)[] = [];
      const r = {
        ...renderer,
        render: () => targets.push(renderer.getRenderTarget()),
      };
      const set = renderer.setRenderTarget;
      r.setRenderTarget = (t) => {
        set(t);
      };
      r.getRenderTarget = renderer.getRenderTarget;
      pass.render(r as unknown as THREE.WebGLRenderer, write, read, 0, false);
      expect(targets[targets.length - 1], kind).toBe(
        DRAWS_INTO[kind] === "read" ? read : write,
      );
    }
  });

  it("цепочки из урока: читает/пишет и содержимое буферов", () => {
    const bloom = [tp("render"), tp("bloom"), tp("output")];
    expect(
      simulateComposer(bloom).map((s) => [s.read, s.write, s.result]),
    ).toEqual([
      ["rt2", "rt1", "rt2"],
      ["rt2", "rt1", "rt2"],
      ["rt2", "rt1", "screen"],
    ]);
    const grain = [
      tp("render"),
      tp("effect"),
      tp("effect", { adds: "виньетка" }),
      tp("output"),
    ];
    expect(simulateComposer(grain).map((s) => [s.read, s.write])).toEqual([
      ["rt2", "rt1"],
      ["rt2", "rt1"],
      ["rt1", "rt2"],
      ["rt2", "rt1"],
    ]);
    for (const chain of [bloom, grain]) {
      const real = runReal(chain);
      const trace = traceComposer(chain);
      expect(
        trace.map((s) => ({
          pass: s.pass,
          rt1: s.buffers.rt1,
          rt2: s.buffers.rt2,
          screen: s.screen ?? [],
        })),
      ).toEqual(real);
    }
    expect(traceComposer(grain).at(-1)!.screen).toEqual([
      "сцена",
      "зерно",
      "виньетка",
      "sRGB",
    ]);
  });

  it("неверный needsSwap: картинка ShaderPass теряется, после RenderPass читается пустой буфер", () => {
    const lost = traceComposer([
      tp("render"),
      tp("effect", { needsSwap: false }),
      tp("output"),
    ]);
    expect(lost[1].mismatch).toBe("lost");
    expect(lost[2].screen).toEqual(["сцена", "sRGB"]);
    const stale = traceComposer([
      tp("render", { needsSwap: true }),
      tp("output"),
    ]);
    expect(stale[0].mismatch).toBe("stale");
    expect(stale[1].screen).toEqual(["sRGB"]);
    for (const t of [lost, stale]) {
      const chain =
        t === lost
          ? [tp("render"), tp("effect", { needsSwap: false }), tp("output")]
          : [tp("render", { needsSwap: true }), tp("output")];
      expect(runReal(chain).at(-1)!.screen).toEqual(t.at(-1)!.screen);
    }
  });

  it("300 случайных цепочек: содержимое rt1, rt2 и экрана после каждого прохода совпадает", () => {
    let s = 12345;
    const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let n = 0; n < 300; n++) {
      const len = 1 + Math.floor(rnd() * 6);
      const chain = Array.from({ length: len }, (_, i) => {
        const kind = KINDS[Math.floor(rnd() * KINDS.length)];
        return tp(kind, {
          name: `${kind}${i}`,
          adds: `${ADDS[kind]}${i}`,
          enabled: rnd() > 0.2,
          needsSwap:
            rnd() > 0.85
              ? DRAWS_INTO[kind] !== "write"
              : DRAWS_INTO[kind] === "write",
        });
      });
      const trace = traceComposer(chain);
      const real = runReal(chain);
      expect(
        trace.map((t) => ({
          pass: t.pass,
          rt1: t.buffers.rt1,
          rt2: t.buffers.rt2,
          screen: t.screen ?? [],
        })),
        JSON.stringify(chain),
      ).toEqual(real);
    }
  });

  it("lintPipeline: правила из урока", () => {
    const k = (...kinds: Kind[]) => kinds.map((kind) => ({ kind }));
    expect(lintPipeline(k("render", "bloom", "output", "fxaa"))).toEqual([]);
    expect(lintPipeline(k("render", "bloom"))).toEqual([
      { rule: "no-output", index: -1 },
    ]);
    expect(lintPipeline(k("render", "output", "bloom"))).toEqual([
      { rule: "linear-after-output", index: 2 },
    ]);
    expect(lintPipeline(k("render", "fxaa", "output"))).toEqual([
      { rule: "fxaa-before-output", index: 1 },
    ]);
    expect(lintPipeline(k("fxaa", "output"))).toEqual([
      { rule: "render-first", index: 0 },
      { rule: "fxaa-before-output", index: 0 },
    ]);
  });
});
