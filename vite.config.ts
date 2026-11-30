import { execFileSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import mdx from '@mdx-js/rollup';
import remarkGfm from 'remark-gfm';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMdxFrontmatter from 'remark-mdx-frontmatter';
import rehypeSlug from 'rehype-slug';
import rehypeShiki from '@shikijs/rehype';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { toHtml } from 'hast-util-to-html';
import { extractInterview } from './src/data/interview.ts';

const mdxPlugin = mdx({
  remarkPlugins: [remarkGfm, remarkFrontmatter, [remarkMdxFrontmatter, { name: 'frontmatter' }]],
  rehypePlugins: [
    rehypeSlug,
    [rehypeShiki, { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false }],
  ],
});

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const LESSON_GLOB = 'content/*/*.mdx';

/** Простой разбор YAML-frontmatter уроков: только плоские пары `ключ: значение`. */
function readFrontmatter(file: string): Record<string, string | number> {
  const match = readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/);
  const meta: Record<string, string | number> = {};
  for (const line of match?.[1].split('\n') ?? []) {
    const pair = line.match(/^(\w+):\s*(.*)$/);
    if (!pair) continue;
    const raw = pair[2].trim().replace(/^(['"])(.*)\1$/, '$2');
    meta[pair[1]] = /^\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw;
  }
  return meta;
}

/**
 * `virtual:lesson-meta` — frontmatter всех уроков, собранный при сборке.
 * Если импортировать frontmatter из самих .mdx, все уроки попадут в основной бандл.
 */
function lessonMeta(): Plugin {
  const id = 'virtual:lesson-meta';
  const resolved = `\0${id}`;
  return {
    name: 'lesson-meta',
    resolveId: (source) => (source === id ? resolved : undefined),
    load(loadId) {
      if (loadId !== resolved) return;
      const meta: Record<string, unknown> = {};
      for (const file of globSync(LESSON_GLOB, { cwd: ROOT }).sort()) {
        const absolute = resolve(ROOT, file);
        this.addWatchFile(absolute);
        const [, moduleSlug, slug] = file.match(/content\/([^/]+)\/([^/]+)\.mdx$/)!;
        meta[`${moduleSlug}/${slug}`] = readFrontmatter(absolute);
      }
      return `export default ${JSON.stringify(meta)};`;
    },
    configureServer(server) {
      // новый урок — пересобрать список
      server.watcher.on('add', (file) => {
        if (!/content\/[^/]+\/[^/]+\.mdx$/.test(file)) return;
        const mod = server.moduleGraph.getModuleById(resolved);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

/** markdown → HTML для тренажёра (те же темы подсветки, что в уроках). */
const markdownToHtml = (() => {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeShiki, { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false });
  return async (md: string) => toHtml(await processor.run(processor.parse(md)));
})();
const inlineHtml = async (md: string) => (await markdownToHtml(md)).replace(/^<p>([\s\S]*)<\/p>$/, '$1');

/**
 * `virtual:interview` — вопросы тренажёра из разделов «На собеседовании» всех уроков (src/data/interview.ts),
 * markdown уже превращён в HTML: в браузер не едут ни парсер, ни подсветка.
 */
function interviewQuestions(): Plugin {
  const id = 'virtual:interview';
  const resolved = `\0${id}`;
  return {
    name: 'interview-questions',
    resolveId: (source) => (source === id ? resolved : undefined),
    async load(loadId) {
      if (loadId !== resolved) return;
      const out = [];
      for (const file of globSync(LESSON_GLOB, { cwd: ROOT }).sort()) {
        const absolute = resolve(ROOT, file);
        this.addWatchFile(absolute);
        const lessonId = file.match(/content\/([^/]+\/[^/]+)\.mdx$/)![1];
        for (const q of extractInterview(lessonId, readFileSync(absolute, 'utf8'))) {
          out.push({
            ...q,
            question: await inlineHtml(q.question),
            ...(q.hint ? { hint: await inlineHtml(q.hint) } : {}),
            ...(q.prompt ? { prompt: await markdownToHtml(q.prompt) } : {}),
            strong: await markdownToHtml(q.strong),
            ...(q.weak ? { weak: await markdownToHtml(q.weak) } : {}),
            ...(q.followups ? { followups: await markdownToHtml(q.followups) } : {}),
          });
        }
      }
      return `export default ${JSON.stringify(out)};`;
    },
  };
}

/**
 * Песочница (preview.html) собирается отдельно, с development-сборкой React. В production-сборке React 19 нет
 * `act` — Testing Library падает с «act is not a function», все тесты React-задач красные; заодно ученик теряет
 * предупреждения React (ключи, хуки) и dev-проверки библиотек (Motion `strict`). Приложение и песочница общаются
 * только через postMessage, общих чанков им не нужно. Основная сборка — как обычно, без preview.html; после неё
 * этот плагин запускает вторую: `NODE_ENV=development vite build --mode development` в тот же outDir.
 */
const PREVIEW_ONLY = process.env.ACADEMY_PREVIEW_BUILD === '1';

function previewDevBuild(): Plugin {
  let outDir = 'dist';
  return {
    name: 'preview-dev-build',
    apply: 'build',
    configResolved: (config) => void (outDir = config.build.outDir),
    closeBundle() {
      if (PREVIEW_ONLY || process.env.VITEST) return;
      const vite = resolve(ROOT, 'node_modules/vite/bin/vite.js');
      execFileSync(process.execPath, [vite, 'build', '--mode', 'development', '--outDir', outDir], {
        cwd: ROOT,
        stdio: 'inherit',
        env: { ...process.env, NODE_ENV: 'development', ACADEMY_PREVIEW_BUILD: '1' },
      });
    },
  };
}

export default defineConfig({
  // GitHub Pages serves this project from /react-academy/; local development stays at /.
  base: process.env.GITHUB_ACTIONS ? '/react-academy/' : '/',
  plugins: [
    previewDevBuild(),
    lessonMeta(),
    interviewQuestions(),
    <Plugin>{
      ...mdxPlugin,
      enforce: 'pre',
      // `?raw`-импорты уроков (для поиска) должны отдавать исходный текст, а не скомпилированный MDX.
      transform(code, id) {
        if (id.includes('?')) return null;
        return mdxPlugin.transform!.call(this as never, code, id) as Promise<{ code: string } | undefined>;
      },
    },
    react({ include: /\.(mdx|tsx|ts)$/ }),
  ],
  worker: { format: 'es' },
  // Предоптимизация в dev: иначе первая задача на типы или React перезагружает страницу
  optimizeDeps: {
    include: [
      'sucrase',
      'typescript-api',
      '@testing-library/react',
      '@testing-library/user-event',
      'react-dom/client',
      'three',
      '@react-three/fiber',
      '@react-three/drei',
      'gsap',
      'gsap/CustomEase',
      'gsap/Draggable',
      'gsap/DrawSVGPlugin',
      'gsap/Flip',
      'gsap/InertiaPlugin',
      'gsap/MorphSVGPlugin',
      'gsap/MotionPathPlugin',
      'gsap/Observer',
      'gsap/ScrambleTextPlugin',
      'gsap/ScrollSmoother',
      'gsap/ScrollTrigger',
      'gsap/SplitText',
      'gsap/TextPlugin',
      '@gsap/react',
      'motion',
      'motion/react',
    ],
  },
  build: {
    ...(PREVIEW_ONLY ? { emptyOutDir: false, copyPublicDir: false } : {}),
    rollupOptions: {
      // preview.html — iframe-рантайм для React-задач, собирается отдельно (previewDevBuild)
      input: PREVIEW_ONLY ? { preview: resolve(ROOT, 'preview.html') } : { main: resolve(ROOT, 'index.html') },
    },
  },
  test: {
    environment: 'node',
    // Кэш трансформаций не знает о новых файлах в import.meta.glob — тесты контента не видели бы новых уроков.
    fsModuleCache: false,
    // Заготовки задач намеренно содержат баги (например, промис без catch). Их необработанные
    // отклонения рождаются внутри кода песочницы — такие ошибки не считаем сбоем тестов.
    onUnhandledError: (error) => !(error.stack ?? '').includes('src/engine/'),
    include: ['src/**/*.test.ts', 'content/**/*.test.ts'],
  },
});
