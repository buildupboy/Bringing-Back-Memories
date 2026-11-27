// Y-04 내 자료 관리 — 원본 파일의 보관 기간을 고객이 직접 통제한다.
//   기본 90일 뒤 삭제 · 삭제 예정일을 날짜로 명시 · 지우기 전 반드시 알림 · 삭제 요청은 유예 기간(실수 복구)
import { useState } from 'react';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import Toggle from '../../components/common/Toggle.jsx';
import '../../components/common/ui.css';
import { formatBytes, formatFullDate } from '../../utils/format.js';
import { useDataExport, useDeletionRequest, useStorage, useUpdateStorage } from './useMy.js';
import './StoragePage.css';

export default function StoragePage() {
  const query = useStorage();
  const update = useUpdateStorage();
  const deletion = useDeletionRequest();
  const exportData = useDataExport();
  const toast = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <section className="page">
      <PageHeader title="내 자료 관리" backTo="/my" />
      <QueryState query={query}>
        {(s) => (
          <>
            <section className={`card card--alert storage-hero${s.noticeSoon ? ' is-soon' : ''}`}>
              <p className="storage-hero__eyebrow">원본 고해상도 파일</p>
              {s.keepOriginals ? (
                <>
                  <p className="storage-hero__headline">지우지 않고 계속 보관해요</p>
                  <p className="storage-hero__sub">보관을 끄면 그날부터 {s.retentionDays}일 뒤에 지워요.</p>
                </>
              ) : (
                <>
                  <p className="storage-hero__headline">
                    {s.daysLeft}일 뒤
                    <br />
                    자동으로 지워져요
                  </p>
                  <p className="storage-hero__sub">삭제 예정 {formatFullDate(s.deleteAt)} · 지우기 전에 알려드려요</p>
                </>
              )}
            </section>

            <div className="card storage-toggle">
              <span className="storage-toggle__body">
                <span className="text-sm text-strong">원본 계속 보관하기</span>
                <span className="text-xs muted">켜두면 지우지 않습니다</span>
              </span>
              <Toggle
                label="원본 계속 보관하기"
                checked={s.keepOriginals}
                disabled={update.isPending}
                onChange={(v) => update.mutate({ keepOriginals: v })}
              />
            </div>

            <section className="card">
              <h2 className="section-title">지금 보관 중인 자료</h2>
              <dl className="storage-holdings">
                <div>
                  <dt>복원 사진</dt>
                  <dd>
                    {s.holdings.restoredPhotos.count}장 · {formatBytes(s.holdings.restoredPhotos.bytes)}
                  </dd>
                </div>
                <div>
                  <dt>가족이 올린 원본</dt>
                  <dd>
                    {s.holdings.familyOriginals.count}장 · {formatBytes(s.holdings.familyOriginals.bytes)}
                  </dd>
                </div>
                <div>
                  <dt>목소리 녹음</dt>
                  <dd>
                    {s.holdings.voices.count}개 · {s.holdings.voices.minutes}분
                  </dd>
                </div>
              </dl>
            </section>

            {s.deletion ? (
              <div className="notice notice--danger" role="status">
                <p>
                  <b>삭제를 요청하셨어요.</b> {formatFullDate(s.deletion.scheduledAt)}에 원본을 지워요. 그 전에는 취소할 수 있어요.
                </p>
                <button
                  type="button"
                  className="btn btn--plain btn--sm"
                  disabled={deletion.isPending}
                  onClick={() => deletion.mutate(true, { onSuccess: () => toast.show('삭제 요청을 취소했어요') })}
                >
                  삭제 요청 취소
                </button>
              </div>
            ) : null}

            <div className="btn-row">
              <button
                type="button"
                className="btn btn--primary"
                disabled={exportData.isPending}
                onClick={() => exportData.mutate(undefined, { onSuccess: (r) => toast.show(r.message) })}
              >
                전체 내려받기
              </button>
              <button type="button" className="btn btn--danger" disabled={Boolean(s.deletion)} onClick={() => setConfirmDelete(true)}>
                삭제 요청
              </button>
            </div>

            <div className="card storage-toggle">
              <span className="storage-toggle__body">
                <span className="text-sm text-strong">내 사진을 후기에 쓰는 것에 동의</span>
                <span className="text-xs muted">언제든 끌 수 있어요</span>
              </span>
              <Toggle
                label="내 사진을 후기에 쓰는 것에 동의"
                checked={s.reviewConsent}
                disabled={update.isPending}
                onChange={(v) => update.mutate({ reviewConsent: v })}
              />
            </div>

            <ConfirmDialog
              open={confirmDelete}
              title="원본 파일 삭제를 요청할까요?"
              onClose={() => setConfirmDelete(false)}
              actions={[
                { label: '그만두기', tone: 'plain', onClick: () => setConfirmDelete(false) },
                {
                  label: '삭제 요청',
                  tone: 'danger-fill',
                  disabled: deletion.isPending,
                  onClick: () =>
                    deletion.mutate(false, {
                      onSuccess: () => {
                        setConfirmDelete(false);
                        toast.show('삭제를 요청했어요. 7일 안에는 취소할 수 있어요');
                      },
                    }),
                },
              ]}
            >
              요청하고 7일이 지나면 원본 고해상도 파일을 지워요. 그 전에는 취소할 수 있어요. 완성된 책과 디지털 앨범은 남아요.
            </ConfirmDialog>
          </>
        )}
      </QueryState>
      <Toast state={toast} />
    </section>
  );
}
