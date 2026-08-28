import adapterNode from '@sveltejs/adapter-node';
import path from 'path';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/**
 * Aliases @cio/ui to its source, like the dashboard does — the package ships no
 * `exports` map, so granular paths such as `@cio/ui/base/button` resolve to
 * single files. Importing a primitive therefore pulls that primitive, not the
 * editor stack; only the barrel would drag TipTap and shiki in.
 *
 * Previously this file avoided @cio/ui altogether. TipTap is the platform's
 * official editor, not ballast, so the lever is route-level code splitting: the
 * editor loads where people write, never on a reading page.
 */
/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: [vitePreprocess({})],
  kit: {
    adapter: adapterNode(),
    alias: {
      $lib: path.resolve('./src/lib'),
      // The editor's own sources import through `$src/*`, an alias the package
      // expects its host to declare — the dashboard does the same.
      '$src/tools': path.resolve('./node_modules/@cio/ui/src/tools/index.ts'),
      '$src/base': path.resolve('./node_modules/@cio/ui/src/base'),
      '@cio/ui': path.resolve('./node_modules/@cio/ui/src'),
      '@cio/ui/*': path.resolve('./node_modules/@cio/ui/src/*'),
      '@cio/api': path.resolve('./node_modules/@cio/api/dist'),
      '@cio/api/*': path.resolve('./node_modules/@cio/api/dist/*'),
      '@cio/utils': path.resolve('./node_modules/@cio/utils/dist'),
      '@cio/utils/*': path.resolve('./node_modules/@cio/utils/dist/*')
    }
  }
};

export default config;
