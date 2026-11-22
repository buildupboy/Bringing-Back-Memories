// 발표용 목업을 삽입하지 않고 사진첩의 장면을 가벼운 SVG 일러스트로 표현한다.
function Scene({ muted = false }) {
  return (
    <g opacity={muted ? 0.55 : 1}>
      <rect width="240" height="160" rx="12" fill={muted ? 'var(--border)' : 'var(--bg)'} />
      <circle cx="184" cy="35" r="20" fill={muted ? 'var(--border)' : 'var(--primary-soft)'} />
      <path d="M0 112 63 60l40 35 31-27 106 80v12H0Z" fill={muted ? 'var(--sub)' : 'var(--ok)'} opacity="0.45" />
      <path d="M0 130 80 84l52 38 56-45 52 48v35H0Z" fill={muted ? 'var(--sub)' : 'var(--ok)'} opacity="0.7" />
      <path d="M0 124q65-22 120 6 61-23 120-4v34H0Z" fill={muted ? 'var(--primary)' : 'var(--primary-soft)'} />
      <circle cx="92" cy="86" r="13" fill="var(--primary-soft)" />
      <circle cx="135" cy="86" r="13" fill="var(--primary-soft)" />
      <circle cx="113" cy="105" r="10" fill="var(--primary-soft)" />
      <path d="M68 139q3-35 24-35t25 35M111 139q4-35 25-35t25 35" fill={muted ? 'var(--sub)' : 'var(--sub)'} />
      <path d="M95 145q1-28 18-28t18 28" fill={muted ? 'var(--sub)' : 'var(--primary-soft)'} />
      <path d="M78 77q4-18 14-18 13 0 14 18M121 77q4-18 14-18 12 0 14 18" fill="var(--ink)" />
      <path d="M103 101q8-12 20 0" fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" />
    </g>
  );
}

function Photo({ x, y, rotate = 0, scale = 1, muted = false }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate} 120 80) scale(${scale})`}>
      <rect x="-7" y="-7" width="254" height="183" rx="12" fill="var(--surface)" stroke="var(--border)" strokeWidth="2" />
      <Scene muted={muted} />
    </g>
  );
}

export default function AlbumArt({ kind, className = '' }) {
  if (kind === 'restore') {
    return (
      <svg className={className} viewBox="0 0 360 260" role="img" aria-label="오래된 사진과 복원된 사진의 비교 그림">
        <rect width="360" height="260" rx="24" fill="var(--bg)" />
        <g transform="translate(44 46) scale(1.15)"><Scene muted /></g>
        <g transform="translate(44 46) scale(1.15)"><clipPath id="album-restored"><rect x="120" width="120" height="160" /></clipPath><g clipPath="url(#album-restored)"><Scene /></g></g>
        <path d="M182 46v184" stroke="var(--surface)" strokeWidth="4" />
        <circle cx="182" cy="138" r="15" fill="var(--surface)" stroke="var(--border)" />
        <path d="m177 133-5 5 5 5m10-10 5 5-5 5" fill="none" stroke="var(--primary)" strokeWidth="2" />
      </svg>
    );
  }

  if (kind === 'voice') {
    return (
      <svg className={className} viewBox="0 0 360 260" role="img" aria-label="사진첩과 목소리, 살아있는 사진 연결 그림">
        <rect width="360" height="260" rx="24" fill="var(--bg)" />
        <path d="M29 71q70-37 151-9v166q-75-26-151 3ZM180 62q74-27 151 9v160q-74-29-151-3Z" fill="var(--surface)" stroke="var(--border)" strokeWidth="3" />
        <g transform="translate(45 80) scale(.48)"><Scene /></g>
        <g transform="translate(193 85) scale(.48)"><Scene muted /></g>
        <rect x="115" y="15" width="130" height="49" rx="24" fill="var(--surface)" stroke="var(--border)" />
        <path d="M142 37v7m8-15v22m8-15v8m8-13v18m8-11v6m8-16v24m8-15v7m8-14v19m8-12v7" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="265" cy="199" r="31" fill="var(--primary)" />
        <path d="m257 187 21 12-21 12Z" fill="var(--surface)" />
      </svg>
    );
  }

  if (kind === 'album' || kind === 'recurring') {
    return (
      <svg className={className} viewBox="0 0 360 260" role="img" aria-label={kind === 'recurring' ? '차곡차곡 쌓이는 사진첩 그림' : '완성된 가족 사진첩 그림'}>
        <rect width="360" height="260" rx="24" fill="var(--bg)" />
        <ellipse cx="178" cy="219" rx="137" ry="18" fill="var(--border)" />
        {kind === 'recurring' && <><rect x="66" y="181" width="224" height="29" rx="7" fill="var(--primary)" /><rect x="75" y="163" width="215" height="28" rx="7" fill="var(--primary)" /></>}
        <rect x="84" y="38" width="198" height="174" rx="13" fill="var(--primary)" />
        <rect x="91" y="35" width="198" height="174" rx="13" fill="var(--surface)" stroke="var(--border)" strokeWidth="2" />
        <rect x="108" y="53" width="164" height="117" rx="8" fill="var(--bg)" />
        <g transform="translate(111 56) scale(.66)"><Scene /></g>
        <path d="M126 187h128" stroke="var(--border)" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'upload' || kind === 'send' || kind === 'together') {
    return (
      <svg className={className} viewBox="0 0 120 100" role="img" aria-label={`${kind === 'upload' ? '직접 업로드' : kind === 'send' ? '실물 사진 보내기' : '함께 모으기'} 그림`}>
        <rect width="120" height="100" rx="14" fill="var(--bg)" />
        {kind === 'upload' && <><rect x="18" y="23" width="84" height="59" rx="7" fill="var(--surface)" stroke="var(--primary)" strokeWidth="2" /><path d="m24 72 22-22 16 13 12-12 22 22" fill="none" stroke="var(--ok)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="74" cy="38" r="7" fill="var(--primary-soft)" /><path d="M60 60V30m-10 10 10-10 10 10" stroke="var(--primary)" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>}
        {kind === 'send' && <><rect x="29" y="21" width="57" height="59" rx="4" transform="rotate(-11 29 21)" fill="var(--surface)" stroke="var(--border)" strokeWidth="2" /><rect x="36" y="27" width="43" height="37" rx="3" transform="rotate(-11 36 27)" fill="var(--ok)" /><path d="m18 60 44 21 44-21v22H18Z" fill="var(--primary)" /><path d="m18 60 44 21 44-21" fill="none" stroke="var(--primary)" strokeWidth="2" /></>}
        {kind === 'together' && <><circle cx="42" cy="42" r="12" fill="var(--primary-soft)" /><circle cx="78" cy="42" r="12" fill="var(--primary-soft)" /><circle cx="60" cy="37" r="12" fill="var(--primary-soft)" /><path d="M21 83q2-30 21-30t21 30m-6 0q2-30 21-30t21 30" fill="var(--primary)" /><path d="M39 83q2-32 21-32t21 32" fill="var(--primary)" /><path d="M30 34q2-14 12-14t12 14m12 0q2-14 12-14t12 14M48 29q2-15 12-15t12 15" fill="var(--ink)" /></>}
      </svg>
    );
  }

  return (
    <svg className={className} viewBox="0 0 360 260" role="img" aria-label="모아 둔 가족 사진 그림">
      <rect width="360" height="260" rx="24" fill="var(--bg)" />
      <Photo x={33} y={42} rotate={-9} scale={0.75} />
      <Photo x={145} y={28} rotate={9} scale={0.64} />
      <Photo x={103} y={96} rotate={-2} scale={0.7} />
    </svg>
  );
}
