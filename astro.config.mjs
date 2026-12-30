// @ts-check
import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import vercel from '@astrojs/vercel';

import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  integrations: [
    vue(),
    sitemap(),
    {
      name: 'prerender-legal-markdown',
      hooks: {
        'astro:route:setup': ({ route }) => {
          if (route.pattern.test('/terms') || route.pattern.test('/privacy')) {
            route.prerender = true;
          }
        },
      },
    },
  ],
  output: 'server',
  adapter: vercel(),
});
