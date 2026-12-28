// Small Markdown subset. Raw post HTML is escaped; configured components are trusted build code.
import { escapeHtml } from './util.js';

const safeUrl = (u) => (/^(https?:|mailto:|\/|#|\.)/i.test(u) || !/^[^/]*:/.test(u) ? u : '#');

function inline(text) {
  const held = [];
  const hold = (html) => `\u0000${held.push(html) - 1}\u0000`;
  let s = escapeHtml(text.replace(/\u0000/g, ''))
    .replace(/`([^`]+)`/g, (_, c) => hold(`<code>${c}</code>`))
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => hold(`<img src="${safeUrl(u)}" alt="${a}" loading="lazy">`))
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `${hold(`<a href="${safeUrl(u)}">`)}${t}${hold('</a>')}`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  while (/\u0000\d+\u0000/.test(s)) s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => held[i]);
  return s;
}

export function markdown(src = '', components = {}, context = {}) {
  const lines = String(src).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  const starts = /^(#{1,6}\s|```|>|[-*]\s|\d+\.\s)/;
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    const take = (re) => {
      const got = [];
      while (i < lines.length && re.test(lines[i])) got.push(lines[i++].replace(re, ''));
      return got;
    };
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const component = line.match(/^:::([a-z][a-z0-9-]*)(?:\s+(.+))?\s*$/i);
    if (component) {
      const body = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') body.push(lines[i++]);
      if (i >= lines.length) throw new Error(`Component "${component[1]}" is missing its closing :::`);
      i++;
      const fn = components[component[1]];
      if (typeof fn !== 'function') throw new Error(`Unknown content component "${component[1]}"`);
      let props = {};
      if (component[2]) {
        try { props = JSON.parse(component[2]); }
        catch { throw new Error(`Component "${component[1]}" options must be valid JSON`); }
        if (!props || Array.isArray(props) || typeof props !== 'object') throw new Error(`Component "${component[1]}" options must be a JSON object`);
      }
      const html = markdown(body.join('\n'), components, context);
      out.push(String(fn({ props, body: html, ...context, escape: escapeHtml })));
    }
    else if (!line.trim()) i++;
    else if (line.startsWith('```')) {
      const code = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) code.push(lines[i]);
      i++;
      out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
    } else if (heading) {
      const level = Math.max(2, heading[1].length); // the page title is the only h1
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i++;
    } else if (line.startsWith('>')) out.push(`<blockquote><p>${inline(take(/^>\s?/).join(' '))}</p></blockquote>`);
    else if (/^[-*]\s/.test(line)) out.push(`<ul>${take(/^[-*]\s+/).map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`);
    else if (/^\d+\.\s/.test(line)) out.push(`<ol>${take(/^\d+\.\s+/).map((t) => `<li>${inline(t)}</li>`).join('')}</ol>`);
    else {
      const para = [lines[i++]];
      while (i < lines.length && lines[i].trim() && !starts.test(lines[i])) para.push(lines[i++]);
      out.push(`<p>${inline(para.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}
