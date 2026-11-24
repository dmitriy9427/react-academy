// Среда «голого» WebGL (модуль 39). Код ученика — обычный JavaScript: сам берёт контекст `canvas.getContext('webgl2')`,
// сам компилирует шейдеры, создаёт буферы и рисует. Среда даёт только холст, requestAnimationFrame и журнал:
//
//  - журнал вызовов — контекст, который получает ученик, обёрнут в Proxy: каждый вызов метода записывается
//    (имя, аргументы с именами констант, номер кадра), а после вызова проверяется gl.getError() — ошибка
//    приписывается именно тому вызову, который её вызвал, с русской подсказкой (HINTS);
//  - время — requestAnimationFrame среды: в превью его двигает настоящий кадр воркера, в тестах — frames(n);
//  - тесты — те же глобалы плюс pixel(x, y), image(), glCalls(), drawCalls(), glErrors() (webglTestGlobals).
//
// Файл не зависит от DOM: работает в воркере (OffscreenCanvas), в окне и в странице Chrome для тестов Node
// (src/engine/webgl-chrome.test-util.ts собирает его в один скрипт).

import { ShaderImage } from './glsl';

/** Один записанный вызов метода контекста. */
export interface GlCall {
  /** Номер кадра: 0 — код верхнего уровня (настройка), 1, 2… — колбэки requestAnimationFrame. */
  frame: number;
  name: string;
  /** Аргументы, как их удобно читать: константы по именам, объекты WebGL — «Buffer 1», массивы — коротко. */
  args: string;
  /** Что вернул вызов (только для create*, get*Location, getError, check*). */
  result?: string;
  /** Ошибка WebGL, которую вызвал этот вызов: INVALID_OPERATION… */
  error?: string;
  /** Подсказка по-русски: что обычно значит эта ошибка у этого метода. */
  hint?: string;
  /**
   * compileShader / linkProgram, которые не удались: это не ошибка getError (вызов «успешен», просто статус false),
   * поэтому журнал сам спрашивает COMPILE_STATUS / LINK_STATUS и кладёт сюда лог драйвера.
   */
  log?: string;
}

export interface Journal {
  calls: GlCall[];
  /** Сколько вызовов записывать (дальше только считать). */
  limit: number;
  /** Проверять ли gl.getError() после каждого вызова (дорого: в превью — только первые кадры). */
  checkErrors: boolean;
  /** Сколько вызовов не поместилось в limit. */
  dropped: number;
  frame: number;
  /** Счётчики текущего кадра: всего вызовов и draw call. */
  frameCalls: number;
  frameDraws: number;
  /** Все ошибки (в том числе из вызовов, не попавших в limit) и неудачные компиляции/линковки (у них `log`). */
  errors: GlCall[];
}

export function createJournal(limit = 5000, checkErrors = true): Journal {
  return { calls: [], limit, checkErrors, dropped: 0, frame: 0, frameCalls: 0, frameDraws: 0, errors: [] };
}

export const DRAW_METHODS = new Set([
  'drawArrays',
  'drawElements',
  'drawArraysInstanced',
  'drawElementsInstanced',
  'drawRangeElements',
]);

export const GL_ERRORS: Record<number, string> = {
  0x0500: 'INVALID_ENUM',
  0x0501: 'INVALID_VALUE',
  0x0502: 'INVALID_OPERATION',
  0x0505: 'OUT_OF_MEMORY',
  0x0506: 'INVALID_FRAMEBUFFER_OPERATION',
  0x9242: 'CONTEXT_LOST_WEBGL',
};

/** Подсказки к частым ошибкам: «метод:ошибка» или «*:ошибка». */
const HINTS: Record<string, string> = {
  'drawArrays:INVALID_OPERATION':
    'Нечем рисовать: не вызван gl.useProgram, программа не слинкована, блок uniform не привязан к буферу (uniformBlockBinding + bindBufferBase) или буфер меньше блока (UNIFORM_BLOCK_DATA_SIZE), включённый атрибут (enableVertexAttribArray) не связан с буфером (vertexAttribPointer не выполнился?), или first + count вершин читают за концом буфера. Если рисуешь в свой framebuffer — проверь петлю обратной связи: программа читает сэмплером текстуру, которая прикреплена к framebuffer, в который сейчас идёт запись (нужна вторая текстура — ping-pong).',
  'drawElements:INVALID_OPERATION':
    'Нет программы; нет буфера индексов (ELEMENT_ARRAY_BUFFER привязывают при привязанном VAO — он хранится в VAO); offset (в БАЙТАХ) не делится на размер типа индекса (2 у UNSIGNED_SHORT, 4 у UNSIGNED_INT); count индексов читает за концом буфера индексов; индекс больше числа вершин в буфере атрибута; или тип не тот, что у массива (Uint16Array, прочитанный как UNSIGNED_INT, даёт огромные индексы); или петля обратной связи — программа читает текстуру, в которую сейчас рисует framebuffer.',
  'drawElements:INVALID_ENUM':
    'Неизвестный режим или тип индексов: тип — только UNSIGNED_BYTE, UNSIGNED_SHORT или UNSIGNED_INT (FLOAT нельзя).',
  'drawElements:INVALID_VALUE': 'Отрицательные count или offset.',
  'drawArraysInstanced:INVALID_OPERATION':
    'Как у drawArrays (нет программы, атрибут без буфера, чтение за концом), плюс атрибут с делителем читает за концом: экземпляров больше, чем данных в его буфере (instanceCount / divisor элементов).',
  'drawArraysInstanced:INVALID_VALUE': 'Отрицательные first, count или instanceCount.',
  'drawElementsInstanced:INVALID_OPERATION':
    'Как у drawElements (нет буфера индексов в VAO, offset не кратен типу, индекс за пределами), плюс атрибут с делителем читает за концом своего буфера.',
  'drawElementsInstanced:INVALID_ENUM': 'Неизвестный режим или тип индексов: UNSIGNED_BYTE, UNSIGNED_SHORT или UNSIGNED_INT.',
  'drawElementsInstanced:INVALID_VALUE': 'Отрицательные count, offset или instanceCount.',
  'vertexAttribDivisor:INVALID_VALUE': 'Номер атрибута −1 (getAttribLocation не нашёл имя) или больше MAX_VERTEX_ATTRIBS − 1.',
  'cullFace:INVALID_ENUM': 'cullFace принимает только BACK, FRONT или FRONT_AND_BACK (включает отсечение gl.enable(gl.CULL_FACE)).',
  'frontFace:INVALID_ENUM': 'frontFace принимает только CCW (против часовой, по умолчанию) или CW.',
  'lineWidth:INVALID_VALUE': 'Толщина линии должна быть больше 0 (и почти везде работает только 1: ALIASED_LINE_WIDTH_RANGE = [1, 1]).',
  'drawArrays:INVALID_ENUM': 'Неизвестный режим рисования: нужен gl.TRIANGLES, gl.LINES, gl.POINTS…',
  'drawArrays:INVALID_VALUE': 'Отрицательные first или count.',
  'bufferData:INVALID_OPERATION': 'К этой цели не привязан буфер: сначала gl.bindBuffer(цель, буфер).',
  'bufferSubData:INVALID_OPERATION': 'К этой цели не привязан буфер: сначала gl.bindBuffer(цель, буфер).',
  'bufferSubData:INVALID_VALUE': 'Данные не помещаются в буфер: offset + размер больше, чем выделил bufferData.',
  'vertexAttribPointer:INVALID_OPERATION':
    'stride или offset не делятся на размер типа (у FLOAT — на 4: они в БАЙТАХ, а не в числах), или к ARRAY_BUFFER не привязан буфер при offset ≠ 0 — vertexAttribPointer запоминает именно привязанный сейчас буфер.',
  'vertexAttribPointer:INVALID_VALUE':
    'Номер атрибута −1 (getAttribLocation не нашёл имя: опечатка или атрибут не используется в шейдере), size не 1–4, stride или offset отрицательные, или stride больше 255.',
  'vertexAttribPointer:INVALID_ENUM': 'Тип данных — FLOAT, UNSIGNED_BYTE, BYTE, UNSIGNED_SHORT, SHORT, INT, UNSIGNED_INT или HALF_FLOAT.',
  'vertexAttribIPointer:INVALID_ENUM': 'vertexAttribIPointer — только для целых типов (BYTE, SHORT, INT и беззнаковые); для FLOAT — vertexAttribPointer.',
  'vertexAttrib4f:INVALID_VALUE': 'Номер атрибута −1 или больше MAX_VERTEX_ATTRIBS − 1.',
  'disableVertexAttribArray:INVALID_VALUE': 'Номер атрибута −1: getAttribLocation не нашёл такое имя.',
  'bindBuffer:INVALID_OPERATION':
    'Этот буфер уже привязывали к ELEMENT_ARRAY_BUFFER (или наоборот): в WebGL буфер индексов нельзя использовать как буфер вершин. Или буфер удалён.',
  'bindBuffer:INVALID_ENUM': 'Неизвестная цель: ARRAY_BUFFER, ELEMENT_ARRAY_BUFFER, UNIFORM_BUFFER, COPY_READ_BUFFER…',
  'bufferData:INVALID_VALUE': 'Отрицательный размер или вместо данных не типизированный массив.',
  'bufferData:INVALID_ENUM': 'Неизвестная цель или usage: usage — STATIC_DRAW, DYNAMIC_DRAW, STREAM_DRAW (и *_READ, *_COPY).',
  'getBufferSubData:INVALID_VALUE': 'offset + длина массива больше размера буфера.',
  'getBufferSubData:INVALID_OPERATION': 'К этой цели не привязан буфер.',
  'bindVertexArray:INVALID_OPERATION': 'VAO удалён (deleteVertexArray) или создан другим контекстом.',
  'enableVertexAttribArray:INVALID_VALUE':
    'Номер атрибута −1: getAttribLocation не нашёл такое имя (опечатка, или компилятор выкинул неиспользуемый атрибут).',
  'useProgram:INVALID_OPERATION': 'Программа не слинкована: проверь gl.getProgramParameter(program, gl.LINK_STATUS).',
  'uniform1f:INVALID_OPERATION':
    'Тип не совпадает с объявлением в шейдере (uniform1f для vec2?), не вызван gl.useProgram (uniform* пишет в ТЕКУЩУЮ программу), или location от другой программы, а не от выбранной сейчас.',
  'uniform1fv:INVALID_OPERATION': 'Тип не совпадает (uniform1fv — для float), нет useProgram этой программы, или длина больше, чем у не-массива (для одного значения нужно ровно столько чисел, сколько в типе).',
  'uniform2fv:INVALID_OPERATION': 'Тип не vec2, нет useProgram этой программы, или передано больше двух чисел в не-массив (для uniform vec2 x[2] нужно 4).',
  'uniform2fv:INVALID_VALUE': 'Длина массива не кратна 2.',
  'uniform3fv:INVALID_OPERATION': 'Тип не vec3, нет useProgram этой программы, или чисел больше трёх у не-массива.',
  'uniform3fv:INVALID_VALUE': 'Длина массива не кратна 3.',
  'uniform4fv:INVALID_OPERATION': 'Тип не vec4, нет useProgram этой программы, или чисел больше четырёх у не-массива.',
  'uniform4fv:INVALID_VALUE': 'Длина массива не кратна 4.',
  'uniform2i:INVALID_OPERATION': 'Тип не ivec2/bvec2 или нет useProgram этой программы.',
  'uniform1i:INVALID_VALUE': 'Номер текстурного юнита сэмплера не меньше MAX_COMBINED_TEXTURE_IMAGE_UNITS (обычно 32).',
  'uniform1iv:INVALID_OPERATION': 'Тип не int/bool/sampler или нет useProgram этой программы.',
  'uniformMatrix3fv:INVALID_OPERATION': 'Тип не mat3 (mat4 нужно писать uniformMatrix4fv) или нет useProgram этой программы.',
  'uniformMatrix3fv:INVALID_VALUE': 'В массиве не 9 чисел (или не кратно 9).',
  'uniformBlockBinding:INVALID_VALUE': 'Индекс блока −1 (getUniformBlockIndex не нашёл имя) или номер привязки не меньше MAX_UNIFORM_BUFFER_BINDINGS (в Chrome 32).',
  'bindBufferBase:INVALID_VALUE': 'Номер гнезда не меньше MAX_UNIFORM_BUFFER_BINDINGS (в Chrome 32).',
  'uniform2f:INVALID_OPERATION': 'Тип не совпадает с объявлением (uniform2f для float или vec3?) или нет useProgram этой программы.',
  'uniform3f:INVALID_OPERATION': 'Тип не совпадает с объявлением или нет useProgram этой программы.',
  'uniform4f:INVALID_OPERATION': 'Тип не совпадает с объявлением или нет useProgram этой программы.',
  'uniform1i:INVALID_OPERATION': 'Тип не совпадает с объявлением или нет useProgram этой программы.',
  'uniformMatrix4fv:INVALID_OPERATION': 'Тип не mat4, нет useProgram этой программы, или transpose = true (в WebGL1).',
  'uniformMatrix4fv:INVALID_VALUE': 'В массиве не 16 чисел (или не кратно 16).',
  'attachShader:INVALID_OPERATION': 'Шейдер этого типа уже прикреплён к программе (или этот же шейдер прикреплён второй раз).',
  'attachShader:INVALID_VALUE': 'Вместо шейдера или программы передано что-то другое (null, удалённый объект).',
  'createShader:INVALID_ENUM': 'Тип шейдера — только gl.VERTEX_SHADER или gl.FRAGMENT_SHADER.',
  'shaderSource:INVALID_VALUE': 'Вместо шейдера передано что-то другое: createShader вернул null?',
  'compileShader:INVALID_VALUE': 'Вместо шейдера передано что-то другое: createShader вернул null?',
  'linkProgram:INVALID_OPERATION': 'Программу нельзя линковать сейчас (например, она в transform feedback).',
  'linkProgram:INVALID_VALUE': 'Вместо программы передано что-то другое (например, шейдер).',
  'getAttribLocation:INVALID_OPERATION':
    'Программа не слинкована: имена атрибутов известны только после успешного linkProgram (проверь LINK_STATUS).',
  'getUniformLocation:INVALID_OPERATION':
    'Программа не слинкована: имена uniform известны только после успешного linkProgram (проверь LINK_STATUS).',
  'bindAttribLocation:INVALID_OPERATION': 'Имя начинается с gl_ — встроенные переменные привязывать нельзя.',
  'bindAttribLocation:INVALID_VALUE': 'Номер атрибута больше MAX_VERTEX_ATTRIBS − 1 (обычно 15).',
  'getActiveAttrib:INVALID_VALUE': 'Номер вне 0…ACTIVE_ATTRIBUTES − 1.',
  'getActiveUniform:INVALID_VALUE': 'Номер вне 0…ACTIVE_UNIFORMS − 1.',
  'getProgramParameter:INVALID_ENUM': 'Такого параметра у программы нет: LINK_STATUS, ACTIVE_ATTRIBUTES, ACTIVE_UNIFORMS, ATTACHED_SHADERS…',
  'getShaderParameter:INVALID_ENUM': 'Такого параметра у шейдера нет: COMPILE_STATUS, SHADER_TYPE, DELETE_STATUS.',
  'texImage2D:INVALID_VALUE':
    'Неверное число: отрицательные ширина, высота или уровень, ширина или высота больше MAX_TEXTURE_SIZE, или border не равен 0 (в WebGL он всегда 0).',
  'texImage2D:INVALID_OPERATION':
    'К TEXTURE_2D в текущем юните ничего не привязано (bindTexture); или в массиве меньше байт, чем нужно (по умолчанию UNPACK_ALIGNMENT = 4 — каждая строка округляется вверх до кратного 4: RGB шириной 3 — это 12 байт на строку, а не 9; лечится gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)); или сочетание internalFormat, format и type недопустимо (RGBA8 с FLOAT); или тип типизированного массива не тот (Float32Array для UNSIGNED_BYTE); или текстура создана texStorage2D — её размер менять нельзя.',
  'texImage2D:INVALID_ENUM': 'Неизвестная цель (нужен gl.TEXTURE_2D), формат или тип: формат — RGBA, RGB, RED, RG, *_INTEGER, DEPTH_COMPONENT…; тип — UNSIGNED_BYTE, FLOAT, HALF_FLOAT…',
  'texSubImage2D:INVALID_VALUE': 'Прямоугольник не помещается в текстуру: x + ширина или y + высота больше размера уровня; или отрицательные числа.',
  'texSubImage2D:INVALID_OPERATION':
    'Нет привязанной текстуры; нет уровня (сначала texImage2D или texStorage2D); формат или тип не совпадают с форматом текстуры (RGBA в текстуру R8); или в массиве меньше байт, чем нужно с учётом UNPACK_ALIGNMENT.',
  'texStorage2D:INVALID_OPERATION':
    'Текстура уже создана texStorage2D (её размер и формат неизменяемы — для нового размера нужна новая текстура); или уровней больше, чем помещается: у 8×8 их максимум 4 (floor(log2(8)) + 1); или не привязана текстура.',
  'texStorage2D:INVALID_VALUE': 'Нулевые или отрицательные размеры или число уровней, либо размер больше MAX_TEXTURE_SIZE.',
  'texStorage2D:INVALID_ENUM': 'Внутренний формат для texStorage2D должен быть «sized»: RGBA8, R8, RGBA16F… (не просто RGBA).',
  'activeTexture:INVALID_ENUM': 'Нужна константа gl.TEXTURE0 + номер юнита (gl.TEXTURE5), а не просто число 5; и номер не больше MAX_COMBINED_TEXTURE_IMAGE_UNITS − 1 (обычно 31).',
  'bindTexture:INVALID_ENUM': 'Неизвестная цель: TEXTURE_2D, TEXTURE_CUBE_MAP, TEXTURE_3D, TEXTURE_2D_ARRAY.',
  'bindTexture:INVALID_OPERATION': 'Эта текстура уже использовалась с другой целью (например, как TEXTURE_CUBE_MAP), или удалена; либо цель не текстурная.',
  'texParameteri:INVALID_ENUM':
    'Недопустимое значение параметра: у MAG_FILTER — только NEAREST или LINEAR (без *_MIPMAP_*), у WRAP_S/WRAP_T — REPEAT, MIRRORED_REPEAT или CLAMP_TO_EDGE; или неизвестное имя параметра.',
  'texParameteri:INVALID_OPERATION': 'К этой цели (gl.TEXTURE_2D) в текущем юните не привязана текстура: сначала activeTexture и bindTexture.',
  'generateMipmap:INVALID_OPERATION':
    'Не привязана текстура; у неё нет уровня 0 (нулевой размер); или формат не поддерживает mip-уровни: RGBA16F требует EXT_color_buffer_float, RGBA32F — ещё и OES_texture_float_linear (getExtension до вызова).',
  'pixelStorei:INVALID_VALUE': 'UNPACK_ALIGNMENT и PACK_ALIGNMENT принимают только 1, 2, 4 или 8.',
  'pixelStorei:INVALID_ENUM': 'Такого параметра нет: UNPACK_ALIGNMENT, UNPACK_FLIP_Y_WEBGL, UNPACK_PREMULTIPLY_ALPHA_WEBGL, UNPACK_ROW_LENGTH…',
  'clear:INVALID_VALUE': 'В маске есть лишние биты: допустимы только COLOR_BUFFER_BIT | DEPTH_BUFFER_BIT | STENCIL_BUFFER_BIT.',
  'enable:INVALID_ENUM': 'Такой возможности нет: gl.enable принимает DEPTH_TEST, BLEND, CULL_FACE, SCISSOR_TEST…',
  'viewport:INVALID_VALUE': 'Отрицательная ширина или высота.',
  'scissor:INVALID_VALUE': 'Отрицательная ширина или высота.',
  '*:INVALID_FRAMEBUFFER_OPERATION':
    'Привязанный framebuffer неполный — рисовать, чистить и читать из него нельзя. gl.checkFramebufferStatus(gl.FRAMEBUFFER) скажет почему: FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT — ничего не прикреплено; FRAMEBUFFER_INCOMPLETE_ATTACHMENT — у текстуры нет памяти (texImage2D / texStorage2D не вызван) или в её формат рисовать нельзя (RGBA32F и RGBA16F — только после getExtension(\'EXT_color_buffer_float\'), LUMINANCE, RGB16F — никогда); FRAMEBUFFER_INCOMPLETE_DIMENSIONS — вложения разного размера.',
  'framebufferTexture2D:INVALID_OPERATION':
    'К FRAMEBUFFER привязан экран (null): у framebuffer по умолчанию свои буферы, прикреплять можно только к своему — сначала gl.bindFramebuffer(gl.FRAMEBUFFER, fb). Или текстура удалена.',
  'framebufferTexture2D:INVALID_ENUM': 'Нет такой точки крепления (COLOR_ATTACHMENT0…7, DEPTH_ATTACHMENT, STENCIL_ATTACHMENT, DEPTH_STENCIL_ATTACHMENT) или цель не TEXTURE_2D / грань кубической карты.',
  'framebufferTexture2D:INVALID_VALUE': 'Уровень (последний аргумент) отрицательный или больше, чем бывает у текстуры такого размера.',
  'framebufferRenderbuffer:INVALID_OPERATION': 'К FRAMEBUFFER привязан экран (null): прикреплять можно только к своему framebuffer. Или renderbuffer удалён.',
  'renderbufferStorage:INVALID_ENUM': 'Формат renderbuffer должен быть «sized»: RGBA8, DEPTH_COMPONENT24, DEPTH24_STENCIL8, DEPTH_COMPONENT16… (не RGBA и не DEPTH_COMPONENT).',
  'renderbufferStorage:INVALID_OPERATION': 'К RENDERBUFFER ничего не привязано: сначала gl.bindRenderbuffer(gl.RENDERBUFFER, rb).',
  'renderbufferStorageMultisample:INVALID_OPERATION':
    'samples больше, чем умеет формат (gl.getParameter(gl.MAX_SAMPLES), на многих видеокартах 4), или к RENDERBUFFER ничего не привязано.',
  'readPixels:INVALID_OPERATION':
    'Пара format / type не разрешена (для RGBA8 — RGBA + UNSIGNED_BYTE, вторая разрешённая пара — IMPLEMENTATION_COLOR_READ_FORMAT / _TYPE); массив не того типа (Float32Array для UNSIGNED_BYTE) или меньше width · height · 4; или читаешь из multisample-framebuffer — сначала blitFramebuffer в обычный.',
  'blitFramebuffer:INVALID_OPERATION':
    'Из multisample-буфера копируют только 1:1 (тот же прямоугольник, без масштаба и сдвига); LINEAR нельзя для глубины и трафарета; источник и цель — один и тот же framebuffer с перекрытием; или форматы цвета не совпадают.',
  'drawBuffers:INVALID_OPERATION':
    'Для экрана (null) можно только [gl.BACK] или [gl.NONE]; для своего framebuffer элемент i — COLOR_ATTACHMENTi или NONE (переставлять нельзя: [COLOR_ATTACHMENT1, COLOR_ATTACHMENT0] — ошибка).',
  '*:CONTEXT_LOST_WEBGL': 'Контекст потерян (драйвер сбросил GPU): нужно дождаться webglcontextrestored и создать всё заново.',
};

export function hintFor(name: string, error: string): string | undefined {
  return HINTS[`${name}:${error}`] ?? HINTS[`*:${error}`];
}

// ── Имена констант ───────────────────────────────────────────────────────────────────────────────────────────────

/** Значение → имя константы WebGL2 (берётся из самого контекста при первом вызове). */
let enumNames: Map<number, string> | null = null;
// У одних и тех же чисел бывает несколько имён: выбираем то, что ученик увидит в документации
const PREFERRED = ['ARRAY_BUFFER', 'TEXTURE_2D', 'FLOAT', 'UNSIGNED_BYTE', 'RGBA', 'STATIC_DRAW', 'DYNAMIC_DRAW'];

function enumName(gl: object, value: number): string | undefined {
  if (!enumNames) {
    enumNames = new Map();
    const proto = Object.getPrototypeOf(gl) as Record<string, unknown>;
    for (const key of Object.keys(proto).concat(Object.getOwnPropertyNames(proto))) {
      if (!/^[A-Z][A-Z0-9_]+$/.test(key)) continue;
      const v = proto[key];
      if (typeof v !== 'number' || v < 0x100) continue;
      if (!enumNames.has(v) || PREFERRED.includes(key)) enumNames.set(v, key);
    }
  }
  return enumNames.get(value);
}

const MODES = ['POINTS', 'LINES', 'LINE_LOOP', 'LINE_STRIP', 'TRIANGLES', 'TRIANGLE_STRIP', 'TRIANGLE_FAN'];
const BLEND_SMALL: Record<number, string> = { 0: 'ZERO', 1: 'ONE' };

/** Какие аргументы методов — константы (номера аргументов). Маленькие значения (0, 1, режимы) — отдельно. */
const ENUM_ARGS: Record<string, number[]> = {
  bindBuffer: [0],
  bufferData: [0, 2],
  bufferSubData: [0],
  vertexAttribPointer: [2],
  vertexAttribIPointer: [2],
  enable: [0],
  disable: [0],
  isEnabled: [0],
  createShader: [0],
  getShaderParameter: [1],
  getProgramParameter: [1],
  getParameter: [0],
  bindTexture: [0],
  activeTexture: [0],
  texParameteri: [0, 1, 2],
  texParameterf: [0, 1],
  texImage2D: [0, 2, 6, 7],
  texSubImage2D: [0, 6, 7],
  texStorage2D: [0, 2],
  generateMipmap: [0],
  pixelStorei: [0],
  bindFramebuffer: [0],
  framebufferTexture2D: [0, 1, 2],
  framebufferRenderbuffer: [0, 1, 2],
  checkFramebufferStatus: [0],
  bindRenderbuffer: [0],
  renderbufferStorage: [0, 1],
  renderbufferStorageMultisample: [0, 2],
  depthFunc: [0],
  cullFace: [0],
  frontFace: [0],
  blendEquation: [0],
  blendFunc: [0, 1],
  blendFuncSeparate: [0, 1, 2, 3],
  stencilFunc: [0],
  stencilOp: [0, 1, 2],
  readPixels: [4, 5],
  blitFramebuffer: [9],
  invalidateFramebuffer: [0],
  getFramebufferAttachmentParameter: [0, 1, 2],
  drawElements: [2],
  drawElementsInstanced: [2],
  hint: [0, 1],
  readBuffer: [0],
  getExtension: [],
};
const MODE_ARG: Record<string, number> = {
  drawArrays: 0,
  drawElements: 0,
  drawArraysInstanced: 0,
  drawElementsInstanced: 0,
  drawRangeElements: 0,
};

const shortNum = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10000) / 10000));

function formatValue(gl: object, labels: WeakMap<object, string>, value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'number') return shortNum(value);
  if (typeof value === 'boolean') return String(value);
  if (typeof value === 'string') {
    const lines = value.trim().split('\n');
    const first = lines[0].length > 40 ? `${lines[0].slice(0, 40)}…` : lines[0];
    return lines.length > 1 ? `"${first}…" (${lines.length} строк)` : JSON.stringify(first);
  }
  if (typeof value === 'object') {
    const label = labels.get(value);
    if (label) return label;
    if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
      const arr = value as unknown as ArrayLike<number> & { constructor: { name: string } };
      const head = Array.from({ length: Math.min(arr.length, 6) }, (_, i) => shortNum(arr[i]));
      return `${arr.constructor.name}(${arr.length}) [${head.join(', ')}${arr.length > 6 ? ', …' : ''}]`;
    }
    if (Array.isArray(value)) {
      const head = value.slice(0, 6).map((v) => formatValue(gl, labels, v));
      return `[${head.join(', ')}${value.length > 6 ? ', …' : ''}]`;
    }
    const ctor = (value as { constructor?: { name?: string } }).constructor?.name;
    return ctor && ctor !== 'Object' ? ctor : '{…}';
  }
  return String(value);
}

function formatArg(gl: object, labels: WeakMap<object, string>, method: string, index: number, value: unknown): string {
  if (typeof value === 'number') {
    if (MODE_ARG[method] === index && MODES[value]) return MODES[value];
    if (method === 'clear' || (method === 'blitFramebuffer' && index === 8)) {
      const bits: [number, string][] = [
        [0x4000, 'COLOR_BUFFER_BIT'],
        [0x100, 'DEPTH_BUFFER_BIT'],
        [0x400, 'STENCIL_BUFFER_BIT'],
      ];
      const names = bits.filter(([b]) => value & b).map(([, n]) => n);
      const rest = value & ~0x4500;
      return names.length && !rest ? names.join(' | ') : shortNum(value);
    }
    if (ENUM_ARGS[method]?.includes(index)) {
      if (method.startsWith('blendFunc') && BLEND_SMALL[value]) return BLEND_SMALL[value];
      if (method === 'texImage2D' && index === 2 && value < 0x100) return shortNum(value);
      return enumName(gl, value) ?? shortNum(value);
    }
  }
  // drawBuffers([COLOR_ATTACHMENT0, NONE]), invalidateFramebuffer(target, [DEPTH_ATTACHMENT]) — массивы констант
  if (Array.isArray(value) && (method === 'drawBuffers' || method === 'invalidateFramebuffer')) {
    return `[${value.map((v) => (typeof v === 'number' ? (v === 0 ? 'NONE' : (enumName(gl, v) ?? shortNum(v))) : formatValue(gl, labels, v))).join(', ')}]`;
  }
  return formatValue(gl, labels, value);
}

// Что создаёт метод → как подписать объект в журнале
const CREATES: Record<string, string> = {
  createBuffer: 'Buffer',
  createShader: 'Shader',
  createProgram: 'Program',
  createTexture: 'Texture',
  createFramebuffer: 'Framebuffer',
  createRenderbuffer: 'Renderbuffer',
  createVertexArray: 'VAO',
  createQuery: 'Query',
  createSampler: 'Sampler',
};
const SHOW_RESULT = /^(create|get(Attrib|Uniform)Location|getError|check|getShaderParameter|getProgramParameter|isContextLost)/;

/**
 * Обернуть контекст: каждый вызов метода пишется в журнал, после вызова проверяется ошибка.
 * Свойства (константы, drawingBufferWidth, canvas) читаются у настоящего контекста как есть.
 */
export function recordGl<T extends object>(raw: T, journal: Journal): T {
  const labels = new WeakMap<object, string>();
  const counters: Record<string, number> = {};
  const pending: number[] = []; // ошибки, которые перехватил журнал, — их вернёт gl.getError() ученика
  const wrappers = new Map<PropertyKey, unknown>();
  let parallel = false;
  const real = raw as unknown as Record<string, (...args: unknown[]) => unknown> & { getError(): number };

  const wrap = (name: string, fn: (...args: unknown[]) => unknown) =>
    function (this: unknown, ...args: unknown[]) {
      if (name === 'getError') {
        const e = pending.length ? pending.shift()! : real.getError();
        if (journal.calls.length < journal.limit) {
          journal.calls.push({ frame: journal.frame, name, args: '', result: GL_ERRORS[e] ?? (e === 0 ? 'NO_ERROR' : shortNum(e)) });
        }
        return e;
      }
      const result = fn.apply(raw, args);
      journal.frameCalls++;
      if (DRAW_METHODS.has(name)) journal.frameDraws++;
      if (result && typeof result === 'object' && CREATES[name]) {
        counters[name] = (counters[name] ?? 0) + 1;
        labels.set(result, `${CREATES[name]} ${counters[name]}`);
      }
      if (result && typeof result === 'object' && name === 'getUniformLocation') labels.set(result, `uniform ${String(args[1])}`);
      let error: string | undefined;
      if (journal.checkErrors) {
        const e = real.getError();
        if (e !== 0) {
          pending.push(e);
          error = GL_ERRORS[e] ?? `0x${e.toString(16)}`;
        }
      }
      // KHR_parallel_shader_compile: ученик сам опрашивает COMPLETION_STATUS — запрос статуса из журнала заставил бы
      // драйвер дождаться компиляции и сломал бы опыт. С этим расширением журнал логи не собирает.
      if (name === 'getExtension' && args[0] === 'KHR_parallel_shader_compile' && result) parallel = true;
      let log: string | undefined;
      if (journal.checkErrors && !parallel && !error && (name === 'compileShader' || name === 'linkProgram') && args[0]) {
        const gl = raw as unknown as WebGL2RenderingContext;
        const ok =
          name === 'compileShader'
            ? gl.getShaderParameter(args[0] as WebGLShader, gl.COMPILE_STATUS)
            : gl.getProgramParameter(args[0] as WebGLProgram, gl.LINK_STATUS);
        if (!ok) {
          const text =
            name === 'compileShader'
              ? gl.getShaderInfoLog(args[0] as WebGLShader)
              : gl.getProgramInfoLog(args[0] as WebGLProgram);
          log = (text ?? '').trim() || '(лог пустой)';
        }
        const e = real.getError(); // запросы статуса ошибок не дают, но если вдруг дали — отдать ученику
        if (e !== 0) pending.push(e);
      }
      const record = journal.calls.length < journal.limit;
      if (record || error || log) {
        const call: GlCall = {
          frame: journal.frame,
          name,
          args: args.map((a, i) => formatArg(raw, labels, name, i, a)).join(', '),
        };
        if (SHOW_RESULT.test(name)) {
          call.result =
            typeof result === 'number' && /Status$/.test(name)
              ? (enumName(raw, result) ?? shortNum(result))
              : formatValue(raw, labels, result);
        }
        if (log) {
          call.log = log;
          journal.errors.push(call);
        }
        if (error) {
          call.error = error;
          const typo = args.some((a) => a === undefined)
            ? 'Один из аргументов — undefined: похоже на опечатку в имени константы (gl.SCISOR_TEST вместо gl.SCISSOR_TEST). '
            : '';
          call.hint = typo + (hintFor(name, error) ?? '') || undefined;
          journal.errors.push(call);
        }
        if (record) journal.calls.push(call);
        else journal.dropped++;
      } else journal.dropped++;
      return result;
    };

  return new Proxy(raw, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (typeof value !== 'function') return value;
      if (!wrappers.has(prop)) wrappers.set(prop, wrap(String(prop), value as (...args: unknown[]) => unknown));
      return wrappers.get(prop);
    },
    set(target, prop, value) {
      return Reflect.set(target, prop, value, target);
    },
  });
}

// ── Холст, кадры и среда ─────────────────────────────────────────────────────────────────────────────────────────

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
type FrameCallback = (time: number) => void;

export interface WebglRuntime {
  /** Холст для кода ученика: getContext возвращает контекст с журналом. */
  canvas: AnyCanvas;
  journal: Journal;
  /** Настоящий контекст (без журнала) — после того как ученик его создал. */
  raw(): WebGL2RenderingContext | WebGLRenderingContext | null;
  globals: Record<string, unknown>;
  /** Выполнить один кадр: все колбэки requestAnimationFrame с временем time (мс). Возвращает, были ли колбэки. */
  frame(time: number): boolean;
  /** Ждёт ли кто-то следующего кадра. */
  pending(): number;
}

export function createWebglRuntime(target: AnyCanvas, journal: Journal = createJournal()): WebglRuntime {
  let raw: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  let wrapped: object | null = null;
  const getContext = (type: string, attrs?: WebGLContextAttributes) => {
    const ctx = (target as OffscreenCanvas).getContext(type as 'webgl2', attrs) as WebGL2RenderingContext | null;
    if (!ctx || !(type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl')) return ctx;
    if (ctx !== raw) {
      raw = ctx;
      wrapped = recordGl(ctx, journal);
    }
    return wrapped;
  };
  const canvas = new Proxy(target, {
    get(t, prop) {
      if (prop === 'getContext') return getContext;
      const value = Reflect.get(t, prop, t);
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(t) : value;
    },
    set(t, prop, value) {
      return Reflect.set(t, prop, value, t);
    },
  });

  let callbacks = new Map<number, FrameCallback>();
  let nextId = 1;
  const requestAnimationFrame = (cb: FrameCallback) => {
    if (typeof cb !== 'function') throw new TypeError('requestAnimationFrame ждёт функцию');
    callbacks.set(nextId, cb);
    return nextId++;
  };
  const cancelAnimationFrame = (id: number) => void callbacks.delete(id);

  return {
    canvas,
    journal,
    raw: () => raw,
    globals: { canvas, requestAnimationFrame, cancelAnimationFrame },
    frame(time) {
      if (callbacks.size === 0) return false;
      const run = callbacks;
      callbacks = new Map();
      journal.frame++;
      journal.frameCalls = 0;
      journal.frameDraws = 0;
      for (const cb of run.values()) cb(time);
      return true;
    },
    pending: () => callbacks.size,
  };
}

// ── Глобалы тестов ───────────────────────────────────────────────────────────────────────────────────────────────

export type RGBA8 = [number, number, number, number];

/** Прочитать весь экран (framebuffer по умолчанию) в байты RGBA, строки снизу вверх. */
function readScreen(gl: WebGL2RenderingContext | WebGLRenderingContext): { w: number; h: number; data: Uint8Array } {
  const w = gl.drawingBufferWidth;
  const h = gl.drawingBufferHeight;
  const data = new Uint8Array(w * h * 4);
  const gl2 = 'READ_FRAMEBUFFER' in gl ? (gl as WebGL2RenderingContext) : null;
  const target = gl2 ? gl2.READ_FRAMEBUFFER : gl.FRAMEBUFFER;
  const prev = gl.getParameter(gl2 ? gl2.READ_FRAMEBUFFER_BINDING : gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
  const prevAlign = gl.getParameter(gl.PACK_ALIGNMENT) as number;
  if (prev) gl.bindFramebuffer(target, null);
  gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.pixelStorei(gl.PACK_ALIGNMENT, prevAlign);
  if (prev) gl.bindFramebuffer(target, prev);
  gl.getError(); // чтение не должно оставить ошибку коду ученика
  return { w, h, data };
}

export interface WebglTestOptions {
  size?: [number, number];
}

/**
 * Глобалы тестов env 'webgl': код ученика и тесты выполняются в одной области видимости (runTests), так что тесты
 * видят его `gl` и функции. Холст — новый на каждый запуск.
 */
export function webglTestGlobals({ size = [64, 64] }: WebglTestOptions = {}) {
  const [w, h] = size;
  const target: AnyCanvas =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(w, h)
      : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const rt = createWebglRuntime(target);
  let time = 0;
  const ctx = () => {
    const gl = rt.raw();
    if (!gl) throw new Error('Контекст не создан: код должен вызвать canvas.getContext(\'webgl2\')');
    return gl;
  };

  return {
    ...rt.globals,
    /** Прогнать n кадров requestAnimationFrame по dt мс виртуального времени (по умолчанию 1000/60). */
    frames: async (n = 1, dt = 1000 / 60) => {
      for (let i = 0; i < n; i++) {
        time += dt;
        rt.frame(time);
        await Promise.resolve();
      }
      return time;
    },
    /** Цвет пикселя экрана в байтах 0–255: x — столбец слева, y — строка СНИЗУ (как в readPixels и gl_FragCoord). */
    pixel: (x: number, y: number): RGBA8 => {
      const { w: W, h: H, data } = readScreen(ctx());
      const cx = Math.min(W - 1, Math.max(0, Math.floor(x)));
      const cy = Math.min(H - 1, Math.max(0, Math.floor(y)));
      const i = (cy * W + cx) * 4;
      return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    },
    /** Весь экран как ShaderImage (каналы 0..1) — для сравнения картинок imageDiff и средних цветов. */
    image: () => {
      const { w: W, h: H, data } = readScreen(ctx());
      return new ShaderImage(W, H, Array.from(data, (b) => b / 255), false);
    },
    /** Записанные вызовы gl (все или одного метода). */
    glCalls: (name?: string) => (name ? rt.journal.calls.filter((c) => c.name === name) : rt.journal.calls.slice()),
    /** Сколько draw call (drawArrays, drawElements, …Instanced) было всего или в кадре frame. */
    drawCalls: (frame?: number) =>
      rt.journal.calls.filter((c) => DRAW_METHODS.has(c.name) && (frame === undefined || c.frame === frame)).length,
    /** Ошибки WebGL с вызовами, которые их вызвали: [{ name, error, hint }]. */
    glErrors: () =>
      rt.journal.errors.filter((c) => c.error).map(({ name, args, error, hint }) => ({ name, args, error, hint })),
    /** Неудачные compileShader / linkProgram с логом драйвера: [{ name, args, log }]. */
    glLogs: () => rt.journal.errors.filter((c) => c.log).map(({ name, args, log }) => ({ name, args, log })),
  };
}

/** Строка журнала для показа: «gl.bindBuffer(ARRAY_BUFFER, Buffer 1) → …». */
export function formatCall(call: GlCall): string {
  const res = call.result !== undefined ? ` → ${call.result}` : '';
  return `gl.${call.name}(${call.args})${res}`;
}
