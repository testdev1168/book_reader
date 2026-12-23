import path from 'node:path';
import { copyFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = '.single-build';
const normalizePath = (url) => url.replace(/^\.?\//, '');
const escapeScript = (code) => code.replace(/<\/script/gi, '<\\/script');

function singleFilePlugin() {
  return {
    name: 'book-reader-single-file',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlAsset = bundle['index.html'];
      if (!htmlAsset || htmlAsset.type !== 'asset') {
        throw new Error('index.html 빌드 산출물을 찾을 수 없습니다.');
      }

      let html = String(htmlAsset.source);
      html = html.replace(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*<\/script>/g, (tag, src) => {
        const fileName = normalizePath(src);
        const chunk = bundle[fileName];
        if (!chunk || chunk.type !== 'chunk') return tag;
        delete bundle[fileName];
        return `<script type="module">\n${escapeScript(chunk.code)}\n</script>`;
      });

      html = html.replace(/<link\b[^>]*>/g, (tag) => {
        const href = tag.match(/\bhref="([^"]+)"/)?.[1];
        if (!href) return tag;
        const fileName = normalizePath(href);
        const asset = bundle[fileName];
        if (tag.includes('rel="modulepreload"')) {
          if (asset) delete bundle[fileName];
          return '';
        }
        if (asset?.type === 'asset' && fileName.endsWith('.css')) {
          delete bundle[fileName];
          return `<style>\n${String(asset.source)}\n</style>`;
        }
        return tag;
      });

      const remaining = Object.keys(bundle).filter((fileName) => fileName !== 'index.html');
      if (remaining.length > 0) {
        throw new Error(`단일 HTML에 포함되지 않은 산출물: ${remaining.join(', ')}`);
      }
      if (/<script\b[^>]*\bsrc=/.test(html)) {
        throw new Error('외부 스크립트가 남아 있습니다.');
      }
      htmlAsset.source = html;
    },
  };
}

await build({
  root,
  configFile: false,
  plugins: [react(), singleFilePlugin()],
  build: {
    outDir,
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});

await copyFile(path.join(root, outDir, 'index.html'), path.join(root, 'book-reader.html'));
await rm(path.join(root, outDir), { recursive: true, force: true });
