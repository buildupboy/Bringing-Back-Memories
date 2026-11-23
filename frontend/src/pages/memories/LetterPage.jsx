import LetterMedia from './LetterMedia.jsx';
import { LetterStory } from './LetterStory.jsx';

export default function LetterPage({ letter, isClassic, chapter, previousChapter, bookFontSize }) {
  return <section className={`memory__card memory__page--${!isClassic && letter.layout === '텍스트 먼저' ? 'text-first' : 'photo-first'}`}>
    <div className="memory__page-heading">{chapter && chapter !== previousChapter && <p className="memory__eyebrow">{chapter}의 편지</p>}<h2>{letter.title}</h2><p>{letter.author || '작성자 미입력'} {letter.date && `· ${letter.date}`}</p></div>
    <LetterStory label="편지 앞 이야기" text={letter.storyBefore} before />
    {letter.inclusion !== '텍스트만' && (letter.files || []).map((file, i) => <img className="memory__image" src={file.data} alt={`${letter.title} ${i + 1}쪽`} key={i} />)}
    {letter.inclusion !== '원본만' && <div className={`memory__page-text ${!isClassic && letter.font === '손글씨체' ? 'memory__serif' : ''}`} style={{ fontSize: (!isClassic && (letter.fontSize === '크게' || (!letter.fontSize || letter.fontSize === '책 설정 따름') && bookFontSize === '크게')) ? '18px' : '14px' }}><p className="memory__story-label">편지 원문</p><p className="memory__pre">{letter.text || '입력된 내용이 없습니다.'}</p></div>}
    {(letter.relatedPhotos || []).map((photo, i) => <figure className="memory__page-photo" key={i}><img className="memory__image" src={photo.data} alt={photo.caption || `관련 사진 ${i+1}`} />{photo.caption && <figcaption>{photo.caption}</figcaption>}</figure>)}
    <LetterStory label="편지 뒤 이야기" text={letter.storyAfter} />
    {letter.qrRequested && <div className="memory__qr-note"><strong>편지와 함께할 음성·영상</strong>{letter.qrMedia ? <LetterMedia media={letter.qrMedia} /> : <p>연결할 음성이나 영상을 아직 선택하지 않았어요.</p>}<p>QR은 재생 페이지 주소가 준비된 뒤 생성돼요.</p></div>}
    {letter.status === '수거 접수 예정' && <p>실물 원본 수거 접수 예정</p>}
  </section>;
}
