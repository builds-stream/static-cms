# Static CMS

Static CMS turns local content and templates into plain HTML, CSS, and files. Build it with Node.js, publish `dist/` on any static host, and there is no server or CMS API running in production.

- npm: [`@builds-stream/static-cms`](https://www.npmjs.com/package/@builds-stream/static-cms)
- source: [builds-stream/static-cms](https://github.com/builds-stream/static-cms)
- example site: [code.builds.stream/static-cms](https://code.builds.stream/static-cms)

## Start a site

```sh
npx @builds-stream/static-cms init
npm install
npm run dev
```

## Try the example

Requires Node.js 22.13 or newer. From the project directory:

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The example uses CSV content, Markdown files, local templates, and a custom callout component. It rebuilds when content, templates, or public assets change.

Create a draft with `npm run new -- "My post title"`. Set its CSV `status` to `published` when ready. You can also build the site with `npm run build`; the finished files go into `dist/`.

## How it works

Content is read from local CSV, JSON, SQL, or SQLite files. Published posts become HTML pages. Drafts and future-dated posts stay out of the output. The CMS writes each page's metadata, structured data and a Markdown copy of each post. [AgentReady](https://github.com/builds-stream/agentready) writes the site-wide files: `sitemap.xml`, `robots.txt`, `feed.xml`, `llms.txt` and `llms-full.txt`. Set `agentready` in the config to change its options, or `false` to turn it off.

Visitors get plain files: there is no API endpoint or browser polling. The only remote fetch is the optional CSV URL, read at build time. If a post needs an external embed, add a component for that embed; it will be explicit in your config and rendered into the static page.

## Components

Add named components to `cms.config.js`. A post can use one as a fenced block with JSON options:

```md
:::callout {"title":"Keep it simple"}
The component body supports **Markdown**.
:::
```

The example config defines `callout` and `video`. A component receives `{ props, body, site, post, escape }` and returns HTML. Its returned HTML is trusted build-time code, so escape text values with the provided `escape` helper. This makes embeds opt-in and lets a project define its own blocks.

Templates use escaped `{{value}}`, trusted raw `{{{value}}}`, and `{{#each list}}` / `{{#if value}}` blocks.

## Write together

- **Git:** contributors edit posts in pull requests, and the host builds on merge.
- **Shared spreadsheet:** publish one Google Sheet tab as CSV (File, Share, Publish to web) and set `source: { type: 'csv', url: process.env.SHEET_CSV_URL }`. Write short posts in the `body` cell. Changes appear at the next build, so trigger one from your host's build hook or a schedule. Anyone with the published link can read the whole tab, including drafts.

Future-dated posts also need a build on or after their date (UTC).

## HTML and JavaScript in a post

Put the snippet in `content/embeds/chart.html`, then in the post:

```md
:::html {"file":"chart.html"}
:::
```

The file is inserted unchanged and its scripts run on your site, so review it like any other code. Sheet and post authors can choose an existing embed but cannot add one through post text.

## Add a chat helper

[tiny-site-bot](https://code.builds.stream/tiny-site-bot) indexes the finished folder, so run it last: `"build": "static-cms build && tiny-site-bot build ./dist"`. Then add its script tag to `templates/layout.html`.

## Use with a static host

Configure the host to run `npm run build` with Node.js 22.13 or newer, then publish `dist/`. Set `SITE_URL` to the full deployed URL, including a subpath if used. No provider-specific deployment workflow is required.

The npm package exposes the `static-cms` command. Install it with `npm install --save-dev @builds-stream/static-cms`, then add scripts such as `"build": "static-cms build"` to your site's `package.json`. The command reads `cms.config.js` and the content, template, and public asset paths from the current project.

## Content fields

| Field | Notes |
| --- | --- |
| `title`, `date` | Required; dates use `YYYY-MM-DD`. |
| `slug` | Generated from the title when empty. |
| `status` | Only `published` posts are built. |
| `body` or `body_file` | Markdown; file paths are relative to `content/`. |
| `description`, `author` | Optional. |
| `tags` | Separate multiple tags with `|` or `;`. |
