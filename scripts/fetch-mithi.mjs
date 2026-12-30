// Fetch the official Mithi Tiny browser runtime and model assets at Vercel build time.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'mithi');
const publicRoot = join(root, '..');
const supabaseSdk = join(publicRoot, 'supabase.js');
// Serve the Supabase browser SDK from this site's own origin. This avoids
// making every visitor depend on third-party CDNs that may be slow or blocked.
if (!existsSync(supabaseSdk)) {
  try {
    const response = await fetch('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js', {
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) throw new Error('Supabase SDK HTTP ' + response.status);
    mkdirSync(publicRoot, { recursive: true });
    writeFileSync(supabaseSdk, Buffer.from(await response.arrayBuffer()));
    console.log('[supabase] browser SDK bundled for same-origin loading');
  } catch (error) {
    console.warn('[supabase] could not bundle browser SDK; runtime CDN fallback remains enabled:', error.message);
  }
}
const SPACE = 'https://huggingface.co/spaces/Oomni/mithi-tiny-demo/resolve/3638bcfb4a32ba0c0953e0fae7bfbfcb48b8c587/';
const MODEL = 'https://huggingface.co/Oomni/mithi-tiny/resolve/b56ed156bbcbd059bc70985542c01c16ed1d06ef/';
const files = [
  ...['worker.mjs', 'decoder_worker.mjs', 'engine.mjs', 'espeak_g2p.mjs', 'mithi_en.zip', 'mithi_py.zip',
    'vendor/espeak/COPYING', 'vendor/espeak/espeak-ng.data', 'vendor/espeak/espeak-ng.js',
    'vendor/ort/ort-wasm-simd-threaded.mjs', 'vendor/ort/ort.wasm.min.mjs'].map(path => [SPACE + path, path]),
  ...['decoder.onnx.gz', 'reader.onnx.gz', 'word_encoder.onnx.gz', 'writer_kv.onnx.gz', 'writer_mem.onnx.gz',
    'depth.bin.gz', 'depth.json', 'files.json', 'mithi.json', 'old2new.npy.gz', 'spiece.model.gz', 'voices.json']
    .map(path => [MODEL + 'onnx/' + path, 'onnx/' + path]),
  [MODEL + 'LICENSE', 'LICENSE-MITHI.txt'],
];
if (existsSync(join(root, '.ready'))) {
  console.log('[mithi] assets already present');
  process.exit(0);
}
try {
  await Promise.all(files.map(async ([url, path]) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw new Error(path + ': HTTP ' + response.status);
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    let bytes = Buffer.from(await response.arrayBuffer());
    if (path === 'worker.mjs') {
      const marker = 'url.endsWith(".gz")&&(body=';
      const source = bytes.toString();
      if (!source.includes(marker)) throw new Error('Upstream worker changed; review its gzip handling before deployment.');
      bytes = Buffer.from(source.replace(marker,
        'url.endsWith(".gz")&&!/gzip/i.test(r.headers.get("content-encoding")||"")&&(body='));
    }
    writeFileSync(target, bytes);
  }));
  writeFileSync(join(root, '.ready'), 'Mithi Tiny assets downloaded.\\n');
  console.log('[mithi] official browser voice assets downloaded');
} catch (error) {
  // Keep the storefront deployable if Hugging Face is temporarily unavailable; TTS falls back to device speech.
  console.warn('[mithi] voice assets unavailable for this build; device voice fallback remains enabled:', error.message);
}
