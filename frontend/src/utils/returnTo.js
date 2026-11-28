// 어디서 들어왔는지(state.from)에 따라 뒤로 가기 목적지를 정한다.
//   예) 주문 추적(/records/:id)의 「영수증」 · 「문의하기」 → 뒤로 가면 그 주문 추적으로.
//   앱 안 내 기록 경로만 받는다 (외부 주소 · 임의 경로로 보내지 않게).
export function returnTo(location, fallback) {
  const from = location?.state?.from;
  return typeof from === 'string' && /^\/records\/[\w-]+$/.test(from) ? from : fallback;
}
