import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
  plugins: [sveltekit()],
  server: { port: 5174 },
  ssr: {
    // These ship raw `.svelte` files. Node cannot load them directly, so they
    // must be bundled for SSR rather than externalised — otherwise any page
    // using a @cio/ui primitive dies with ERR_UNKNOWN_FILE_EXTENSION.
    noExternal: ['@lucide/svelte', 'bits-ui', 'svelte-toolbelt', 'svelte-sonner']
  }
});
