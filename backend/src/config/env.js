// 환경변수는 이 파일에서만 읽는다. 다른 파일은 process.env 대신 env 를 import 한다.
import 'dotenv/config';

const supabaseUrl = (process.env.SUPABASE_URL ?? '').trim();

if (/\/rest\/v1\/?$/.test(supabaseUrl)) {
  throw new Error(
    '[env] SUPABASE_URL 뒤에 /rest/v1/ 를 붙이지 마세요. https://<ref>.supabase.co 까지만 적습니다.',
  );
}

export const env = Object.freeze({
  port: Number(process.env.PORT) || 4000,
  supabaseUrl,
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim(),
  // AI 정리에는 Anthropic을 먼저 사용하고, 키가 없으면 OpenAI를 사용한다.
  anthropicApiKey: (process.env.ANTHROPIC_API_KEY ?? '').trim(),
  anthropicModel: (process.env.ANTHROPIC_MODEL ?? '').trim() || 'claude-sonnet-5-5',
  // OpenAI 키는 음성 인식과 대체 AI 정리에 사용한다. backend/.env 에만 둔다.
  openaiApiKey: (process.env.OPENAI_API_KEY ?? '').trim(),
  openaiRecipeModel: (process.env.OPENAI_RECIPE_MODEL ?? '').trim() || 'gpt-5.4-mini',
  openaiRestoreModel: (process.env.OPENAI_RESTORE_MODEL ?? '').trim() || 'gpt-image-2.6-sunburst',
  openaiTranscribeModel: (process.env.OPENAI_TRANSCRIBE_MODEL ?? '').trim() || 'whisper-1',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  clovaOcrUrl: (process.env.CLOVA_OCR_INVOKE_URL || process.env.CLOVA_OCR_URL || '').trim(),
  clovaOcrSecret: (process.env.CLOVA_OCR_SECRET ?? '').trim(),
  memoryCleanupPreviewEnabled: process.env.MEMORY_CLEANUP_PREVIEW_ENABLED !== 'false',
  isProd: process.env.NODE_ENV === 'production',
});
