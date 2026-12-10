import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { SourceMapConsumer, SourceMapGenerator } = require('source-map-js');
const nextRequire = createRequire(require.resolve('next/package.json'));

for (const [name, postcss] of [['workspace PostCSS', require('postcss')], ['Next PostCSS', nextRequire('postcss')]]) {
  test(name + ' generates and consumes accurate source maps without changing CSS', async () => {
    const css = '.fixture { display: flex; gap: 1rem; animation: spin 2s linear infinite; }';
    const result = await postcss([]).process(css, {
      from: '/synthetic/input.css', to: '/synthetic/output.css',
      map: { inline: false, annotation: false, sourcesContent: true },
    });
    assert.equal(result.css, css);
    assert.ok(result.map);
    const map = result.map.toJSON();
    assert.deepEqual(map.sourcesContent, [css]);
    const consumer = new SourceMapConsumer(map);
    const position = consumer.originalPositionFor({ line: 1, column: 0 });
    assert.equal(position.line, 1); assert.equal(position.column, 0);
    assert.ok(position.source.endsWith('input.css'));
  });
}

test('source-map generator/consumer retains positions, names and source content', () => {
  const generator = new SourceMapGenerator({ file: 'output.js' });
  generator.addMapping({ generated: { line: 1, column: 0 }, original: { line: 3, column: 2 }, source: 'input.js', name: 'fixture' });
  generator.setSourceContent('input.js', 'synthetic source');
  const consumer = new SourceMapConsumer(generator.toJSON());
  assert.deepEqual(consumer.originalPositionFor({ line: 1, column: 0 }), { source: 'input.js', line: 3, column: 2, name: 'fixture' });
  const roundtrip = SourceMapGenerator.fromSourceMap(consumer).toJSON();
  assert.deepEqual(roundtrip.sourcesContent, ['synthetic source']);
  assert.deepEqual(roundtrip.names, ['fixture']);
});

test('bounded indexed source maps preserve section offsets', () => {
  const map = { version: 3, sources: ['input.js'], names: [], mappings: 'AAAA', sourcesContent: ['synthetic'] };
  const consumer = new SourceMapConsumer({ version: 3, file: 'indexed.js', sections: [
    { offset: { line: 0, column: 0 }, map }, { offset: { line: 2, column: 0 }, map },
  ] });
  assert.equal(consumer.originalPositionFor({ line: 3, column: 1 }).line, 1);
  assert.equal(consumer.originalPositionFor({ line: 3, column: 1 }).source, 'input.js');
});
