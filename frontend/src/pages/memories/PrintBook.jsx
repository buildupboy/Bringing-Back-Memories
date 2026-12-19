import { useEffect, useState } from 'react';
import { buildPrintLayout, imagePlacement, imageScale, PRINT_SPEC } from './printLayout.js';
import { inspectInteriorPdf } from './pdfInspection.js';
import HandwrittenText from './HandwrittenText.jsx';
import './PrintBook.css';

function loadImage(page) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      const width = image.naturalWidth;
      const height = image.naturalHeight;
      if (!width || !height) return resolve({ label: page.label, error: true });
      const scale = Math.min(118 / width, 165 / height) * imageScale(page.scale) / 100;
      const dpi = Math.round(25.4 / scale);
      resolve({ label: page.label, dpi });
    };
    image.onerror = () => resolve({ label: page.label, error: true });
    image.src = page.src;
  });
}

function loadGlyph(glyph) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve({ label: `손글씨 ${glyph.label}`, error: !image.naturalWidth || !image.naturalHeight });
    image.onerror = () => resolve({ label: `손글씨 ${glyph.label}`, error: true });
    image.src = glyph.data;
  });
}

function PrintPage({ page, index }) {
  return <section className={`print-book__page letter-paper--${page.paper || 'white'}`}>
    {page.type === 'text' && <div className="print-book__lines">{page.lines.map((line, i) => <div className="print-book__line" key={i}>{page.glyphs ? <HandwrittenText text={line || '\u00a0'} glyphs={page.glyphs} /> : (line || '\u00a0')}</div>)}</div>}
    {page.type === 'image' && <div className="print-book__image"><img src={page.src} alt={page.label} style={imagePlacement(page.scale, page.x, page.y)} /></div>}
    {page.type === 'qr' && <div className="print-book__qr"><p>{page.label}</p><img src={page.src} alt={`${page.label} QR 코드`} /><p>카메라로 스캔해 추억을 열어 보세요.</p></div>}
    {page.type !== 'blank' && <span className="print-book__number">{index + 1}</span>}
  </section>;
}

export default function PrintBook({ book, collapsible = false }) {
  const [layout, setLayout] = useState(null);
  const [images, setImages] = useState(null);
  const [current, setCurrent] = useState(0);
  const [pdfCheck, setPdfCheck] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLayout(null); setImages(null); setPdfCheck(null); setCurrent(0);
    async function prepare() {
      try {
        if (document.fonts?.ready) await document.fonts.ready;
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) throw new Error('이 브라우저에서는 인쇄 페이지를 계산할 수 없어요.');
        context.font = '10pt sans-serif';
        const next = buildPrintLayout(book, text => context.measureText(text).width);
        if (active) setLayout(next);
        const usedGlyphs = new Map();
        for (const page of next.pages) if (page.type === 'text' && page.glyphs) {
          const text = page.lines.join('').normalize('NFC');
          for (const glyph of page.glyphs) if (glyph?.label && glyph?.data && text.includes(glyph.label.normalize('NFC'))) usedGlyphs.set(glyph.label.normalize('NFC'), glyph);
        }
        const imageResults = await Promise.all([...next.pages.filter(page => page.type === 'image' || page.type === 'qr').map(page => page.type === 'qr' ? loadGlyph({ label: page.label, data: page.src }) : loadImage(page)), ...Array.from(usedGlyphs.values(), loadGlyph)]);
        if (active) setImages(imageResults);
      } catch (error) {
        if (active) { setLayout({ pages: [], usedPages: 0, blankPages: 0, errors: [error.message || '인쇄 페이지를 만들지 못했어요.'] }); setImages([]); }
      }
    }
    prepare();
    return () => { active = false; };
  }, [book]);

  async function checkPdf(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPdfBusy(true); setPdfCheck(null);
    try {
      if (file.size > 100 * 1024 * 1024) throw new Error('PDF 검사는 100MB 이하 파일만 지원해요.');
      setPdfCheck(await inspectInteriorPdf(await file.arrayBuffer()));
    } catch (error) { setPdfCheck({ issues: [file.size > 100 * 1024 * 1024 ? error.message : 'PDF를 읽지 못했어요. 파일 형식이나 암호 설정을 확인해 주세요.'] }); }
    finally { setPdfBusy(false); }
  }

  const invalidImages = images?.filter(item => item.error) || [];
  const lowResolution = images?.filter(item => !item.error && Number.isFinite(item.dpi) && item.dpi < 300) || [];
  const canPrint = layout && images && !layout.errors.length && !invalidImages.length;
  const page = layout?.pages[current];
  const controls = <section className="memory__card print-book__controls">
      <h3>인쇄 내지 · 32쪽</h3>
      {book.letters?.some(letter => letter.handwriting?.glyphs?.length) && <p>등록한 손글씨는 인쇄 내지에도 표시돼요. 등록하지 않은 글자는 기본 글씨로 표시됩니다.</p>}
      <p>편지와 사진을 내지 32쪽으로 나눠요. 남는 쪽은 빈 페이지로 채우며, 표지는 포함하지 않아요.</p>
      {!layout || !images ? <p role="status">인쇄 페이지와 이미지를 확인하고 있어요…</p> : <>
        <p>내용 {layout.usedPages}쪽 · 빈 페이지 {layout.blankPages}쪽 · 목표 {PRINT_SPEC.targetPages}쪽</p>
        {layout.errors.map(error => <p className="memory__error" role="alert" key={error}>{error}</p>)}
        {invalidImages.map(item => <p className="memory__error" role="alert" key={item.label}>{item.label}: 이미지를 읽을 수 없어요.</p>)}
        {lowResolution.map(item => <p className="memory__error" key={item.label}>{item.label}: 약 {item.dpi}dpi로, 권장 300dpi보다 낮아요.</p>)}
        {layout.pages.length > 0 && <details><summary>인쇄할 전체 내지 보기 · {layout.pages.length}쪽</summary><p>표지는 별도이며, 빈 쪽까지 실제 인쇄 순서로 표시해요.</p><div className="print-book__all-pages">{layout.pages.map((item, index) => <button type="button" key={index} className="print-book__thumbnail" aria-label={`인쇄 ${index + 1}쪽 보기`} onClick={() => setCurrent(index)}><PrintPage page={item} index={index} /><span>{index + 1}쪽</span></button>)}</div></details>}
        {layout.pages.length > 0 && <><label className="memory__field">페이지 확인<select value={current} onChange={event => setCurrent(Number(event.target.value))}>{layout.pages.map((item, index) => <option key={index} value={index}>{index + 1}쪽 · {item.type === 'blank' ? '빈 페이지' : item.type === 'image' || item.type === 'qr' ? item.label : '편지 글'}</option>)}</select></label><div className="print-book__preview">{page?.type === 'text' ? <pre className={`print-book__text-preview letter-paper--${page.paper}`}><HandwrittenText text={page.lines.join('\n')} glyphs={page.glyphs || []} /></pre> : page?.type === 'image' ? <div className={`print-book__preview-sheet letter-paper--${page.paper || 'white'}`}><div className="print-book__preview-area"><img src={page.src} alt={page.label} style={imagePlacement(page.scale, page.x, page.y)} /></div></div> : page?.type === 'qr' ? <div className={`print-book__preview-sheet letter-paper--${page.paper}`}><div className="print-book__qr-preview"><p>{page.label}</p><img src={page.src} alt={`${page.label} QR 코드`} /><p>카메라로 스캔해 추억을 열어 보세요.</p></div></div> : <p>빈 페이지</p>}</div></>}
      </>}
      <p>내지 작업 크기 158 × 220mm · A5 재단 148 × 210mm · 사방 도련 5mm. 인쇄 창에서 배율 100%, 여백 없음, 머리글·바닥글 끄기와 배경 그래픽 인쇄를 확인해 주세요.</p>
      <button type="button" className="memory__secondary" disabled={!canPrint} onClick={() => window.print()}>32쪽 내지 PDF 저장</button>
      <label className="memory__field">저장한 내지 PDF 검사<input type="file" accept="application/pdf,.pdf" disabled={pdfBusy} onChange={checkPdf} /></label>
      {pdfBusy && <p role="status">PDF를 확인하고 있어요…</p>}
      {pdfCheck && (pdfCheck.issues.length ? pdfCheck.issues.map(issue => <p role="alert" className="memory__error" key={issue}>{issue}</p>) : <p role="status">{pdfCheck.pageCount}쪽 모두 158 × 220mm 세로 크기로 확인됐어요.</p>)}
      <p>이 검사는 쪽수·크기·방향만 확인해요. 글꼴 포함, 색상, 이미지 품질, 실제 재단 및 업체 접수 가능 여부는 확인하지 않아요. 표지는 용지와 책등에 맞는 업체 템플릿으로 별도 제작해야 해요.</p>
      <a href="https://www2.redprinting.co.kr/ko/product/item/PR/PRBKOPR" target="_blank" rel="noreferrer">레드프린팅 파일 안내 보기</a>
    </section>;
  return <>
    {collapsible ? <details className="memory__backup-menu"><summary>인쇄 내지 미리보기와 PDF</summary>{controls}</details> : controls}
    {canPrint && <article className="print-book" aria-hidden="true">{layout.pages.map((item, index) => <PrintPage key={index} page={item} index={index} />)}</article>}
  </>;
}
