import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, getDuplicateGroups, useAlbumDraft } from './albumDraft.js';
import { EmptyPhotos, PhotoImage, SubtleButton } from './AlbumStage2UI.jsx';

export default function AlbumDuplicatesPage() {
  const navigate = useNavigate();
  const { photos, excludedIds } = useAlbumDraft();
  const groups = getDuplicateGroups(photos);
  const [choices, setChoices] = useState(() => Object.fromEntries(groups.map(([key, items]) => [
    key,
    items.some((photo) => excludedIds.includes(photo.id)) ? items.find((photo) => !excludedIds.includes(photo.id))?.id || '' : '',
  ])));
  const candidateCount = groups.reduce((total, [, items]) => total + items.length - 1, 0);
  const allChosen = groups.every(([key]) => choices[key]);

  function finish() {
    if (!allChosen) return;
    groups.forEach(([key]) => albumDraft.keepDuplicate(key, choices[key]));
    navigate('/album/photos');
  }

  return (
    <AlbumPage title="중복 사진 확인" intro="같은 사진을 비교하고 앨범에 남길 한 장을 직접 골라 주세요." onBack={() => navigate('/album/collect')} footer={<AlbumButton disabled={!allChosen} onClick={finish}>중복 후보 정리 완료</AlbumButton>}>
      <div className="album-stage__summary"><span>전체 수집 사진</span><strong>{photos.length}장</strong></div>
      <div className="album-stage__summary"><span>중복 후보 그룹 · 제외 가능 사진</span><strong>{groups.length}그룹 · {candidateCount}장</strong></div>
      <p className="album-flow__note">실제 파일은 내용이 완전히 같은 경우를 확인합니다. 브라우저에서 해시를 사용할 수 없을 때는 파일 정보가 같은 사진을 후보로 표시해요. 비슷한 구도 분석은 아직 지원하지 않아요. 원본 파일은 삭제되지 않습니다.</p>
      {groups.length ? groups.map(([key, items], index) => (
        <section key={key} className="album-stage__duplicate album-stage__card">
          <h2>중복 후보 {index + 1}</h2>
          <p>{items[0].source === 'demo' ? '체험용 예시 그룹이에요.' : items[0].duplicateType === 'possible-file' ? '파일 정보가 같은 후보예요. 내용을 확인해 주세요.' : '파일 내용이 같은 사진이에요.'}</p>
          <div className="album-stage__duplicate-list">
            {items.map((photo) => <button key={photo.id} type="button" className={`album-stage__duplicate-option${choices[key] === photo.id ? ' is-selected' : ''}`} aria-pressed={choices[key] === photo.id} onClick={() => setChoices((current) => ({ ...current, [key]: photo.id }))}><PhotoImage photo={photo} /><span>{photo.name}</span><strong>{choices[key] === photo.id ? '✓ 유지할 사진' : '이 사진 유지'}</strong></button>)}
          </div>
        </section>
      )) : <EmptyPhotos title="중복된 사진이 없어요" description={photos.length ? '모은 사진을 그대로 앨범 수록 후보로 사용할 수 있어요.' : '사진을 먼저 추가해 주세요.'} />}
      <SubtleButton onClick={() => navigate('/album/collect')}>사진 더 모으기</SubtleButton>
    </AlbumPage>
  );
}
