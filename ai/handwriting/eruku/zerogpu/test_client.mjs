// Run from a directory with @gradio/client installed, using a non-private sample.
// HF_TOKEN, when needed, must be in the server-side environment only.
import { Client, handle_file } from '@gradio/client';
import { readFile, writeFile } from 'node:fs/promises';
const [space, imagePath, styleText] = process.argv.slice(2);
if (!space || !imagePath || !styleText) throw new Error('Usage: node test_client.mjs USER/SPACE sample.png "reference text"');
const client = await Client.connect(space, process.env.HF_TOKEN ? { hf_token: process.env.HF_TOKEN } : {});
const start = performance.now();
const prediction = await client.predict('/generate', [handle_file(await readFile(imagePath)), styleText, '안녕하세요']);
const item = prediction.data[0];
const url = typeof item === 'string' ? item : item?.url;
if (!url) throw new Error('No result URL returned');
const parsed = new URL(url);
if (parsed.protocol !== 'https:' || !(parsed.hostname === 'huggingface.co' || parsed.hostname.endsWith('.hf.space'))) throw new Error('Unexpected result host');
const response = await fetch(url, { headers: process.env.HF_TOKEN ? { Authorization: `Bearer ${process.env.HF_TOKEN}` } : {} });
if (!response.ok) throw new Error(`Download failed: ${response.status}`);
const bytes = Buffer.from(await response.arrayBuffer());
if (!bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw new Error('Not a PNG');
await writeFile('eruku_js_real.png', bytes, { flag: 'wx' });
console.log(`API wall time: ${((performance.now() - start) / 1000).toFixed(2)} seconds; output: eruku_js_real.png`);
