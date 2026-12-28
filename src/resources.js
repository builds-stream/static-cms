// Hand the finished folder to AgentReady for the site-wide files.
import { build as agentReady } from '@builds-stream/agentready';

export async function writeSiteFiles(config, site, dir) {
  if (config.agentready === false) return;
  const own = config.agentready ?? {};
  const result = await agentReady({
    agents: false,
    geo: { entities: false },
    accessibility: false,
    removeComments: false,
    security: Boolean(own.security),
    feed: { include: ['/posts/'], title: site.title },
    llms: { sections: { Posts: '/posts/' } },
    ...own,
    site: { url: site.url, name: site.title, description: site.description, language: site.lang },
  }, dir);
  for (const warning of result.warnings) {
    if (!/uses http;/.test(warning)) console.warn(`! ${warning}`);
  }
}
