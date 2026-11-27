import { useState } from 'react';
import './PrototypePage.css';

const photos = [
  'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=85',
  'https://images.unsplash.com/photo-1520939817895-060bdaf4fe1b?auto=format&fit=crop&w=900&q=85',
  'https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=900&q=85',
  'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=900&q=85',
];
const tutorials = [
  ['손글씨에 담긴 마음', '오래된 손편지를 한 권의 소중한 기록으로 남겨보세요.'],
  ['소중한 편지를 보내주세요', '촬영하거나 업로드하여 간편하게 등록할 수 있어요.'],
  ['원래 필체를 그대로', '희미해진 글씨를 복원하고 편지 내용을 정리해요.'],
  ['한 권의 서간집으로', '여러 편지를 모아 실물 책과 디지털 책자로 완성해요.'],
];

function Choices({ items, value, onChange, className = 'option-grid' }) {
  return <div className={className}>{items.map((item) => <button type="button" key={item.title} className={`${className === 'selection-list' ? 'selection-card' : className === 'template-row' ? 'template' : className === 'shape-grid' ? 'shape-card' : 'option-card'} ${value === item.title ? 'active' : ''}`} aria-pressed={value === item.title} onClick={() => onChange(item.title)}>{item.icon && <span className="glyph">{item.icon}</span>}{item.image && <img src={item.image} alt="" />}{className === 'template-row' && <div className="template-book" />}<div><strong>{item.title}</strong>{item.description && <small>{item.description}</small>}</div></button>)}</div>;
}

function Frame({ title, back, children }) {
  return <div className="app"><header className="app-header"><button type="button" className="icon-btn back" aria-label="이전 화면" onClick={back}>‹</button><h1>{title}</h1><span className="header-spacer" /></header><div className="content scroll pad">{children}</div></div>;
}
function Next({ children = '다음', onClick }) { return <button type="button" className="primary step-next" onClick={onClick}>{children}</button>; }
function Heading({ eyebrow, children }) { return <><div className="eyebrow">{eyebrow}</div><h2 className="step-heading">{children}</h2></>; }
function Wave() { return <div className="wave" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>; }

export default function PrototypePage() {
  const [screen, setScreen] = useState('home');
  const [history, setHistory] = useState([]);
  const [tutorial, setTutorial] = useState(0);
  const [letterType, setLetterType] = useState('손편지 등록');
  const [inclusion, setInclusion] = useState('원본 + 정리본');
  const [template, setTemplate] = useState('빈티지');
  const [bookTitle, setBookTitle] = useState('우리 가족의 편지');
  const [contentType, setContentType] = useState('목소리 남기기');
  const [shape, setShape] = useState('라운드');
  const [memoryTitle, setMemoryTitle] = useState('엄마가 남겨준 한마디');
  const [memoryDescription, setMemoryDescription] = useState('내가 가장 좋아하는 목소리로 늘 곁에 있어.');
  const go = (next) => { setHistory((previous) => [...previous, screen]); setScreen(next); };
  const back = () => { if (history.length) { setScreen(history[history.length - 1]); setHistory((previous) => previous.slice(0, -1)); } else setScreen('home'); };
  const startTutorial = () => { setTutorial(0); go('tutorial'); };
  const restart = () => { setHistory([]); setScreen('home'); };
  let content;

  switch (screen) {
    case 'home': content = <div className="home-start"><div className="home-start__brand">RE <span>기억을 다시, 곁에</span></div><div className="home-start__intro"><div className="eyebrow">KEEP YOUR MEMORIES CLOSE</div><h1>소중한 마음을<br />오래도록 간직하세요</h1><p>잊고 싶지 않은 편지와 목소리,<br />당신만의 방식으로 남겨보세요.</p></div><div className="home-start__choices"><button type="button" onClick={startTutorial}><span>01 / LETTERS</span><strong>손편지 서간집</strong><small>오래된 편지를 한 권의 책으로</small><b>↗</b></button><button type="button" onClick={() => go('product')}><span>02 / SOUND MEMORY</span><strong>NFC 추억 키링</strong><small>목소리와 순간을 언제나 함께</small><b>↗</b></button></div></div>; break;
    case 'tutorial': content = <div className="app"><div className="tutorial"><button type="button" className="tutorial-back icon-btn" onClick={() => tutorial ? setTutorial(tutorial - 1) : back()} aria-label="이전 화면">‹</button><img src={photos[tutorial]} alt="" /><div className="tutorial-copy"><div className="dots" aria-label={`${tutorial + 1} / 4`}>{tutorials.map((_, i) => <i key={i} className={tutorial === i ? 'selected' : ''} />)}</div><h2>{tutorials[tutorial][0]}</h2><p>{tutorials[tutorial][1]}</p><Next onClick={() => tutorial < 3 ? setTutorial(tutorial + 1) : go('register')}>{tutorial === 3 ? '편지 등록하기' : '다음'}</Next></div></div></div>; break;
    case 'register': content = <Frame title="첫 편지 등록" back={back}><Heading eyebrow="서간집 시작하기">어떤 편지로<br />첫 장을 만들까요?</Heading><Choices value={letterType} onChange={setLetterType} items={[{ title: '손편지 등록', icon: '▣', description: '촬영 후 자동 복원' }, { title: '디지털 편지 등록', icon: '▧', description: '텍스트 또는 파일 업로드' }]} /><div className="card info-card"><strong>첫 편지 등록 후 서간집 초안이 생성됩니다</strong><p className="sub">표지는 나중에 자유롭게 설정할 수 있어요.</p></div><Next onClick={() => go('upload')}>서간집 초안 만들기</Next></Frame>; break;
    case 'upload': content = <Frame title="편지 업로드" back={back}><Heading eyebrow="편지 등록">편지 사진을 등록하세요</Heading><div className="upload-zone"><div><div className="plus">＋</div><strong>사진 추가하기</strong><p className="sub">사진 등록 기능은 준비 중입니다</p></div></div><div className="photo-strip preview-strip">{photos.slice(0, 2).map((src) => <img key={src} className="photo-chip" src={src} alt="편지 예시" />)}</div><p className="sub">예시 사진으로 화면을 둘러볼 수 있어요.</p><Next onClick={() => go('analysis')}>다음</Next></Frame>; break;
    case 'analysis': content = <Frame title="AI 복원 분석" back={back}><div className="analysis-visual"><div className="paper-preview"><img src={photos[0]} alt="편지 예시" /></div><div className="scan-line" /></div><p className="sub">복원 분석 화면 예시입니다. 실제 분석은 아직 연결되지 않았어요.</p><Next onClick={() => go('compare')}>결과 예시 보기</Next></Frame>; break;
    case 'compare': content = <Frame title="복원 결과" back={back}><Heading eyebrow="복원 미리보기">기억을 선명하게</Heading><div className="compare"><img src={photos[0]} alt="복원 전 예시" /><img className="after" src={photos[0]} alt="복원 후 예시" /><div className="compare-line" /><div className="compare-knob">↔</div><div className="compare-tags"><span>복원 전</span><span>복원 후</span></div></div><p className="sub">복원 결과의 예시 화면입니다.</p><Next onClick={() => go('transcript')}>이 결과로 진행하기</Next></Frame>; break;
    case 'transcript': content = <Frame title="편지 내용 확인" back={back}><div className="letter-thumb"><img src={photos[0]} alt="편지 예시" /></div><Heading eyebrow="인식 결과 예시">편지 내용 확인</Heading><div className="transcript">엄마가 보낸 편지야. 봄이 오면 집에서 꽃을 많이 피워볼까 해. 그때 너도 꼭 <span className="uncertain">돌아와</span> 주면 좋겠다.</div><Next onClick={() => go('ways')}>내용 확인 완료</Next></Frame>; break;
    case 'ways': content = <Frame title="수록 방식" back={back}><Heading eyebrow="서간집 구성">어떤 형태로 남길까요?</Heading><Choices className="selection-list" value={inclusion} onChange={setInclusion} items={[{ title: '원본 그대로', description: '편지 이미지만 수록', image: photos[3] }, { title: '원본 + 정리본', description: '이미지 옆에 내용을 함께 수록', image: photos[2] }, { title: '정리본만', description: '읽기 좋은 텍스트로 깔끔하게 구성', image: photos[0] }]} /><Next onClick={() => go('letters')} /></Frame>; break;
    case 'letters': content = <Frame title="서간집 편집" back={back}><Heading eyebrow="내 서간집 · 초안">2통의 편지</Heading><div className="letter-list">{['아버지에게', '서울에서'].map((title, i) => <div className="letter-row" key={title}><img src={photos[i]} alt="" /><div><strong>{title}</strong><small>{i ? '1971.05.04 · 디지털 편지' : '1968.03.12 · 손편지'}</small></div><span className="pill">예시</span></div>)}</div><p className="sub">편지 목록의 예시입니다.</p><Next onClick={() => go('design')}>목록 확인</Next></Frame>; break;
    case 'design': content = <Frame title="서간집 디자인" back={back}><Heading eyebrow="표지 템플릿">책의 분위기를 선택하세요</Heading><Choices className="template-row" value={template} onChange={setTemplate} items={['빈티지', '모던', '따뜻한'].map((title) => ({ title }))} /><label className="field-label" htmlFor="book-title">책 제목</label><input id="book-title" className="field" value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} /><Next onClick={() => go('editor')} /></Frame>; break;
    case 'editor': content = <Frame title="페이지 편집" back={back}><div className="editor"><div className="bookspread">{photos.slice(0, 2).map((src, i) => <div className="page" key={src}><img src={src} alt="편지 예시" /><p>{i ? '엄마가 보낸 편지야.' : '1968년 봄의 편지'}</p></div>)}</div></div><p className="sub">페이지 편집 화면 예시입니다.</p><Next onClick={() => go('final')}>완성 미리보기</Next></Frame>; break;
    case 'final': content = <Frame title="완성 미리보기" back={back}><div className="final-cover"><div className="book3d"><small>RE ARCHIVE</small><strong>{bookTitle}</strong><small>{template} · {inclusion}</small></div></div><p className="sub">서간집 완성 모습의 예시입니다. 주문 기능은 준비 중입니다.</p><Next onClick={restart}>처음으로</Next></Frame>; break;
    case 'product': content = <Frame title="RE NFC 키링" back={back}><div className="hero-keyring"><div className="keyring"><div className="tag">RE</div></div></div><Heading eyebrow="SOUND · MEMORY">목소리와 순간을<br />언제나 함께</Heading><div className="feature-list"><div className="feature"><i>◉</i><div><strong>휴대폰에 태그</strong><small>앱 설치 없이 재생 페이지 열기</small></div></div><div className="feature"><i>♪</i><div><strong>음성·동영상 연결</strong><small>소중한 콘텐츠를 간직하세요</small></div></div></div><Next onClick={() => go('contentType')}>키링 제작하기</Next></Frame>; break;
    case 'contentType': content = <Frame title="추억 콘텐츠" back={back}><Heading eyebrow="어떤 추억을 남길까요?">키링에 담을 순간을 선택하세요</Heading><Choices value={contentType} onChange={setContentType} items={[{ title: '목소리 남기기', icon: '〰', description: '소중한 사람의 음성을 간직해요' }, { title: '동영상 남기기', icon: '▻', description: '함께한 순간을 다시 봐요' }]} /><Next onClick={() => go('record')} /></Frame>; break;
    case 'record': content = <Frame title={contentType} back={back}><div className="record-zone"><div><div className="record-btn record-placeholder">{contentType === '목소리 남기기' ? '●' : '▻'}</div><p className="sub">콘텐츠 등록 기능은 준비 중입니다</p></div></div><Wave /><Next onClick={() => go('contentConfirm')}>예시로 계속하기</Next></Frame>; break;
    case 'contentConfirm': content = <Frame title="콘텐츠 확인" back={back}><Heading eyebrow="콘텐츠 예시">추억의 제목을 적어주세요</Heading><label className="field-label" htmlFor="memory-title">제목</label><input className="field" id="memory-title" value={memoryTitle} onChange={(e) => setMemoryTitle(e.target.value)} /><label className="field-label" htmlFor="memory-description">설명</label><textarea className="field field--textarea" id="memory-description" value={memoryDescription} onChange={(e) => setMemoryDescription(e.target.value)} /><Next onClick={() => go('memoryEdit')}>추억 페이지 만들기</Next></Frame>; break;
    case 'memoryEdit': content = <Frame title="추억 페이지" back={back}><div className="page-preview"><div className="minihero" /><div className="page-preview-copy"><div className="eyebrow">MEMORY 01</div><h3>{memoryTitle}</h3><p>{memoryDescription}</p></div></div><Next onClick={() => go('keyringDesign')}>키링 디자인 선택</Next></Frame>; break;
    case 'keyringDesign': content = <Frame title="키링 디자인" back={back}><Heading eyebrow="형태">키링의 모양을 골라주세요</Heading><Choices className="shape-grid" value={shape} onChange={setShape} items={['라운드', '스크웨어', '하트'].map((title) => ({ title }))} /><div className="nfc-preview"><div className="keyring"><div className="tag">RE</div></div></div><Next onClick={() => go('nfcPreview')} /></Frame>; break;
    case 'nfcPreview': content = <Frame title="NFC 연결 미리보기" back={back}><div className="page-preview"><div className="minihero" /><div className="page-preview-copy"><div className="eyebrow">MEMORY 01</div><h3>{memoryTitle}</h3><p>{memoryDescription}</p></div></div><p className="sub">키링을 태그하면 열리는 추억 페이지의 예시입니다.</p><Next onClick={() => go('order')}>연결 확인</Next></Frame>; break;
    case 'order': content = <Frame title="주문 확인" back={back}><Heading eyebrow="주문 미리보기">소중한 추억을 담았어요</Heading><div className="order-card"><div className="row"><span>상품</span><b>RE {shape} 키링</b></div><div className="row"><span>연결 콘텐츠</span><b>{contentType}</b></div><div className="row"><span>추억 제목</span><b>{memoryTitle}</b></div></div><p className="sub">주문 및 결제 기능은 준비 중입니다.</p><Next onClick={restart}>처음으로</Next></Frame>; break;
    default: content = null;
  }
  return <main className="prototype">{content}</main>;
}
