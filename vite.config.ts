import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'fs';

function copyAndAdjust() {
  return {
    name: 'copy-and-adjust',
    closeBundle() {
      copyFileSync('manifest.json', 'dist/manifest.json');
      mkdirSync('dist/assets', { recursive: true });
      copyFileSync('assets/logo.png', 'dist/assets/logo.png');
      
      const distDir = 'dist';
      const srcPopupPath = resolve(distDir, 'src/popup/index.html');
      const srcOptionsPath = resolve(distDir, 'src/options/index.html');
      
      if (existsSync(srcPopupPath)) {
        let content = readFileSync(srcPopupPath, 'utf-8');
        content = content.replace(/\.\.\/\.\.\/assets\//g, 'assets/');
        writeFileSync(resolve(distDir, 'popup.html'), content);
      }
      
      if (existsSync(srcOptionsPath)) {
        let content = readFileSync(srcOptionsPath, 'utf-8');
        content = content.replace(/\.\.\/\.\.\/assets\//g, 'assets/');
        writeFileSync(resolve(distDir, 'options.html'), content);
      }
      
      const srcDir = resolve(distDir, 'src');
      if (existsSync(srcDir)) {
        rmSync(srcDir, { recursive: true });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const isWatchBuild = process.argv.includes('--watch');
  const commonResolve = {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  };

  if (mode === 'content') {
    return {
      base: './',
      resolve: commonResolve,
      build: {
        outDir: 'dist',
        emptyOutDir: false,
        sourcemap: false,
        minify: true,
        rollupOptions: {
          input: resolve(__dirname, 'src/content/index.ts'),
          output: {
            format: 'iife',
            entryFileNames: 'content.js',
            inlineDynamicImports: true,
          },
        },
      },
    };
  }

  return {
    plugins: [react(), copyAndAdjust()],
    base: './',
    resolve: commonResolve,
    build: {
      outDir: 'dist',
      emptyOutDir: !isWatchBuild,
      sourcemap: false,
      minify: true,
      rollupOptions: {
        input: {
          popup: resolve(__dirname, 'src/popup/index.html'),
          options: resolve(__dirname, 'src/options/index.html'),
          background: resolve(__dirname, 'src/background/index.ts'),
        },
        output: {
          entryFileNames: (chunkInfo) => {
            if (chunkInfo.name === 'background') {
              return '[name].js';
            }
            return 'assets/[name].js';
          },
          chunkFileNames: 'assets/[name].[hash].js',
          assetFileNames: 'assets/[name].[ext]',
        },
      },
    },
  };
});
