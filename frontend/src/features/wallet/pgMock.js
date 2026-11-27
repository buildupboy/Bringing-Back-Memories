// PG 카드 등록창 흉내.
// TODO(결제 파트): 실제 PG SDK(토스페이먼츠 · 포트원 등)로 교체한다.
//   1. SDK 의 카드 등록창을 띄운다 — 카드 번호 · CVC 는 PG 창에서만 입력받는다 (우리 화면에 입력칸을 만들지 않는다)
//   2. 성공하면 받은 authKey 를 서버에 보내고, 서버가 PG 시크릿 키로 빌링키를 발급받는다
//   지금은 서버의 목업 PG(lib/pg.js)가 알아보는 형식의 빌링키를 바로 만든다.
export async function requestBillingKeyMock(provider) {
  await new Promise((r) => setTimeout(r, 600)); // 결제창이 열렸다 닫히는 시간
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { provider, billingKey: `mock_bk_${hex}` };
}
