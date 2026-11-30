export type Category =
  | "chat"
  | "reasoning"
  | "code"
  | "vision"
  | "embedding"
  | "speech"
  | "tts"
  | "image"
  | "video"
  | "music";

export type Engine = "ollama" | "whisper.cpp" | "piper" | "diffusers" | "transformers";

export interface ModelDef {
  id: string;
  name: string;
  family: string;
  category: Category;
  params: string;
  sizeGB: number;
  engine: Engine;
  /** اسم النموذج في Ollama أو مستودع Hugging Face */
  ref: string;
  hf?: { repo: string; include?: string };
  /** يحتاج كارت شاشة عمليًا */
  gpu?: boolean;
  desc: string;
}

export const CATEGORIES: { id: Category | "all"; label: string; icon: string }[] = [
  { id: "all", label: "الكل", icon: "✦" },
  { id: "chat", label: "محادثة", icon: "💬" },
  { id: "reasoning", label: "استدلال", icon: "🧠" },
  { id: "code", label: "برمجة", icon: "👨‍💻" },
  { id: "vision", label: "رؤية (صور)", icon: "👁️" },
  { id: "speech", label: "صوت ← نص", icon: "🎙️" },
  { id: "tts", label: "نص ← صوت", icon: "🔊" },
  { id: "image", label: "توليد صور", icon: "🎨" },
  { id: "video", label: "توليد فيديو", icon: "🎬" },
  { id: "music", label: "موسيقى", icon: "🎵" },
  { id: "embedding", label: "تضمين (Embeddings)", icon: "🧬" },
];

function o(
  ref: string,
  name: string,
  family: string,
  category: Category,
  params: string,
  sizeGB: number,
  desc: string,
): ModelDef {
  return {
    id: `ollama:${ref}`,
    name,
    family,
    category,
    params,
    sizeGB,
    engine: "ollama",
    ref,
    desc,
  };
}

function hf(
  id: string,
  name: string,
  family: string,
  category: Category,
  params: string,
  sizeGB: number,
  engine: Engine,
  repo: string,
  desc: string,
  opts: { include?: string; gpu?: boolean } = {},
): ModelDef {
  return {
    id: `hf:${id}`,
    name,
    family,
    category,
    params,
    sizeGB,
    engine,
    ref: repo,
    hf: { repo, include: opts.include },
    gpu: opts.gpu,
    desc,
  };
}

export const MODELS: ModelDef[] = [
  // ───────── محادثة ─────────
  o("smollm2:135m", "SmolLM2 135M", "SmolLM", "chat", "135M", 0.27, "أصغر نموذج للتجربة السريعة جدًا."),
  o("smollm2:360m", "SmolLM2 360M", "SmolLM", "chat", "360M", 0.73, "صغير وسريع للمهام البسيطة."),
  o("tinyllama:1.1b", "TinyLlama 1.1B", "Llama", "chat", "1.1B", 0.64, "خفيف جدًا ويشتغل على أي جهاز."),
  o("qwen2.5:0.5b", "Qwen 2.5 0.5B", "Qwen", "chat", "0.5B", 0.4, "صغير جدًا ويدعم العربية بشكل مقبول."),
  o("qwen2.5:1.5b", "Qwen 2.5 1.5B", "Qwen", "chat", "1.5B", 1.0, "سريع ويدعم العربية."),
  o("qwen2.5:3b", "Qwen 2.5 3B", "Qwen", "chat", "3B", 1.9, "توازن ممتاز بين السرعة والجودة، يدعم العربية."),
  o("qwen2.5:7b", "Qwen 2.5 7B", "Qwen", "chat", "7B", 4.7, "من أفضل النماذج المتوسطة، عربي ممتاز."),
  o("qwen2.5:14b", "Qwen 2.5 14B", "Qwen", "chat", "14B", 9.0, "جودة عالية، يحتاج رام كبيرة."),
  o("qwen2.5:32b", "Qwen 2.5 32B", "Qwen", "chat", "32B", 20, "جودة قريبة من النماذج التجارية."),
  o("qwen2.5:72b", "Qwen 2.5 72B", "Qwen", "chat", "72B", 47, "ضخم، للأجهزة القوية فقط."),
  o("qwen3:0.6b", "Qwen 3 0.6B", "Qwen", "chat", "0.6B", 0.5, "الجيل الجديد من Qwen بحجم صغير جدًا."),
  o("qwen3:1.7b", "Qwen 3 1.7B", "Qwen", "chat", "1.7B", 1.4, "خفيف مع وضع تفكير."),
  o("qwen3:4b", "Qwen 3 4B", "Qwen", "chat", "4B", 2.5, "اختيار ممتاز للتشغيل على GitHub Actions."),
  o("qwen3:8b", "Qwen 3 8B", "Qwen", "chat", "8B", 5.2, "قوي جدًا، ويدعم 100+ لغة."),
  o("qwen3:14b", "Qwen 3 14B", "Qwen", "chat", "14B", 9.3, "جودة عالية جدًا."),
  o("qwen3:30b", "Qwen 3 30B (MoE)", "Qwen", "chat", "30B", 19, "Mixture-of-Experts: سريع نسبيًا بالنسبة لحجمه."),
  o("qwen3:32b", "Qwen 3 32B", "Qwen", "chat", "32B", 20, "أقوى نماذج Qwen الكثيفة."),
  o("llama3.2:1b", "Llama 3.2 1B", "Llama", "chat", "1B", 1.3, "نموذج Meta الصغير."),
  o("llama3.2:3b", "Llama 3.2 3B", "Llama", "chat", "3B", 2.0, "نموذج Meta الخفيف ومناسب للمحادثة."),
  o("llama3.1:8b", "Llama 3.1 8B", "Llama", "chat", "8B", 4.9, "نموذج عام قوي ومشهور."),
  o("llama3.3:70b", "Llama 3.3 70B", "Llama", "chat", "70B", 43, "ضخم، جودة عالية جدًا."),
  o("gemma3:1b", "Gemma 3 1B", "Gemma", "chat", "1B", 0.8, "نموذج Google الصغير."),
  o("gemma3:4b", "Gemma 3 4B", "Gemma", "chat", "4B", 3.3, "يدعم الصور والعربية، حجم مناسب."),
  o("gemma3:12b", "Gemma 3 12B", "Gemma", "chat", "12B", 8.1, "جودة عالية ويدعم الصور."),
  o("gemma3:27b", "Gemma 3 27B", "Gemma", "chat", "27B", 17, "أقوى نماذج Gemma 3."),
  o("gemma2:2b", "Gemma 2 2B", "Gemma", "chat", "2B", 1.6, "خفيف وسريع."),
  o("gemma2:9b", "Gemma 2 9B", "Gemma", "chat", "9B", 5.4, "ممتاز في الكتابة والمحادثة."),
  o("gemma2:27b", "Gemma 2 27B", "Gemma", "chat", "27B", 16, "كبير وعالي الجودة."),
  o("phi4-mini", "Phi-4 Mini", "Phi", "chat", "3.8B", 2.5, "نموذج Microsoft صغير وقوي في المنطق."),
  o("phi4", "Phi-4", "Phi", "chat", "14B", 9.1, "قوي في الاستدلال والرياضيات."),
  o("mistral:7b", "Mistral 7B", "Mistral", "chat", "7B", 4.1, "كلاسيكي وسريع."),
  o("mistral-nemo:12b", "Mistral Nemo 12B", "Mistral", "chat", "12B", 7.1, "سياق طويل 128K."),
  o("mistral-small:22b", "Mistral Small 22B", "Mistral", "chat", "22B", 13, "جودة عالية بحجم متوسط."),
  o("mixtral:8x7b", "Mixtral 8x7B", "Mistral", "chat", "47B", 26, "MoE كبير."),
  o("granite3.3:2b", "Granite 3.3 2B", "Granite", "chat", "2B", 1.5, "نموذج IBM الخفيف."),
  o("granite3.3:8b", "Granite 3.3 8B", "Granite", "chat", "8B", 4.9, "نموذج IBM للمهام المؤسسية."),
  o("aya-expanse:8b", "Aya Expanse 8B", "Aya", "chat", "8B", 5.1, "متعدد اللغات ومن الأفضل في العربية."),
  o("olmo2:7b", "OLMo 2 7B", "OLMo", "chat", "7B", 4.5, "مفتوح بالكامل (بيانات وتدريب)."),
  o("dolphin3:8b", "Dolphin 3 8B", "Dolphin", "chat", "8B", 4.9, "مرن في الأوامر وتنفيذ التعليمات."),
  o("hermes3:8b", "Hermes 3 8B", "Hermes", "chat", "8B", 4.7, "ممتاز في اتباع التعليمات والأدوار."),
  o("command-r:35b", "Command R 35B", "Cohere", "chat", "35B", 19, "قوي في RAG ويدعم العربية."),
  o("gpt-oss:20b", "gpt-oss 20B", "gpt-oss", "reasoning", "20B", 14, "نموذج OpenAI مفتوح الأوزان مع استدلال."),
  o("gpt-oss:120b", "gpt-oss 120B", "gpt-oss", "reasoning", "120B", 65, "الأكبر في عائلة gpt-oss."),

  // ───────── استدلال ─────────
  o("deepseek-r1:1.5b", "DeepSeek R1 1.5B", "DeepSeek", "reasoning", "1.5B", 1.1, "استدلال خطوة بخطوة بحجم صغير."),
  o("deepseek-r1:7b", "DeepSeek R1 7B", "DeepSeek", "reasoning", "7B", 4.7, "استدلال قوي ومتوسط الحجم."),
  o("deepseek-r1:8b", "DeepSeek R1 8B", "DeepSeek", "reasoning", "8B", 5.2, "نسخة Llama المقطّرة من R1."),
  o("deepseek-r1:14b", "DeepSeek R1 14B", "DeepSeek", "reasoning", "14B", 9.0, "استدلال عالي الجودة."),
  o("deepseek-r1:32b", "DeepSeek R1 32B", "DeepSeek", "reasoning", "32B", 20, "قريب من النماذج التجارية في المنطق."),
  o("deepseek-r1:70b", "DeepSeek R1 70B", "DeepSeek", "reasoning", "70B", 43, "ضخم جدًا."),

  // ───────── برمجة ─────────
  o("qwen2.5-coder:1.5b", "Qwen2.5 Coder 1.5B", "Qwen", "code", "1.5B", 1.0, "إكمال أكواد سريع."),
  o("qwen2.5-coder:7b", "Qwen2.5 Coder 7B", "Qwen", "code", "7B", 4.7, "من أفضل نماذج البرمجة المتوسطة."),
  o("qwen2.5-coder:14b", "Qwen2.5 Coder 14B", "Qwen", "code", "14B", 9.0, "جودة برمجة عالية."),
  o("qwen2.5-coder:32b", "Qwen2.5 Coder 32B", "Qwen", "code", "32B", 20, "ينافس نماذج تجارية في الكود."),
  o("deepseek-coder-v2:16b", "DeepSeek Coder V2 16B", "DeepSeek", "code", "16B", 8.9, "MoE للبرمجة (300+ لغة)."),
  o("codellama:7b", "Code Llama 7B", "Llama", "code", "7B", 3.8, "نموذج Meta للبرمجة."),
  o("codegemma:7b", "CodeGemma 7B", "Gemma", "code", "7B", 5.0, "نموذج Google للبرمجة."),
  o("starcoder2:3b", "StarCoder2 3B", "StarCoder", "code", "3B", 1.7, "خفيف لإكمال الأكواد."),
  o("starcoder2:7b", "StarCoder2 7B", "StarCoder", "code", "7B", 4.0, "إكمال أكواد بجودة جيدة."),

  // ───────── رؤية ─────────
  o("moondream:1.8b", "Moondream 1.8B", "Moondream", "vision", "1.8B", 1.7, "فهم صور بحجم صغير جدًا."),
  o("qwen2.5vl:3b", "Qwen2.5-VL 3B", "Qwen", "vision", "3B", 3.2, "فهم صور ومستندات، يدعم العربية."),
  o("qwen2.5vl:7b", "Qwen2.5-VL 7B", "Qwen", "vision", "7B", 6.0, "قراءة صور ومستندات بدقة عالية."),
  o("llava:7b", "LLaVA 7B", "LLaVA", "vision", "7B", 4.7, "المحادثة عن الصور."),
  o("llava:13b", "LLaVA 13B", "LLaVA", "vision", "13B", 8.0, "نسخة أدق من LLaVA."),
  o("minicpm-v:8b", "MiniCPM-V 8B", "MiniCPM", "vision", "8B", 5.5, "قوي في OCR وفهم الصور."),
  o("llama3.2-vision:11b", "Llama 3.2 Vision 11B", "Llama", "vision", "11B", 7.8, "رؤية من Meta."),

  // ───────── تضمين ─────────
  o("all-minilm", "all-MiniLM", "SBERT", "embedding", "23M", 0.05, "تضمين نصوص صغير جدًا للبحث."),
  o("nomic-embed-text", "Nomic Embed Text", "Nomic", "embedding", "137M", 0.27, "تضمين نصوص عالي الجودة."),
  o("mxbai-embed-large", "mxbai-embed-large", "mixedbread", "embedding", "335M", 0.67, "تضمين كبير ودقيق."),
  o("bge-m3", "BGE-M3", "BAAI", "embedding", "567M", 1.2, "متعدد اللغات ويدعم العربية."),

  // ───────── صوت ← نص ─────────
  hf("whisper-tiny", "Whisper Tiny", "Whisper", "speech", "39M", 0.08, "whisper.cpp", "ggerganov/whisper.cpp", "تفريغ صوتي سريع جدًا (دقة أقل).", { include: "ggml-tiny.bin" }),
  hf("whisper-base", "Whisper Base", "Whisper", "speech", "74M", 0.15, "whisper.cpp", "ggerganov/whisper.cpp", "تفريغ صوتي خفيف.", { include: "ggml-base.bin" }),
  hf("whisper-small", "Whisper Small", "Whisper", "speech", "244M", 0.47, "whisper.cpp", "ggerganov/whisper.cpp", "توازن جيد، يدعم العربية.", { include: "ggml-small.bin" }),
  hf("whisper-medium", "Whisper Medium", "Whisper", "speech", "769M", 1.5, "whisper.cpp", "ggerganov/whisper.cpp", "دقة عالية للعربية.", { include: "ggml-medium.bin" }),
  hf("whisper-large-v3-turbo", "Whisper Large v3 Turbo", "Whisper", "speech", "809M", 1.6, "whisper.cpp", "ggerganov/whisper.cpp", "سريع ودقيق جدًا.", { include: "ggml-large-v3-turbo.bin" }),
  hf("whisper-large-v3", "Whisper Large v3", "Whisper", "speech", "1.5B", 3.1, "whisper.cpp", "ggerganov/whisper.cpp", "أدق نسخ Whisper.", { include: "ggml-large-v3.bin" }),

  // ───────── نص ← صوت ─────────
  hf("piper-en-lessac", "Piper English (Lessac)", "Piper", "tts", "63M", 0.06, "piper", "rhasspy/piper-voices", "صوت إنجليزي طبيعي وخفيف جدًا.", { include: "en/en_US/lessac/medium/*" }),
  hf("piper-ar-kareem", "Piper Arabic (Kareem)", "Piper", "tts", "63M", 0.06, "piper", "rhasspy/piper-voices", "صوت عربي خفيف.", { include: "ar/ar_JO/kareem/medium/*" }),
  hf("kokoro-82m", "Kokoro 82M", "Kokoro", "tts", "82M", 0.35, "transformers", "hexgrad/Kokoro-82M", "صوت عالي الجودة بحجم صغير."),
  hf("bark-small", "Bark Small", "Bark", "tts", "~800M", 1.7, "transformers", "suno/bark-small", "صوت معبّر مع ضحك وأنفاس."),
  hf("parler-tts-mini", "Parler-TTS Mini", "Parler", "tts", "880M", 2.4, "transformers", "parler-tts/parler-tts-mini-v1", "تحكم في الصوت بالوصف النصي."),

  // ───────── توليد صور ─────────
  hf("tiny-sd", "Tiny SD", "Stable Diffusion", "image", "~500M", 1.1, "diffusers", "segmind/tiny-sd", "توليد صور خفيف يشتغل على CPU (بطيء)."),
  hf("sd-1.5", "Stable Diffusion 1.5", "Stable Diffusion", "image", "~1B", 4.3, "diffusers", "stable-diffusion-v1-5/stable-diffusion-v1-5", "الكلاسيكي المشهور."),
  hf("sdxl-turbo", "SDXL Turbo", "Stable Diffusion", "image", "~3.5B", 6.9, "diffusers", "stabilityai/sdxl-turbo", "توليد في 1-4 خطوات.", { gpu: true }),
  hf("sdxl-base", "SDXL Base 1.0", "Stable Diffusion", "image", "~3.5B", 6.9, "diffusers", "stabilityai/stable-diffusion-xl-base-1.0", "جودة عالية 1024px.", { gpu: true }),
  hf("sd-3.5-medium", "Stable Diffusion 3.5 Medium", "Stable Diffusion", "image", "2.5B", 10, "diffusers", "stabilityai/stable-diffusion-3.5-medium", "يتطلب قبول الترخيص في Hugging Face.", { gpu: true }),
  hf("flux-schnell", "FLUX.1 Schnell", "FLUX", "image", "12B", 23, "diffusers", "black-forest-labs/FLUX.1-schnell", "من أفضل مولدات الصور المفتوحة.", { gpu: true }),

  // ───────── توليد فيديو ─────────
  hf("wan-2.1-1.3b", "Wan 2.1 T2V 1.3B", "Wan", "video", "1.3B", 17, "diffusers", "Wan-AI/Wan2.1-T2V-1.3B-Diffusers", "نص ← فيديو، الأخف في فئته.", { gpu: true }),
  hf("ltx-video", "LTX-Video", "LTX", "video", "2B", 9, "diffusers", "Lightricks/LTX-Video", "توليد فيديو سريع نسبيًا.", { gpu: true }),
  hf("cogvideox-2b", "CogVideoX 2B", "CogVideo", "video", "2B", 13, "diffusers", "THUDM/CogVideoX-2b", "نص ← فيديو.", { gpu: true }),
  hf("svd-xt", "Stable Video Diffusion XT", "Stable Video", "video", "1.5B", 9.5, "diffusers", "stabilityai/stable-video-diffusion-img2vid-xt", "صورة ← فيديو.", { gpu: true }),

  // ───────── موسيقى ─────────
  hf("musicgen-small", "MusicGen Small", "MusicGen", "music", "300M", 2.3, "transformers", "facebook/musicgen-small", "توليد موسيقى من وصف نصي."),
  hf("musicgen-medium", "MusicGen Medium", "MusicGen", "music", "1.5B", 6.5, "transformers", "facebook/musicgen-medium", "جودة موسيقى أعلى.", { gpu: true }),
  hf("stable-audio-open", "Stable Audio Open", "Stable Audio", "music", "1.1B", 5.5, "diffusers", "stabilityai/stable-audio-open-1.0", "مؤثرات وموسيقى قصيرة.", { gpu: true }),
];

export function findModel(id: string | null | undefined): ModelDef | undefined {
  return id ? MODELS.find((m) => m.id === id) : undefined;
}

export type Fit = "light" | "heavy" | "big" | "gpu";

export function fitOf(m: ModelDef): Fit {
  if (m.gpu) return "gpu";
  if (m.sizeGB <= 5) return "light";
  if (m.sizeGB <= 9.5) return "heavy";
  return "big";
}

export const FIT_LABEL: Record<Fit, string> = {
  light: "خفيف · مناسب لـ GitHub Actions",
  heavy: "ثقيل · بطيء على Actions",
  big: "كبير · يحتاج جهاز قوي",
  gpu: "يحتاج كارت شاشة (GPU)",
};

export function fmtSize(gb: number): string {
  return gb < 1 ? `${Math.round(gb * 1000)} MB` : `${gb % 1 === 0 ? gb : gb.toFixed(1)} GB`;
}
