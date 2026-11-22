// 단계 2의 데모 사진에만 사용하는, 미리 그려 둔 비교 예시다. AI 처리 결과가 아니다.
export default function AlbumRestoreDemoArt({ version }) {
  const restored = version === 'restored';
  return (
    <svg className="album-restore__demo-art" viewBox="0 0 360 240" role="img" aria-label={restored ? '사전 제작된 선명한 예시 그림' : '사전 제작된 바랜 예시 그림'}>
      <rect width="360" height="240" rx="16" fill={restored ? 'var(--bg)' : 'var(--border)'} />
      <circle cx="278" cy="62" r="27" fill="var(--primary-soft)" opacity={restored ? 1 : .48} />
      <path d="M0 178 85 87l62 57 61-69 152 105v60H0Z" fill="var(--ok)" opacity={restored ? .72 : .27} />
      <path d="M0 205 103 131l73 58 65-45 119 68v28H0Z" fill="var(--primary)" opacity={restored ? .6 : .22} />
      <circle cx="139" cy="120" r="21" fill="var(--primary-soft)" opacity={restored ? 1 : .58} />
      <circle cx="212" cy="120" r="21" fill="var(--primary-soft)" opacity={restored ? 1 : .58} />
      <path d="M104 204q2-57 35-57t35 57m3 0q2-57 35-57t35 57" fill="var(--sub)" opacity={restored ? .9 : .45} />
      <path d="M121 108q4-23 18-23 17 0 18 23m37 0q4-23 18-23 17 0 18 23" fill="var(--ink)" opacity={restored ? .9 : .4} />
      {!restored && <g stroke="var(--surface)" strokeWidth="2" opacity=".65"><path d="m30 22 42 49-23 31 18 64" /><path d="m296 17-38 70 37 58-23 45" /><path d="M111 33 95 75" /></g>}
    </svg>
  );
}
