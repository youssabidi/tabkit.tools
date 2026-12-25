// Checks the CSS minifier and the JSON to CSV direction of the CSV/JSON converter.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const load = (file, names) => {
  const sandbox = { window: {} };
  const code = fs.readFileSync(path.join(__dirname, '..', 'tools', file), 'utf8');
  vm.runInNewContext(`${code};this.out = { ${names} };`, sandbox);
  return sandbox.out;
};

const { minifyCss } = load('css-html-minifier.js', 'minifyCss');
const css = [
  ['.a { width: calc(100% + 20px); }', '.a{width:calc(100% + 20px)}'],
  ['.a { width: calc(100% - 20px); }', '.a{width:calc(100% - 20px)}'],
  ['.a { width: calc(0px + 10px); }', '.a{width:calc(0px + 10px)}'],
  ['.menu :hover { color: red; }', '.menu :hover{color:red}'],
  ['.menu:hover > a , b { color: red; }', '.menu:hover>a,b{color:red}'],
  ['.a { margin: 1.0em 0.50em; }', '.a{margin:1.0em 0.50em}'],
  ['@keyframes x { 0% { top: 0 } 100% { top: 1px } }', '@keyframes x{0%{top:0}100%{top:1px}}'],
  ['.a::before { content: "a : b"; } /* note */', '.a::before{content:"a : b"}'],
  ['.empty { } .b { top: 1px }', '.b{top:1px}']
];
css.forEach(([input, want]) => assert.equal(minifyCss(input), want));

const { jsonRowsToCsv } = load('csv-json-converter.js', 'jsonRowsToCsv');
const csv = [
  [[{ a: 1 }, { a: 2, b: 'x' }], 'a,b\n1,\n2,x'],
  [[{ a: { b: 1 }, c: [1, 2] }], 'a,c\n"{""b"":1}","[1,2]"'],
  [[{ 'last, first': 'say "hi"' }], '"last, first"\n"say ""hi"""'],
  [[{ a: null, b: false, c: 0, d: 'x\ny' }], 'a,b,c,d\n,false,0,"x\ny"'],
  [[1, null, 'x'], 'value\n1\n\nx'],
  [[null, { a: 1 }], 'value,a\n,\n,1']
];
csv.forEach(([input, want]) => assert.equal(jsonRowsToCsv(input), want));

console.log(`Data tools: ${css.length} minifier and ${csv.length} JSON to CSV cases passed.`);
