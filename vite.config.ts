import { PluginOption, defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import vike from 'vike/plugin';
import { cjsInterop } from 'vite-plugin-cjs-interop';
import tsconfigPaths from 'vite-tsconfig-paths';
import { partytownVite } from '@builder.io/partytown/utils';
import { join } from 'path';
import fs from 'fs';

const ReactCompilerConfig = {};

const packageJson = JSON.parse(fs.readFileSync('./package.json', 'utf-8'));
const appVersion = packageJson.version;
const buildTimestamp = new Date().toISOString();

const isProduction = process.env.NODE_ENV === 'production';

const UNREAD_FIELDS: Record<string, string[]> = {
  'venue-info.json': [
    'candidates',
    'queries',
    'source',
    'sourceId',
    'performanceCount',
    'firstDate',
    'lastDate',
    'seriesIds'
  ],
  'live-thumb-info.json': ['scope', 'source', 'confidence']
};

const pruneUnreadFields = (): PluginOption => ({
  name: 'prune-unread-fields',
  enforce: 'pre',
  transform(code, id) {
    const file = Object.keys(UNREAD_FIELDS).find((name) => id.endsWith(`/data/${name}`));
    if (!file) return;
    const unread = new Set(UNREAD_FIELDS[file]);
    return JSON.stringify(JSON.parse(code), (key, value: unknown) =>
      unread.has(key) ? undefined : value
    );
  }
});

export default defineConfig({
  define: {
    'import.meta.env.PUBLIC_ENV__APP_VERSION': JSON.stringify(appVersion),
    'import.meta.env.PUBLIC_ENV__BUILD_TIMESTAMP': JSON.stringify(buildTimestamp),
    'import.meta.env.PUBLIC_ENV__EVENTERNOTE_API_URL': JSON.stringify(
      process.env.PUBLIC_ENV__EVENTERNOTE_API_URL ?? ''
    )
  },
  plugins: [
    tsconfigPaths(),
    pruneUnreadFields(),
    partytownVite({
      dest: join(__dirname, 'dist', 'client', '~partytown')
    }),
    cjsInterop({
      dependencies: ['path-browserify', 'lz-string', 'react-helmet-async', 'file-saver']
    }),
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler', ReactCompilerConfig]]
      }
    }) as PluginOption,
    ...(process.env.NODE_ENV !== 'test-preview' ? [vike()] : [])
  ],
  worker: {
    plugins: () => [pruneUnreadFields()]
  },
  base: process.env.PUBLIC_ENV__BASE_URL,
  resolve: {
    alias: {
      '~': new URL('./src/', import.meta.url).pathname
    }
  },
  build: {
    sourcemap: isProduction ? 'hidden' : false,
    cssMinify: isProduction,
    minify: isProduction,
    rollupOptions: {
      output: {
        hoistTransitiveImports: false,
        manualChunks(id) {
          if (id.includes('performance-setlists.json')) return 'setlists-analysis';
          if (id.includes('song-info.json')) return 'data-songs';
          if (id.includes('character-info.json') || id.includes('/data/characters'))
            return 'data-characters';
          if (
            /\/(data\/(performance-info|event-extra|series-info|venue-info|live-thumb-info)\.json|src\/data\/core\.ts)/.test(
              id
            )
          )
            return 'data-core';
        }
      }
    },
    commonjsOptions: {
      exclude: ['react/cjs', 'react-dom/cjs']
    }
  }
});
