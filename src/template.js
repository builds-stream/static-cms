import { escapeHtml } from './util.js';

// {{value}} escaped, {{{value}}} raw, {{#each list}}…{{/each}}, {{#if value}}…{{/if}}
const TAG = /(\{\{\{[\s\S]*?\}\}\}|\{\{[\s\S]*?\}\})/;

function parse(src) {
  const root = { children: [] };
  const stack = [root];
  for (const part of src.split(TAG)) {
    const top = stack.at(-1);
    if (!TAG.test(part)) { top.children.push(part); continue; }
    const raw = part.startsWith('{{{');
    const body = part.slice(raw ? 3 : 2, raw ? -3 : -2).trim();
    const open = body.match(/^#(each|if)\s+(\S+)$/);
    if (open) {
      const node = { type: open[1], key: open[2], children: [] };
      top.children.push(node);
      stack.push(node);
    } else if (body.startsWith('/')) {
      if (stack.pop().type !== body.slice(1)) throw new Error(`Unmatched {{${body}}}`);
    } else top.children.push({ type: 'var', key: body, raw });
  }
  if (stack.length > 1) throw new Error(`Unclosed {{#${stack.at(-1).type}}}`);
  return root.children;
}

function lookup(scopes, key) {
  const [head, ...rest] = key.split('.');
  const scope = scopes.findLast((s) => Object.hasOwn(s, head));
  return rest.reduce((v, k) => (v != null && Object.hasOwn(v, k) ? v[k] : undefined), scope?.[head]);
}

function run(nodes, scopes) {
  return nodes.map((n) => {
    if (typeof n === 'string') return n;
    const value = lookup(scopes, n.key);
    if (n.type === 'var') return n.raw ? String(value ?? '') : escapeHtml(value);
    if (n.type === 'if') return (Array.isArray(value) ? value.length : value) ? run(n.children, scopes) : '';
    return (value ?? []).map((item) => run(n.children, [...scopes, typeof item === 'object' ? item : { this: item }])).join('');
  }).join('');
}

export const render = (src, data) => run(parse(src), [data]);
