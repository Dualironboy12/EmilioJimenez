// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://dualironboy12.github.io',
  base: '/EmilioJimenez',
  trailingSlash: 'always',
  redirects: {
    '/': '/EmilioJimenez/es/',
  },
  build: {
    format: 'directory',
  },
  prefetch: {
    prefetchAll: false,
    defaultStrategy: 'hover',
  },
  devToolbar: {
    enabled: false,
  },
});
