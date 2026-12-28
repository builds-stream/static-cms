export default {
  site: {
    title: 'Fieldnotes',
    description: 'A small example publication built with Static CMS.',
    url: process.env.SITE_URL || 'https://code.builds.stream/static-cms', // may include a sub-path
    lang: 'en',
    author: 'Builds Stream',
  },

  // Content stays in project files and is read only during the build.
  source: { type: 'csv', file: 'content/posts.csv' },
  // source: { type: 'csv', url: process.env.SHEET_CSV_URL }, // shared spreadsheet
  // source: { type: 'json', file: 'content/examples/posts.json' },
  // source: { type: 'sql', file: 'content/examples/posts.sql', query: 'SELECT * FROM posts' },
  // source: { type: 'sqlite', file: 'content/blog.db', query: 'SELECT * FROM posts' },
  // Blocks in posts can invoke these trusted, build-time HTML components.
  components: {
    callout: ({ props, body, escape }) => `<aside class="callout"><strong>${escape(props.title ?? 'A note')}</strong>${body}</aside>`,
    video: ({ props, escape }) => `<figure class="video"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(String(props.id ?? ''))}" title="${escape(props.title ?? 'Embedded video')}" loading="lazy" allowfullscreen></iframe><figcaption>${escape(props.caption ?? '')}</figcaption></figure>`,
  },

  // Sitemap, robots.txt, feed and llms.txt options (AgentReady). Example:
  // agentready: { security: { contact: 'you@example.com' } },

  dirs: { content: 'content', templates: 'templates', public: 'public', out: 'dist' },
};
