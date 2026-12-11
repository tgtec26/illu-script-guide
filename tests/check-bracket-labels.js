// 글상자 서체 규칙을 복사해 쓰는 스크립트마다 isBracketLabel을 잘라 돌린다.
// 항목 기호는 괄호 안이 (가)~(하) 열네 글자일 때만이다. 연도(년)·시간(분)의 단위는 한글 서체로 둔다
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '스크립트');
const files = [];
(function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (/\.jsx$/.test(name) && fs.readFileSync(full, 'utf8').includes('function isBracketLabel(')) files.push(full);
  }
})(root);
assert.ok(files.length >= 19, `isBracketLabel copies found: ${files.length}`);

function extract(source, name) {
  const start = source.indexOf(`function ${name}(`);
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`${name}: 괄호가 맞지 않음`);
}
for (const file of files) {
  const label = path.relative(root, file).normalize('NFC');
  const isBracketLabel = new Function(`${extract(fs.readFileSync(file, 'utf8'), 'isBracketLabel')}\nreturn isBracketLabel;`)();
  const marks = (text) => Array.from(text, (_, i) => (isBracketLabel(text, i) ? 'B' : '.')).join('');
  assert.equal(marks('연도(년)'), '.....', `${label}: (년) is a unit, not an item label`);
  assert.equal(marks('시간 (분)'), '......', `${label}: (분) after a space is still a unit`);
  assert.equal(marks('(가)'), 'BBB', `${label}: (가)`);
  assert.equal(marks('실험(나)와 (하)'), '..BBB..BBB', `${label}: (나) after a word and (하)`);
  assert.equal(marks('(가나)'), '....', `${label}: two letters are a word`);
}
console.log(`PASS: ${files.length} isBracketLabel copies treat only (가)~(하) as item labels`);
