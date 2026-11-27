import { useState } from 'react';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { syncAlbum } from './albumSync.js';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { EmptyPhotos, PhotoGrid, PhotoViewer, SubtleButton } from './AlbumStage2UI.jsx';

export default function AlbumPhotosPage() {
  const navigate = useNavigate();
  const { photos, excludedIds, selectedIds, selectionComplete } = useAlbumDraft();
  const [preview, setPreview] = useState(null);
  const available = photos.filter((photo) => !excludedIds.includes(photo.id));
  const allSelected = available.length > 0 && available.every((photo) => selectedIds.includes(photo.id));

  function toggle(id) {
    albumDraft.setSelectedIds(selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id]);
  }

  return (
    <AlbumPage title="앨범에 담을 사진 고르기" intro="모은 사진 가운데 실제 앨범에 담을 사진을 선택해 주세요." onBack={() => navigate('/album/duplicates')} footer={<AlbumButton disabled={!selectedIds.length} onClick={() => { albumDraft.completeSelection(); syncAlbum(); navigate('/album/content'); }}>선택 완료 · {selectedIds.length}장</AlbumButton>}>
      <div className="album-stage__summary"><span>전체 {photos.length}장 · 중복 제외 {excludedIds.length}장</span><strong>{selectedIds.length}장 선택</strong></div>
      <div className="album-stage__actions"><SubtleButton disabled={!available.length || allSelected} onClick={() => albumDraft.setSelectedIds(available.map((photo) => photo.id))}>전체 선택</SubtleButton><SubtleButton disabled={!selectedIds.length} onClick={() => albumDraft.setSelectedIds([])}>전체 해제</SubtleButton></div>
      {available.length ? <PhotoGrid photos={available} selectedIds={selectedIds} onToggle={toggle} onPreview={setPreview} /> : <EmptyPhotos title="선택할 사진이 없어요" description="사진을 추가하거나 중복 사진 선택을 바꿔 주세요." />}
      {selectionComplete && <div className="album-flow__notice" role="status"><strong>{selectedIds.length}장을 앨범 수록 사진으로 선택했어요.</strong><p>다시 선택 완료를 누르면 추억 콘텐츠를 선택할 수 있어요.</p></div>}
      <div className="album-stage__actions"><SubtleButton onClick={() => navigate('/album/collect')}>사진 더 모으기</SubtleButton><SubtleButton onClick={() => navigate('/album/duplicates')}>중복 선택 다시 보기</SubtleButton></div>
      <PhotoViewer photo={preview} onClose={() => setPreview(null)} />
    </AlbumPage>
  );
}
