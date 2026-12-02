// 사진첩 요금 계산 (순수 함수) — 요금표는 product_options(DB)의 photobook 행이다.
//   기본가(base)에는 내지 페이지 · AI 복원 · 목소리 QR 의 "포함 수량"(included_qty)이 들어 있고,
//   초과분 한 개당 요금이 price_delta 다. 용지는 코드별 추가금이다.
//   쪽수 · 용지는 책을 찍을 때마다 드는 돈(perCopy), 복원 · QR 은 한 번만 드는 돈(once)이다.

// 사진첩 화면의 용지 이름 → DB(book_specs.paper) 이름
export const PAPER_CODE = Object.freeze({ matte: 'matte', lustre: 'gloss', gloss: 'gloss', textured: 'cream', cream: 'cream' });
// 사진첩 화면의 크기 이름 → DB(book_specs.size) 이름
export const SIZE_CODE = Object.freeze({ square: 'square_210', portrait: 'portrait', landscape: 'landscape', square_210: 'square_210', a5: 'a5', b5: 'b5' });

const won = (n) => `${n.toLocaleString('ko-KR')}원`;
const count = (value) => Math.max(0, Math.round(Number(value) || 0));

export function priceAlbumExtras(options, spec = {}) {
  const row = (kind, code) => options.find((o) => o.kind === kind && (!code || o.code === code));
  const items = [];

  const addOver = (key, kind, label, qty, unitLabel, once) => {
    const r = row(kind);
    if (!r) return;
    const included = Number(r.included_qty ?? 0);
    const over = Math.max(0, qty - included);
    items.push({
      key, label, once, amount: over * r.price_delta,
      detail: included ? `${qty}${unitLabel} · ${included}${unitLabel} 포함${over ? `, 초과 ${over}${unitLabel} × ${won(r.price_delta)}` : ''}` : `${qty}${unitLabel}${qty ? ` × ${won(r.price_delta)}` : ''}`,
    });
  };

  const pageCount = count(spec.pageCount);
  if (pageCount) addOver('pages', 'page', '페이지 추가', pageCount, '페이지', false);

  const paperRow = row('paper', PAPER_CODE[spec.paper]);
  if (paperRow) items.push({ key: 'paper', label: '내지 용지', once: false, amount: paperRow.price_delta, detail: paperRow.label });

  addOver('restore', 'restore', 'AI 사진 복원', count(spec.restoreCount), '장', true);
  // 쓰지 않았으면 견적에 줄 자체를 넣지 않는다.
  if (count(spec.expertCount)) addOver('expert', 'expert_restore', '전문가 복원', count(spec.expertCount), '장', true);
  if (count(spec.retryCount)) addOver('retry', 'restore_retry', 'AI 복원 다시 하기', count(spec.retryCount), '회', true);
  addOver('voice', 'voice_qr', '목소리 QR', count(spec.voiceCount), '건', true);
  addOver('video', 'video_qr', '동영상 QR', count(spec.videoCount), '건', true);

  return {
    items,
    perCopy: items.filter((i) => !i.once).reduce((sum, i) => sum + i.amount, 0),
    once: items.filter((i) => i.once).reduce((sum, i) => sum + i.amount, 0),
  };
}
