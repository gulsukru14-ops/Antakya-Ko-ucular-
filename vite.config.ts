import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    build: {
      target: ['es2020', 'chrome87'],
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets and preserves any pre-existing www model assets (models/, modeller/, varlıklar/)
      // into dist/ before mirroring the complete production bundle into www/ for Capacitor packaging.
      {
        name: 'copy-unbundled-src-assets-and-sync-www',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const wwwDir = path.resolve(import.meta.dirname, 'www');
          const preservedFolders = ['models', 'modeller', 'varlıklar', 'varliklar'];
          for (const folder of preservedFolders) {
            const wwwFolder = path.join(wwwDir, folder);
            const distFolder = path.join(distDir, folder);
            if (fs.existsSync(distDir) && fs.existsSync(wwwFolder)) {
              // Copy any repo-committed .glb/manifest files from www/ into dist/ without
              // clobbering newer files already copied from public/.
              fs.cpSync(wwwFolder, distFolder, {
                recursive: true,
                force: false,
                errorOnExist: false,
              });
            }
          }
          if (fs.existsSync(distDir)) {
            fs.rmSync(wwwDir, {recursive: true, force: true});
            fs.cpSync(distDir, wwwDir, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
