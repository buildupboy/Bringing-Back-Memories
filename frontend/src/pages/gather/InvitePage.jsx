// G-02 초대 링크 보내기 — 카톡 공유 · 링크 복사 · 참여자별 올린 장수 · 만료 기간 · 회수
//   링크로 들어온 가족은 「자료 올리기」 권한만 갖는다. 최종 선별 · 시안 승인 · 주문은 주문자만.
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchMe, myKeys } from '../../api/my.api.js';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { formatFullDate } from '../../utils/format.js';
import { inviteUrl, resolveInvite, shareInvite, useCreateInvite, useGatherSummary, useRevokeInvite } from './useGather.js';
import './InvitePage.css';

export default function InvitePage() {
  const { projectId } = useParams();
  const query = useGatherSummary(projectId);
  const me = useQuery({ queryKey: myKeys.me(), queryFn: fetchMe });
  const createInvite = useCreateInvite(projectId);
  const revokeInvite = useRevokeInvite(projectId);
  const toast = useToast();
  const [pickedDays, setPickedDays] = useState(null);
  const [revokeOpen, setRevokeOpen] = useState(false);

  return (
    <section className="page">
      <PageHeader title="함께할 사람에게 링크 보내기" backTo={`/gather/${projectId}`} />
      <QueryState query={query}>
        {(s) => {
          const resolved = resolveInvite(s);
          // 링크는 있는데 이 기기가 주소를 모름 (다른 기기에서 만든 사진첩 링크)
          const hiddenLink = resolved && !resolved.path ? resolved : null;
          const link = resolved?.path ? resolved : null;
          const url = link ? inviteUrl(link.path) : null;
          const expireDays = pickedDays ?? s.expireDayOptions[0];
          const setExpireDays = setPickedDays;
          return (
            <>
              <p className="text-sm muted">앱을 안 깔아도 웹에서 사진을 올릴 수 있어요. 링크를 받은 사람은 「{s.project.title}」에만 들어올 수 있어요.</p>

              {link ? (
                <section className="card invite-link">
                  <div className="invite-link__row">
                    <Icon name="link" className="row-link__icon" />
                    <span className="invite-link__url">{url}</span>
                  </div>
                  <p className="text-xs muted">{formatFullDate(link.expiresAt)}까지 쓸 수 있어요</p>
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={async () => {
                        const r = await shareInvite({ url, title: s.project.title, ownerName: me.data?.nickname ?? 'RE 회원' });
                        if (r === 'copied') toast.show('링크와 안내 문구를 복사했어요. 카톡에 붙여넣어 주세요');
                      }}
                    >
                      카톡으로 보내기
                    </button>
                    <button
                      type="button"
                      className="btn btn--outline"
                      onClick={async () => {
                        await navigator.clipboard.writeText(url);
                        toast.show('링크를 복사했어요');
                      }}
                    >
                      링크 복사
                    </button>
                  </div>
                  <button type="button" className="btn btn--danger btn--sm" onClick={() => setRevokeOpen(true)}>
                    이 링크 회수하기
                  </button>
                </section>
              ) : hiddenLink ? (
                <p className="notice text-sm">
                  {formatFullDate(hiddenLink.expiresAt)}까지 쓸 수 있는 링크가 있어요. 링크 주소는 만든 기기에서만 다시 볼 수 있어요 — 이 기기에서
                  보내려면 아래에서 새 링크를 만들어 주세요 (지금 링크는 끝나요).
                </p>
              ) : (
                <p className="notice text-sm">지금 쓸 수 있는 링크가 없어요. 아래에서 새로 만들어 주세요.</p>
              )}

              {s.project.canCollect && (
                <section className="card">
                  <h2 className="section-title">{link ? '새 링크로 바꾸기' : '링크 만들기'}</h2>
                  <p className="text-xs muted">
                    {link ? '새 링크를 만들면 지금 링크는 바로 쓸 수 없게 돼요. 링크가 외부로 샜을 때 쓰세요.' : '만료 기간이 지나면 링크가 자동으로 막혀요.'}
                  </p>
                  <div className="chip-row invite-expire" role="radiogroup" aria-label="만료 기간">
                    {s.expireDayOptions.map((d) => (
                      <button
                        key={d}
                        type="button"
                        role="radio"
                        aria-checked={expireDays === d}
                        className={`chip${expireDays === d ? ' is-selected' : ''}`}
                        onClick={() => setExpireDays(d)}
                      >
                        {d}일
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn--plain btn--block"
                    disabled={createInvite.isPending}
                    onClick={() =>
                      createInvite.mutate(expireDays, {
                        onSuccess: () => toast.show(`${expireDays}일 동안 쓸 수 있는 새 링크를 만들었어요`),
                        onError: (e) => toast.show(e.message),
                      })
                    }
                  >
                    {link ? '새 링크 만들기' : '링크 만들기'}
                  </button>
                </section>
              )}

              <section>
                <h2 className="section-title">참여자 {s.contributors.length}명</h2>
                <div className="list-group">
                  {s.contributors.map((c) => (
                    <div key={c.memberId} className="list-group__item">
                      <span className="list-group__label">
                        {c.name}
                        <span className="list-group__hint">{c.isOwner ? '주문자 · 모든 권한' : '자료 올리기'}</span>
                      </span>
                      <span className="text-strong">{c.count}장</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs muted invite-perm">
                  함께하는 사람은 사진을 올리고 자기가 올린 사진만 지울 수 있어요. 다른 사람이 올린 사진은 지우지 못해요.
                </p>
              </section>

              <ConfirmDialog
                open={revokeOpen}
                title="링크를 회수할까요?"
                onClose={() => setRevokeOpen(false)}
                actions={[
                  { label: '그대로 둘게요', tone: 'plain', onClick: () => setRevokeOpen(false) },
                  {
                    label: '회수하기',
                    tone: 'danger-fill',
                    disabled: revokeInvite.isPending,
                    onClick: () =>
                      revokeInvite.mutate(link.token, {
                        onSuccess: () => {
                          setRevokeOpen(false);
                          toast.show('링크를 회수했어요. 이미 올라온 사진은 그대로 남아요');
                        },
                      }),
                  },
                ]}
              >
                회수하면 이 링크로는 더 이상 사진을 올릴 수 없어요. 이미 올라온 사진은 그대로 남아요.
              </ConfirmDialog>
            </>
          );
        }}
      </QueryState>
      <Toast state={toast} />
    </section>
  );
}
