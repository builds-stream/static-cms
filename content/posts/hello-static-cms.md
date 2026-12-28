This little site is built from ordinary project files. There is no admin server to keep running and no database behind the page.

## Keep the publishing loop small

Write a post in Markdown, mark it published in the CSV, and build. Static CMS turns the content into a page that can live on any static host.

:::callout {"title":"A component, right in the post"}
This shaded note is a custom component from `cms.config.js`. Its HTML is created at build time and saved directly into this page.
:::

## Plain files, easy to move

The finished site is just files in `dist/`: pages, a stylesheet, a sitemap, an RSS feed, and machine-readable Markdown. Copy that folder to a different host and the site still works.

> Small tools should make the finished thing easy to understand.
