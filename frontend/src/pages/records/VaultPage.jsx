// N-06 공동 보관함 — 완성된 책을 가족 · 연인 · 친구와 같이 보고, 그 뒤에도 사진을 계속 더하는 곳.
//   함께 보는 가족 · 보관 중인 책 · 가족이 새로 올린 사진 · 사진 추가 받기 · 다음 제안(개정판 · 명절 미니 캘린더)
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { formatDot, formatMonthDay } from '../../utils/format.js';
import { inviteUrl, shareInvite } from '../gather/useGather.js';
import { useMe } from '../my/useMy.js';
import { useCreateVaultInvite, useVault } from './useRecords.js';
import './VaultPage.css';

function Suggestions({ list, toast }) {
  if (list.length === 0) return null;
  return (
    <section className="vault-section">
      <h2 className="section-title">이 사진으로 만들 수 있어요</h2>
      <div className="row-stack">
        {list.map((s) =>
          s.to ? (
            <Link key={s.type} to={s.to} className="row-link card--alert">
              <Icon name={s.type === 'revision' ? 'doc' : 'calendar'} className="row-link__icon" />
              <span className="row-link__body">
                <span className="row-link__title">{s.title}</span>
                <span className="row-link__desc">{s.description}</span>
              </span>
              <Icon name="chevron" size={16} className="row-link__chevron" />
            </Link>
          ) : (
            <button key={s.type} type="button" className="row-link" onClick={() => toast.show('미니 캘린더 주문은 준비 중이에요')}>
              <Icon name="calendar" className="row-link__icon" />
              <span className="row-link__body">
                <span className="row-link__title">{s.title}</span>
                <span className="row-link__desc">{s.description}</span>
              </span>
              <Icon name="chevron" size={16} className="row-link__chevron" />
            </button>
          ),
        )}
      </div>
    </section>
  );
}

function InviteCard({ book, toast, dayOptions }) {
  const me = useMe();
  const create = useCreateVaultInvite();
  const [days, setDays] = useState(dayOptions[0] ?? 7);
  const link = book.invite;
  const url = link ? inviteUrl(link.path) : null;

  const share = async () => {
    const r = await shareInvite({ url, title: book.title, ownerName: me.data?.nickname ?? 'RE 회원' });
    if (r === 'copied') toast.show('링크를 복사했어요. 단톡방에 붙여 넣어 주세요');
  };

  return (
    <div className="card vault-invite">
      <p className="text-strong">「{book.title}」에 사진 더 받기</p>
      <p className="muted text-sm">링크를 받은 사람은 앱 설치 · 회원가입 없이 사진을 올릴 수 있어요. 책은 바뀌지 않고 보관함에만 쌓여요.</p>
      {link ? (
        <>
          <p className="vault-invite__url text-xs">{url}</p>
          <p className="text-xs muted">{formatMonthDay(link.expiresAt)}까지 쓸 수 있어요</p>
          <div className="btn-row">
            <button type="button" className="btn btn--primary" onClick={share}>
              링크 보내기
            </button>
            <button
              type="button"
              className="btn btn--plain"
              disabled={create.isPending}
              onClick={() => create.mutate({ projectId: book.id, expireDays: days }, { onSuccess: () => toast.show('새 링크를 만들었어요. 이전 링크는 더 이상 쓸 수 없어요') })}
            >
              새 링크
            </button>
          </div>
        </>
      ) : (
        <div className="btn-row">
          <select className="input vault-invite__days" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="링크 기간">
            {dayOptions.map((d) => (
              <option key={d} value={d}>
                {d}일 동안
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn--primary"
            disabled={create.isPending}
            onClick={() => create.mutate({ projectId: book.id, expireDays: days }, { onError: (e) => toast.show(e.message) })}
          >
            사진 추가 받기 링크 만들기
          </button>
        </div>
      )}
    </div>
  );
}

const RECIPE_KIND = { video: '영상', voice: '녹음', memo: '메모 사진', photo: '사진' };

// 레시피 「링크로 모으기」로 가족이 보내 온 자료 — 영상 · 녹음 · 메모 사진 · 책에 넣을 사진
function RecipeItems({ recipe }) {
  if (!recipe || recipe.total === 0) return null;
  return (
    <section className="vault-section" aria-labelledby="vault-recipe">
      <h2 id="vault-recipe" className="section-title">
        레시피로 받은 가족 자료 {recipe.total}개
      </h2>
      <p className="muted text-sm">{recipe.contributorCount}명이 레시피 공유 링크로 보내 준 영상 · 녹음 · 사진이에요.</p>
      <ul className="vault-photos">
        {recipe.items.map((item) => (
          <li key={item.id}>
            {item.kind === 'memo' || item.kind === 'photo' ? (
              <PhotoTile tone={0} src={item.url} alt={`${item.contributorName}님이 올린 ${RECIPE_KIND[item.kind]}`} className="vault-photos__tile" />
            ) : item.kind === 'video' ? (
              <video className="vault-photos__tile" src={`${item.url}#t=0.1`} controls preload="metadata" playsInline />
            ) : (
              <audio src={item.url} controls preload="none" style={{ width: '100%' }} />
            )}
            <span className="text-xs muted">
              {item.contributorName} · {RECIPE_KIND[item.kind]}
              {item.recipeTitle ? ` · ${item.recipeTitle}` : ''} · {formatDot(item.createdAt)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// 사진첩 사진 — 내가 올린 사진 + 「함께 사진 모으기」 초대 링크로 가족이 보내 온 사진
function AlbumItems({ album }) {
  if (!album || album.total === 0) return null;
  return (
    <section className="vault-section" aria-labelledby="vault-album">
      <h2 id="vault-album" className="section-title">
        사진첩 사진 {album.total}장
      </h2>
      <p className="muted text-sm">
        {[album.mineCount > 0 && `내가 올린 사진 ${album.mineCount}장`, album.contributorCount > 0 && `가족 ${album.contributorCount}명이 초대 링크로 보내 준 사진 ${album.total - album.mineCount}장`]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <ul className="vault-photos">
        {album.items.map((item) => (
          <li key={item.id}>
            <PhotoTile tone={0} src={item.url} alt={item.mine ? '내가 올린 사진' : `${item.contributorName}님이 올린 사진`} className="vault-photos__tile" />
            {item.media?.map((m) =>
              m.kind === 'video' ? (
                <video key={m.id} className="vault-photos__tile" src={`${m.url}#t=0.1`} controls preload="metadata" playsInline aria-label="사진에 붙은 영상" />
              ) : (
                <audio key={m.id} src={m.url} controls preload="none" style={{ width: '100%' }} aria-label="사진에 붙은 녹음" />
              ),
            )}
            <span className="text-xs muted">
              {item.contributorName}
              {item.albumTitle ? ` · ${item.albumTitle}` : ''} · {formatDot(item.createdAt)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Vault({ vault, toast }) {
  if (vault.books.length === 0 && ((vault.recipe?.total ?? 0) > 0 || (vault.album?.total ?? 0) > 0)) {
    return (
      <>
        <AlbumItems album={vault.album} />
        <RecipeItems recipe={vault.recipe} />
      </>
    );
  }
  if (vault.books.length === 0) {
    return (
      <div className="card vault-empty">
        <p className="text-strong">아직 함께 나눈 책이 없어요</p>
        <p className="muted text-sm">책이 완성되면 가족 · 연인 · 친구와 같이 보고, 사진을 계속 더할 수 있어요.</p>
        <Link to="/records/shelf" className="btn btn--plain btn--sm">
          책장으로
        </Link>
      </div>
    );
  }
  const main = vault.books[0];
  return (
    <>
      <section className="card vault-hero">
        <p className="vault-hero__count">
          <b>{vault.photos.total}</b>장
        </p>
        <p className="muted text-sm">책을 만든 뒤 함께 더 올린 사진이에요. 다음 책의 재료가 돼요.</p>
      </section>

      <section className="vault-section" aria-labelledby="vault-family">
        <h2 id="vault-family" className="section-title">
          함께 보는 사람 {vault.members.length}명
        </h2>
        <ul className="vault-members">
          {vault.members.map((m) => (
            <li key={m.name} className="vault-member">
              <span className="vault-member__avatar" aria-hidden="true">
                {m.name.slice(0, 1)}
              </span>
              <span className="vault-member__name">{m.name}</span>
              <span className="text-xs muted">{m.roleLabel}</span>
              <span className="text-xs">{m.photoCount}장</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="vault-section" aria-labelledby="vault-photos">
        <h2 id="vault-photos" className="section-title">
          새로 쌓인 사진
        </h2>
        {vault.photos.recent.length === 0 ? (
          <p className="muted text-sm">아직 없어요. 아래 링크로 사진을 받아 보세요.</p>
        ) : (
          <ul className="vault-photos">
            {vault.photos.recent.map((p) => (
              <li key={p.id}>
                <PhotoTile tone={p.tone} src={p.thumbDataUrl} alt={`${p.uploaderName}님이 올린 사진`} className="vault-photos__tile" />
                <span className="text-xs muted">
                  {p.uploaderName} · {formatDot(p.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AlbumItems album={vault.album} />

      <RecipeItems recipe={vault.recipe} />

      <InviteCard book={main} toast={toast} dayOptions={vault.expireDayOptions} />

      <Suggestions list={vault.suggestions} toast={toast} />

      <section className="vault-section" aria-labelledby="vault-books">
        <h2 id="vault-books" className="section-title">
          보관 중인 책
        </h2>
        <div className="row-stack">
          {vault.books.map((b) => (
            <Link key={b.id} to={`/records/${b.id}/viewer`} className="row-link">
              <PhotoTile tone={b.coverTone} className="vault-book__cover" />
              <span className="row-link__body">
                <span className="row-link__title">{b.title}</span>
                <span className="row-link__desc">
                  {b.productLabel} · {b.year} · {b.sharedWith.join(' · ') || '함께하는 사람'}과 함께 · 새 사진 {b.newPhotoCount}장
                </span>
              </span>
              <Icon name="chevron" size={16} className="row-link__chevron" />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

export default function VaultPage() {
  const query = useVault();
  const toast = useToast();
  return (
    <section className="page">
      <PageHeader title="공동 보관함" backTo="/records/shelf" />
      <QueryState query={query}>{(vault) => <Vault vault={vault} toast={toast} />}</QueryState>
      <Toast state={toast} />
    </section>
  );
}
