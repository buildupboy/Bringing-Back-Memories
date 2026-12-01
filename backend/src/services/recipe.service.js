// 레시피 AI 정리. 지금은 DB 없이 받은 글만 정리해서 돌려준다 (저장은 프론트가 브라우저에 한다).
import { AppError } from '../utils/AppError.js';
import { callStructured } from './ai/llm.js';

const MAX_LEN = 3000;
const clip = (v) => String(v ?? '').slice(0, MAX_LEN).trim();

const SYSTEM = `당신은 가족 레시피북 편집자입니다. 사용자가 질문에 답하며 쓴 글을 읽고 재료와 조리 순서를 정리합니다.
규칙:
- 글에 없는 재료·양·과정을 지어내지 않는다. 양이 적혀 있지 않으면 amount 는 빈 문자열로 둔다.
- 양은 쓴 그대로 보존한다 (예: "반 포기", "한 근", "300g", "약간").
- 조리 순서는 번호·기호 없이 한 단계에 한 동작, 사용자가 쓴 말투를 최대한 살린다.
- 재료 이름은 간결하게 (수량·설명은 amount 로).
- 인분은 글에 있을 때만 "4인분" 같은 형식으로, 없으면 빈 문자열.`;

const SCHEMA = {
  type: 'object',
  properties: {
    servings: { type: 'string', description: '예) "4인분". 글에 없으면 빈 문자열' },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, amount: { type: 'string' } },
        required: ['name', 'amount'],
      },
    },
    steps: { type: 'array', items: { type: 'string' } },
  },
  required: ['servings', 'ingredients', 'steps'],
};

// 질문 쓰기 답변(몇 명·재료·순서) → 구조화된 재료/순서
export async function analyzeWritten({ servings, ingredients, steps }) {
  const input = { servings: clip(servings), ingredients: clip(ingredients), steps: clip(steps) };
  if (!input.ingredients && !input.steps) {
    throw new AppError(400, 'EMPTY_TEXT', '재료나 조리 순서 중 하나는 적어 주세요.');
  }

  const out = await callStructured({
    system: SYSTEM,
    user: `[몇 명이 먹나요]\n${input.servings || '(적지 않음)'}\n\n[재료]\n${input.ingredients || '(적지 않음)'}\n\n[조리 순서]\n${input.steps || '(적지 않음)'}`,
    toolName: 'save_recipe',
    toolDescription: '정리한 재료와 조리 순서를 저장한다.',
    schema: SCHEMA,
  });

  // 모델 응답도 믿지 말고 모양을 다시 다듬는다.
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  return {
    servings: str(out.servings),
    ingredients: (Array.isArray(out.ingredients) ? out.ingredients : [])
      .map((x) => ({ name: str(x?.name), amount: str(x?.amount) }))
      .filter((x) => x.name)
      .slice(0, 40),
    steps: (Array.isArray(out.steps) ? out.steps : []).map(str).filter(Boolean).slice(0, 30),
  };
}

// ---------------------------------------------------------------------------
// 영상·메모·녹음에서 AI 가 뽑은 재료·순서(extracted)와 사용자가 직접 쓴 글(written)을 하나로 합친다.
const MERGE_SYSTEM = `당신은 가족 레시피북 편집자입니다. 같은 요리에 대해 여러 자료가 있습니다.
- [추출] : 영상·메모·녹음에서 이미 뽑아 둔 재료와 조리 순서 (id, at 이 붙은 항목 포함)
- [직접 쓴 글] : 가족이 질문에 답하며 직접 적은 재료·조리 순서·몇 인분
- [손글씨 메모] : 사진에서 읽은 메모 내용(재료 raw/name/written/estimate, 순서, 비법). ○○ 는 읽지 못한 글자라 그대로 둔다.
- [녹음 받아쓰기] : 가족이 말로 설명한 것을 음성 인식으로 받아 적은 글. 구어체이고 오인식이 있을 수 있다. 재료·양·순서를 가려내고 군말은 버린다.
- 자료가 하나만 있거나 [추출]이 비어 있으면 있는 자료만으로 정리한다.
규칙:
- 같은 재료는 하나로 합친다. 추출 항목의 id 와 at 은 그대로 유지한다. 두 곳의 양이 다르면 직접 쓴 글의 양을 우선한다.
- 추출에는 있고 글에는 없는 항목은 버리지 말고 남긴다. 글에만 있는 항목은 새로 추가한다 (id 는 비운다).
- 글에도 추출에도 없는 재료·과정은 절대 지어내지 않는다. 양이 적혀 있지 않으면 amount 는 빈 문자열.
- 조리 순서는 시간 흐름대로 중복 없이 합친다. 추출 단계의 at 은 그대로 두고 글에만 있는 단계의 at 은 빈 문자열.
- from 에는 그 항목의 근거를 ['영상','메모','녹음','직접 쓴 글'] 중에서 모두 고른다.`;

const MERGE_SCHEMA = {
  type: 'object',
  properties: {
    servings: { type: 'string' },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '추출 항목의 id. 없으면 빈 문자열' },
          name: { type: 'string' },
          amount: { type: 'string' },
          from: { type: 'array', items: { type: 'string', enum: ['영상', '메모', '녹음', '직접 쓴 글'] } },
        },
        required: ['id', 'name', 'amount', 'from'],
      },
    },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          t: { type: 'string' },
          at: { type: 'string' },
          from: { type: 'array', items: { type: 'string', enum: ['영상', '메모', '녹음', '직접 쓴 글'] } },
        },
        required: ['t', 'at', 'from'],
      },
    },
  },
  required: ['servings', 'ingredients', 'steps'],
};

export async function mergeSources({ extracted, written, spoken, memo }) {
  const ex = {
    ingredients: (Array.isArray(extracted?.ingredients) ? extracted.ingredients : []).slice(0, 40).map((x) => ({
      id: clip(x?.id).slice(0, 40),
      name: clip(x?.name).slice(0, 100),
      amount: clip(x?.amount).slice(0, 100),
      src: clip(x?.src).slice(0, 40),
    })),
    steps: (Array.isArray(extracted?.steps) ? extracted.steps : []).slice(0, 30).map((x) => ({
      t: clip(x?.t).slice(0, 300),
      at: clip(x?.at).slice(0, 10),
    })),
  };
  const w = { servings: clip(written?.servings), ingredients: clip(written?.ingredients), steps: clip(written?.steps) };
  const sp = clip(spoken);
  const memoText = memo && typeof memo === 'object' ? JSON.stringify(memo).slice(0, 6000) : '';
  if (!w.ingredients && !w.steps && !sp && !memoText) throw new AppError(400, 'EMPTY_TEXT', '합칠 글이 없습니다.');

  const out = await callStructured({
    system: MERGE_SYSTEM,
    user: `[추출]\n${JSON.stringify(ex)}\n\n[직접 쓴 글]\n몇 인분: ${w.servings || '(적지 않음)'}\n재료: ${w.ingredients || '(적지 않음)'}\n조리 순서: ${w.steps || '(적지 않음)'}\n\n[녹음 받아쓰기]\n${sp || '(없음)'}\n\n[손글씨 메모]\n${memoText || '(없음)'}`,
    toolName: 'save_merged_recipe',
    toolDescription: '합친 재료와 조리 순서를 저장한다.',
    schema: MERGE_SCHEMA,
    maxTokens: 3000,
  });

  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const froms = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string') : []);
  const knownIds = new Set(ex.ingredients.map((x) => x.id).filter(Boolean));
  return {
    servings: str(out.servings),
    ingredients: (Array.isArray(out.ingredients) ? out.ingredients : [])
      .map((x) => ({
        id: knownIds.has(str(x?.id)) ? str(x.id) : '',
        name: str(x?.name),
        amount: str(x?.amount),
        from: froms(x?.from),
      }))
      .filter((x) => x.name)
      .slice(0, 40),
    steps: (Array.isArray(out.steps) ? out.steps : [])
      .map((x) => ({ t: str(x?.t), at: str(x?.at), from: froms(x?.from) }))
      .filter((x) => x.t)
      .slice(0, 30),
  };
}

// ---------------------------------------------------------------------------
// 손글씨 메모 사진 한 장을 읽어 재료·순서·비법으로 정리한다.
const READ_SYSTEM = `당신은 가족이 손으로 쓴 한국어 레시피 메모를 읽는 사람입니다. 사진 한 장을 보고 적힌 내용을 정리합니다.
규칙:
- 적힌 글만 읽는다. 보이지 않는 재료·양·과정을 지어내지 않는다.
- 글씨가 흐리거나 읽기 어려운 글자는 추측해서 채우지 말고 그 자리를 "○○"로 표시한다.
- ingredients: 재료 한 줄마다 raw(적힌 그대로, 예 "간장 한바퀴"), name(재료 이름만, 예 "간장"), written(적힌 양 표현, 예 "한바퀴". 양이 없으면 빈 문자열), estimate(숫자로 바꾼 추정, 예 "약 15ml". 적힌 양이 이미 정확한 숫자면 빈 문자열), check(양이 모호해서 사람이 확인해야 하면 true).
- steps: 조리 순서를 적힌 순서대로 한 단계씩. 번호·기호는 뗀다.
- tip: "꼭 ~해야 한다"처럼 비법·당부로 보이는 한 줄이 있으면 적힌 그대로. 없으면 빈 문자열.
- servings: 몇 인분인지 적혀 있으면 "4인분" 형식, 없으면 빈 문자열.
- title: 음식 이름이 적혀 있으면, 없으면 빈 문자열.
- 레시피가 아닌 사진이거나 글씨를 전혀 읽을 수 없으면 배열은 비워 둔다.`;

const READ_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    servings: { type: 'string' },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          raw: { type: 'string' },
          name: { type: 'string' },
          written: { type: 'string' },
          estimate: { type: 'string' },
          check: { type: 'boolean' },
        },
        required: ['raw', 'name', 'written', 'estimate', 'check'],
      },
    },
    steps: { type: 'array', items: { type: 'string' } },
    tip: { type: 'string' },
  },
  required: ['title', 'servings', 'ingredients', 'steps', 'tip'],
};

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export async function readMemo(buffer, mime) {
  const m = String(mime ?? '').split(';')[0].trim().toLowerCase();
  if (!IMAGE_MIMES.has(m)) throw new AppError(415, 'UNSUPPORTED_IMAGE', 'jpg, png, webp 사진만 읽을 수 있어요.');
  const out = await callStructured({
    system: READ_SYSTEM,
    user: '이 손글씨 레시피 메모를 읽어서 정리해 주세요.',
    images: [{ mime: m, base64: buffer.toString('base64') }],
    toolName: 'save_memo_reading',
    toolDescription: '읽은 손글씨 메모를 정리해 저장한다.',
    schema: READ_SCHEMA,
    maxTokens: 3000,
  });
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  return {
    title: str(out.title),
    servings: str(out.servings),
    ingredients: (Array.isArray(out.ingredients) ? out.ingredients : [])
      .map((x) => ({ raw: str(x?.raw), name: str(x?.name), written: str(x?.written), estimate: str(x?.estimate), check: Boolean(x?.check) }))
      .filter((x) => x.name || x.raw)
      .slice(0, 40),
    steps: (Array.isArray(out.steps) ? out.steps : []).map(str).filter(Boolean).slice(0, 30),
    tip: str(out.tip),
  };
}

// ---------------------------------------------------------------------------
// 영상 한 편을 읽어 재료·순서·한마디로 정리한다. 영상 자체가 아니라 (1) 일정 간격으로 뽑은 장면 사진들과
// (2) 음성 인식으로 받아 쓴 말(없을 수 있음)을 함께 보고 판단한다.
const VIDEO_SYSTEM = `당신은 가족이 찍은 한국 가정식 요리 영상을 보고 레시피를 정리하는 편집자입니다.
받은 것: 영상에서 일정 간격으로 뽑은 장면 사진(각각 시간 표시)과, 영상의 말소리를 받아 쓴 글(없을 수도 있음).
규칙:
- 장면에서 실제로 보이거나 말로 나온 재료·과정만 쓴다. 보이지 않고 말하지도 않은 것은 지어내지 않는다.
- ingredients 는 영상에서 보이거나 말로 나온 재료를 하나도 빠뜨리지 않고 전부 쓴다. 채소 한 가지, 양념 한 숟갈, 기름(고추기름·참기름 등)도 각각 한 항목이다. 잠깐 지나가는 재료도 놓치지 않는다.
- 비슷한 재료를 하나로 뭉치지 않는다. 홍고추와 청양고추는 "고추" 하나가 아니라 두 항목이고, 대파와 쪽파, 간장과 진간장도 말하거나 보인 대로 따로 쓴다.
- 재료 이름은 말로 나온 그대로 구체적으로 쓴다. "고추", "채소", "양념"처럼 뭉뚱그리지 않는다. 종류를 말로도 화면으로도 알 수 없을 때만 일반 이름을 쓰고 check=true.
- 말로 나온 양("한 바퀴", "솔솔", "자작하게")은 written 에 그대로 적고, estimate 에 숫자로 바꾼 추정(예 "약 15ml")을 적는다. 숫자로 바꿀 수 없으면 estimate 는 짧은 설명(예 "재료가 잠길 정도"). 모호하면 check=true.
- 양이 정확히 말로 나오면(예 "300g") written 에 쓰고 estimate 는 빈 문자열, check=false.
- quote 는 그 재료 양을 말한 문장을 받아 쓴 글에서 그대로 옮긴다(없으면 빈 문자열). at 은 그 순간의 시간 "mm:ss".
- steps 는 조리 순서대로 한 단계씩, 각 단계가 시작되는 시간 at "mm:ss". 영상 안에서의 시간만 쓴다. 단계를 합쳐 줄이지 말고, 새 재료를 넣거나 동작이 바뀔 때마다 나눈다.
- 각 단계의 t 에는 그 단계에서 넣거나 다루는 재료·양념·기름을 하나도 빼지 않고 위에서 쓴 구체적인 이름 그대로 적는다. 예: "팬에 고추기름을 두르고 샐러리, 홍고추, 청양고추를 볶는다". uses 에는 그 단계에서 쓰는 재료 이름 전부를 ingredients 의 name 과 똑같이 적는다.
- 제출하기 전에 점검한다: steps 의 uses 에 나온 재료가 모두 ingredients 에 있는지, ingredients 의 재료가 모두 어느 단계에선가 쓰였는지.
- tip 은 "꼭 ~해야 한다"처럼 가족이 한 말 중 책에 실을 만한 한마디(받아 쓴 글에서 그대로). 없으면 빈 문자열, tipAt 도 빈 문자열.
- segments 는 영상을 시간 순서로 빈틈없이 나눈 장면 구간이다. scene 은 intro(재료) · cook(조리 과정) · done(완성된 음식) · msg(가족에게 남기는 한마디) 중 하나. 손질, 튀기기, 볶기처럼 화면 속 동작이 달라지면 같은 cook 유형이라도 별도 구간으로 나눈다. 각 구간의 중간 시점이 해당 장면을 잘 보여주도록 나누고, 전환 시점이 분명할 때만 나눈다. fromSec/toSec 는 영상 시작부터의 초 단위 정수이고, 첫 구간은 0에서, 마지막 구간은 영상 끝에서 끝난다. note 는 20자 안팎의 구체적인 장면 설명.
- highlights 는 책에서 QR로 다시 보고 싶은 서로 다른 부분 최대 3개다. 중요한 손동작, 완성 장면 또는 실제 한마디 중에서 고르고, 각 구간에 한국어 제목과 초 단위 시작·끝을 쓴다.
- story 는 영상에서 실제로 말한 추억이나 요리의 맥락이 있으면 그것을 바탕으로, 없으면 영상 속 조리 장면을 바탕으로 책에 붙일 짧은 두 문장을 쓴다. 가상의 가족, 이름, 대사, 사연은 쓰지 않는다. 한국어 제목과 본문, 내용과 가까운 시간 atSec를 쓴다. 요리 내용이 없으면 제목과 본문은 빈 문자열을 쓴다.
- 말소리가 없고 장면도 요리가 아니면 배열을 비워 둔다.`;

const VIDEO_SCHEMA = {
  type: 'object',
  properties: {
    servings: { type: 'string' },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          written: { type: 'string' },
          estimate: { type: 'string' },
          check: { type: 'boolean' },
          quote: { type: 'string' },
          at: { type: 'string' },
        },
        required: ['name', 'written', 'estimate', 'check', 'quote', 'at'],
      },
    },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: { t: { type: 'string' }, at: { type: 'string' }, uses: { type: 'array', items: { type: 'string' } } },
        required: ['t', 'at', 'uses'],
      },
    },
    tip: { type: 'string' },
    tipAt: { type: 'string' },
    highlights: {
      type: 'array',
      items: { type: 'object', properties: { title: { type: 'string' }, fromSec: { type: 'integer' }, toSec: { type: 'integer' } }, required: ['title', 'fromSec', 'toSec'] },
    },
    story: { type: 'object', properties: { title: { type: 'string' }, body: { type: 'string' }, atSec: { type: 'integer' } }, required: ['title', 'body', 'atSec'] },
    segments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          scene: { type: 'string', enum: ['intro', 'cook', 'done', 'msg'] },
          fromSec: { type: 'integer' },
          toSec: { type: 'integer' },
          note: { type: 'string' },
        },
        required: ['scene', 'fromSec', 'toSec', 'note'],
      },
    },
  },
  required: ['servings', 'ingredients', 'steps', 'tip', 'tipAt', 'segments', 'highlights', 'story'],
};

const mmss = (sec) => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export async function analyzeVideo({ name, durationSec, frames, transcript }) {
  const fr = (Array.isArray(frames) ? frames : [])
    .filter((f) => typeof f?.jpeg === 'string' && f.jpeg.length > 100)
    .slice(0, 30);
  if (fr.length === 0) throw new AppError(400, 'NO_FRAMES', '분석할 장면 사진이 없습니다.');
  const tr = (Array.isArray(transcript) ? transcript : [])
    .map((s) => `[${mmss(s?.start)}] ${clip(s?.text).slice(0, 400)}`)
    .filter((l) => l.length > 8)
    .slice(0, 400)
    .join('\n');

  const out = await callStructured({
    system: VIDEO_SYSTEM,
    user: `영상 이름: ${clip(name).slice(0, 80) || '(없음)'} · 길이 ${mmss(durationSec)}

장면 사진 ${fr.length}장의 시간(앞에서부터 순서대로): ${fr.map((f) => mmss(f.t)).join(', ')}

[받아 쓴 말]
${tr || '(말소리를 받아 쓴 글이 없습니다. 장면만 보고 정리하되, 양은 추정이 어려우면 check=true 로 두세요.)'}`,
    images: fr.map((f) => ({ mime: 'image/jpeg', base64: f.jpeg })),
    toolName: 'save_video_reading',
    toolDescription: '영상에서 읽은 재료와 조리 순서를 저장한다.',
    schema: VIDEO_SCHEMA,
    maxTokens: 6000,
  });
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const duration = Math.max(1, Math.round(Number(durationSec) || 0));
  const time = (value) => Math.min(duration, Math.max(0, Math.round(Number(value) || 0)));
  const highlights = (Array.isArray(out.highlights) ? out.highlights : [])
    .map((item) => ({ title: str(item?.title).slice(0, 50), fromSec: time(item?.fromSec), toSec: time(item?.toSec) }))
    .filter((item) => item.title && item.toSec > item.fromSec)
    .slice(0, 3);
  const story = { title: str(out.story?.title).slice(0, 40), body: str(out.story?.body).slice(0, 700), atSec: time(out.story?.atSec) };
  const ingredients = (Array.isArray(out.ingredients) ? out.ingredients : [])
    .map((x) => ({ name: str(x?.name), written: str(x?.written), estimate: str(x?.estimate), check: Boolean(x?.check), quote: str(x?.quote), at: str(x?.at) }))
    .filter((x) => x.name);
  const steps = (Array.isArray(out.steps) ? out.steps : [])
    .map((x) => ({ t: str(x?.t), at: str(x?.at), uses: (Array.isArray(x?.uses) ? x.uses : []).map(str).filter(Boolean) }))
    .filter((x) => x.t)
    .slice(0, 30);
  // 단계에서 쓴다고 한 재료가 재료 목록이나 단계 문장에서 빠졌으면 여기서 채운다. (AI 가 재료를 줄여 쓰는 일을 막는 안전장치)
  const squash = (v) => v.replace(/\s+/g, '');
  for (const step of steps) {
    const missing = [];
    for (const use of step.uses) {
      if (!squash(step.t).includes(squash(use))) missing.push(use);
      if (!ingredients.some((x) => squash(x.name) === squash(use))) {
        ingredients.push({ name: use, written: '', estimate: '', check: true, quote: '', at: step.at });
      }
    }
    if (missing.length) step.t = `${step.t} (${missing.join(', ')})`;
  }
  return {
    servings: str(out.servings),
    ingredients: ingredients.slice(0, 40),
    steps: steps.map(({ t, at }) => ({ t, at })),
    tip: str(out.tip),
    tipAt: str(out.tipAt),
    segments: normalizeSegments(out.segments, durationSec),
    highlights,
    story: story.body ? story : null,
  };
}

// 모델이 준 장면 구간을 영상 길이 안에서 빈틈·겹침 없이 이어지도록 다듬는다.
const SCENE_SET = new Set(['intro', 'cook', 'done', 'msg']);
function normalizeSegments(raw, durationSec) {
  const dur = Math.max(1, Math.round(Number(durationSec) || 0));
  const list = (Array.isArray(raw) ? raw : [])
    .map((x) => ({ scene: SCENE_SET.has(x?.scene) ? x.scene : 'cook', from: Math.round(Number(x?.fromSec)), to: Math.round(Number(x?.toSec)), note: clip(x?.note).slice(0, 40) }))
    .filter((x) => Number.isFinite(x.from) && Number.isFinite(x.to) && x.to > x.from)
    .sort((a, b) => a.from - b.from)
    .slice(0, 12);
  if (list.length === 0) return [];
  // 앞 구간의 끝에 다음 구간의 시작을 맞춰 빈틈을 없애고, 처음은 0, 끝은 영상 끝으로
  const out = [];
  list.forEach((x, i) => {
    const from = i === 0 ? 0 : out[out.length - 1].toSec;
    const to = i === list.length - 1 ? dur : Math.min(Math.max(x.to, from + 1), dur);
    if (to > from) out.push({ scene: x.scene, fromSec: from, toSec: to, note: x.note });
  });
  return out;
}

// ---------------------------------------------------------------------------
// 가족이 말로 들려준 이야기(받아 쓴 글)를 책에 실을 글로 다듬는다.
const STORY_SYSTEM = `당신은 가족 레시피북의 편집자입니다. 가족이 이 음식에 얽힌 기억을 말로 들려준 것을 받아 쓴 글이 주어집니다. 이것을 책에 실을 짧은 이야기로 다듬어 주세요.
규칙:
- 말한 사람이 실제로 한 이야기만 쓴다. 없는 사건·사람·장소·대사를 지어내지 않는다.
- 말한 사람의 시점(나/우리)과 말투의 결을 살린다. "음", "그러니까" 같은 군말과 되풀이는 걷어낸다.
- 받아쓰기 오류로 보이는 부분은 문맥으로 바로잡되, 확실하지 않으면 그대로 둔다.
- 3~6문장, 문단은 1~2개. 요청된 분위기(tone)에 맞게 문장을 다듬는다.
- 제목은 15자 안팎의 짧은 한 줄. 이야기에서 나온 표현을 쓴다.
- 받아 쓴 글이 이야기라고 볼 만한 내용이 없으면 body 는 빈 문자열로 둔다.`;

const STORY_SCHEMA = {
  type: 'object',
  properties: { title: { type: 'string' }, body: { type: 'string' } },
  required: ['title', 'body'],
};

export async function draftStory({ recipeTitle, spoken, tone }) {
  const text = clip(spoken);
  if (!text) throw new AppError(400, 'EMPTY_TEXT', '다듬을 이야기가 없습니다.');
  const out = await callStructured({
    system: STORY_SYSTEM,
    user: `음식: ${clip(recipeTitle).slice(0, 60) || '(이름 없음)'}\n분위기(tone): ${clip(tone).slice(0, 20) || '따뜻하게'}\n\n[받아 쓴 글]\n${text}`,
    toolName: 'save_story',
    toolDescription: '다듬은 이야기 제목과 본문을 저장한다.',
    schema: STORY_SCHEMA,
    maxTokens: 1500,
  });
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  return { title: str(out.title), body: str(out.body) };
}
