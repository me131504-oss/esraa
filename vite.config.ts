import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// base './' keeps every asset path relative, so the build works under
// https://<user>.github.io/<any-repository>/ without editing anything.
export default defineConfig(({ mode }) => {
  const standalone = mode === 'standalone';
  return {
    base: './',
    plugins: standalone ? [viteSingleFile()] : [],
    build: {
      outDir: standalone ? 'standalone' : 'dist',
      target: 'es2021',
      assetsInlineLimit: standalone ? 100_000_000 : 0,
      chunkSizeWarningLimit: 900,
    },
  };
});
