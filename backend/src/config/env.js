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
  // AI(LLM) 키 — backend/.env 에만 둔다
  anthropicApiKey: (process.env.ANTHROPIC_API_KEY ?? '').trim(),
  anthropicModel: (process.env.ANTHROPIC_MODEL ?? '').trim() || 'claude-sonnet-5-5',
  // 음성 인식(STT) 키 — backend/.env 에만 둔다
  openaiApiKey: (process.env.OPENAI_API_KEY ?? '').trim(),
  openaiTranscribeModel: (process.env.OPENAI_TRANSCRIBE_MODEL ?? '').trim() || 'whisper-1',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  isProd: process.env.NODE_ENV === 'production',
});
