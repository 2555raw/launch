// The models Figxi runs, each one an endpoint on fal.ai.
// cost: what fal.ai charges us per unit (from fal.ai's model pages, Dec 2026).
// price: what a Figxi credit pays (1 credit = 1 USD); list: the price before the launch discount.
// Keep price above cost: every output must pay for itself.

export const MODELS = [
  {
    id: 'flux-schnell', name: 'FLUX.1 [schnell]', kind: 'image', fal: 'fal-ai/flux/schnell',
    unit: ['图像 · 1 百万像素', 'Image · 1 megapixel'], cost: 0.003, price: 0.0042, list: 0.006,
    input: p => ({ prompt: p.prompt, image_size: 'landscape_4_3', num_images: 1, enable_safety_checker: true }),
  },
  {
    id: 'z-image', name: 'Z-Image Turbo', kind: 'image', fal: 'fal-ai/z-image/turbo',
    unit: ['图像 · 1 张', 'Image · 1 image'], cost: 0.005, price: 0.007, list: 0.01,
    input: p => ({ prompt: p.prompt, image_size: 'landscape_4_3', num_images: 1, enable_safety_checker: true }),
  },
  {
    id: 'qwen-image', name: 'Qwen Image', kind: 'image', fal: 'fal-ai/qwen-image',
    unit: ['图像 · 1 百万像素', 'Image · 1 megapixel'], cost: 0.02, price: 0.028, list: 0.04,
    input: p => ({ prompt: p.prompt, image_size: 'landscape_4_3', num_images: 1, enable_safety_checker: true }),
  },
  {
    id: 'flux-dev', name: 'FLUX.1 [dev]', kind: 'image', fal: 'fal-ai/flux/dev',
    unit: ['图像 · 1 百万像素', 'Image · 1 megapixel'], cost: 0.025, price: 0.035, list: 0.05,
    input: p => ({ prompt: p.prompt, image_size: 'landscape_4_3', num_images: 1, enable_safety_checker: true }),
  },
  {
    id: 'ltx-video', name: 'LTX Video', kind: 'video', fal: 'fal-ai/ltx-video-13b-distilled',
    unit: ['视频 · 5 秒', 'Video · 5 seconds'], cost: 0.04, price: 0.056, list: 0.08,
    input: p => ({ prompt: p.prompt, resolution: '720p', aspect_ratio: '16:9', num_frames: 121, enable_safety_checker: true }),
  },
  {
    id: 'wan-video', name: 'WAN 2.5 Video', kind: 'video', fal: 'fal-ai/wan-25-preview/text-to-video',
    unit: ['视频 · 5 秒 · 480p', 'Video · 5 seconds · 480p'], cost: 0.25, price: 0.35, list: 0.5,
    input: p => ({ prompt: p.prompt, resolution: '480p', duration: '5', aspect_ratio: '16:9', enable_safety_checker: true }),
  },
  {
    id: 'minimax-speech', name: 'MiniMax Speech', kind: 'voice', fal: 'fal-ai/minimax/speech-02-turbo', perChars: 1000,
    unit: ['语音 · 1,000 字符', 'Voice · 1,000 characters'], cost: 0.06, price: 0.084, list: 0.12,
    input: p => ({ text: p.prompt, output_format: 'url', enable_safety_checker: true }),
  },
  {
    id: 'chatterbox', name: 'Chatterbox', kind: 'voice', fal: 'fal-ai/chatterbox/text-to-speech', perChars: 1000,
    unit: ['语音 · 1,000 字符', 'Voice · 1,000 characters'], cost: 0.025, price: 0.035, list: 0.05,
    input: p => ({ text: p.prompt, enable_safety_checker: true }),
  },
  {
    id: 'trellis', name: 'TRELLIS', kind: '3d', fal: 'fal-ai/trellis', needsImage: true,
    unit: ['3D · 1 个资产', '3D · 1 asset'], cost: 0.02, price: 0.028, list: 0.04,
    input: p => ({ image_url: p.image, texture_size: 1024, enable_safety_checker: true }),
  },
];

export const byId = id => MODELS.find(m => m.id === id);

// units billed for one request: voice is per started 1,000 characters, the rest per output
export const units = (m, prompt) => (m.perChars ? Math.max(1, Math.ceil([...prompt].length / m.perChars)) : 1);

// what the browser may see: no fal ids, no costs
export const publicCatalog = () =>
  MODELS.map(({ id, name, kind, unit, price, list, perChars, needsImage }) => ({ id, name, kind, unit, price, list, perChars: perChars || 0, needsImage: Boolean(needsImage) }));

// pull the file URL out of a fal result, whatever the model
export function outputOf(kind, result) {
  const f =
    result?.images?.[0] || result?.image || result?.video || result?.audio || result?.model_mesh || result?.mesh || null;
  if (!f?.url) return null;
  return { url: f.url, contentType: f.content_type || null, kind };
}
