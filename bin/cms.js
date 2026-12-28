#!/usr/bin/env node
import { createServer } from 'node:http';
import { readFile, writeFile, appendFile, mkdir, stat, cp } from 'node:fs/promises';
import { watch, existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from '../src/build.js';
import { slugify, csvCell } from '../src/util.js';
import { parseCSV } from '../src/csv.js';

const root = process.cwd();
const [cmd = 'build', ...args] = process.argv.slice(2);
let config;

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain',
  '.md': 'text/markdown', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp' };

// Copy the starter site into the current folder. Existing files are never replaced.
async function init() {
  const pkg = fileURLToPath(new URL('..', import.meta.url));
  if (existsSync(path.join(root, 'cms.config.js'))) throw new Error('cms.config.js already exists here.');
  for (const name of ['cms.config.js', 'content', 'templates', 'public']) {
    await cp(path.join(pkg, name), path.join(root, name), { recursive: true, force: false });
  }
  const file = path.join(root, 'cms.config.js');
  await writeFile(file, (await readFile(file, 'utf8'))
    .replace('https://code.builds.stream/static-cms', 'https://example.com'));
  const add = async (name, text) => {
    if (!existsSync(path.join(root, name))) await writeFile(path.join(root, name), text);
  };
  const { version } = JSON.parse(await readFile(path.join(pkg, 'package.json'), 'utf8'));
  await add('.gitignore', 'node_modules/\ndist/\n.env\n');
  await add('package.json', `${JSON.stringify({ private: true, type: 'module',
    scripts: { dev: 'static-cms dev', build: 'static-cms build', new: 'static-cms new' },
    devDependencies: { '@builds-stream/static-cms': `^${version}` } }, null, 2)}\n`);
  console.log('Starter site created. Next: npm install, then npm run dev');
}

async function newPost(title) {
  const slug = slugify(title);
  if (!slug) throw new Error('Usage: npm run new -- "Post title" (needs letters or numbers)');
  if (config.source.type !== 'csv' || config.source.url) throw new Error('"new" only supports a local CSV file. Add rows in your sheet or source instead.');
  const csv = path.join(root, config.source.file);
  const text = await readFile(csv, 'utf8');
  if (parseCSV(text).some((r) => r.slug === slug)) throw new Error(`Slug "${slug}" already exists.`);
  const file = path.join(root, config.dirs.content, 'posts', `${slug}.md`);
  await mkdir(path.dirname(file), { recursive: true });
  if (!existsSync(file)) await writeFile(file, 'Write your post here.\n');
  const row = { slug, title, date: new Date().toISOString().slice(0, 10), status: 'draft',
    body_file: `posts/${slug}.md` };
  const headers = text.split(/\r?\n/)[0].replace(/^\uFEFF/, '').split(',').map((h) => h.trim());
  const line = headers.map((h) => csvCell(row[h] ?? '')).join(',');
  await appendFile(csv, `${text.endsWith('\n') ? '' : '\n'}${line}\n`);
  console.log(`Created draft "${slug}". Set status to "published" when ready.`);
}

async function dev() {
  const port = Number(process.env.PORT) || 3000;
  const local = { ...config, site: { ...config.site, url: `http://localhost:${port}` } };
  const out = path.join(root, config.dirs.out);
  let queue = Promise.resolve();
  const rebuild = () => (queue = queue.then(() => build(local, root)).catch((e) => console.error(e.message)));
  await rebuild();
  let timer;
  for (const dir of [config.dirs.content, config.dirs.templates, config.dirs.public]) {
    watch(path.join(root, dir), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(rebuild, 150);
    });
  }
  createServer(async (req, res) => {
    try {
      await queue;
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let file = path.join(out, url);
      if (file !== out && !file.startsWith(out + path.sep)) throw new Error('outside root');
      if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': `${TYPES[path.extname(file)] || 'application/octet-stream'}; charset=utf-8` });
      res.end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port} (restart after editing cms.config.js)`));
}

try {
  if (cmd !== 'init') {
    const file = path.join(root, 'cms.config.js');
    if (!existsSync(file)) throw new Error('No cms.config.js here. Run "static-cms init" first.');
    config = (await import(pathToFileURL(file))).default;
  }
  if (cmd === 'init') await init();
  else if (cmd === 'build') await build(config, root);
  else if (cmd === 'dev') await dev();
  else if (cmd === 'new') await newPost(args.join(' '));
  else throw new Error(`Unknown command "${cmd}". Use init, build, dev or new.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
