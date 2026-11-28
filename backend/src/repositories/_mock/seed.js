// 시연용 시드 데이터. 노션 「4. 내 기록, My」 화면 시안의 숫자를 그대로 맞췄다.
//   진행 중: 엄마 아빠의 35년(4/7단계, 원본 수거형) · 할머니 김치 레시피북(계량 확인) · 우리 가족 첫 여행(시안 도착)
//            · 외할머니의 봄날(가족 공동 수집 118장 → 중복 23장 → 95장 → 38장 선택)
//   책장:   엄마 아빠의 젊은 날 · 할머니 손맛 노트(디지털만) · 그해 여름의 편지
// 실제 개인정보는 넣지 않는다. 이름은 전부 호칭이다.
import { randomBytes } from 'node:crypto';
import { STEP_TEMPLATES, stepTemplateFor } from '../../constants/records.js';
import { DEMO_USER } from '../../lib/demo.js';
import { seedWallet } from './seedWallet.js';

const DAY = 24 * 60 * 60 * 1000;
const at = (days, hours = 0) => new Date(Date.now() + days * DAY + hours * 3600_000).toISOString();

// 단계 이력 행을 만든다. currentIndex 이전은 완료, currentIndex 는 진행 중, 이후는 대기.
//   doneDates: 완료된 단계의 완료일 (일 단위 오프셋)
function insertSteps(db, projectId, template, currentIndex, doneDates, overrides = {}) {
  let expected = Date.now();
  template.forEach((step, i) => {
    const state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'pending';
    if (state !== 'done') expected += step.days * DAY;
    db.insert('project_status_histories', {
      project_id: projectId,
      seq: i + 1,
      key: step.key,
      label: step.label,
      state,
      needs_customer: step.needsCustomer,
      action: step.action,
      occurred_at: state === 'done' ? at(doneDates[i] ?? -1) : null,
      expected_at: state === 'done' ? null : new Date(expected).toISOString(),
      detail: null,
      progress_text: null,
      due_at: null,
      ...(overrides[step.key] ?? {}),
    });
  });
  return new Date(expected).toISOString();
}

const hex16 = () => randomBytes(8).toString('hex');
// 해시 비트 1~2개를 뒤집어 '거의 같은 사진'을 만든다
function nearHash(hash) {
  const n = BigInt(`0x${hash}`) ^ (1n << BigInt(Math.floor(Math.random() * 64)));
  return n.toString(16).padStart(16, '0');
}

export function seedUser(db, userId, profile = {}) {
  const nickname = profile.nickname || profile.email?.split('@')[0] || '동균';

  db.insert('users', { id: userId, nickname, email: profile.email ?? null });

  // ── 우리 가족 (Y-02) ───────────────────────────────────────
  const family = {};
  for (const [name, relation] of [
    ['엄마', '어머니'],
    ['아빠', '아버지'],
    ['외할머니', '외조모'],
    ['누나', '누나'],
  ]) {
    family[name] = db.insert('family_members', { owner_id: userId, name, relation, photo_tone: Object.keys(family).length });
  }

  // ── 기념일 (Y-03) ─────────────────────────────────────────
  db.insert('anniversaries', {
    owner_id: userId,
    name: '엄마 생신',
    month: 12,
    day: 12,
    year: null,
    repeat_yearly: true,
    family_member_id: family['엄마'].id,
    notify_days_before: [14, 7],
  });
  db.insert('anniversaries', {
    owner_id: userId,
    name: '부모님 결혼기념일',
    month: 2,
    day: 22,
    year: null,
    repeat_yearly: true,
    family_member_id: family['아빠'].id,
    notify_days_before: [30],
  });

  // ── 설정 (Y-04, Y-05) ─────────────────────────────────────
  db.insert('notification_settings', {
    user_id: userId,
    order_progress: true,
    proof_arrived: true,
    anniversary: true,
  });
  db.insert('storage_settings', {
    user_id: userId,
    keep_originals: false,
    retention_base_at: at(-3), // 마지막 업로드 시점부터 90일
    review_consent: false,
    deletion_requested_at: null,
  });

  // ── 지갑 (Y-09 ~ Y-11) ─────────────────────────────────────
  seedWallet(db, userId);

  // ── P1. 엄마 아빠의 35년 — 원본 수거형, 4/7단계 ─────────────
  const p1 = db.insert('projects', {
    owner_id: userId,
    product_type: 'photo-album',
    title: '엄마 아빠의 35년',
    intake_method: 'pickup',
    status: 'producing',
    order_no: '26-1108',
    thumb_tone: 0,
    selected_photo_count: 38,
    page_count: 48,
    created_at: at(-15),
  });
  const p1Eta = insertSteps(db, p1.id, stepTemplateFor('photo-album', 'pickup'), 4, [-15, -11, -9, -5], {
    original_arrived: { detail: '38장 확인' },
    expert_review: { progress_text: '5장 중 2장 완료' },
  });
  db.update('projects', p1.id, { expected_arrival_at: p1Eta });
  db.insert('intake_records', {
    project_id: p1.id,
    kit_barcode: 'RE-KIT-26-1108',
    sent_count: 38,
    received_count: 38,
    arrived_at: at(-11, -5),
    arrival_photo_tone: 1,
    storage_location: '복원실 B-12 보관함',
    handler: '복원팀 이OO',
    condition_logs: [
      { step: '원본 도착', note: '38장 확인 · 모서리 접힘 2장 표시', at: at(-11, -5) },
      { step: '600dpi 스캔', note: '스캔 후 원본 상태 변화 없음', at: at(-9) },
      { step: 'AI 복원', note: '원본은 보관함에 그대로 — 디지털 사본으로 작업', at: at(-5) },
    ],
    return_carrier: 'CJ대한통운',
    return_tracking_no: null, // 인쇄 후 발송 시 발급
    return_expected_at: p1Eta,
  });

  // ── P2. 할머니 김치 레시피북 — 계량 확인 대기 ───────────────
  const p2 = db.insert('projects', {
    owner_id: userId,
    product_type: 'recipe-book',
    title: '할머니 김치 레시피북',
    intake_method: 'mobile',
    status: 'producing',
    order_no: '26-1115',
    thumb_tone: 2,
    page_count: 24,
    created_at: at(-8),
  });
  const p2Eta = insertSteps(db, p2.id, STEP_TEMPLATES['recipe-book:assisted'], 1, [-8], {
    measure_check: { detail: '설탕 양을 알려주세요 (레시피 질문 1개)', due_at: at(5) },
  });
  db.update('projects', p2.id, { expected_arrival_at: p2Eta });

  // ── P3. 우리 가족 첫 여행 — 시안 도착, 확인 대기 ────────────
  const p3 = db.insert('projects', {
    owner_id: userId,
    product_type: 'photo-album',
    title: '우리 가족 첫 여행',
    intake_method: 'mobile',
    status: 'awaiting_approval',
    order_no: '26-1102',
    thumb_tone: 3,
    selected_photo_count: 30,
    page_count: 24,
    created_at: at(-14),
  });
  const proofArrived = at(-3, -2);
  const p3Eta = insertSteps(db, p3.id, stepTemplateFor('photo-album', 'mobile'), 3, [-14, -10, -4], {
    proof: { detail: '24쪽 시안이 도착했어요', due_at: at(4, -2) },
  });
  db.update('projects', p3.id, { expected_arrival_at: p3Eta });
  db.insert('proofs', {
    project_id: p3.id,
    version: 1,
    page_count: 24,
    pages: Array.from({ length: 24 }, (_, i) => ({ no: i + 1, tone: (i * 7) % 6, layout: i % 3 })),
    arrived_at: proofArrived,
    status: 'awaiting',
    confirmed_at: null,
    confirmed_by: null,
    reminders: [],
  });

  // ── P4. 외할머니의 봄날 — 가족 공동 수집 중 ─────────────────
  const p4 = db.insert('projects', {
    owner_id: userId,
    product_type: 'photo-album',
    title: '외할머니의 봄날',
    intake_method: 'mobile',
    status: 'collecting',
    order_no: null,
    thumb_tone: 4,
    created_at: at(-6),
  });
  insertSteps(db, p4.id, stepTemplateFor('photo-album', 'mobile'), 0, [], {
    received: { label: '자료 모으기', detail: '가족 4명이 사진을 올리고 있어요' },
  });
  seedGather(db, userId, p4.id, nickname);

  // ── 책장 (N-06) ───────────────────────────────────────────
  const s1 = db.insert('projects', {
    owner_id: userId,
    product_type: 'photo-album',
    title: '엄마 아빠의 젊은 날',
    intake_method: 'pickup',
    status: 'completed',
    order_no: '25-0921',
    thumb_tone: 0,
    cover_tone: 0,
    page_count: 32,
    has_physical: true,
    completed_at: '2025-10-18T09:00:00.000Z',
    created_at: '2025-09-21T09:00:00.000Z',
  });
  const s2 = db.insert('projects', {
    owner_id: userId,
    product_type: 'recipe-book',
    title: '할머니 손맛 노트',
    intake_method: 'mobile',
    status: 'completed',
    order_no: '25-1110',
    thumb_tone: 1,
    cover_tone: 1,
    page_count: 24,
    has_physical: false, // 디지털만 구매 → 「실물로 바꾸기 (차액만)」 노출
    digital_price_paid: 15000,
    completed_at: '2025-12-02T09:00:00.000Z',
    created_at: '2025-11-10T09:00:00.000Z',
  });
  db.insert('projects', {
    owner_id: userId,
    product_type: 'letter-book',
    title: '그해 여름의 편지',
    intake_method: 'mobile',
    status: 'completed',
    order_no: '24-0702',
    thumb_tone: 2,
    cover_tone: 2,
    page_count: 18,
    has_physical: true,
    completed_at: '2024-08-15T09:00:00.000Z',
    created_at: '2024-07-02T09:00:00.000Z',
  });

  // 복원 사진 58장 (N-08)
  const restoredByYear = [
    [s1.id, '1978년경', 8],
    [s1.id, '1983년경', 10],
    [s1.id, '1988년경', 12],
    [s1.id, '1992년경', 9],
    [s1.id, '1996년경', 7],
    [s2.id, '2000년대', 12],
  ];
  let tone = 0;
  for (const [projectId, yearLabel, count] of restoredByYear) {
    for (let i = 0; i < count; i += 1) {
      db.insert('photos', {
        project_id: projectId,
        uploader_id: userId,
        uploader_name: nickname,
        original_path: null,
        restored_path: 'mock',
        status: 'restored',
        year_label: yearLabel,
        caption: null,
        width: 3600,
        height: 2400,
        tone: (tone += 1) % 6,
        hidden_as_duplicate: false,
        selected: true,
      });
    }
  }

  // 목소리 7개 · 총 12분 — 할머니 손맛 노트의 QR 콘텐츠
  const voiceTranscripts = [
    '고춧가루는 눈대중으로 한 주먹, 거기에 마늘을 넉넉히…',
    '배추는 소금물에 하룻밤, 중간에 한 번 뒤집어 줘야 돼.',
    null,
    '장독대는 해 잘 드는 데 둬야 맛이 들어.',
    null,
    '부침개는 반죽을 묽게 해야 바삭해.',
    '우리 강아지, 밥 잘 먹고 아프지 말고…',
  ];
  [95, 120, 88, 132, 101, 96, 88].forEach((sec, i) => {
    db.insert('project_media', {
      project_id: s2.id,
      kind: 'voice',
      title: ['김치 양념 비율', '배추 절이는 법', '젓갈 고르는 법', '할머니의 장독대', '동치미 이야기', '명절 전 부침개', '손주에게 하는 말'][i],
      speaker: i === 5 ? '엄마' : '할머니',
      transcript: voiceTranscripts[i],
      duration_sec: sec,
      page_no: 3 + i * 3,
    });
  });
  db.insert('project_media', {
    project_id: s1.id,
    kind: 'video',
    title: '결혼식 날 8mm 필름',
    duration_sec: 74,
    page_no: 13,
  });

  // 가족 공동 보관함 — 형제 3명과 공유 중 (보기 + 사진 추가)
  const vaultPhotos = { 누나: 6, 형: 5, 동생: 3 }; // 책을 만든 뒤 형제들이 더 올린 사진 → 개정판 재료
  let vaultDay = 0;
  for (const name of ['누나', '형', '동생']) {
    const member = db.insert('project_members', {
      project_id: s1.id,
      user_id: null,
      display_name: name,
      role: 'viewer_uploader',
      guest_key: null,
    });
    for (let i = 0; i < vaultPhotos[name]; i += 1) {
      vaultDay += 9;
      db.insert('photos', {
        project_id: s1.id,
        uploader_id: null,
        member_id: member.id,
        uploader_name: name,
        original_path: null,
        restored_path: null,
        status: 'uploaded',
        width: 2400,
        height: 1800,
        tone: (vaultDay + i) % 6,
        hidden_as_duplicate: false,
        selected: false,
        created_at: new Date(Date.parse('2025-10-25T09:00:00.000Z') + vaultDay * DAY).toISOString(),
      });
    }
  }
}

// 가족 공동 수집 118장 → 중복 23장 → 95장 → 앨범용 38장 (노션 G-01 숫자)
function seedGather(db, ownerId, projectId, ownerName) {
  const owner = db.insert('project_members', {
    project_id: projectId,
    user_id: ownerId,
    display_name: ownerName,
    role: 'owner',
    guest_key: null,
  });
  const guests = ['누나', '이모', '아빠'].map((name) =>
    db.insert('project_members', {
      project_id: projectId,
      user_id: null,
      display_name: name,
      role: 'contributor',
      guest_key: `seed-${name}`,
      joined_at: at(-5),
    }),
  );

  db.insert('invite_links', {
    project_id: projectId,
    token: ownerId === DEMO_USER.id ? 'demo-family' : randomBytes(9).toString('base64url'),
    created_by: ownerId,
    expires_at: at(8),
    revoked_at: null,
  });

  // [그룹키, 이름, 연도, 올라온 장수, 중복]
  const groups = [
    ['wedding', '부모님 결혼식', '1986년경', 20, 5],
    ['jeju', '제주 여행', '1988년경', 15, 3],
    ['move', '첫 집 이사', '1990년경', 18, 4],
    ['school', '입학식', '1992년경', 14, 2],
    ['holiday', '명절 모임', '1993년경', 25, 5],
    ['grad', '누나 졸업식', '1995년경', 10, 2],
    ['unknown', '날짜 모름', null, 16, 2],
  ];

  // 올린 사람 배분: 나 42 · 누나 31 · 이모 24 · 아빠 21 = 118
  const uploaders = [
    ...Array(42).fill(owner),
    ...Array(31).fill(guests[0]),
    ...Array(24).fill(guests[1]),
    ...Array(21).fill(guests[2]),
  ];
  // 섞되 매번 같은 결과가 나오도록 고정 순서로 섞는다
  const order = uploaders.map((m, i) => [((i * 37) % 118) + i / 1000, m]).sort((a, b) => a[0] - b[0]);
  let u = 0;
  let selectedLeft = 38;

  for (const [key, label, yearLabel, count, dupCount] of groups) {
    const usable = [];
    for (let i = 0; i < count - dupCount; i += 1) {
      const member = order[u++][1];
      const photo = db.insert('photos', {
        project_id: projectId,
        uploader_id: member.user_id,
        member_id: member.id,
        uploader_name: member.display_name,
        original_path: null,
        restored_path: null,
        status: 'uploaded',
        group_key: key,
        group_label: label,
        year_label: yearLabel,
        width: i % 5 === 0 ? 1024 : 3000,
        height: i % 5 === 0 ? 768 : 2000,
        hash: hex16(),
        tone: (u * 5) % 6,
        hidden_as_duplicate: false,
        selected: false,
        created_at: at(-5 + (u % 5)),
      });
      usable.push(photo);
    }
    // 중복: 같은 그룹의 앞 사진과 거의 같은 해시. 대표는 해상도가 높은 쪽(여기선 기존 사진).
    for (let d = 0; d < dupCount; d += 1) {
      const member = order[u++][1];
      const rep = usable[Math.floor(d / 2) % usable.length]; // 대표 1장에 중복 1~2장
      const dup = db.insert('photos', {
        project_id: projectId,
        uploader_id: member.user_id,
        member_id: member.id,
        uploader_name: member.display_name,
        original_path: null,
        restored_path: null,
        status: 'uploaded',
        group_key: key,
        group_label: label,
        year_label: yearLabel,
        // 대표는 해상도가 높은 쪽 → 중복본은 대표보다 작게
        width: Math.round(rep.width * 0.6),
        height: Math.round(rep.height * 0.6),
        hash: nearHash(rep.hash),
        tone: rep.tone,
        hidden_as_duplicate: true,
        selected: false,
        created_at: at(-4),
      });
      const existing = db.findOne(
        'photo_duplicates',
        (g) => g.project_id === projectId && g.representative_photo_id === rep.id,
      );
      if (existing) {
        existing.merged_photo_ids.push(dup.id); // findOne 은 복사본 → 아래에서 다시 저장
        db.update('photo_duplicates', existing.id, { merged_photo_ids: existing.merged_photo_ids });
      } else {
        db.insert('photo_duplicates', {
          project_id: projectId,
          representative_photo_id: rep.id,
          merged_photo_ids: [dup.id],
          split_at: null,
        });
      }
    }
    // 앨범용 선택 38장
    for (const photo of usable) {
      if (selectedLeft <= 0) break;
      if (photo.width >= 3000) {
        db.update('photos', photo.id, { selected: true });
        selectedLeft -= 1;
      }
    }
  }
}
