// A Markdown copy of each post, next to its HTML.
export async function writeMarkdownCopies({ posts, emit }) {
  for (const post of posts) {
    await emit(`${post.path}index.md`, `# ${post.title}\n\nPublished: ${post.date}\nSource: ${post.url}\n\n${post.body.trim()}\n`);
  }
}
