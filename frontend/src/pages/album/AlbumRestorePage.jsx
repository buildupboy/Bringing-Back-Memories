import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { EmptyPhotos, PhotoGrid, PhotoImage, PhotoViewer, SubtleButton } from './AlbumStage2UI.jsx';
import { RESTORE_OPTIONS, getAlbumPhotos, getRestoreTargets, isRestorationRequested } from './albumRestoration.js';
import './AlbumRestorePage.css';

const PROCESS_NOTE = '선택한 사진은 제작 신청 후 AI 복원과 전문가 검수를 거쳐 최종 보정됩니다. 필요한 경우 전문가가 추가로 보정하며, 최종 결과는 별도로 확인할 수 있습니다.';

function EmptySelection() {
  const navigate = useNavigate();
  return <AlbumPage title="복원 요청 사진이 없어요" intro="앨범에 담을 사진부터 선택해 주세요." onBack={() => navigate('/album/restore/select')}><SubtleButton onClick={() => navigate('/album/restore/select')}>복원 대상 선택하기</SubtleButton></AlbumPage>;
}

function RestoreSelect() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const photos = getAlbumPhotos(draft);
  const selected = draft.restoration.targetIds.filter((id) => photos.some((photo) => photo.id === id));
  const [preview, setPreview] = useState(null);
  const toggle = (id) => albumDraft.setRestoreTargets(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  const skip = () => { albumDraft.skipRestoration(); navigate('/album/restore/done'); };
  return <AlbumPage title="AI 복원을 요청할 사진" intro="제작 신청 후 복원을 희망하는 사진을 여러 장 선택해 주세요." onBack={() => navigate('/album/restore')} footer={<div className="album-restore__footer-actions"><AlbumButton disabled={!selected.length} onClick={() => navigate('/album/restore/options')}>선택한 {selected.length}장 · 옵션 선택</AlbumButton><SubtleButton disabled={!photos.length} onClick={skip}>복원 요청 없이 계속하기</SubtleButton></div>}>
    <p className="album-flow__note">현재는 사진을 복원하지 않아요. 요청할 사진과 옵션만 저장하며, 앨범에는 원본 사진을 사용해요.</p>
    <div className="album-stage__summary"><span>앨범 수록 사진 {photos.length}장</span><strong>복원 후보 {selected.length}장</strong></div>
    {photos.length ? <><div className="album-stage__actions"><SubtleButton disabled={selected.length === photos.length} onClick={() => albumDraft.setRestoreTargets(photos.map((photo) => photo.id))}>전체 선택</SubtleButton><SubtleButton disabled={!selected.length} onClick={() => albumDraft.setRestoreTargets([])}>전체 해제</SubtleButton></div><PhotoGrid photos={photos} selectedIds={selected} onToggle={toggle} onPreview={setPreview} /></> : <EmptyPhotos title="앨범에 담을 사진이 없어요" description="먼저 앨범 수록 사진을 선택해 주세요." />}
    {!photos.length && <SubtleButton onClick={() => navigate('/album/photos')}>앨범 사진 선택하기</SubtleButton>}
    <PhotoViewer photo={preview} onClose={() => setPreview(null)} />
  </AlbumPage>;
}

function RestoreOptions() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const targets = getRestoreTargets(draft);
  if (!targets.length) return <EmptySelection />;
  return <AlbumPage title="AI 복원 요청 옵션" intro="복원을 희망하는 사진에 적용할 내용을 골라 주세요." onBack={() => navigate('/album/restore/select')} footer={<AlbumButton disabled={!draft.restoration.options.length} onClick={() => navigate('/album/restore/review')}>복원 요청 내용 확인하기</AlbumButton>}>
    <div className="album-stage__summary"><span>복원 후보</span><strong>{targets.length}장</strong></div>
    <div className="album-restore__strip">{targets.map((photo) => <div key={photo.id} className="album-restore__strip-item"><PhotoImage photo={photo} /><span>{draft.photoInfo[photo.id]?.title || photo.name}</span></div>)}</div>
    <section className="album-stage__section"><h2>요청할 보정 내용</h2><div className="album-restore__options">{RESTORE_OPTIONS.map((option) => <label key={option.id} className={`album-restore__option${draft.restoration.options.includes(option.id) ? ' is-selected' : ''}`}><input type="checkbox" checked={draft.restoration.options.includes(option.id)} onChange={(event) => albumDraft.setRestoreOption(option.id, event.target.checked)} /><span><strong>{option.title}</strong><small>{option.description}</small></span></label>)}</div></section>
    <p className="album-flow__note">선택한 옵션은 제작 요청 내용으로만 저장돼요. 지금은 AI 모델이나 전문가 검수와 연결되지 않았어요.</p>
  </AlbumPage>;
}

function RestoreExamples() {
  const navigate = useNavigate();
  return <AlbumPage title="복원 전후 사례" intro="복원된 결과가 어떤 모습인지 참고할 수 있는 공간이에요." onBack={() => navigate('/album/content')} footer={<AlbumButton onClick={() => navigate('/album/restore/select')}>AI 복원을 요청할 사진 선택하기</AlbumButton>}>
    <section className="album-stage__card"><h2>복원 사례 · 참고용</h2><p>다른 사진을 복원한 예시예요. 아래 사진은 앨범에 담은 사진이 아니며, 제작 신청 후 AI 복원과 전문가 검수를 거쳐 비슷하게 보정돼요.</p>
      {[['before.jpg', 'after.jpg'], ['before2.jpg', 'after2.jpg']].map(([before, after]) => <div key={before} className="album-restore__pair"><figure><img src={`/demo/restore/${before}`} alt="복원 전" /><figcaption>복원 전</figcaption></figure><figure><img src={`/demo/restore/${after}`} alt="복원 후" /><figcaption>복원 후</figcaption></figure></div>)}
    </section>
    <p className="album-flow__note">여기에 올린 사진은 복원되지 않았어요. 복원 요청과 별개로 원본 그대로 앨범에 배치됩니다.</p>
  </AlbumPage>;
}

function RestoreReview() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const targets = getRestoreTargets(draft);
  if (!targets.length) return <EmptySelection />;
  const photos = getAlbumPhotos(draft);
  const options = RESTORE_OPTIONS.filter((option) => draft.restoration.options.includes(option.id));
  const confirm = () => { if (albumDraft.confirmRestoration()) navigate('/album/restore/done'); };
  return <AlbumPage title="복원 요청 내용 확인" intro="선택한 사진은 복원 요청, 나머지 사진은 원본 그대로 사용해요." onBack={() => navigate('/album/restore/options')} footer={<AlbumButton disabled={!options.length} onClick={confirm}>요청 내용 확인 완료</AlbumButton>}>
    <section className="album-stage__section"><h2>선택한 옵션</h2><p className="album-stage__muted">{options.map((option) => option.title).join(' · ') || '옵션을 선택해 주세요.'}</p><SubtleButton onClick={() => navigate('/album/restore/options')}>옵션 수정하기</SubtleButton></section>
    <section className="album-stage__section"><h2>사진별 요청</h2><div className="album-restore__list">{photos.map((photo) => <article key={photo.id} className="album-restore__result-card album-stage__card"><div className="album-restore__result-row"><div className="album-restore__thumb"><PhotoImage photo={photo} /></div><div><strong>{draft.photoInfo[photo.id]?.title || photo.name}</strong><small>{isRestorationRequested(draft, photo.id) ? '복원 요청 · 제작 신청 후 처리' : '원본 그대로 사용'}</small></div></div></article>)}</div><SubtleButton onClick={() => navigate('/album/restore/select')}>복원 대상 다시 선택하기</SubtleButton></section>
    <p className="album-flow__note">{PROCESS_NOTE}</p>
  </AlbumPage>;
}

function RestoreDone() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const rest = draft.restoration;
  if (!rest.confirmed) return <EmptySelection />;
  const photos = getAlbumPhotos(draft);
  const requested = photos.filter((photo) => isRestorationRequested(draft, photo.id)).length;
  return <AlbumPage title="사진 복원 요청을 정리했어요" intro="현재 앨범에는 모든 사진의 원본을 사용해요." onBack={() => navigate(rest.skipped ? '/album/restore/select' : '/album/restore/review')} footer={<AlbumButton onClick={() => navigate('/album/design/spec')}>앨범 구성 시작하기</AlbumButton>}>
    <div className="album-restore__done-summary album-stage__card"><strong>앨범 수록 사진 {photos.length}장</strong><p>복원 요청 {requested}장 · 원본 그대로 사용 {photos.length - requested}장</p></div>
    <p className="album-flow__note">{requested ? PROCESS_NOTE : '복원 요청 없이 원본 사진으로 앨범을 준비해요. 실제 제작 신청은 아직 접수되지 않았어요.'}</p>
    <SubtleButton onClick={() => navigate('/album/restore/select')}>복원 대상 다시 보기</SubtleButton>
  </AlbumPage>;
}

export default function AlbumRestorePage({ step = 'examples' }) {
  if (step === 'select') return <RestoreSelect />;
  if (step === 'options') return <RestoreOptions />;
  if (step === 'examples') return <RestoreExamples />;
  if (step === 'review') return <RestoreReview />;
  if (step === 'done') return <RestoreDone />;
  return <RestoreSelect />;
}
