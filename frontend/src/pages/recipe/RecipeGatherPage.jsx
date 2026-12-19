// 함께 모으기 (레시피) — 사진첩 「함께 사진 모으기」·「사진 수집 현황」과 같은 화면 구성.
//   /recipe/gather         초대 주소 만들기 · 복사 · 공유
//   /recipe/gather/status  올라온 자료 현황 · 레시피에 담기
// 링크를 받은 가족은 로그인 없이 영상 · 녹음 · 손글씨 메모 사진을 올린다. (가족용 화면: RecipeJoinPage)
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createCollectInvite, fetchCollectBlob, fetchCollection, markCollectImported, removeCollectItem } from '../../api/recipeCollect.api.js';
import AlbumFlowFrame, { AlbumButton } from '../album/AlbumFlowFrame.jsx';
import { SubtleButton } from '../album/AlbumStage2UI.jsx';
import '../album/AlbumStage2.css';
import '../../components/common/ui.css';
import '../gather/GatherPage.css';
import { inviteUrl } from '../gather/useGather.js';
import { isTakenRecipeName, TAKEN_NAME_MESSAGE } from './mock.js';
import { useRecipe } from './RecipeContext.jsx';

const KIND_LABEL = { video: '영상', voice: '녹음', memo: '메모 사진', photo: '책에 넣을 사진' };
// 이 기기에서 만든 초대 주소를 레시피 이름별로 적어 둔다. (서버에는 주소 원문이 남지 않아 다시 보여주려고)
const TOKEN_KEY = 're.recipe.collect.invites';
const readSaved = () => { try { return JSON.parse(window.localStorage.getItem(TOKEN_KEY) || '{}') || {}; } catch { return {}; } };
const saveToken = (name, token) => {
  const all = { ...readSaved(), [name]: token };
  try { window.localStorage.setItem(TOKEN_KEY, JSON.stringify(all)); } catch { /* 저장할 수 없으면 이번에만 보여준다 */ }
  return all;
};
const formatDate = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };

async function copyText(value) {
  if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(value); return; }
  const field = document.createElement('textarea');
  field.value = value;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  if (!copied) throw new Error('복사할 수 없어요.');
}

// 올라온 자료의 작은 그림: 메모 사진은 사진, 영상은 첫 장면, 녹음은 소리 아이콘
function ItemThumb({ item }) {
  if (item.kind === 'memo' || item.kind === 'photo') return <img className="album-stage__image" src={item.url} alt={item.fileName || '메모 사진'} />;
  if (item.kind === 'video') return <video className="album-stage__image" src={`${item.url}#t=0.1`} preload="metadata" muted playsInline />;
  return <span className="album-stage__image-fallback" aria-hidden="true">🎙 녹음{item.duration ? ` ${Math.round(item.duration)}초` : ''}</span>;
}

// 크게 보기 — 사진첩의 사진 미리보기와 같은 창
function ItemViewer({ item, onClose }) {
  if (!item) return null;
  return (
    <div className="album-stage__viewer" role="dialog" aria-modal="true" aria-label="자료 미리보기" onClick={onClose}>
      <div className="album-stage__viewer-panel" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="album-stage__viewer-close" onClick={onClose}>닫기</button>
        {(item.kind === 'memo' || item.kind === 'photo') && <img className="album-stage__image" src={item.url} alt={item.fileName || '메모 사진'} />}
        {item.kind === 'video' && <video className="album-stage__image" src={item.url} controls autoPlay playsInline />}
        {item.kind === 'voice' && <audio src={item.url} controls autoPlay style={{ width: '100%' }} />}
        <p>{item.contributorName}님 · {KIND_LABEL[item.kind]}</p>
      </div>
    </div>
  );
}

export default function RecipeGatherPage({ status = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { addMemoPhoto, addExtraPhoto, addPickedVideos, setVoiceRecording, markSource, voice, recipeName, setRecipeName } = useRecipe();
  const name = recipeName.trim();
  const taken = isTakenRecipeName(name);
  const named = Boolean(name) && !taken; // 이미 있는 레시피 이름은 쓸 수 없다
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState({}); // { [itemId]: true } 레시피에 담을 자료
  const [saved, setSaved] = useState(readSaved); // { [레시피 이름]: 초대 토큰 }
  const [preview, setPreview] = useState(null); // 크게 보는 자료
  const [addedCount, setAddedCount] = useState(0); // 이 화면에서 레시피에 담은 자료 수

  // 레시피 이름이 바뀌면 그 레시피의 보관함(초대 주소 · 올라온 자료)으로 바뀐다.
  const load = useCallback(() => (named
    ? fetchCollection(name).then((result) => setData(result)).catch((reason) => setNotice(reason.message || '불러오지 못했어요.'))
    : Promise.resolve(setData(null))), [name, named]);
  useEffect(() => {
    setData(null); setPicked({}); setNotice('');
    const timer = setTimeout(load, 300); // 이름을 적는 동안에는 잠깐 기다렸다가 불러온다
    return () => clearTimeout(timer);
  }, [load]);

  const url = saved[name] && data?.invite ? inviteUrl(`/recipe-join/${encodeURIComponent(saved[name])}`) : '';
  const expired = data?.invite && new Date(data.invite.expiresAt) <= new Date();
  const items = data?.items ?? [];
  const chosen = items.filter((item) => picked[item.id]);
  const count = (kind) => items.filter((item) => item.kind === kind).length;
  const importedCount = items.filter((item) => item.imported).length;
  const people = data?.contributors ?? [];
  const barMax = Math.max(1, ...people.map((person) => person.count));

  async function makeInvite() {
    setBusy(true);
    try {
      const invite = await createCollectInvite(name);
      setSaved(saveToken(name, invite.token));
      await load();
      setNotice('초대 주소를 만들었어요. 이전 주소는 더 이상 쓸 수 없어요.');
    } catch (error) {
      setNotice(error.message || '초대 주소를 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally { setBusy(false); }
  }

  // 현황 화면에서 링크를 보낼 때, 이 기기에 주소가 없으면 새로 만든다.
  async function ensureUrl() {
    if (url) return url;
    if (!named) throw new Error('레시피 이름을 먼저 적어 주세요.');
    const invite = await createCollectInvite(name);
    setSaved(saveToken(name, invite.token));
    load();
    return inviteUrl(`/recipe-join/${encodeURIComponent(invite.token)}`);
  }

  async function copyInvite() {
    try { await copyText(await ensureUrl()); setNotice('초대 주소를 복사했어요.'); }
    catch { setNotice('자동 복사에 실패했어요. 주소를 길게 눌러 직접 복사해 주세요.'); }
  }

  async function shareInvite() {
    try {
      const target = await ensureUrl();
      if (navigator.share) {
        try { await navigator.share({ title: 'RE 레시피북 함께 모으기', text: '우리 가족 레시피를 함께 모아 주세요. 영상, 녹음, 손글씨 메모, 책에 넣을 사진을 올릴 수 있어요.', url: target }); setNotice('초대 주소 공유 창을 열었어요.'); }
        catch (error) { if (error.name !== 'AbortError') await copyInvite(); }
      } else await copyInvite();
    } catch (error) { setNotice(error.message || '초대 주소를 만들지 못했어요.'); }
  }

  async function remove(item) {
    try { await removeCollectItem(item.id); setPicked((p) => { const { [item.id]: _removed, ...rest } = p; return rest; }); await load(); } catch (error) { setNotice(error.message || '지우지 못했어요.'); }
  }

  // 고른 자료를 지금 만드는 레시피(이 기기에 저장되는 작성 내용)에 더한다. 녹음은 레시피 하나에 1개만 담긴다.
  async function importChosen() {
    setBusy(true);
    const done = [];
    let skippedVoice = false;
    try {
      const withBlob = await Promise.all(chosen.map(async (item) => ({ item, blob: await fetchCollectBlob(item.url) })));
      const fileOf = ({ item, blob }) => new File([blob], item.fileName || item.kind, { type: item.mimeType || blob.type });
      const videos = withBlob.filter((x) => x.item.kind === 'video');
      if (videos.length) { addPickedVideos(videos.map(fileOf)); markSource('video'); videos.forEach((x) => done.push(x.item.id)); }
      const memos = withBlob.filter((x) => x.item.kind === 'memo');
      if (memos.length) { memos.forEach((x) => addMemoPhoto(fileOf(x), `${x.item.contributorName}님 메모`)); markSource('memo'); memos.forEach((x) => done.push(x.item.id)); }
      // 책에 넣을 사진은 책의 사진 목록(내 레시피)에 들어간다
      const photos = withBlob.filter((x) => x.item.kind === 'photo');
      photos.forEach((x) => { addExtraPhoto(fileOf(x), `${x.item.contributorName}님 사진`); done.push(x.item.id); });
      const voices = withBlob.filter((x) => x.item.kind === 'voice');
      if (voices.length && !voice) {
        const [first] = voices;
        setVoiceRecording({ blob: fileOf(first), sec: Math.round(first.item.duration || 0), transcript: '' });
        markSource('voice');
        done.push(first.item.id);
      }
      skippedVoice = voices.length > 0 && (Boolean(voice) || voices.length > 1);
      if (done.length) { await markCollectImported(done); setAddedCount((n) => n + done.length); }
      setPicked({});
      await load();
      setNotice(`${done.length ? `${done.length}개를 레시피에 담았어요.` : ''}${skippedVoice ? ' 녹음은 레시피 하나에 1개만 담을 수 있어요.' : ''}`.trim());
    } catch (error) {
      setNotice(error.message || '자료를 가져오지 못했어요.');
    } finally { setBusy(false); }
  }

  const nameCard = (
      <section className="album-stage__card">
        <h2>{named ? `담을 레시피: ${recipeName.trim()}` : '담을 레시피'}</h2>
        <p>{named ? '고른 자료는 지금 만들고 있는 이 레시피에 더해져요.' : '아직 레시피 이름이 없어요. 이름을 적으면 그 레시피에 자료를 담을 수 있어요.'}</p>
        <label className="album-stage__field">레시피 이름
          <input maxLength="30" value={recipeName} onChange={(event) => setRecipeName(event.target.value)} placeholder="예) 할머니 김치찌개" />
        </label>
        {taken && <p className="album-stage__error" role="alert">{TAKEN_NAME_MESSAGE}</p>}
      </section>
  );

  const frame = { brand: 'RE · 레시피북', className: 'r-book-album', onBack: () => (status ? navigate('/recipe/gather', { replace: true, state: location.state }) : navigate(location.state?.from || '/recipe/new', { replace: true })) }; // 주소로 바로 들어와도 뒤로 갈 곳이 있도록 이동할 화면을 정해 둔다

  if (status) {
    return (
      <AlbumFlowFrame {...frame} title="자료 수집 현황" intro="함께 모은 자료를 확인하고 레시피에 담아 보세요."
        footer={chosen.length || !addedCount
          ? (
            <>
              <AlbumButton disabled={!chosen.length || busy || !named} onClick={importChosen}>{busy ? '담는 중…' : !named ? '레시피 이름을 먼저 적어 주세요' : chosen.length ? `${chosen.length}개 레시피에 담기` : '담을 자료를 골라 주세요'}</AlbumButton>
              <button type="button" className="album-stage__subtle-button" style={{ width: '100%', marginTop: 8 }} onClick={() => navigate('/recipe/collect')}>레시피로 돌아가기</button>
            </>
          )
          : <AlbumButton onClick={() => navigate('/recipe/collect')}>레시피로 돌아가기 ({addedCount}개 담음)</AlbumButton>}>
        {nameCard}
        <section className="card card--dark gather-hero">
          <p className="gather-hero__eyebrow on-dark-accent">{people.length}명이 함께 모았어요</p>
          <p className="gather-hero__total"><span className="gather-hero__num">{items.length}개</span><span className="on-dark-sub">올라왔어요</span></p>
          <div className="gather-hero__stats">
            <div className="gather-stat"><b>{count('video')}개</b><span>요리 영상</span></div>
            <div className="gather-stat"><b>{count('voice')}개</b><span>말로 설명한 녹음</span></div>
            <div className="gather-stat is-accent"><b>{count('memo') + count('photo')}개</b><span>메모 · 책 사진</span></div>
          </div>
        </section>

        <section className="card card--soft">
          <h2 className="card__title">함께할 사람에게 링크 보내기</h2>
          <p className="card__desc">가족 누구든, 앱을 안 깔아도 웹에서 영상 · 녹음 · 메모 · 책에 넣을 사진을 올릴 수 있어요</p>
          <div className="btn-row gather-share">
            <button type="button" className="btn btn--primary" onClick={shareInvite} disabled={busy}>카톡으로 보내기</button>
            <button type="button" className="btn btn--outline" onClick={copyInvite} disabled={busy}>링크 복사</button>
          </div>
          <button type="button" className="gather-share__manage" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left' }} onClick={() => navigate('/recipe/gather')}>참여자 · 링크 만료와 회수 관리 ›</button>
        </section>

        {people.length > 0 && (
          <section>
            <h2 className="section-title">누가 올렸나</h2>
            <div className="card gather-bars">
              {people.map((person) => (
                <div key={person.id} className="gather-bar">
                  <span className="gather-bar__name">{person.name}</span>
                  <span className="gather-bar__track"><span className="gather-bar__fill" style={{ width: `${(person.count / barMax) * 100}%` }} /></span>
                  <span className="gather-bar__count">{person.count}개</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="album-stage__section">
          <h2>올라온 자료{importedCount > 0 ? ` · 레시피에 담은 ${importedCount}개` : ''}</h2>
          {items.length ? (
            <div className="album-stage__grid">
              {items.map((item) => {
                const selected = Boolean(picked[item.id]);
                const label = `${item.contributorName}님 ${KIND_LABEL[item.kind]}`;
                return (
                  <div key={item.id} className={`album-stage__tile${selected ? ' is-selected' : ''}`}>
                    <button type="button" className="album-stage__tile-main" onClick={() => setPicked((p) => ({ ...p, [item.id]: !p[item.id] }))} aria-pressed={selected} aria-label={`${label}${selected ? ', 선택됨' : ''}`}>
                      <ItemThumb item={item} />
                      <span className="album-stage__tile-check" aria-hidden="true">{selected ? '✓' : ''}</span>
                      {item.imported && <span className="album-stage__tile-label">담음</span>}
                    </button>
                    <div className="album-stage__tile-info">
                      <span title={label}>{label}</span>
                      <button type="button" onClick={() => setPreview(item)} aria-label={`${label} 크게 보기`}>보기</button>
                      <button type="button" onClick={() => remove(item)} aria-label={`${label} 지우기`}>지우기</button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="album-stage__muted">{data ? '아직 올라온 자료가 없어요. 링크를 가족에게 보내 보세요.' : '불러오는 중이에요…'}</p>
          )}
          {notice && <p className="album-flow__notice" role="status">{notice}</p>}
        </section>
        <ItemViewer item={preview} onClose={() => setPreview(null)} />
      </AlbumFlowFrame>
    );
  }

  return (
    <AlbumFlowFrame {...frame} title="함께 레시피 모으기" intro="가족에게 초대 주소를 보내면, 받은 사람이 로그인 없이 이름만 쓰고 요리 영상, 녹음, 손글씨 메모, 책에 넣을 사진을 올릴 수 있어요."
      footer={<AlbumButton onClick={() => navigate('/recipe/gather/status', { state: location.state })}>공동 수집 현황 보기</AlbumButton>}>
      {nameCard}
      <div className="album-stage__card"><h2>참여자 초대</h2><p>초대받은 사람이 같은 레시피북에 자료를 보태는 방식이에요. 주소는 7일 동안 쓸 수 있고, 한 사람당 자료 {data?.invite?.maxPerPerson ?? 50}개까지 올릴 수 있어요.</p></div>
      <section className="album-stage__section">
        <h2>공유 정보</h2>
        {url ? (
          <><div className="album-stage__link" aria-label="초대 주소">{url}</div><p className="album-stage__muted">{expired ? '만료된 주소예요. 새 주소를 만들어 주세요.' : `${formatDate(data.invite.expiresAt)}까지 사용할 수 있어요.`}</p></>
        ) : (
          <p className="album-stage__muted">{data?.invite ? '이 기기에서 만든 주소가 아니에요. 새로 만들면 이전 주소는 쓸 수 없어요.' : named ? '이 레시피는 아직 초대 주소를 만들지 않았어요.' : '레시피 이름을 적으면 그 레시피의 초대 주소를 만들 수 있어요.'}</p>
        )}
        <div className="album-stage__actions">
          <SubtleButton disabled={busy || !named} onClick={makeInvite}>{busy ? '만드는 중…' : url ? '초대 주소 다시 만들기' : '초대 링크 만들기'}</SubtleButton>
          <SubtleButton disabled={!url || expired} onClick={copyInvite}>링크 복사</SubtleButton>
          <SubtleButton disabled={!url || expired} onClick={shareInvite}>공유하기</SubtleButton>
        </div>
        {notice && <p className="album-flow__notice" role="status">{notice}</p>}
      </section>
    </AlbumFlowFrame>
  );
}
