import { defineConfig } from 'vite';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createReadStream, readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const onnxDist = dirname(require.resolve('onnxruntime-web'));
const wasmGlue = readFileSync(join(onnxDist, 'ort-wasm-simd-threaded.asyncify.mjs'));
const wasmBinary = join(onnxDist, 'ort-wasm-simd-threaded.asyncify.wasm');
let isBuild = false;

const offlineBundleManifest = {
  name: 'offline-bundle-manifest',
  configResolved(config) { isBuild = config.command === 'build'; },
  configureServer(server) {
    const localAssets = new Map([
      ['/assets/ort-wasm-simd-threaded.asyncify.mjs', [join(onnxDist, 'ort-wasm-simd-threaded.asyncify.mjs'), 'text/javascript']],
      ['/assets/ort-wasm-simd-threaded.asyncify.wasm', [wasmBinary, 'application/wasm']]
    ]);
    server.middlewares.use((request, response, next) => {
      const path = new URL(request.url || '/', 'http://localhost').pathname;
      const asset = localAssets.get(path);
      if (!asset) return next();
      response.setHeader('Content-Type', asset[1]);
      createReadStream(asset[0]).on('error', next).pipe(response);
    });
  },
  buildStart() {
    if (isBuild) this.emitFile({ type: 'asset', fileName: 'assets/ort-wasm-simd-threaded.asyncify.mjs', source: wasmGlue });
  },
  generateBundle(_options, bundle) {
    if (!isBuild) return;
    const assets = Object.keys(bundle).filter(path => path !== 'precache-manifest.json');
    this.emitFile({
      type: 'asset',
      fileName: 'precache-manifest.json',
      source: JSON.stringify({ version: 1, assets })
    });
  }
};

export default defineConfig({
  base: './',
  plugins: [offlineBundleManifest],
  worker: {
    rollupOptions: {
      output: { assetFileNames: 'assets/[name][extname]' }
    }
  },
  build: {
    assetsDir: 'assets',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]'
      }
    }
  },
  server: { host: '0.0.0.0', allowedHosts: true },
  preview: { host: '0.0.0.0', allowedHosts: true }
});
