import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

const file = (name) => new URL(name, import.meta.url);
const read = (name) => readFile(file(name), 'utf8');
const tokens = JSON.parse(await read('tokens.json'));
const catalog = JSON.parse(await read('catalog.json'));
const cssName = (name) => `--${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;

// The example supports two token groups and two types. Use your project's
// token toolchain for the rest of DTCG and for multi-mode output.
const tokenById = new Map(Object.entries(tokens).flatMap(([group, entries]) =>
  Object.entries(entries).map(([name, token]) => [`${group}.${name}`, token]),
));

function cssValue(id, chain = []) {
  assert(!chain.includes(id), `Circular token reference: ${[...chain, id].join(' → ')}`);
  const token = tokenById.get(id);
  assert(token, `Unknown token: ${id}`);
  const { $type: type, $value: value } = token;
  assert(type === 'color' || type === 'dimension', `Unsupported type for ${id}: ${type}`);

  if (typeof value === 'string') {
    const alias = /^\{(.+)\}$/.exec(value)?.[1];
    assert(alias && tokenById.get(alias)?.$type === type, `Invalid alias or type mismatch: ${id}`);
    return cssValue(alias, [...chain, id]);
  }
  if (type === 'color') {
    assert(value.colorSpace === 'srgb' && value.components.length === 3, `Expected sRGB: ${id}`);
    assert(value.components.every((channel) => Number.isFinite(channel) && channel >= 0 && channel <= 1), `Invalid channels: ${id}`);
    return `color(srgb ${value.components.join(' ')})`;
  }
  assert(Number.isFinite(value.value) && ['px', 'rem'].includes(value.unit), `Invalid dimension: ${id}`);
  return `${value.value}${value.unit}`;
}

for (const id of tokenById.keys()) cssValue(id);
assert.equal(catalog.catalogVersion, 1);
for (const component of catalog.components) {
  const [markup, styles, contract] = await Promise.all([
    read(component.examplePath),
    read(component.code.stylePath),
    read(component.contractPath),
  ]);
  assert(contract.trim(), `Contract missing for ${component.id}`);
  assert(markup.includes(`<${component.code.element} class="${component.code.cssClass}"`), `Implementation missing for ${component.id}`);
  assert(styles.includes(`.${component.code.cssClass}`), `Styles missing for ${component.id}`);
  for (const tokenId of component.semanticTokens) {
    assert(tokenId.startsWith('semantic.') && tokenById.has(tokenId), `Unknown semantic token: ${tokenId}`);
    assert(styles.includes(`var(${cssName(tokenId.slice('semantic.'.length))})`), `Token not used in component CSS: ${tokenId}`);
  }
}

const declarations = Object.keys(tokens.semantic).map((name) =>
  `  ${cssName(name)}: ${cssValue(`semantic.${name}`)};`,
);
const generated = [
  '/* Generated from tokens.json by node examples/button/check.mjs --write. */',
  ':root {', ...declarations, '}', '',
].join('\n');

if (process.argv[2] === '--write') await writeFile(file('tokens.css'), generated);
assert.equal((await read('tokens.css')).replaceAll('\r\n', '\n'), generated, 'Run node examples/button/check.mjs --write to update tokens.css');
console.log(`Verified ${tokenById.size} tokens, ${catalog.components.length} catalog entries, and generated CSS.`);
