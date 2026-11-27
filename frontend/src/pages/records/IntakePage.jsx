// N-05 원본 인수 확인서 — 원본을 택배로 맡긴 고객의 불안을 줄이는 화면 (MVP: 시안 수준)
import { Link, useParams } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import '../../components/common/ui.css';
import { formatDateTime, formatFullDate } from '../../utils/format.js';
import { useIntake } from './useRecords.js';
import './IntakePage.css';

export default function IntakePage() {
  const { projectId } = useParams();
  const query = useIntake(projectId);

  return (
    <section className="page">
      <PageHeader title="원본 인수 확인서" backTo={`/records/${projectId}`} />
      <QueryState query={query}>
        {(r) => (
          <>
            {r.countMismatch && (
              <div className="notice notice--danger" role="alert">
                <p>
                  <b>접수 장수가 달라요.</b> 보내주신 {r.sentCount}장 중 {r.receivedCount}장이 도착했어요. 작업은 멈춰 두고 담당자가 먼저 연락드릴게요.
                </p>
              </div>
            )}

            <section className="card intake-summary">
              <PhotoTile tone={r.arrivalPhotoTone} className="intake-summary__photo">
                <span className="intake-summary__photo-label">도착 시 촬영</span>
              </PhotoTile>
              <dl className="intake-facts">
                <div>
                  <dt>접수 장수</dt>
                  <dd className="intake-facts__big">{r.receivedCount}장</dd>
                </div>
                <div>
                  <dt>도착 일시</dt>
                  <dd>{formatDateTime(r.arrivedAt)}</dd>
                </div>
                <div>
                  <dt>수거 키트</dt>
                  <dd className="intake-facts__mono">{r.kitBarcode}</dd>
                </div>
                <div>
                  <dt>보관 위치</dt>
                  <dd>{r.storageLocation}</dd>
                </div>
                <div>
                  <dt>담당자</dt>
                  <dd>{r.handler}</dd>
                </div>
              </dl>
            </section>

            <section className="card">
              <h2 className="section-title">작업 단계별 원본 상태</h2>
              <ol className="intake-log">
                {r.conditionLogs.map((log) => (
                  <li key={log.step}>
                    <span className="intake-log__step">{log.step}</span>
                    <span className="intake-log__note">{log.note}</span>
                    <span className="intake-log__at">{formatDateTime(log.at)}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className="card">
              <h2 className="section-title">원본 반환</h2>
              <p className="text-sm">
                완성품과 <b>같은 상자</b>로 보내드려요. ({r.returnCarrier})
              </p>
              <p className="text-sm muted">
                {r.returnTrackingNo ? `송장 번호 ${r.returnTrackingNo}` : '송장 번호는 발송할 때 알려드려요'} · {formatFullDate(r.returnExpectedAt)} 반환 예정
              </p>
            </section>

            <Link to="/my/support" className="row-link">
              <Icon name="question" className="row-link__icon" />
              <span className="row-link__body">
                <span className="row-link__title">장수가 다른가요?</span>
                <span className="row-link__desc">보내신 장수와 다르면 바로 알려주세요</span>
              </span>
              <Icon name="chevron" size={16} className="row-link__chevron" />
            </Link>
          </>
        )}
      </QueryState>
    </section>
  );
}
