// 고객센터 · 1:1 문의 (노션 Y-07)
export const INQUIRY_TYPES = Object.freeze({
  order: '주문 · 배송',
  proof: '시안 · 수정',
  original: '원본 · 복원',
  payment: '결제 · 환불',
  account: '계정 · 회원',
  etc: '기타',
});

export const INQUIRY_STATUS = Object.freeze({ WAITING: 'waiting', ANSWERED: 'answered' });
export const INQUIRY_STATUS_LABEL = Object.freeze({ waiting: '답변 대기', answered: '답변 완료' });

export const INQUIRY_RULES = Object.freeze({
  TITLE_MAX: 40,
  CONTENT_MIN: 10,
  CONTENT_MAX: 1000,
  ANSWER_HOURS: 24, // ★ 「영업일 기준 24시간 안에 답변」 안내 문구
  RATE_LIMIT: { WINDOW_MS: 60 * 60 * 1000, MAX: 10 }, // 한 사람이 1시간에 10건까지
});
