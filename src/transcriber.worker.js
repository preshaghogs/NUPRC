import { env, pipeline } from '@huggingface/transformers';

const MODEL = 'onnx-community/whisper-tiny.en';
env.allowLocalModels = false;
env.allowRemoteModels = true;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = {
  mjs: import.meta.env.DEV
    ? new URL(/* @vite-ignore */ '../assets/ort-wasm-simd-threaded.asyncify.mjs', import.meta.url).href
    : new URL(/* @vite-ignore */ './ort-wasm-simd-threaded.asyncify.mjs', import.meta.url).href,
  wasm: import.meta.env.DEV
    ? new URL(/* @vite-ignore */ '../assets/ort-wasm-simd-threaded.asyncify.wasm', import.meta.url).href
    : new URL(/* @vite-ignore */ './ort-wasm-simd-threaded.asyncify.wasm', import.meta.url).href
};

let recognizer = null;
let loading = null;

async function ensureRecognizer() {
  if (recognizer) return recognizer;
  if (loading) return loading;
  loading = pipeline('automatic-speech-recognition', MODEL, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: progress => self.postMessage({
      type: 'model-progress',
      status: progress.status,
      file: progress.file?.split('/').pop() || '',
      progress: Math.max(3, Math.round(progress.progress || 0))
    })
  });
  try {
    recognizer = await loading;
    self.postMessage({ type: 'model-ready' });
    return recognizer;
  } finally {
    loading = null;
  }
}

self.addEventListener('message', async ({ data }) => {
  if (data.type === 'load-model') {
    try { await ensureRecognizer(); }
    catch (error) {
      self.postMessage({ type: 'model-error', error: error?.message || String(error) });
    }
    return;
  }
  if (data.type !== 'transcribe') return;
  try {
    const model = await ensureRecognizer();
    const result = await model(data.audio, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: false
    });
    self.postMessage({ type: 'transcription-result', id: data.id, text: result.text || '' });
  } catch (error) {
    self.postMessage({ type: 'transcription-error', id: data.id, error: error?.message || String(error) });
  }
});
