// 공통 보관함 API가 준비되면 이 함수를 기존 client.js 기반 요청으로 교체한다.
// 반환 계약: { albums: [{ id, title, description? }] }. 접근 가능한 앨범만 반환해야 한다.
// 실제 API가 없으므로 예시 데이터를 반환하거나 공개 링크를 임의로 생성하지 않는다.
export const shelfKeys = { selectableAlbums: () => ['shelf', 'selectable-albums'] };
export async function fetchSelectableAlbums() {
  const error = new Error('보관함 앨범은 아직 연결되지 않았어요. 음성이나 동영상으로 계속할 수 있어요.');
  error.code = 'SHELF_NOT_CONNECTED';
  throw error;
}
