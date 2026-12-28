import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { sources as builtIn } from './sources.js';
import { markdown } from './markdown.js';
import { render } from './template.js';
import { slugify } from './util.js';
import { seoHead } from './seo.js';
import { writeMarkdownCopies } from './geo.js';
import { writeSiteFiles } from './resources.js';

const inside = (parent, child) => {
  const rel = path.relative(parent, child);
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
};

async function toPost(row, contentDir) {
  const title = String(row.title ?? '').trim();
  if (!title) throw new Error(`A row is missing a title: ${JSON.stringify(row)}`);
  const slug = String(row.slug || slugify(title));
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error(`Invalid slug "${slug}"`);
  const date = String(row.date ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new Error(`"${slug}" needs a date as YYYY-MM-DD`);
  let body = String(row.body ?? '');
  if (row.body_file) {
    const file = path.resolve(contentDir, row.body_file);
    if (!inside(contentDir, file)) throw new Error(`"${slug}": body_file must stay inside the content folder`);
    body = await readFile(file, 'utf8');
  }
  const tags = (Array.isArray(row.tags) ? row.tags : String(row.tags ?? '').split(/[|;]/)).map((t) => t.trim()).filter(Boolean);
  return { ...row, title, slug, date, body, tags, description: row.description || '',
    status: String(row.status || 'draft').toLowerCase() };
}

export async function build(config, root = process.cwd()) {
  const dirs = Object.fromEntries(Object.entries(config.dirs).map(([k, v]) => [k, path.resolve(root, v)]));
  if (!inside(root, dirs.out) || [dirs.content, dirs.templates, dirs.public].some((d) => d === dirs.out || inside(dirs.out, d))) {
    throw new Error('dirs.out must be its own folder inside the project (it is deleted on every build).');
  }
  const source = builtIn[config.source.type];
  if (!source) throw new Error(`Unknown source type "${config.source.type}"`);

  const url = config.site.url.replace(/\/+$/, '');
  const site = { ...config.site, url, base: `${new URL(url).pathname.replace(/\/+$/, '')}/` };

  const today = new Date().toISOString().slice(0, 10);
  let posts = await Promise.all((await source(config.source, root)).map((r) => toPost(r, dirs.content)));
  const seen = new Set();
  for (const { slug } of posts) {
    if (seen.has(slug)) throw new Error(`Duplicate slug "${slug}"`);
    seen.add(slug);
  }
  // Drafts and future-dated posts are never written to the output.
  posts = posts.filter((p) => p.status === 'published' && p.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug))
    .map((p) => ({ ...p, path: `posts/${p.slug}/`, href: `${site.base}posts/${p.slug}/`,
      url: `${url}/posts/${p.slug}/` }));
  // Built in: :::html {"file":"chart.html"} inserts a reviewed file from content/embeds/ as is.
  const embeds = path.join(dirs.content, 'embeds');
  const html = ({ props }) => {
    const file = path.resolve(embeds, String(props.file ?? ''));
    if (!inside(embeds, file)) throw new Error('html component: "file" must name a file in content/embeds/');
    return readFileSync(file, 'utf8');
  };
  const components = { html, ...config.components };
  for (const post of posts) {
    post.html = markdown(post.body, components, { site, post });
  }

  const ctx = { config, site, posts };

  const layout = await readFile(path.join(dirs.templates, 'layout.html'), 'utf8');
  const templates = {
    index: await readFile(path.join(dirs.templates, 'index.html'), 'utf8'),
    post: await readFile(path.join(dirs.templates, 'post.html'), 'utf8'),
  };

  await rm(dirs.out, { recursive: true, force: true });
  await mkdir(dirs.out, { recursive: true });
  await cp(dirs.public, dirs.out, { recursive: true }).catch((e) => { if (e.code !== 'ENOENT') throw e; });

  ctx.emit = async (file, content) => {
    const target = path.resolve(dirs.out, file);
    if (!inside(dirs.out, target)) throw new Error(`Refusing to write outside the output folder: ${file}`);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  };

  async function page(file, template, vars) {
    const view = { site, posts: ctx.posts, head: '', ...vars };
    view.head = seoHead(view);
    view.content = render(templates[template], view);
    await ctx.emit(file, render(layout, view));
  }

  await page('index.html', 'index', { title: site.title, description: site.description, canonical: `${url}/` });
  for (const post of ctx.posts) {
    await page(`${post.path}index.html`, 'post',
      { post, title: `${post.title} | ${site.title}`, description: post.description || site.description, canonical: post.url });
  }
  await writeMarkdownCopies(ctx);
  await writeSiteFiles(config, site, dirs.out);
  if (new URL(url).hostname === 'example.com') console.warn('! Site URL is still example.com. Set SITE_URL before deploying.');
  console.log(`Built ${ctx.posts.length} post(s) into ${config.dirs.out}/`);
  return ctx;
}
