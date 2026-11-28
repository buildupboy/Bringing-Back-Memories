// Y-07 고객센터 — FAQ · 1:1 문의 · 원본 분실 보상 정책 (노션: MVP 범위 밖이라 안내 수준으로만)
//   1:1 문의: /my/support/inquiry (남기기) · /my/support/inquiries (내 문의). TODO(운영): 채팅 상담 연결
import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import '../../components/common/ui.css';
import './SupportPage.css';

const FAQ = [
  ['제작은 얼마나 걸리나요?', '사진첩 복원은 보통 2주 정도 걸려요. AI가 1차로 복원한 뒤 전문가가 한 장씩 다시 다듬기 때문이에요. 진행 상황은 내 기록에서 단계별로 볼 수 있어요.'],
  ['시안은 몇 번까지 고칠 수 있나요?', '시안이 도착하고 확정하기 전까지 2회 무료로 고칠 수 있어요. 시안 도착 후 7일 안에 응답이 없으면 알림을 드린 뒤 10일째에 자동으로 확정돼요.'],
  ['확정을 잘못 눌렀어요.', '확정하고 1시간 안에는 시안 화면에서 취소할 수 있어요. 1시간이 지나면 인쇄가 시작돼 문의로 접수해 주세요.'],
  ['가족이 올린 사진은 누가 지울 수 있나요?', '가족은 자기가 올린 사진만 지울 수 있어요. 앨범에 넣을 사진을 고르고 주문하는 건 주문하신 분만 할 수 있어요.'],
  ['원본 사진은 언제 돌려받나요?', '완성품과 같은 상자로 함께 보내드려요. 원본 인수 확인서에서 보관 위치와 반환 예정일을 볼 수 있어요.'],
];

export default function SupportPage() {
  const [open, setOpen] = useState(0);

  return (
    <section className="page">
      <PageHeader title="고객센터" />

      <section className="card card--alert">
        <h2 className="card__title">원본 분실 · 훼손 보상 정책</h2>
        <ul className="support-policy">
          <li>도착한 원본은 장수와 상태를 사진으로 남기고, 작업 단계마다 상태를 기록해요.</li>
          <li>보내신 장수와 도착 장수가 다르면 작업을 시작하지 않고 먼저 연락드려요.</li>
          <li>맡긴 원본이 분실 · 훼손되면 보상 정책에 따라 보상하고, 스캔해 둔 디지털 사본을 드려요.</li>
          <li>배송 중 분실되면 보관 중인 파일로 다시 인쇄해 보내드려요.</li>
        </ul>
      </section>

      <section>
        <h2 className="section-title">자주 묻는 질문</h2>
        <div className="list-group">
          {FAQ.map(([q, a], i) => (
            <div key={q} className="support-faq">
              <button
                type="button"
                className="list-group__item"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? -1 : i)}
              >
                <span className="list-group__label text-strong">{q}</span>
                <span aria-hidden="true">{open === i ? '−' : '＋'}</span>
              </button>
              {open === i && <p className="support-faq__answer">{a}</p>}
            </div>
          ))}
        </div>
      </section>

      <Link to="/my/support/inquiry" className="btn btn--primary btn--block">
        1:1 문의하기
      </Link>
      <Link to="/my/support/inquiries" className="btn btn--plain btn--block">
        내 문의 · 답변 보기
      </Link>
    </section>
  );
}
