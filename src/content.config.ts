import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const lang = z.enum(['es', 'en']);
const link = z.object({ label: z.string(), href: z.string() });

const lines = defineCollection({
  loader: glob({ base: './src/content/lines', pattern: '**/*.md' }),
  schema: z.object({
    lineId: z.string(),
    lang,
  }),
});

const stations = defineCollection({
  loader: glob({ base: './src/content/stations', pattern: '**/*.md' }),
  schema: ({ image }) =>
    z.object({
      lineId: z.string(),
      stationId: z.string(),
      lang,
      title: z.string(),
      summary: z.string(),
      meta: z.string().optional(),
      email: z.email().optional(),
      links: z.array(link).default([]),
      photo: z.object({ src: image(), alt: z.string() }).optional(),
    }),
});

const entries = defineCollection({
  loader: glob({ base: './src/content/entries', pattern: '**/*.md' }),
  schema: z.object({
    stationId: z.string(),
    lang,
    /** Identificador común a las traducciones de una misma entrada. */
    key: z.string(),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    kind: z.enum(['post', 'project']),
    title: z.string(),
    description: z.string(),
    meta: z.string(),
    order: z.number().default(0),
    image: z.string().optional(),
    links: z.array(link).default([]),
  }),
});

export const collections = { lines, stations, entries };
