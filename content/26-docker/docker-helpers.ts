// Общий код уроков модуля 26 (решения прошлых задач, которые выдаются в заготовках следующих). Не задачи: тест содержимого читает только *.ex.ts.

export const HAS_CODE = String.raw`
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
`;

export const PARSE_DOCKERFILE_CODE = String.raw`
const INSTRUCTIONS = ['FROM', 'RUN', 'CMD', 'LABEL', 'MAINTAINER', 'EXPOSE', 'ENV', 'ADD', 'COPY', 'ENTRYPOINT', 'VOLUME', 'USER', 'WORKDIR', 'ARG', 'ONBUILD', 'STOPSIGNAL', 'HEALTHCHECK', 'SHELL'];

function parseDockerfile(text) {
  const lines = text.split(/\r?\n/);
  const result = [];
  const skippable = (line) => line.trim() === '' || line.trim().startsWith('#');
  let i = 0;
  while (i < lines.length) {
    if (skippable(lines[i])) { i++; continue; }
    const startLine = i + 1;
    let joined = '';
    for (;;) {
      const t = lines[i].trimEnd();
      i++;
      if (!t.endsWith('\\')) { joined += t.trim(); break; }
      joined += t.slice(0, -1).trim() + ' ';
      while (i < lines.length && skippable(lines[i])) i++;
      if (i >= lines.length) break;
    }
    const m = /^(\S+)\s*([\s\S]*)$/.exec(joined.trim());
    const name = m[1].toUpperCase();
    if (!INSTRUCTIONS.includes(name)) throw new Error('unknown instruction: ' + name + ' at line ' + startLine);
    if (m[2].trim() === '') throw new Error('missing arguments: ' + name + ' at line ' + startLine);
    result.push({ name, args: m[2].trim(), line: startLine });
  }
  return result;
}
`;
