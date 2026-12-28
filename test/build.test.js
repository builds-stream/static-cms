import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import config from '../cms.config.js';
import { build } from '../src/build.js';
import { parseCSV } from '../src/csv.js';
import { markdown } from '../src/markdown.js';
import { render } from '../src/template.js';
import { sources } from '../src/sources.js';

const root = process.cwd();

test('CSV handles quotes, commas and newlines', () => {
  assert.deepEqual(parseCSV('a,b\r\n"x, ""y""","1\n2"\r\n'), [{ a: 'x, "y"', b: '1\n2' }]);
});

test('content cannot inject script', () => {
  const html = markdown('<script>alert(1)</script> [x](javascript:alert(1))');
  assert.ok(!html.includes('<script>') && !html.includes('javascript:'));
  assert.equal(render('{{a}}', { a: '<b>' }), '&lt;b&gt;');
});

test('templates nest loops and conditions', () => {
  assert.equal(render('{{#each l}}{{#if on}}{{n}}{{/if}}{{/each}}', { l: [{ n: 1, on: true }, { n: 2 }] }), '1');
});

test('build publishes posts and hides drafts', async () => {
  const out = 'dist-test';
  await build({ ...config, dirs: { ...config.dirs, out } }, root);
  try {
    assert.match(await readFile(`${out}/posts/hello-static-cms/index.html`, 'utf8'), /A component, right in the post/);
    for (const f of ['sitemap.xml', 'robots.txt', 'feed.xml', 'llms.txt', 'llms-full.txt', 'posts/hello-static-cms/index.md']) assert.ok(existsSync(`${out}/${f}`), f);
    assert.ok(!existsSync(`${out}/posts/work-in-progress`));
    assert.match(await readFile(`${out}/posts/hello-static-cms/index.html`, 'utf8'), /A component, right in the post/);
  } finally { await rm(out, { recursive: true, force: true }); }
});

test('SQL and JSON sources load', async () => {
  assert.equal((await sources.sql({ file: 'content/examples/posts.sql' }, root))[0].slug, 'from-sql');
  assert.equal((await sources.json({ file: 'content/examples/posts.json' }, root))[0].slug, 'from-json');
});

test('refuses to delete the project as output', async () => {
  await assert.rejects(build({ ...config, dirs: { ...config.dirs, out: '.' } }, root), /dirs.out/);
});

test('html embeds are inserted and cannot leave content/embeds', async () => {
  const run = (file) => build({ ...config, source: { type: 'json', file: 'dist-test-rows.json' },
    dirs: { ...config.dirs, out: 'dist-test' } }, root);
  const row = (file) => JSON.stringify([{ title: 'E', date: '2026-01-01', status: 'published', body: `:::html {"file":"${file}"}\n:::` }]);
  try {
    await mkdir('content/embeds', { recursive: true });
    await writeFile('content/embeds/test.html', '<script>window.ok=1</script>');
    await writeFile('dist-test-rows.json', row('test.html'));
    await run();
    assert.match(await readFile('dist-test/posts/e/index.html', 'utf8'), /window\.ok=1/);
    await writeFile('dist-test-rows.json', row('../../package.json'));
    await assert.rejects(run(), /content\/embeds/);
  } finally {
    for (const f of ['content/embeds/test.html', 'dist-test-rows.json', 'dist-test']) await rm(f, { recursive: true, force: true });
  }
});

test('a CSV url that returns a web page stops the build', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }));
  await assert.rejects(sources.csv({ url: 'https://example.com/x' }, root), /web page/);
});
