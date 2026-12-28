// Per-page tags only: the CMS knows the content. Site-wide files (sitemap, robots,
// feed, llms.txt, security.txt) are written by AgentReady, so each has one owner.
import { escapeHtml as e, jsonForHtml } from './util.js';

export function seoHead({ post, title, description, canonical, site }) {
  const ld = post
    ? { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, datePublished: post.date,
        description, url: canonical, author: { '@type': 'Person', name: post.author || site.author } }
    : { '@context': 'https://schema.org', '@type': 'WebSite', name: site.title, url: canonical };
  return `<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:url" content="${e(canonical)}">
<meta property="og:type" content="${post ? 'article' : 'website'}">${post ? `
<meta property="article:published_time" content="${e(post.date)}">` : ''}
<script type="application/ld+json">${jsonForHtml(ld)}</script>`;
}
