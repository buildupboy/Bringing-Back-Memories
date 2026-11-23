// LLM 호출은 전부 이 파일을 거친다. 공급자(지금은 Anthropic Claude)를 바꿀 때 여기만 고친다.
// 키는 backend/.env 의 ANTHROPIC_API_KEY — 프론트에 절대 넣지 않는다.
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

const API_URL = 'https://api.anthropic.com/v1/messages';

// 지정한 JSON 스키마 모양의 도구 호출로만 답하게 해서 구조화된 결과를 받는다.
export async function callStructured({ system, user, images = [], toolName, toolDescription, schema, maxTokens = 2000 }) {
  if (!env.anthropicApiKey) {
    throw new AppError(503, 'AI_NOT_CONFIGURED', 'AI 키가 설정되지 않았습니다. backend/.env 의 ANTHROPIC_API_KEY 를 확인하세요.');
  }

  // 도구를 호출하지 않고 글로만 답하는 경우가 드물게 있어 한 번 더 요청한다. 사진이 있으면 읽는 데 더 걸려서 기다리는 시간도 늘린다.
  const timeoutMs = images.length ? 120_000 : 45_000;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let res;
    try {
      res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': env.anthropicApiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: env.anthropicModel,
          max_tokens: maxTokens,
          system: `${system}

답변은 글로 쓰지 말고 반드시 ${toolName} 도구를 호출해서 결과를 제출하세요.`,
          // images: [{ mime, base64 }] — 있으면 사진을 같이 보여 준다(손글씨·영상 장면)
          messages: [{
            role: 'user',
            content: [
              ...images.map((im) => ({ type: 'image', source: { type: 'base64', media_type: im.mime, data: im.base64 } })),
              { type: 'text', text: attempt ? `${user}

(글로 답하지 말고 ${toolName} 도구로 제출해 주세요. 읽을 수 없으면 빈 배열로 제출하세요.)` : user },
            ],
          }],
          tools: [{ name: toolName, description: toolDescription, input_schema: schema }],
          // 이 모델은 도구 강제 지정(type:'tool')을 지원하지 않아 auto 로 두고, 시스템 지시로 도구 호출을 요구한다.
          tool_choice: { type: 'auto' },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new AppError(502, 'AI_UNREACHABLE', 'AI 서버에 연결하지 못했습니다. (시간 초과이거나 네트워크 문제)');
    }

    if (!res.ok) {
      // 원문은 서버 로그에만 남기고 사용자에게는 요약만 준다.
      const body = await res.text().catch(() => '');
      console.error('[ai] 호출 실패', res.status, body.slice(0, 500));
      if (res.status === 401) throw new AppError(502, 'AI_KEY_INVALID', 'AI 키가 올바르지 않습니다. backend/.env 의 ANTHROPIC_API_KEY 를 확인하세요.');
      if (res.status === 429) throw new AppError(502, 'AI_RATE_LIMIT', 'AI 사용량 한도에 걸렸습니다. 잠시 뒤 다시 시도해 주세요.');
      throw new AppError(502, 'AI_FAILED', 'AI 정리에 실패했습니다. 잠시 뒤 다시 시도해 주세요.');
    }

    const data = await res.json();
    const block = data.content?.find((c) => c.type === 'tool_use' && c.name === toolName);
    if (block?.input) return block.input;
    console.error('[ai] 도구 호출 없음, stop_reason=', data.stop_reason, JSON.stringify(data.content ?? []).slice(0, 300));
  }
  throw new AppError(502, 'AI_BAD_RESPONSE', 'AI 응답을 읽지 못했습니다.');
}
