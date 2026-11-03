// Общие куски кода из урока 25/02 (SHA-1, байты, сырой вид объектов, commitId, buildTree): их переиспользуют 02 и 03.
// Лежат не в .ex.ts, чтобы тест содержимого не принял их за задачи. Внутрь нельзя: обратные кавычки и ${.

export const SHA1_CODE = String.raw`
// ---- готовые помощники (трогать не нужно) ----
// sha1(bytes) → Uint8Array из 20 байт. Обычный SHA-1 по стандарту: данные дополняются до кратной 64 байтам длины, затем 80 раундов на каждый блок.
function sha1(bytes) {
  const rotl = (x, n) => (x << n) | (x >>> (32 - n));
  const bitLength = bytes.length * 8;
  const paddedLength = (((bytes.length + 8) >> 6) + 1) << 6;
  const data = new Uint8Array(paddedLength);
  data.set(bytes);
  data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(paddedLength - 4, bitLength >>> 0);
  let h0 = 0x67452301, h1 = 0xefcdab89 | 0, h2 = 0x98badcfe | 0, h3 = 0x10325476, h4 = 0xc3d2e1f0 | 0;
  const w = new Int32Array(80);
  for (let block = 0; block < paddedLength; block += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(block + i * 4);
    for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let i = 0; i < 80; i++) {
      let f, k;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const t = (rotl(a, 5) + f + e + k + w[i]) | 0;
      e = d; d = c; c = rotl(b, 30); b = a; a = t;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0;
  }
  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4].forEach((h, i) => outView.setInt32(i * 4, h));
  return out;
}
`;
export const BYTES_CODE = String.raw`
const utf8 = (text) => new TextEncoder().encode(text);
const toHex = (bytes) => Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => Uint8Array.from(hex.match(/../g) || [], (pair) => parseInt(pair, 16));
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
};
`;
export const OBJECTS_CODE = String.raw`
// ---- готовые помощники: как объект лежит «в сыром виде» ----
// encodeObject('blob', body) → байты 'blob <длина тела в байтах>\0' + тело; именно их хешируют и (сжатыми) хранят в .git/objects.
function encodeObject(type, body) {
  return concat(utf8(type + ' ' + body.length + '\0'), body);
}
// decodeObject(raw) → { type, body }: обратное действие — отрезать заголовок до первого нулевого байта.
function decodeObject(raw) {
  const nul = raw.indexOf(0);
  const [type] = new TextDecoder().decode(raw.slice(0, nul)).split(' ');
  return { type, body: raw.slice(nul + 1) };
}
// idOf(raw) → 40 шестнадцатеричных символов SHA-1 от сырого объекта.
const idOf = (raw) => toHex(sha1(raw));
`;
export const COMMIT_ID_CODE = String.raw`
function commitText(commit) {
  const person = (p) => p.name + ' <' + p.email + '> ' + p.time + ' ' + p.tz;
  const lines = ['tree ' + commit.tree];
  for (const parent of commit.parents) lines.push('parent ' + parent);
  lines.push('author ' + person(commit.author), 'committer ' + person(commit.committer), '', commit.message);
  return lines.join('\n') + '\n';
}

function commitId(commit) {
  return idOf(encodeObject('commit', utf8(commitText(commit))));
}
`;
export const BUILD_TREE_CODE = String.raw`
function buildTree(files, store) {
  // 1. Раскладываем пути по папкам верхнего уровня: имя → { content } для файла или { files } для папки.
  const entries = new Map();
  for (const [path, content] of Object.entries(files)) {
    const slash = path.indexOf('/');
    const name = slash === -1 ? path : path.slice(0, slash);
    if (slash === -1) {
      if (entries.has(name)) throw new Error('name used twice: ' + name);
      entries.set(name, { content });
    } else {
      if (!entries.has(name)) entries.set(name, { files: {} });
      const entry = entries.get(name);
      if (!entry.files) throw new Error('name used twice: ' + name);
      entry.files[path.slice(slash + 1)] = content;
    }
  }
  // 2. Порядок записей: по имени, но у папки к имени дописан '/'. Так 'a.js' идёт раньше папки 'a' ('.' меньше '/').
  const sortKey = (name) => (entries.get(name).files ? name + '/' : name);
  const names = [...entries.keys()].sort((x, y) => (sortKey(x) < sortKey(y) ? -1 : 1));
  // 3. Запись: режим, пробел, имя, нулевой байт, 20 «сырых» байт хеша.
  const parts = [];
  for (const name of names) {
    const entry = entries.get(name);
    let mode, id;
    if (entry.files) {
      mode = '40000';
      id = buildTree(entry.files, store);
    } else {
      mode = '100644';
      const blob = encodeObject('blob', utf8(entry.content));
      id = idOf(blob);
      store.set(id, blob);
    }
    parts.push(utf8(mode + ' ' + name + '\0'), fromHex(id));
  }
  const tree = encodeObject('tree', concat(...parts));
  const treeId = idOf(tree);
  store.set(treeId, tree);
  return treeId;
}
`;
