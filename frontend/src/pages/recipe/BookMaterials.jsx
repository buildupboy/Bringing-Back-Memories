// 책 한 권·속지 한 장을 실물처럼 그려 보여 주는 그림. 사양을 고를 때 재질을 눈으로 확인하는 용도.
// 책: CSS 3D 로 앞표지·뒤표지·책등·책장 옆면을 따로 만들어 세운 모습 (책등 두께, 책장 줄무늬, 바닥 그림자, 빛 반사)
import { coverBase, Cover, PAPER_INFO, SIZE_RATIO } from './BookSpread.jsx';
import { TEX } from './materials.js';

const PAGE_W = 320; // BookSpread 의 쪽 기준 너비와 같다 (표지 그림을 줄여 붙일 때 쓴다)

export function BookRender({ book, width = 150, angle = 30 }) {
  const ratio = SIZE_RATIO[book.size] ?? 1;
  const W = width;
  const H = Math.round(W / ratio);
  const soft = book.cover === '소프트커버';
  const cloth = book.cover === '천 표지';
  const T = Math.max(8, Math.round(W * (soft ? 0.085 : 0.165))); // 책 두께
  const inset = soft ? 0 : Math.max(2, Math.round(W * 0.022)); // 하드커버·천: 표지판이 책장보다 조금 더 크다
  const base = coverBase(book);
  const pageH = Math.round(PAGE_W / ratio);
  const k = W / PAGE_W;
  const rad = soft ? 2 : 3;

  const face = (w, h, tf, style) => ({ position: 'absolute', left: (W - w) / 2, top: (H - h) / 2, width: w, height: h, transform: tf, backfaceVisibility: 'hidden', overflow: 'hidden', ...style });
  const material = (extra) => ({
    backgroundColor: base,
    backgroundImage: `${cloth ? TEX.weave : soft ? TEX.fine : TEX.grain}${extra ? `, ${extra}` : ''}`,
    backgroundBlendMode: extra ? 'multiply, normal' : 'multiply',
  });

  return (
    <div style={{ position: 'relative', width: W + T * 1.4, height: H + Math.round(H * 0.1), display: 'grid', placeItems: 'center', perspective: W * 7, perspectiveOrigin: '50% 38%' }} role="img" aria-label={`${book.cover} 책 모양`}>
      {/* 바닥 그림자 */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '10%', right: '-2%', bottom: 2, height: Math.round(H * 0.09), background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,.42), rgba(0,0,0,.16) 55%, rgba(0,0,0,0) 72%)', filter: 'blur(3px)' }} />
      <div style={{ position: 'relative', width: W, height: H, transformStyle: 'preserve-3d', transform: `rotateY(${angle}deg) rotateX(4deg)` }}>
        {/* 앞표지 */}
        <div style={face(W, H, `translateZ(${T / 2}px)`, { borderRadius: rad })}>
          <div style={{ position: 'relative', width: PAGE_W, height: pageH, transform: `scale(${k})`, transformOrigin: '0 0' }}>
            <Cover book={book} />
          </div>
          {/* 빛 반사: 코팅한 표지는 대각선으로 반짝이고, 천은 반사가 거의 없다 */}
          {!cloth && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: soft ? 'linear-gradient(115deg, rgba(255,255,255,0) 35%, rgba(255,255,255,.16) 47%, rgba(255,255,255,0) 60%)' : 'linear-gradient(115deg, rgba(255,255,255,0) 28%, rgba(255,255,255,.26) 42%, rgba(255,255,255,.05) 52%, rgba(255,255,255,0) 62%)' }} />}
          {/* 가장자리 닳은 하이라이트 */}
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, borderRadius: rad, boxShadow: 'inset 0 0 0 .5px rgba(255,255,255,.25), inset 0 -2px 3px -2px rgba(0,0,0,.35)' }} />
        </div>
        {/* 뒤표지 */}
        <div style={face(W, H, `rotateY(180deg) translateZ(${T / 2}px)`, { borderRadius: rad, ...material() })} />
        {/* 책등 */}
        <div style={face(T, H, `rotateY(-90deg) translateZ(${W / 2}px)`, { ...material('linear-gradient(90deg, rgba(0,0,0,.34), rgba(255,255,255,.1) 40%, rgba(0,0,0,.28))') })}>
          <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', writingMode: 'vertical-rl', color: book.design === '단색 미니멀' ? '#3b2f27' : '#fff', fontSize: Math.max(7, Math.round(T * 0.5)), fontWeight: 700, letterSpacing: 1, textShadow: cloth ? '0 -1px 1px rgba(0,0,0,.5)' : '0 1px 1px rgba(0,0,0,.25)', whiteSpace: 'nowrap', overflow: 'hidden' }}>{book.title || '우리 가족 레시피북'}</span>
        </div>
        {/* 책장 옆면(오른쪽) */}
        <div style={face(T - 2, H - inset * 2, `rotateY(90deg) translateZ(${W / 2 - inset}px)`, { backgroundImage: `linear-gradient(90deg, rgba(0,0,0,.18), rgba(0,0,0,.02) 50%, rgba(0,0,0,.14)), ${TEX.pagesV}` })} />
        {/* 윗면·아랫면 */}
        <div style={face(W - inset * 2, T - 2, `rotateX(90deg) translateZ(${H / 2 - inset}px)`, { backgroundImage: `linear-gradient(180deg, rgba(255,255,255,.35), rgba(0,0,0,.05)), ${TEX.pagesH}` })} />
        <div style={face(W - inset * 2, T - 2, `rotateX(-90deg) translateZ(${H / 2 - inset}px)`, { backgroundImage: `linear-gradient(180deg, rgba(0,0,0,.05), rgba(0,0,0,.28)), ${TEX.pagesH}` })} />
      </div>
    </div>
  );
}

// 속지 견본: 종이 몇 장을 포개 둔 모습. 종이결(섬유)·광택·가장자리 말림이 재질마다 다르다.
export function PaperRender({ paper }) {
  const p = PAPER_INFO[paper] ?? PAPER_INFO.무광;
  const glossy = paper === '유광';
  const sheet = (i) => ({ position: 'absolute', left: i * 3, top: i * 3, right: -i * 3 + 6, bottom: -i * 3 + 6, background: p.bg, borderRadius: 2, boxShadow: '0 1px 2px rgba(0,0,0,.2)' });
  return (
    <div style={{ position: 'relative', aspectRatio: '1', width: '100%' }} role="img" aria-label={`${paper} 속지 견본`}>
      {[2, 1].map((i) => <div key={i} style={{ ...sheet(i), filter: `brightness(${1 - i * 0.04})` }} />)}
      <div style={{ ...sheet(0), right: 6, bottom: 6, overflow: 'hidden', boxShadow: '0 2px 6px rgba(0,0,0,.22), 0 0 0 .5px rgba(0,0,0,.12)' }}>
        {/* 종이결 */}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, backgroundImage: p.tex.join(','), mixBlendMode: 'multiply', opacity: Math.min(1, p.texOpacity + 0.15) }} />
        {/* 인쇄된 글과 사진 */}
        <div style={{ position: 'relative', padding: '10%' }}>
          <div style={{ height: 6, width: '58%', background: '#3b2f27', opacity: 0.85, borderRadius: 1, marginBottom: 6 }} />
          {[92, 78, 88, 60].map((w, i) => <div key={i} style={{ height: 3, width: `${w}%`, background: '#5a4a3c', opacity: 0.5, borderRadius: 1, marginBottom: 4 }} />)}
          <div style={{ marginTop: 8, height: '34%', minHeight: 22, borderRadius: 2, background: 'linear-gradient(135deg, #c98e5f, #7a4a2c 55%, #b9794a)', boxShadow: glossy ? 'inset 0 0 0 1px rgba(255,255,255,.35)' : undefined }} />
        </div>
        {/* 광택 반사 */}
        {p.sheen && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: p.sheen }} />}
        {/* 오른쪽 아래 모서리가 살짝 말린 그림자 */}
        <div aria-hidden="true" style={{ position: 'absolute', right: 0, bottom: 0, width: '34%', height: '34%', background: 'linear-gradient(135deg, rgba(0,0,0,0) 48%, rgba(0,0,0,.2) 52%, rgba(255,255,255,.4) 60%, rgba(0,0,0,.05) 100%)' }} />
      </div>
    </div>
  );
}
