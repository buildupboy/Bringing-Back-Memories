import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ClassicKeyring from '../ClassicKeyring.jsx';
import tutorial1 from '../images/tutorial-1.jpg';
import tutorial2 from '../images/tutorial-2.jpg';
import tutorial3 from '../images/tutorial-3.jpg';
import tutorial4 from '../images/tutorial-4.jpg';
import '../Memories.css';
import './DemoWalkthrough.css';

// 개발 전용 시연 데이터. 실제 초안·서버·결제 기능과 연결하지 않는다.
const letterSteps = [
  {id:'intro1',title:'소중한 편지를 한 권의 기록으로',description:'손편지와 디지털 편지를 모아 하나의 서간집으로 남겨요.',image:tutorial1},
  {id:'intro2',title:'다양한 편지를 등록해 주세요',description:'손편지를 촬영하거나 메시지로 받은 편지를 등록해요.',image:tutorial2},
  {id:'intro3',title:'편지를 원하는 모습으로 간직해요',description:'원본과 정리한 내용을 원하는 방식으로 수록해요.',image:tutorial3},
  {id:'intro4',title:'우리만의 서간집을 완성해요',description:'편지를 추가하고 편집해 실물 책과 디지털 책자로 만들어요.',image:tutorial4},
  {id:'letterType',title:'어떤 편지를 등록할까요?'},
  {id:'hand',title:'손편지 등록'},
  {id:'digital',title:'디지털 편지 등록'},
  {id:'processing',title:'편지 이미지 확인'},
  {id:'result',title:'편지 내용 확인'},
  {id:'draft',title:'서간집 초안'},
  {id:'design',title:'서간집 꾸미기'},
  {id:'preview',title:'서간집 미리보기'},
  {id:'format',title:'제작 형태 선택'},
  {id:'print',title:'실물 서간집 사양'},
  {id:'confirm',title:'제작 정보 확인'},
  {id:'reader',title:'디지털 서간집 감상'},
];
const keyringSteps = [
  {id:'product',title:'NFC 추억 키링'},
  {id:'contentType',title:'어떤 추억을 남길까요?'},
  {id:'albumSelect',title:'보관함 앨범 선택'},
  {id:'albumPreview',title:'선택한 앨범 확인'},
  {id:'voice',title:'음성 등록'},
  {id:'video',title:'동영상 등록'},
  {id:'content',title:'콘텐츠 확인'},
  {id:'page',title:'추억 페이지 미리보기'},
  {id:'keyring',title:'키링 제작 사양'},
  {id:'connection',title:'NFC 연결 미리보기'},
  {id:'order',title:'제작 정보 확인'},
  {id:'playback',title:'추억 페이지 재생'},
  {id:'albumPlayback',title:'앨범 연결 재생 화면'},
];
function Choice({children}) { return <span className="demo__choice">{children}</span>; }
function BookCover({title}) { return <div className="memory__cover memory__cover--classic"><small className="memory__cover-mark">RE ARCHIVE</small><span className="memory__cover-title">{title}</span><small className="memory__cover-subtitle">우리의 소중한 기록</small><small className="memory__cover-mark">THE LETTER COLLECTION</small></div>; }
function MockPlayer({video=false}) { return <div className="demo__player"><span>{video ? '▻' : '▶'}</span><div><strong>{video ? '함께한 순간' : '엄마의 목소리'}</strong><p>예시 콘텐츠 · 재생 화면 미리보기</p></div></div>; }
function DemoContents({step,bookTitle,setBookTitle,memoryTitle,setMemoryTitle}) {
  if (step.image) return <><div className="memory__tutorial-image"><img src={step.image} alt="" /></div><h2>{step.title}</h2><p>{step.description}</p></>;
  switch(step.id) {
    case 'letterType': return <><h2>{step.title}</h2><p>손편지와 디지털 편지를 한 권에 함께 담아요.</p><div className="memory__choices"><Choice>▣　손편지</Choice><Choice>▧　디지털 편지</Choice></div></>;
    case 'hand': return <><h2>소중한 손편지를 등록해요</h2><div className="memory__choices"><Choice>사진 촬영</Choice><Choice>갤러리에서 선택</Choice></div><img className="demo__letter-image" src={tutorial1} alt="손편지 예시"/><div className="memory__card"><strong>예시 편지 사진 2장</strong><p>앞면 · 뒷면 / 이 화면의 이미지는 예시입니다.</p></div></>;
    case 'digital': return <><h2>디지털 편지를 담아요</h2><div className="memory__choices"><Choice>캡처 이미지</Choice><Choice>직접 작성</Choice></div><label className="memory__field">편지 제목<input defaultValue="아빠의 응원 메시지" /></label><label className="memory__field">편지 내용<textarea defaultValue="언제나 네 편이라는 걸 잊지 마. 사랑해!" /></label></>;
    case 'processing': return <><h2>소중한 편지를 확인해요</h2><img className="demo__letter-image" src={tutorial3} alt="편지 예시"/><div className="memory__card"><h3>글자 인식 및 이미지 복원</h3><p>연결 전 예시 화면이에요. 실제 AI 처리는 진행되지 않았어요.</p></div></>;
    case 'result': return <><h2>편지 내용을 확인해요</h2><div className="memory__card"><p className="memory__eyebrow">손편지 · 예시</p><h3>엄마가 보낸 편지</h3><p className="memory__pre">봄이 오면 집에서 꽃을 많이 피워볼까 해. 그때 너도 꼭 돌아와 주면 좋겠다.</p></div><div className="memory__card"><h3>함께 담을 음성·영상 QR</h3><p>QR 연결 예시 · 실제 재생 주소는 발급되지 않았어요.</p><MockPlayer /></div></>;
    case 'draft': return <><p className="memory__eyebrow">내 서간집 · 초안 예시</p><BookCover title={bookTitle} /><h2>2통의 편지</h2><div className="memory__card"><strong>1. 엄마가 보낸 편지</strong><p>손편지 · 엄마</p></div><div className="memory__card"><strong>2. 아빠의 응원 메시지</strong><p>디지털 편지 · 아빠</p></div><div className="memory__secondary">＋ 편지 추가하기</div></>;
    case 'design': return <><h2>서간집을 꾸며요</h2><label className="memory__field">서간집 제목<input value={bookTitle} onChange={event => setBookTitle(event.target.value)} /></label><label className="memory__field">부제<input defaultValue="우리의 소중한 기록" /></label><BookCover title={bookTitle}/><p>클래식 표지 · A5 세로형</p></>;
    case 'preview': case 'reader': return <><p className="memory__eyebrow">{step.id === 'reader' ? '디지털 책자' : '미리보기'} · 예시</p><BookCover title={bookTitle}/><div className="memory__card"><h3>엄마가 보낸 편지</h3><p className="memory__pre">우리의 소중한 추억을 오래도록 간직해요.</p></div><p>표지와 편지 페이지 예시예요.</p></>;
    case 'format': return <><h2>어떤 형태로 남길까요?</h2><div className="memory__choices"><Choice>실물 서간집</Choice><Choice>디지털 서간집</Choice><Choice>실물 + 디지털</Choice></div></>;
    case 'print': return <><h2>클래식 서간집</h2><BookCover title={bookTitle}/><div className="memory__card"><p>A5 세로 · 좌철 무선제본</p><p>양면 컬러 · 32쪽 목표</p><p>실물 제작 2권부터 · 최종 사양 확인 필요</p></div></>;
    case 'confirm': return <><h2>서간집 제작 정보를 확인해요</h2><div className="memory__card"><p>제목: {bookTitle}</p><p>편지: 손편지와 디지털 편지</p><p>사양: A5 클래식 · 32쪽 목표</p><p>가격: 확인 중</p></div><p>주문 연결 전 예시 화면이에요.</p></>;
    case 'product': return <><div className="product-detail__hero"><ClassicKeyring /></div><p className="memory__eyebrow">SOUND · MEMORY</p><h2>소중한 순간을 언제나 곁에</h2><p>스마트폰을 태그해 목소리와 영상을 다시 만나요.</p></>;
    case 'contentType': return <><h2>{step.title}</h2><div className="memory__choices"><Choice>〰　목소리</Choice><Choice>▷　동영상</Choice><Choice>▧　보관함 앨범</Choice></div></>;
    case 'albumSelect': return <><p className="memory__eyebrow">내 보관함 · 예시</p><h2>키링에 담을 앨범을 선택해요</h2><div className="memory__card"><img className="demo__letter-image" src={tutorial4} alt="예시 앨범" /><h3>우리 가족의 추억</h3><p>보관함 앨범 예시 · 실제 보관함은 아직 연결되지 않았어요.</p></div></>;
    case 'albumPreview': return <><h2>선택한 앨범을 확인해요</h2><div className="memory__card"><h3>우리 가족의 추억</h3><p>보관함 앨범 예시</p><img className="demo__letter-image" src={tutorial4} alt="예시 앨범" /></div><p>앨범을 볼 수 있는 페이지를 키링에 연결해요.</p></>;
    case 'voice': return <><h2>소중한 목소리를 담아요</h2><div className="demo__record">●</div><p className="demo__center">녹음 화면 예시 · 실제 녹음하지 않아요</p><div className="memory__secondary">음성 파일 선택</div></>;
    case 'video': return <><h2>함께한 순간을 담아요</h2><div className="demo__video">▷</div><div className="memory__secondary">동영상 파일 선택</div><p>영상 업로드 화면 예시예요.</p></>;
    case 'content': return <><h2>추억 콘텐츠 확인</h2><MockPlayer/><label className="memory__field">제목<input value={memoryTitle} onChange={event => setMemoryTitle(event.target.value)} /></label><label className="memory__field">설명<textarea defaultValue="언제나 네 편이라는 걸 잊지 마." /></label></>;
    case 'page': return <><h2>추억 페이지를 만들어요</h2><div className="memory__card"><p className="memory__eyebrow">RE · MEMORY</p><h3>{memoryTitle}</h3><p>언제나 네 편이라는 걸 잊지 마.</p><MockPlayer/></div><p>이 페이지는 시연용 예시입니다.</p></>;
    case 'keyring': return <><h2>클래식 키링</h2><div className="product-detail__hero"><ClassicKeyring/></div><div className="memory__card"><p>딥브라운 봉투 디자인</p><p>투명 아크릴 3mm · 약 50 × 56mm</p><p>QR 안내 카드는 별도 동봉 예정</p></div></>;
    case 'connection': return <><h2>키링과 추억을 확인해요</h2><div className="memory__preview-pair"><div className="product-detail__hero memory__keyring-preview"><ClassicKeyring/></div><div className="memory__card"><p className="memory__eyebrow">MEMORY</p><h3>{memoryTitle}</h3><MockPlayer/></div></div><p>실제 NFC 연결은 아직 진행되지 않았어요.</p></>;
    case 'order': return <><h2>제작 정보를 확인해요</h2><div className="memory__card"><p>상품: NFC 클래식 키링</p><p>콘텐츠: {memoryTitle}</p><p>수량: 1개</p><p>가격: 확인 중</p></div><p>주문·결제는 진행되지 않아요.</p></>;
    case 'albumPlayback': return <><p className="memory__eyebrow">RE · ALBUM</p><h2>우리 가족의 추억</h2><p>키링을 태그하면 열릴 앨범 화면 예시예요.</p><img className="demo__letter-image" src={tutorial4} alt="예시 앨범" /><div className="memory__card"><p>이 이미지는 시연용입니다. 실제 보관함과 외부 재생 주소는 아직 연결되지 않았어요.</p></div></>;
    case 'playback': return <><p className="memory__eyebrow">RE · MEMORY</p><h2>{memoryTitle}</h2><p>언제나 네 편이라는 걸 잊지 마.</p><MockPlayer/><p>태그 후 열리는 재생 화면의 예시예요.</p></>;
    default:return null;
  }
}
export default function DemoWalkthrough() {
  const [params] = useSearchParams();
  const [product,setProduct] = useState(params.get('product') === 'nfc-keyring' ? 'keyring' : 'letter');
  const [index,setIndex] = useState(0);
  const [bookTitle,setBookTitle] = useState('우리 가족의 편지들');
  const [memoryTitle,setMemoryTitle] = useState('엄마가 남겨준 한마디');
  const steps = product === 'letter' ? letterSteps : keyringSteps;
  const changeProduct = value => {setProduct(value);setIndex(0);};
  const go = value => {setIndex(value);window.scrollTo(0,0);};
  return <main className="memory demo"><header className="memory__header"><Link to={product === 'letter' ? '/product/letter-book' : '/product/nfc-keyring'} aria-label="상품 상세로 돌아가기">‹</Link><h1>제작 과정 미리보기</h1><span /></header><div className="memory__body"><div className="demo__notice"><strong>개발용 시연 모드</strong><p>모든 내용은 예시예요. 실제 초안 저장, 업로드, OCR, NFC 연결, 주문은 실행되지 않아요.</p></div><div className="demo__tabs"><button type="button" aria-pressed={product === 'letter'} onClick={() => changeProduct('letter')}>서간집</button><button type="button" aria-pressed={product === 'keyring'} onClick={() => changeProduct('keyring')}>NFC 키링</button></div><label className="memory__field">원하는 화면으로 이동<select value={index} onChange={event => go(Number(event.target.value))}>{steps.map((step,i) => <option value={i} key={step.id}>{i+1}. {step.title}</option>)}</select></label><div className="memory__stepper" aria-label={`${index+1} / ${steps.length}`}><span className="is-done" style={{flex:index+1}}/><span style={{flex:Math.max(steps.length-index-1,0)}}/></div><p className="memory__step-label">{index+1} / {steps.length} · {steps[index].title}</p><DemoContents step={steps[index]} bookTitle={bookTitle} setBookTitle={setBookTitle} memoryTitle={memoryTitle} setMemoryTitle={setMemoryTitle}/><div className="memory__row demo__controls"><button type="button" className="memory__secondary" disabled={index===0} onClick={() => go(index-1)}>이전</button><button type="button" className="memory__primary" onClick={() => go(index===steps.length-1 ? 0 : index+1)}>{index===steps.length-1 ? '처음으로' : '다음'}</button></div></div></main>;
}
