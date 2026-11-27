// 브라우저(MediaRecorder)로 찍은 webm 은 파일 안에 "총 길이"가 없어서, 나중에 재생하면 길이가 무한대로 읽힌다.
// (진행 막대·구간 수정·장면 뽑기가 길이를 알아야 해서 문제가 된다.) 그래서 녹화가 끝나면 길이를 파일 머리에 써 넣는다.
// webm 은 EBML 구조다: Segment 안의 Info 에 Duration(0x4489) 항목을 하나 더 넣고, Info 의 크기만 고쳐 쓴다.
// 파일 전체를 복사하지 않고 앞부분만 읽어 머리 + 새 항목 + 나머지를 이어 붙인다.

const ID_SEGMENT = 0x18538067;
const ID_INFO = 0x1549a966;
const ID_DURATION = 0x4489;
const ID_TIMESCALE = 0x2ad7b1;
const ID_CLUSTER = 0x1f43b675;

// 항목 번호(ID): 첫 바이트의 앞 0 개수로 길이(1~4)를 알 수 있고, 번호에는 길이 표시 비트도 그대로 포함된다
function readId(b, p) {
  let len = 1;
  while (len <= 4 && !(b[p] & (0x80 >> (len - 1)))) len += 1;
  let v = 0;
  for (let i = 0; i < len; i += 1) v = v * 256 + b[p + i];
  return { id: v, len };
}
// 크기: 길이 표시 비트를 뗀 값. 모두 1 이면 "크기 모름(스트리밍)"
function readSize(b, p) {
  let len = 1;
  let mask = 0x80;
  while (len <= 8 && !(b[p] & mask)) { len += 1; mask >>= 1; }
  let v = b[p] & (mask - 1);
  let allOnes = v === mask - 1;
  for (let i = 1; i < len; i += 1) { v = v * 256 + b[p + i]; if (b[p + i] !== 0xff) allOnes = false; }
  return { len, v, unknown: allOnes };
}

export async function fixWebmDuration(blob, durationMs) {
  try {
    if (!/webm|matroska/i.test(blob.type) || !(durationMs > 0)) return blob;
    const b = new Uint8Array(await blob.slice(0, 8192).arrayBuffer());
    let p = 0;
    // EBML 머리를 건너뛴다
    let el = readId(b, p);
    let sz = readSize(b, p + el.len);
    p += el.len + sz.len + sz.v;
    // Segment
    el = readId(b, p);
    if (el.id !== ID_SEGMENT) return blob;
    sz = readSize(b, p + el.len);
    p += el.len + sz.len;
    // Segment 안에서 Info 를 찾는다 (Cluster 가 먼저 나오면 포기)
    for (let guard = 0; guard < 50 && p < b.length - 16; guard += 1) {
      el = readId(b, p);
      sz = readSize(b, p + el.len);
      const dataStart = p + el.len + sz.len;
      if (el.id === ID_CLUSTER || sz.unknown) return blob;
      if (el.id === ID_INFO) {
        if (dataStart + sz.v > b.length) return blob;
        // Info 안: 이미 Duration 이 있으면 그대로 두고, TimeScale(기본 1,000,000ns)을 읽는다
        let scale = 1_000_000;
        for (let q = dataStart; q < dataStart + sz.v;) {
          const e = readId(b, q);
          const s = readSize(b, q + e.len);
          if (e.id === ID_DURATION) return blob;
          if (e.id === ID_TIMESCALE) { let t = 0; for (let i = 0; i < s.v; i += 1) t = t * 256 + b[q + e.len + s.len + i]; scale = t || scale; }
          q += e.len + s.len + s.v;
        }
        // Duration 항목: ID(2) + 크기(1, 값 8) + float64(8)
        const dur = new Uint8Array(11);
        dur.set([0x44, 0x89, 0x88]);
        new DataView(dur.buffer).setFloat64(3, (durationMs * 1_000_000) / scale);
        // 새 Info 크기는 8바이트 형식(0x01 + 7바이트)으로 다시 쓴다
        const newSize = sz.v + dur.length;
        const sizeBytes = new Uint8Array(8);
        sizeBytes[0] = 0x01;
        for (let i = 7, n = newSize; i >= 1; i -= 1, n = Math.floor(n / 256)) sizeBytes[i] = n % 256;
        const infoIdStart = p;
        const infoEnd = dataStart + sz.v;
        return new Blob(
          [blob.slice(0, infoIdStart + el.len), sizeBytes, blob.slice(dataStart, infoEnd), dur, blob.slice(infoEnd)],
          { type: blob.type },
        );
      }
      p = dataStart + sz.v; // 다른 항목은 건너뛴다
    }
    return blob;
  } catch {
    return blob; // 고치지 못해도 영상은 그대로 쓸 수 있다
  }
}
