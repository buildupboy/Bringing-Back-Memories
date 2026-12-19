import { LetterStory } from './LetterStory.jsx';
import { letterPaper } from './letterPaper.js';
import HandwrittenText from './HandwrittenText.jsx';
import './letterPaper.css';

export default function LetterPage({ letter, isClassic, chapter, previousChapter, bookFontSize, book }) {
  return <section className={`memory__card memory__page--${!isClassic && letter.layout === '텍스트 먼저' ? 'text-first' : 'photo-first'}`}>
    <div className="memory__page-heading">{chapter && chapter !== previousChapter && <p className="memory__eyebrow">{chapter}의 편지</p>}<h2>{letter.title}</h2>{!['일반 사진', '이야기', 'QR'].includes(letter.type) && <p>{letter.author || '작성자 미입력'} {letter.date && `· ${letter.date}`}</p>}</div>
    {letter.qr && <div className="letter-qr"><img src={letter.qr.data} alt={`${letter.title} QR 코드`} /><p>{letter.qr.kind === 'voice' ? '목소리를 들어 보세요' : '동영상을 확인해 보세요'}</p><a href={letter.qr.url} target="_blank" rel="noreferrer">재생 화면 열기</a></div>}
    <LetterStory label="편지 앞 이야기" text={letter.storyBefore} before />
    {letter.handwritingPages?.length ? letter.handwritingPages.map((file, i) => file.transparentData ? <div className={`letter-handwriting-page letter-paper--${letterPaper(book, letter)}`} key={i}><img className="memory__image" src={file.transparentData} alt={`${letter.title} 손글씨 ${i + 1}쪽`} /></div> : <img className="memory__image" src={file.data} alt={`${letter.title} 손글씨 ${i + 1}쪽`} key={i} />) : <>{letter.inclusion !== '텍스트만' && (letter.files || []).map((file, i) => <img className="memory__image" src={file.data} alt={`${letter.title} ${i + 1}쪽`} key={i} />)}
    {letter.inclusion !== '원본만' && <div className={`memory__page-text letter-paper--${letterPaper(book, letter)} ${!isClassic && letter.font === '손글씨체' ? 'memory__serif' : ''}`} style={{ fontSize: (!isClassic && (letter.fontSize === '크게' || (!letter.fontSize || letter.fontSize === '책 설정 따름') && bookFontSize === '크게')) ? '18px' : '14px' }}><p className="memory__story-label">{letter.type === '이야기' ? '이야기' : '편지 원문'}</p><p className="memory__pre"><HandwrittenText text={letter.text || '입력된 내용이 없습니다.'} glyphs={letter.handwriting?.glyphs} /></p></div>}</>}
    {(letter.relatedPhotos || []).map((photo, i) => <figure className="memory__page-photo" key={i}><img className="memory__image" src={photo.data} alt={photo.caption || `관련 사진 ${i+1}`} />{photo.caption && <figcaption>{photo.caption}</figcaption>}</figure>)}
    <LetterStory label="편지 뒤 이야기" text={letter.storyAfter} />
    {letter.status === '수거 접수 예정' && <p>실물 원본 수거 접수 예정</p>}
  </section>;
}
