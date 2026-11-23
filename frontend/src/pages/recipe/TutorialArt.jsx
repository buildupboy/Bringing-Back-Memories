// 튜토리얼 일러스트 4장. 앱의 따뜻한 갈색·크림 색을 그대로 쓴 인라인 SVG 라서 어떤 화면 크기에서도 선명하게 보인다.
const C = {
  dark: '#3b2f27',
  cream: '#f3ece3',
  paper: '#f6ead4',
  line: '#e8dfd3',
  mute: '#8b7461',
  terra: '#a8502e',
  soft: '#f6e9e0',
  green: '#cfe6c6',
  greenDk: '#5f8f4e',
  yellow: '#fbe39a',
  orange: '#f8cfa8',
  blue: '#d6dfef',
  blueDk: '#6d86b8',
  white: '#ffffff',
};
const SERIF = "var(--font-serif, 'Noto Serif KR', serif)";
const SANS = "var(--font-sans, 'Pretendard', sans-serif)";

function Frame({ children, label }) {
  return (
    <svg viewBox="0 0 320 300" style={{ width: '100%', height: '100%' }} role="img" aria-label={label}>
      <defs>
        <filter id="tshadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#3b2f27" floodOpacity="0.16" />
        </filter>
        <filter id="tshadow-s" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#3b2f27" floodOpacity="0.14" />
        </filter>
      </defs>
      {children}
    </svg>
  );
}

/* 1. 눈대중 → 정확한 기록 */
function ArtCard() {
  return (
    <Frame label="손으로 쓴 레시피가 정확한 계량 카드로 바뀌는 그림">
      <circle cx="46" cy="44" r="34" fill={C.soft} />
      <circle cx="286" cy="262" r="40" fill={C.yellow} opacity="0.45" />
      {/* 손글씨 메모지 */}
      <g transform="rotate(-6 100 150)" filter="url(#tshadow)">
        <rect x="26" y="52" width="146" height="196" rx="10" fill={C.paper} />
        <rect x="26" y="52" width="146" height="26" rx="10" fill="#efdcb8" />
        <rect x="26" y="68" width="146" height="10" fill="#efdcb8" />
        <circle cx="42" cy="65" r="3.5" fill={C.paper} />
        <circle cx="156" cy="65" r="3.5" fill={C.paper} />
        <text x="99" y="104" textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="14" fill={C.dark}>할머니 김치찌개</text>
        {[132, 164, 196].map((y) => <line key={y} x1="40" x2="158" y1={y + 8} y2={y + 8} stroke="#e3cfa6" strokeWidth="1.2" />)}
        <rect x="104" y="116" width="46" height="22" rx="5" fill={C.orange} />
        <text x="42" y="132" fontFamily={SERIF} fontSize="14" fill={C.dark}>간장</text>
        <text x="108" y="132" fontFamily={SERIF} fontSize="14" fill={C.dark}>한 바퀴</text>
        <rect x="104" y="148" width="40" height="22" rx="5" fill={C.yellow} />
        <text x="42" y="164" fontFamily={SERIF} fontSize="14" fill={C.dark}>고춧가루</text>
        <text x="108" y="164" fontFamily={SERIF} fontSize="14" fill={C.dark}>솔솔</text>
        <rect x="86" y="180" width="62" height="22" rx="5" fill={C.green} />
        <text x="42" y="196" fontFamily={SERIF} fontSize="14" fill={C.dark}>육수</text>
        <text x="90" y="196" fontFamily={SERIF} fontSize="14" fill={C.dark}>자작하게</text>
        <path d="M42 226 q14 -8 28 0 t28 0 t28 0" fill="none" stroke={C.mute} strokeWidth="1.6" strokeLinecap="round" opacity="0.5" />
      </g>
      {/* 연필 */}
      <g transform="rotate(38 40 250)">
        <rect x="14" y="244" width="64" height="9" rx="2" fill={C.terra} />
        <rect x="14" y="244" width="12" height="9" rx="2" fill={C.mute} />
        <path d="M78 244 l16 4.5 -16 4.5z" fill="#f2d3a8" />
        <path d="M89 246.5 l5 2 -5 2z" fill={C.dark} />
      </g>
      {/* 화살표 */}
      <g>
        <path d="M172 150 C186 126 200 126 212 142" fill="none" stroke={C.dark} strokeWidth="3.2" strokeLinecap="round" strokeDasharray="1 7" />
        <path d="M206 132 l9 11 -14 3z" fill={C.dark} />
      </g>
      {/* 정확한 기록 카드 */}
      <g transform="rotate(3 242 160)" filter="url(#tshadow)">
        <rect x="190" y="72" width="108" height="176" rx="16" fill={C.white} />
        <text x="244" y="98" textAnchor="middle" fontWeight="800" fontSize="12.5" fill={C.dark} fontFamily={SANS}>정확한 기록</text>
        {[['간장', '15ml'], ['고춧가루', '1큰술'], ['멸치 육수', '500ml']].map(([n, a], i) => (
          <g key={n} transform={`translate(0 ${i * 42})`}>
            <rect x="200" y="114" width="88" height="34" rx="9" fill={C.cream} />
            <circle cx="214" cy="131" r="7.5" fill={C.green} />
            <path d="M210.5 131.2 l2.6 2.6 5 -5.2" fill="none" stroke={C.greenDk} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <text x="227" y="128" fontSize="9.5" fill={C.mute} fontFamily={SANS}>{n}</text>
            <text x="227" y="141" fontSize="12" fontWeight="800" fill={C.dark} fontFamily={SANS}>{a}</text>
          </g>
        ))}
        <rect x="200" y="238" width="88" height="3" rx="1.5" fill={C.line} />
      </g>
      <g transform="translate(160 276)">
        <rect x="-70" y="-14" width="140" height="28" rx="14" fill={C.dark} />
        <text y="5" textAnchor="middle" fontSize="12.5" fontWeight="800" fill={C.white} fontFamily={SANS}>눈대중 → 정확한 기록</text>
      </g>
    </Frame>
  );
}

/* 2. 여러 방법 */
function Tile({ x, y, bg, label, children }) {
  return (
    <g transform={`translate(${x} ${y})`} filter="url(#tshadow-s)">
      <rect width="140" height="128" rx="20" fill={C.white} />
      <circle cx="70" cy="50" r="38" fill={bg} />
      {children}
      <text x="70" y="114" textAnchor="middle" fontSize="13" fontWeight="800" fill={C.dark} fontFamily={SANS}>{label}</text>
    </g>
  );
}
function ArtMethods() {
  return (
    <Frame label="영상, 사진, 손글씨 메모, 음성으로 레시피를 남기는 네 가지 방법">
      <Tile x={14} y={20} bg={C.green} label="영상">
        <rect x="38" y="32" width="64" height="40" rx="8" fill={C.dark} />
        <circle cx="70" cy="52" r="12" fill={C.white} />
        <path d="M66 46 l12 6 -12 6z" fill={C.dark} />
        <circle cx="46" cy="38" r="2" fill={C.green} />
        <rect x="46" y="68" width="48" height="3" rx="1.5" fill="#6a584c" />
        <rect x="46" y="68" width="22" height="3" rx="1.5" fill={C.greenDk} />
      </Tile>
      <Tile x={166} y={20} bg={C.blue} label="사진">
        <g transform="rotate(-6 70 52)">
          <rect x="44" y="26" width="52" height="60" rx="3" fill={C.white} stroke={C.line} strokeWidth="1.5" />
          <rect x="49" y="31" width="42" height="40" rx="2" fill="#bcd0ee" />
          <circle cx="80" cy="42" r="5.5" fill={C.yellow} />
          <path d="M49 71 l13 -16 9 10 6 -6 14 12z" fill={C.greenDk} opacity="0.85" />
        </g>
      </Tile>
      <Tile x={14} y={160} bg={C.yellow} label="손글씨 메모">
        <g transform="rotate(5 70 52)">
          <rect x="46" y="26" width="48" height="60" rx="4" fill={C.paper} stroke="#e3cfa6" strokeWidth="1.3" />
          {[38, 48, 58].map((yy) => <path key={yy} d={`M52 ${yy} q5 -4 9 0 t9 0 t9 0`} fill="none" stroke={C.mute} strokeWidth="1.6" strokeLinecap="round" />)}
          <rect x="52" y="66" width="22" height="5" rx="2.5" fill={C.orange} />
        </g>
        <g transform="rotate(40 100 76)">
          <rect x="84" y="72" width="34" height="6.5" rx="1.5" fill={C.terra} />
          <path d="M118 72 l9 3.25 -9 3.25z" fill="#f2d3a8" />
        </g>
      </Tile>
      <Tile x={166} y={160} bg={C.orange} label="음성">
        <rect x="60" y="26" width="20" height="36" rx="10" fill={C.dark} />
        <path d="M52 52 a18 18 0 0 0 36 0" fill="none" stroke={C.dark} strokeWidth="3.2" strokeLinecap="round" />
        <line x1="70" y1="70" x2="70" y2="80" stroke={C.dark} strokeWidth="3.2" strokeLinecap="round" />
        <line x1="60" y1="80" x2="80" y2="80" stroke={C.dark} strokeWidth="3.2" strokeLinecap="round" />
        <path d="M94 38 q7 12 0 24" fill="none" stroke={C.terra} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M101 32 q11 18 0 36" fill="none" stroke={C.terra} strokeWidth="2.6" strokeLinecap="round" opacity="0.55" />
        <path d="M46 38 q-7 12 0 24" fill="none" stroke={C.terra} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M39 32 q-11 18 0 36" fill="none" stroke={C.terra} strokeWidth="2.6" strokeLinecap="round" opacity="0.55" />
      </Tile>
    </Frame>
  );
}

/* 3. AI 가 정리 */
function ArtAi() {
  const cards = [
    ['재료', C.green, C.greenDk],
    ['순서', C.orange, C.terra],
    ['비법', C.blue, C.blueDk],
  ];
  return (
    <Frame label="가족이 한 말을 AI가 재료, 순서, 비법 카드로 정리하는 그림">
      <circle cx="282" cy="40" r="30" fill={C.yellow} opacity="0.5" />
      <circle cx="36" cy="258" r="34" fill={C.soft} />
      {/* 말풍선 */}
      <g filter="url(#tshadow-s)">
        <path d="M44 20 h158 a16 16 0 0 1 16 16 v22 a16 16 0 0 1 -16 16 h-118 l-22 18 4 -18 h-22 a16 16 0 0 1 -16 -16 v-22 a16 16 0 0 1 16 -16z" fill={C.white} />
      </g>
      <text x="64" y="52" fontFamily={SERIF} fontSize="14" fill={C.dark}>“간장은 그냥 한 바퀴…”</text>
      <g transform="translate(236 40)">
        <rect x="-18" y="-14" width="36" height="28" rx="14" fill={C.cream} />
        {[-9, -3, 3, 9].map((dx, i) => <rect key={dx} x={dx - 1.3} y={-[4, 9, 6, 3][i]} width="2.6" height={[8, 18, 12, 6][i]} rx="1.3" fill={C.terra} />)}
      </g>
      {/* 정리 배지 */}
      <g>
        <path d="M160 98 v26" stroke={C.dark} strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
        <g transform="translate(160 134)" filter="url(#tshadow-s)">
          <rect x="-52" y="-16" width="104" height="32" rx="16" fill={C.dark} />
          <path d="M-33 0 l2.6 -7 2.6 7 7 2.6 -7 2.6 -2.6 7 -2.6 -7 -7 -2.6z" transform="translate(0 -3) scale(0.9)" fill={C.yellow} />
          <text x="6" y="5" textAnchor="middle" fontSize="13" fontWeight="800" fill={C.white} fontFamily={SANS}>RE가 정리</text>
        </g>
        <path d="M160 152 v14" stroke={C.dark} strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
      </g>
      {/* 카드 3장 */}
      {cards.map(([t, bg, dk], i) => (
        <g key={t} transform={`translate(${28 + i * 94} ${178}) rotate(${(i - 1) * 3.5} 40 50)`} filter="url(#tshadow)">
          <rect width="84" height="100" rx="14" fill={C.white} />
          <rect width="84" height="30" rx="14" fill={bg} />
          <rect y="16" width="84" height="14" fill={bg} />
          <text x="42" y="21" textAnchor="middle" fontSize="13" fontWeight="800" fill={C.dark} fontFamily={SANS}>{t}</text>
          {[0, 1, 2].map((r) => (
            <g key={r} transform={`translate(10 ${42 + r * 18})`}>
              <circle cx="6" cy="6" r="6" fill={bg} />
              <path d="M3.4 6.2 l2 2 3.6 -3.8" fill="none" stroke={dk} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="18" y="3" width={[46, 38, 42][r]} height="6" rx="3" fill={C.line} />
            </g>
          ))}
        </g>
      ))}
    </Frame>
  );
}

/* 4. 책 + QR */
const QR = (() => {
  const n = 9;
  const cells = [];
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const finder = (r, c) => (r < 3 && c < 3) || (r < 3 && c > n - 4) || (r > n - 4 && c < 3);
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (!finder(r, c) && rnd() > 0.5) cells.push([r, c]);
  return { n, cells };
})();
function ArtBook() {
  const s = 7; // 칸 크기
  return (
    <Frame label="레시피북 한 쪽의 QR 코드를 찍으면 가족의 목소리가 재생되는 그림">
      <circle cx="40" cy="48" r="30" fill={C.green} opacity="0.55" />
      <circle cx="288" cy="250" r="38" fill={C.soft} />
      {/* 목소리 말풍선 */}
      <g transform="translate(160 44)" filter="url(#tshadow-s)">
        <rect x="-96" y="-24" width="192" height="48" rx="24" fill={C.white} />
        <circle cx="-68" cy="0" r="15" fill={C.dark} />
        <path d="M-72 -7 l13 7 -13 7z" fill={C.white} />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => <rect key={i} x={-44 + i * 5.2} y={-[5, 11, 8, 15, 9, 6, 13, 8, 11, 5, 3][i]} width="3" height={[10, 22, 16, 30, 18, 12, 26, 16, 22, 10, 6][i]} rx="1.5" fill={i < 6 ? C.terra : C.line} />)}
        <text x="64" y="5" fontSize="11" fontWeight="800" fill={C.mute} fontFamily={SANS}>0:24</text>
      </g>
      {/* 책 그림자 */}
      <ellipse cx="160" cy="268" rx="124" ry="10" fill={C.dark} opacity="0.12" />
      {/* 펼친 책 */}
      <g filter="url(#tshadow)">
        <path d="M24 104 q64 -12 136 14 v140 q-72 -26 -136 -14z" fill={C.terra} />
        <path d="M296 104 q-64 -12 -136 14 v140 q72 -26 136 -14z" fill="#8f4226" />
        <path d="M30 108 q62 -10 130 14 v132 q-68 -22 -130 -12z" fill={C.paper} />
        <path d="M290 108 q-62 -10 -130 14 v132 q68 -22 130 -12z" fill="#fbf3e2" />
        <path d="M160 122 v132" stroke="#d9c49a" strokeWidth="2" />
      </g>
      {/* 왼쪽 쪽: 사진과 글 */}
      <g transform="rotate(-4 90 180)">
        <rect x="46" y="136" width="86" height="54" rx="5" fill={C.blue} />
        <circle cx="108" cy="152" r="7" fill={C.yellow} />
        <path d="M46 190 l22 -26 14 16 10 -9 40 19z" fill={C.greenDk} opacity="0.85" />
        <rect x="46" y="200" width="70" height="5" rx="2.5" fill="#d9c49a" />
        <rect x="46" y="212" width="86" height="5" rx="2.5" fill="#e7d6b0" />
        <rect x="46" y="224" width="54" height="5" rx="2.5" fill="#e7d6b0" />
      </g>
      {/* 오른쪽 쪽: QR */}
      <g transform="rotate(3 230 180)">
        <rect x="188" y="128" width="84" height="84" rx="8" fill={C.white} />
        <g transform="translate(197.5 137.5)">
          {[[0, 0], [0, QR.n - 3], [QR.n - 3, 0]].map(([r, c]) => (
            <g key={`${r}${c}`} transform={`translate(${c * s} ${r * s})`}>
              <rect width={3 * s} height={3 * s} rx="2" fill={C.dark} />
              <rect x={s * 0.5} y={s * 0.5} width={2 * s} height={2 * s} rx="1" fill={C.white} />
              <rect x={s} y={s} width={s} height={s} fill={C.dark} />
            </g>
          ))}
          {QR.cells.map(([r, c]) => <rect key={`${r}-${c}`} x={c * s} y={r * s} width={s - 0.6} height={s - 0.6} rx="1" fill={C.dark} />)}
        </g>
        <text x="230" y="230" textAnchor="middle" fontSize="11" fontWeight="800" fill={C.terra} fontFamily={SANS}>찍으면 들려요</text>
      </g>
    </Frame>
  );
}

export default function TutorialArt({ kind }) {
  if (kind === 'card') return <ArtCard />;
  if (kind === 'methods') return <ArtMethods />;
  if (kind === 'ai') return <ArtAi />;
  return <ArtBook />;
}
