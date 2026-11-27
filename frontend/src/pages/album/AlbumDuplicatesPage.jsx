import { useEffect, useState } from 'react';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, getDuplicateGroups, useAlbumDraft } from './albumDraft.js';
import { EmptyPhotos, PhotoImage, SubtleButton } from './AlbumStage2UI.jsx';
import { computeSimilarHash, getSimilarGroups } from './albumSimilarity.js';

export default function AlbumDuplicatesPage() {
  const navigate = useNavigate();
  const { photos, excludedIds } = useAlbumDraft();
  const groups = getDuplicateGroups(photos);
  const [choices, setChoices] = useState(() => Object.fromEntries(groups.map(([key, items]) => [
    key,
    items.some((photo) => excludedIds.includes(photo.id)) ? items.find((photo) => !excludedIds.includes(photo.id))?.id || '' : '',
  ])));
  const similarGroups = getSimilarGroups(photos);
  // 비슷한 사진 그룹: 남길 사진 하나(그 사진의 duplicateKey)를 고르거나 '모두 남기기'(기본값)를 고른다.
  const [similarChoices, setSimilarChoices] = useState(() => Object.fromEntries(similarGroups.map((group) => {
    const keptReps = group.reps.filter((rep) => photos.some((photo) => photo.duplicateKey === rep.duplicateKey && !excludedIds.includes(photo.id)));
    return [group.key, keptReps.length === 1 && keptReps.length < group.reps.length ? keptReps[0].duplicateKey : 'all'];
  })));
  const [checking, setChecking] = useState(false);
  const allChosen = groups.every(([key]) => choices[key]);

  // 예전에 올려서 지문이 없는 사진은 여기서 지문을 채운다.
  useEffect(() => {
    const missing = photos.filter((photo) => !photo.similarHash && photo.file);
    if (!missing.length) return undefined;
    let cancelled = false;
    setChecking(true);
    Promise.all(missing.map(async (photo) => [photo.id, await computeSimilarHash(photo.file)])).then((entries) => {
      if (!cancelled) albumDraft.setSimilarHashes(Object.fromEntries(entries.filter(([, hash]) => hash)));
    }).finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, [photos.length]); // eslint-disable-line react-hooks/exhaustive-deps

  function finish() {
    if (!allChosen) return;
    // 적용 순서: ① 비슷한 사진 "모두 남기기"로 되돌리기 → ② 같은 파일 정리 → ③ 비슷한 사진에서 한 장만 남기기.
    // 이 순서여야 같은 파일 선택이 되돌려지지 않고, 비슷한 사진 선택이 같은 파일 선택보다 우선한다.
    const memberKeysOf = (group) => group.reps.map((rep) => rep.duplicateKey);
    similarGroups.filter((group) => similarChoices[group.key] === 'all').forEach((group) => albumDraft.keepAllSimilar(memberKeysOf(group)));
    groups.forEach(([key]) => albumDraft.keepDuplicate(key, choices[key]));
    similarGroups.filter((group) => similarChoices[group.key] !== 'all').forEach((group) => albumDraft.keepSimilar(memberKeysOf(group), similarChoices[group.key]));
    navigate('/album/photos');
  }

  const exactSection = groups.length > 0 && (
    <section className="album-stage__section">
      <h2>완전히 같은 사진 <small className="album-stage__muted">{groups.length}그룹</small></h2>
      <p className="album-stage__muted">파일 내용이 똑같은 사진이에요. 앨범에 남길 한 장을 골라 주세요.</p>
      <div className="album-stage__actions"><SubtleButton disabled={groups.every(([key, items]) => choices[key] === items[0].id)} onClick={() => setChoices((current) => ({ ...current, ...Object.fromEntries(groups.map(([key, items]) => [key, items[0].id])) }))}>같은 사진 자동으로 정리하기</SubtleButton></div>
      <p className="album-stage__muted">자동으로 정리하면 먼저 모은 사진 한 장만 남아요. 내용이 완전히 같아서 어느 쪽을 남겨도 똑같아요.</p>
      {groups.map(([key, items], index) => (
        <div key={key} className="album-stage__duplicate album-stage__card">
          <h2>같은 사진 {index + 1}</h2>
          <p>{items[0].source === 'demo' ? '예시 사진 그룹이에요.' : items[0].duplicateType === 'possible-file' ? '파일 정보가 같은 후보예요. 내용을 확인해 주세요.' : '파일 내용이 같은 사진이에요.'}</p>
          <div className="album-stage__duplicate-list">
            {items.map((photo) => <button key={photo.id} type="button" className={`album-stage__duplicate-option${choices[key] === photo.id ? ' is-selected' : ''}`} aria-pressed={choices[key] === photo.id} onClick={() => setChoices((current) => ({ ...current, [key]: photo.id }))}><PhotoImage photo={photo} /><span>{photo.name}</span><strong>{choices[key] === photo.id ? '✓ 유지할 사진' : '이 사진 유지'}</strong></button>)}
          </div>
        </div>
      ))}
    </section>
  );

  const similarSection = similarGroups.length > 0 && (
    <section className="album-stage__section">
      <h2>아주 비슷한 사진 <small className="album-stage__muted">{similarGroups.length}그룹</small></h2>
      <p className="album-stage__muted">크기나 화질만 다른 같은 사진일 수 있어요. 하나만 남기거나, 다른 사진이면 모두 남길 수 있어요.</p>
      {similarGroups.map((group, index) => {
        const choice = similarChoices[group.key];
        return (
          <div key={group.key} className="album-stage__duplicate album-stage__card">
            <h2>비슷한 사진 {index + 1}</h2>
            <p>비슷한 사진이에요. 크기나 화질이 달라 보여요.</p>
            <div className="album-stage__duplicate-list">
              {group.reps.map((photo) => <button key={photo.id} type="button" className={`album-stage__duplicate-option${choice === photo.duplicateKey ? ' is-selected' : ''}`} aria-pressed={choice === photo.duplicateKey} onClick={() => setSimilarChoices((current) => ({ ...current, [group.key]: photo.duplicateKey }))}><PhotoImage photo={photo} /><span>{photo.name}{photo.width ? ` · ${photo.width}×${photo.height}` : ''}</span><strong>{choice === photo.duplicateKey ? '✓ 이 사진만 유지' : '이 사진만 유지'}</strong></button>)}
            </div>
            <SubtleButton onClick={() => setSimilarChoices((current) => ({ ...current, [group.key]: 'all' }))}>{choice === 'all' ? '✓ 모두 남기기' : '모두 남기기'}</SubtleButton>
          </div>
        );
      })}
    </section>
  );

  return (
    <AlbumPage title="중복 사진 확인" intro="같은 사진과 비슷한 사진을 비교하고 앨범에 남길 사진을 골라 주세요." onBack={() => navigate('/album/collect')} footer={<AlbumButton disabled={!allChosen} onClick={finish}>중복 후보 정리 완료</AlbumButton>}>
      <div className="album-stage__summary"><span>전체 수집 사진</span><strong>{photos.length}장</strong></div>
      <div className="album-stage__summary"><span>완전히 같은 사진</span><strong>{groups.length ? `${groups.length}그룹` : '없음'}</strong></div>
      <div className="album-stage__summary"><span>아주 비슷한 사진</span><strong>{similarGroups.length ? `${similarGroups.length}그룹` : '없음'}</strong></div>
      <p className="album-flow__note">{checking ? '비슷한 사진을 찾는 중이에요…' : '앨범에서만 빠지고, 올린 사진은 지워지지 않아요.'}</p>
      {exactSection}
      {similarSection}
      {!groups.length && !similarGroups.length && <EmptyPhotos title="중복된 사진이 없어요" description={photos.length ? '모은 사진을 그대로 앨범 수록 후보로 사용할 수 있어요.' : '사진을 먼저 추가해 주세요.'} />}
      <SubtleButton onClick={() => navigate('/album/collect')}>사진 더 모으기</SubtleButton>
    </AlbumPage>
  );
}
