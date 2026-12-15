const { readdirSync, readFileSync, openSync, writeSync, closeSync } = require('node:fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir).find((f) => f.endsWith('.in'));
const rows = JSON.parse(readFileSync(inDir + '/' + name, 'utf8'));

const NEEDS_QUOTE = /[",\n\r]/;

// Final CSV field text for a leaf value.
function field(v) {
  const t = typeof v;
  if (t === 'string') {
    if (!NEEDS_QUOTE.test(v)) return v;
    return '"' + (v.indexOf('"') === -1 ? v : v.replaceAll('"', '""')) + '"';
  }
  if (t === 'number') return '' + v;
  if (t === 'boolean') return v ? 'true' : 'false';
  if (v === null) return '';
  // array: compact JSON, kept whole
  const s = JSON.stringify(v);
  if (v.length > 1) return '"' + s.replaceAll('"', '""') + '"';
  if (v.length === 1) {
    const e = v[0];
    if (typeof e === 'string') return '"' + s.replaceAll('"', '""') + '"';
    if (e !== null && typeof e === 'object' &&
        (s.indexOf('"') !== -1 || s.indexOf(',') !== -1)) {
      return '"' + s.replaceAll('"', '""') + '"';
    }
  }
  return s;
}

// Flatten with a path trie: each distinct key path is one node
// [columnId, childrenMap, dottedName], so repeated shapes (and deep
// chains) never rebuild or re-hash the dotted name per leaf. The
// dotted name is built once per node; colMap unifies a dotted key
// ("a.b") with the nested path a -> b into one column.
const colMap = Object.create(null);
const colNames = [];
const idxArr = [];
const fldArr = [];
const rowStart = new Array(rows.length + 1);
const root = [-1, Object.create(null), ''];

function walk(obj, node) {
  const kids = node[1];
  for (const k in obj) {
    const v = obj[k];
    let child = kids[k];
    if (child === undefined) {
      child = [-1, null, node[2] === '' ? k : node[2] + '.' + k];
      kids[k] = child;
    }
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      if (child[1] === null) child[1] = Object.create(null);
      walk(v, child);
      continue;
    }
    let id = child[0];
    if (id < 0) {
      id = colMap[child[2]];
      if (id === undefined) {
        id = colNames.length;
        colMap[child[2]] = id;
        colNames.push(child[2]);
      }
      child[0] = id;
    }
    idxArr.push(id);
    fldArr.push(field(v));
  }
}

for (let i = 0; i < rows.length; i++) {
  rowStart[i] = idxArr.length;
  walk(rows[i], root);
}
rowStart[rows.length] = idxArr.length;

// Header order is JavaScript's default string sort (UTF-16 units).
const cols = colNames.slice().sort();
const remap = new Array(colNames.length);
for (let i = 0; i < cols.length; i++) remap[colMap[cols[i]]] = i;
const n = cols.length;

const fd = openSync(outDir + '/' + name.slice(0, -3) + '.out', 'w');
let out = '';
for (let i = 0; i < n; i++) {
  const c = cols[i];
  if (i) out += ',';
  out += NEEDS_QUOTE.test(c) ? '"' + c.replaceAll('"', '""') + '"' : c;
}
out += '\n';
writeSync(fd, out);
out = '';

const cells = new Array(n).fill('');
const commas = new Array(n + 1);
for (let i = 0; i <= n; i++) commas[i] = ','.repeat(i);

for (let i = 0; i < rows.length; i++) {
  const a = rowStart[i];
  const b = rowStart[i + 1];
  if (n > 200 && (b - a) * 8 < n) {
    // Very sparse row in a wide table: emit comma runs directly.
    if (a === b) {
      out += commas[n - 1] + '\n';
    } else {
      const pos = [];
      for (let j = a; j < b; j++) pos.push(j);
      pos.sort((x, y) => remap[idxArr[x]] - remap[idxArr[y]]);
      let prev = -1;
      for (const j of pos) {
        const id = remap[idxArr[j]];
        out += commas[prev === -1 ? id : id - prev] + fldArr[j];
        prev = id;
      }
      out += commas[n - 1 - prev] + '\n';
    }
  } else {
    for (let j = a; j < b; j++) cells[remap[idxArr[j]]] = fldArr[j];
    out += cells.join(',') + '\n';
    for (let j = a; j < b; j++) cells[remap[idxArr[j]]] = '';
  }
  if (out.length > 8192) {
    writeSync(fd, out);
    out = '';
  }
}
if (out) writeSync(fd, out);
closeSync(fd);
