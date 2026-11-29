import { useId, useState } from 'react';
import { CoverSurface } from './AlbumCover.jsx';
import { COVER_FONTS, COVER_PHOTO_SIZE, COVER_STYLES, COVER_TEXT_LIMIT, COVER_TEXT_SIZE, COVER_TITLE_ZOOM, defaultCoverCrop, withCoverDefaults } from './albumCover.js';
import { PhotoGrid, SubtleButton } from './AlbumStage2UI.jsx';
import './AlbumDesignPage.css';

export default function AlbumCoverEditor({ value, photos, onChange: set, renderPhoto, photoActions, titleLabel = '앨범 제목', fallbackTitle = '우리 가족의 사진첩', showEmpty = true }) {
  const id = useId();
  const [tab, setTab] = useState('style');
  const [selectedBox, setSelectedBox] = useState(null);
  const cover = withCoverDefaults(value);
  const photo = photos.find((item) => item.id === cover.photoId);
  const fullPhoto = cover.style === 'fullphoto';

  const selectBox = (box) => {
    setSelectedBox(box);
    if (box) setTab(box === 'title' ? 'title' : 'text');
  };
  const selectFont = (font, current, change) => (
    <button key={font.id} type="button" className={current === font.id ? 'is-selected' : ''} aria-pressed={current === font.id} onClick={() => change(font.id)}>
      <span style={{ fontFamily: font.family, fontWeight: font.weight }}>우리 가족</span>
      <small>{font.label}</small>
    </button>
  );

  return <>
    <div className="album-cover-stage">
      <CoverSurface value={cover} photo={photo} renderPhoto={renderPhoto} fallbackTitle={fallbackTitle}
        onChange={set} editable selectedBox={selectedBox} onSelectBox={selectBox} />
      <div className="album-cover-tabs" role="tablist" aria-label="표지 설정">
        {[['style', '스타일'], ['title', '제목'], ['text', '글상자'], ['photo', '사진']].map(([key, label]) => (
          <button key={key} type="button" role="tab" id={`${id}-${key}`} aria-selected={tab === key}
            aria-controls={`${id}-panel`} className={tab === key ? 'is-selected' : ''} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
    </div>
    <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}`} className="album-cover-panel">
      {tab === 'style' && <section className="album-stage__section">
        <h2>표지 스타일</h2>
        <div className="album-editor__cover-styles">
          {COVER_STYLES.map((style) => (
            <button key={style.id} type="button" className={`is-${style.id}${cover.style === style.id ? ' is-selected' : ''}`}
              aria-pressed={cover.style === style.id} aria-label={`${style.label}. ${style.description}`} onClick={() => set('style', style.id)}>
              <span className="album-cover-thumb">
                <CoverSurface value={{ ...cover, style: style.id }} photo={photo} renderPhoto={renderPhoto} fallbackTitle={fallbackTitle} showEmpty={showEmpty} />
              </span>
              <strong>{style.label}</strong>
            </button>
          ))}
        </div>
        <p className="album-stage__muted">{COVER_STYLES.find((item) => item.id === cover.style)?.description}</p>
      </section>}
      {tab === 'title' && <>
        <label className="album-stage__field">{titleLabel}<input maxLength={60} value={cover.title} onChange={(event) => set('title', event.target.value)} placeholder={fallbackTitle} /></label>
        <section className="album-stage__section">
          <h2>제목 글씨체</h2>
          <div className="album-editor__font-list" role="group" aria-label="제목 글씨체">
            {COVER_FONTS.map((font) => selectFont(font, cover.font, (next) => set('font', next)))}
          </div>
          <label className="album-cover-texts__size album-cover-title-zoom">제목 크기 <strong>{Math.round(cover.titleZoom * 100)}%</strong><input type="range" min={COVER_TITLE_ZOOM.min} max={COVER_TITLE_ZOOM.max} step="0.05" value={cover.titleZoom} onChange={(event) => set('titleZoom', Number(event.target.value))} /></label>
          <p className="album-editor__gesture-hint">표지 위의 제목을 끌어서 옮기고, 선택했을 때 보이는 모서리 동그라미를 끌어서 크기를 바꿀 수 있어요.</p>
          <div className="album-stage__actions"><SubtleButton onClick={() => { set('titleOffset', { x: 0, y: 0 }); set('titleZoom', 1); }}>제목 위치·크기 처음 상태로</SubtleButton></div></section>
      </>}
      {tab === 'text' && <section className="album-stage__section"><h2>추가 글상자</h2>
        <p className="album-stage__muted">표지에 글을 더 넣어 보세요. 표지 위에서 끌어 옮기고, 선택했을 때 보이는 모서리 동그라미를 끌어 크기를 바꿀 수 있어요. (최대 {COVER_TEXT_LIMIT}개)</p>
        <div className="album-cover-texts">{cover.texts.map((item, index) => {
          const update = (patch) => set('texts', cover.texts.map((t) => (t.id === item.id ? { ...t, ...patch } : t)));
          return <div key={item.id} className={`album-cover-texts__item${selectedBox === item.id ? ' is-selected' : ''}`}>
            <label>글상자 {index + 1}<input maxLength="40" value={item.text} onFocus={() => setSelectedBox(item.id)} onChange={(event) => update({ text: event.target.value })} placeholder="표지에 넣을 글을 적어 주세요" /></label>
            <label className="album-cover-texts__size">글자 크기 <strong>{Math.round((item.size / COVER_TEXT_SIZE.default) * 100)}%</strong><input type="range" min={COVER_TEXT_SIZE.min} max={COVER_TEXT_SIZE.max} step="0.5" value={item.size} onFocus={() => setSelectedBox(item.id)} onChange={(event) => update({ size: Number(event.target.value) })} /></label>
            <details className="album-cover-texts__font-details">
              <summary>글씨체 <strong>{item.font ? COVER_FONTS.find((f) => f.id === item.font)?.label : '제목과 같게'}</strong></summary>
              <div className="album-editor__font-list album-cover-texts__fonts" role="group" aria-label={`글상자 ${index + 1} 글씨체`}>
                <button type="button" className={!item.font ? 'is-selected' : ''} aria-pressed={!item.font} onClick={() => update({ font: null })}><span>제목과 같게</span></button>
                {COVER_FONTS.map((font) => selectFont(font, item.font, (next) => update({ font: next })))}
              </div>
            </details>
            <SubtleButton onClick={() => { set('texts', cover.texts.filter((t) => t.id !== item.id)); if (selectedBox === item.id) setSelectedBox(null); }}>삭제</SubtleButton>
          </div>;
        })}</div>
        <div className="album-stage__actions"><SubtleButton disabled={cover.texts.length >= COVER_TEXT_LIMIT} onClick={() => { const id = `text-${Date.now().toString(36)}`; set('texts', [...cover.texts, { id, text: '추가 글', x: 50, y: 82 - cover.texts.length * 6, size: COVER_TEXT_SIZE.default }]); setSelectedBox(id); }}>+ 글상자 추가</SubtleButton></div></section>}
      {tab === 'photo' && <section className="album-stage__section"><h2>표지 사진</h2><PhotoGrid photos={photos} selectedIds={cover.photoId ? [cover.photoId] : []} onToggle={(id) => set('photoId', id)} />
        {photoActions}
        <div className="album-editor__fit-toggle" role="group" aria-label="표지 사진 맞춤 방식">
          <button type="button" className={cover.crop.fit !== 'contain' ? 'is-selected' : ''} aria-pressed={cover.crop.fit !== 'contain'} onClick={() => set('crop', { ...cover.crop, fit: 'cover' })}>꽉 채우기</button>
          <button type="button" className={cover.crop.fit === 'contain' ? 'is-selected' : ''} aria-pressed={cover.crop.fit === 'contain'} onClick={() => set('crop', { ...defaultCoverCrop, fit: 'contain' })}>전체 보이기</button>
        </div>
        <div className="album-editor__crop-controls">{[['photoSize', '전체 크기'], ['photoWidth', '가로(좌우) 크기'], ['photoHeight', '세로(상하) 크기']].map(([field, label]) => <label key={field}>{label} <strong>{fullPhoto ? '표지 전체' : `${cover[field]}%`}</strong><input type="range" min={COVER_PHOTO_SIZE.min} max={COVER_PHOTO_SIZE.max} step="5" disabled={fullPhoto} value={cover[field]} onChange={(event) => set(field, Number(event.target.value))} /></label>)}</div>
        {fullPhoto && <p className="album-stage__muted">'포토 풀' 스타일은 사진이 표지 전체를 채워서 크기를 따로 바꿀 수 없어요.</p>}
        <p className="album-editor__gesture-hint">위 표지의 사진을 꾹 누른 채 끌면 표지 안에서 사진 위치가 옮겨지고, 그냥 끌면 사진 속 보이는 부분이 바뀌어요. 마우스 휠이나 두 손가락으로 확대·축소할 수 있어요.</p>
        <div className="album-stage__actions"><SubtleButton disabled={!cover.photoId} onClick={() => { set('crop', defaultCoverCrop); set('photoOffset', { x: 0, y: 0 }); set('photoSize', 100); set('photoWidth', 100); set('photoHeight', 100); }}>사진 크기·위치 처음 상태로</SubtleButton></div></section>}
    </div>
  </>;
}
