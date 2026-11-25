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
  // AI(LLM) 키 — 레시피북(글 정리)·사진첩(추억 질문)이 함께 쓴다. 키가 비어 있으면 해당 API 가 503 을 돌려준다. backend/.env 에만 둔다
  anthropicApiKey: (process.env.ANTHROPIC_API_KEY ?? '').trim(),
  anthropicModel: (process.env.ANTHROPIC_MODEL ?? '').trim() || 'claude-sonnet-5-5',
  // 음성 인식(STT) 키 — 레시피북(말로 설명하기)·사진첩(목소리 녹음 → 글)이 함께 쓴다. backend/.env 에만 둔다
  openaiApiKey: (process.env.OPENAI_API_KEY ?? '').trim(),
  openaiTranscribeModel: (process.env.OPENAI_TRANSCRIBE_MODEL ?? '').trim() || 'whisper-1',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  clovaOcrUrl: (process.env.CLOVA_OCR_INVOKE_URL || process.env.CLOVA_OCR_URL || '').trim(),
  clovaOcrSecret: (process.env.CLOVA_OCR_SECRET ?? '').trim(),
  memoryCleanupPreviewEnabled: process.env.MEMORY_CLEANUP_PREVIEW_ENABLED !== 'false',
  isProd: process.env.NODE_ENV === 'production',
});
