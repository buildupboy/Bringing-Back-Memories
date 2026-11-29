// R-20 받는 방식 · R-21 최종 확인 · R-22 결제 · R-23 제작 진행 · R-24 디지털 완성·공유 · R-25 디지털 뷰어
// 가격·배송일·할인은 팀 결정 전이라 [자리표시]로 둔다.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { pageLabel, resolveSpreads, useBookData } from './BookSpread.jsx';
import { BookReadingCanvas, BookViewMode, useBookReading } from './BookReading.jsx';
import { useRecipe } from './RecipeContext.jsx';
import { RECIPE_BOOK_TITLE, RecipeBookCover } from './RecipeBookCover.jsx';
import { getBookQrsAt } from './RecipeQrImage.jsx';
import { useStartCheckout } from '../../features/checkout/useStartCheckout.js'; // 내 기록 · 결제 파트: 최종 확인 → 공용 결제 화면
import { useAddToCart } from '../cart/useAddToCart.js'; // 장바구니: 결제 전 책 담기
import { DELIVERY, PRINT_STEPS } from './mock.js';
import { Badge, Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

/* ---------- R-20 ---------- */
export function DeliveryPage() {
  const navigate = useNavigate();
  const { book, delivery, setDelivery } = useRecipe();
  return (
    <Screen>
      <RHeader title="주문" />
      <Body>
        <div>
          <p className="r-eyebrow">{book.title.trim() || '우리 가족 레시피북'}{book.spreads?.length > 0 && ` · ${book.spreads.length * 2}쪽`}</p>
          <h2 className="r-h1" style={{ marginTop: 6 }}>어떻게 받아보실래요?</h2>
        </div>
        {DELIVERY.map((d) => (
          <button key={d.id} type="button" className={`r-opt ${delivery === d.id ? 'is-on' : ''}`} onClick={() => setDelivery(d.id)} style={{ alignItems: 'flex-start' }}>
            <span className="r-grow">
              <span className="r-opt__t">{d.title}{d.badge && <Badge>{d.badge}</Badge>}</span>
              <span>{d.desc}</span>
              <br />
              <span className="r-small">{d.sub}</span>
            </span>
            <b>[가격]</b>
          </button>
        ))}
      </Body>
      <Foot note="디지털은 결제 후 바로, 실물은 제작·배송까지 약 [N]일">
        <Btn onClick={() => navigate('/recipe/order/confirm')}>다음: 최종 확인</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- R-21 ---------- */
export function ConfirmPage() {
  const navigate = useNavigate();
  const { pending, delivery, qty, book, registeredQrs, qrPlaces } = useRecipe();
  const coverLibrary = useBookData()().photoLibrary;
  const spreads = book.spreads ?? [];
  const included = new Set(spreads.map((spread) => spread.recipe).filter(Boolean));
  const printablePages = new Set(spreads.flatMap((spread, index) => spread.template === 'cover' || spread.template === 'cont' ? [] : [pageLabel(spreads, index)]));
  const qrCount = registeredQrs.filter((qr) => printablePages.has(qrPlaces[qr.id])).length;
  const [ok, setOk] = useState(false);
  const blocked = pending.length > 0;
  const checkout = useStartCheckout();
  // 가격은 서버가 정한다. 받는 방식 · 수량 · 표지만 보낸다.
  const COVER_CODE = { 하드커버: 'hard', 소프트커버: 'soft', 린넨: 'cloth', '천 표지': 'cloth' };
  const product = {
    productType: 'recipebook',
    title: book?.title?.trim() || RECIPE_BOOK_TITLE,
    deliveryType: delivery === 'both' ? 'print_digital' : delivery,
    quantity: delivery === 'digital' ? 1 : qty,
    cover: delivery === 'digital' ? undefined : COVER_CODE[book?.cover],
  };
  const goPay = () => checkout.start(product);
  const cart = useAddToCart();
  const checks = [
    [!blocked, blocked ? `확인 필요 계량 ${pending.length}개` : '확인 필요 계량 0개', blocked ? '결제 전에 모두 승인해야 해요' : '모든 계량을 승인했어요'],
    [true, '인쇄 안전선', '잘리는 내용이 없어요'],
    [true, '사진 화질', '모든 사진이 선명하게 인쇄돼요'],
    [true, 'QR 배치', qrCount ? `책에 QR ${qrCount}개를 배치했어요` : '책에 배치된 QR이 없어요'],
    ['warn', '맞춤법·오타', '2곳을 확인해 주세요 ›'],
  ];
  return (
    <Screen>
      <RHeader title="최종 확인" />
      <Body>
        <h2 className="r-h1">{'주문 전에\n마지막으로 확인해요'}</h2>
        <div className="r-card r-row">
          <div className="r-recipe-cover-tile"><RecipeBookCover book={book} library={coverLibrary} compact /></div>
          <div className="r-grow">
            <b>레시피 {included.size}개 · {spreads.length * 2}쪽</b>
            <p className="r-small">{book.size} · {book.cover} · {book.paper}</p>
            <p className="r-small">QR {qrCount}개</p>
            <button type="button" className="r-link" onClick={() => navigate('/recipe/book/preview')}>책 다시 넘겨보기 ›</button>
          </div>
        </div>
        <ul className="r-list">
          {checks.map(([state, t, d]) => (
            <li key={t}>
              <span className="r-row">
                <Icon name={state === true ? 'check' : 'warn'} size={20} />
                <span><b>{t}</b><br /><span className="r-small">{d}</span></span>
              </span>
              {state === 'warn' && <Badge tone="warn">확인</Badge>}
              {blocked && t.startsWith('확인 필요') && (
                <button type="button" className="r-link" onClick={() => navigate('/recipe/result')}>이동</button>
              )}
            </li>
          ))}
        </ul>
        <label className="r-check">
          <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
          <span><b>내용을 모두 확인했어요</b><br /><span className="r-small">인쇄가 시작되면 내용을 바꿀 수 없어요 (디지털은 계속 수정 가능)</span></span>
        </label>
      </Body>
      <Foot>
        {checkout.error && <p className="r-small" role="alert">{checkout.error}</p>}
        {cart.error && <p className="r-small" role="alert">{cart.error}</p>}
        {delivery !== 'digital' && <Btn kind="line" disabled={!ok || blocked || cart.pending} onClick={() => cart.add(product)}>{cart.pending ? '담는 중…' : '장바구니 담기'}</Btn>}
        <Btn disabled={!ok || blocked || checkout.pending} onClick={goPay}>{checkout.pending ? '결제 화면을 여는 중…' : '다음: 결제'}</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- R-22 ---------- */
export function PayPage() {
  const navigate = useNavigate();
  const { delivery, qty, setQty, setPaid } = useRecipe();
  const hasPrint = delivery !== 'digital';
  const hasDigital = delivery !== 'print';
  return (
    <Screen>
      <RHeader title="결제" />
      <Body>
        {hasPrint && (
          <>
            <section className="r-card">
              <div className="r-row r-row--between"><h3 className="r-h3">실물 책 받을 곳</h3><button type="button" className="r-link">변경</button></div>
              <p>[이름] · [연락처]</p>
              <p className="r-small">[주소]</p>
            </section>
            <section className="r-card">
              <h3 className="r-h3" style={{ marginBottom: 8 }}>수량</h3>
              <div className="r-stepper">
                <button type="button" aria-label="줄이기" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
                <b>{qty}</b>
                <button type="button" aria-label="늘리기" onClick={() => setQty((q) => q + 1)}>+</button>
              </div>
              <button type="button" className="r-link" style={{ marginTop: 10 }}>다른 주소로 1권 더 보내기 (선물)</button>
            </section>
          </>
        )}
        {hasDigital && (
          <section className="r-card">
            <h3 className="r-h3" style={{ marginBottom: 8 }}>디지털 레시피북</h3>
            <div className="r-row r-row--between"><span>공유 범위</span><span className="r-small">링크가 있는 사람만 ›</span></div>
            <div className="r-row r-row--between" style={{ marginTop: 8 }}><span>함께 볼 가족</span><span className="r-small">4명 초대됨 ›</span></div>
          </section>
        )}
        <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {hasPrint && <div className="r-row r-row--between"><span>실물 책 × {qty}</span><span>[가격]</span></div>}
          {hasDigital && <div className="r-row r-row--between"><span>디지털 레시피북</span><span>[가격]</span></div>}
          <div className="r-row r-row--between"><span>QR 추가 (무료 초과 [N]개)</span><span>[가격]</span></div>
          {hasPrint && qty > 1 && <div className="r-row r-row--between"><span>함께 주문 할인</span><span>−[가격]</span></div>}
          {hasPrint && <div className="r-row r-row--between"><span>배송비</span><span>[가격]</span></div>}
          <div className="r-total"><span>총 결제 금액</span><span>[총액]</span></div>
        </section>
      </Body>
      <Foot>
        <Btn onClick={() => { setPaid(true); navigate(hasPrint ? '/recipe/order/status' : '/recipe/order/share'); }}>[총액] 결제하기</Btn> {/* 실제 결제(PG) 연결 전: 누르면 결제된 것으로 보고 QR 을 연다 */}
      </Foot>
    </Screen>
  );
}

/* ---------- R-23 ---------- */
export function PrintStatusPage() {
  const navigate = useNavigate();
  const { qty } = useRecipe();
  const now = 2;
  return (
    <Screen>
      <RHeader title="제작 진행" left="close" onLeft={() => navigate('/recipe/list')} />
      <Body>
        <div>
          <p className="r-eyebrow">주문번호 RE-2611-0042 · 실물 책 {qty}권</p>
          <h2 className="r-h1" style={{ margin: '6px 0' }}>지금 인쇄하고 있어요</h2>
          <p className="r-lead">예상 도착일 [MM월 DD일] · 단계가 바뀌면 알림으로 알려드려요</p>
        </div>
        <ol className="r-track">
          {PRINT_STEPS.map((s, i) => (
            <li key={s} className={i < now ? 'is-done' : i === now ? 'is-on' : ''}>
              <i />
              <span>{s}{i === 1 && <span className="r-small"> · RE 담당자가 색감·잘림 확인</span>}{i === 4 && <span className="r-small"> · 송장 번호 안내</span>}</span>
            </li>
          ))}
        </ol>
        <div className="r-card r-card--cream">
          <b>기다리는 동안</b>
          <p className="r-small">디지털 레시피북은 이미 완성됐어요. 가족에게 먼저 링크를 보내보세요</p>
        </div>
        <button type="button" className="r-link" style={{ alignSelf: 'flex-start' }}>파손·인쇄 불량 신고</button>
      </Body>
      <Foot>
        <div className="r-foot__row">
          <Btn kind="ghost">문의하기</Btn>
          <Btn onClick={() => navigate('/recipe/order/share')}>디지털 레시피북 보기</Btn>
        </div>
      </Foot>
    </Screen>
  );
}

/* ---------- R-24 ---------- */
export function SharePage() {
  const navigate = useNavigate();
  const { book } = useRecipe();
  const coverLibrary = useBookData()().photoLibrary;
  const [copied, setCopied] = useState(false);
  const link = 're.kr/b/hal-meo-ni';
  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(link);
    } catch {
      /* 클립보드 권한이 없으면 표시만 바꾼다 */
    }
    setCopied(true);
  };
  return (
    <Screen>
      <RHeader title="디지털 레시피북" left="close" onLeft={() => navigate('/recipe/list')} />
      <Body>
        <div>
          <h2 className="r-h1" style={{ marginBottom: 8 }}>{'디지털 레시피북이\n완성됐어요'}</h2>
          <p className="r-lead">링크로 넘겨보고, 영상과 목소리를 바로 재생할 수 있어요</p>
        </div>
        <RecipeBookCover book={book} library={coverLibrary} />
        <div className="r-card r-row r-row--between">
          <b>{link}</b>
          <Btn small kind={copied ? 'ghost' : 'dark'} onClick={copy}>{copied ? '복사됨' : '복사'}</Btn>
        </div>
        <div className="r-chips">
          {['카카오톡', '문자', 'QR 카드', '더보기'].map((s) => <span key={s} className="r-chip r-chip--line"><Icon name="share" size={14} /> {s}</span>)}
        </div>
        <section className="r-card">
          <h3 className="r-h3" style={{ marginBottom: 8 }}>함께 보는 가족</h3>
          <div className="r-chips">
            {['엄마', '아빠', '이모', '삼촌'].map((n) => <span key={n} className="r-chip">{n}</span>)}
            <button type="button" className="r-chip is-on">+ 초대</button>
          </div>
        </section>
        <div className="r-row r-row--between"><span>PDF 다운로드</span><button type="button" className="r-link">받기 ›</button></div>
        <p className="r-small">보관 기간 기본 5년 · 이후 연장</p>
      </Body>
      <Foot>
        <Btn onClick={() => navigate('/recipe/viewer')}>레시피북 열어보기</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- R-25 ---------- */
export function ViewerPage() {
  const navigate = useNavigate();
  const { book, registeredQrs, qrPlaces, qrTitleOf, paid } = useRecipe();
  const dataOf = useBookData();
  const spreads = resolveSpreads(book.spreads ?? [], dataOf, book.size);
  const reading = useBookReading(spreads.length, 0);
  const at = reading.spreadIndex;
  const spread = spreads[at];
  const label = spread ? pageLabel(spreads, at) : '';
  const qrs = getBookQrsAt(label, qrPlaces, registeredQrs, qrTitleOf, paid);
  return (
    <Screen>
      <RHeader title={book.title.trim() || RECIPE_BOOK_TITLE} left="close" />
      <Body>
        {spread ? <>
          <BookViewMode mode={reading.mode} onChange={reading.setMode} />
          <BookReadingCanvas spread={spread} data={dataOf(spread.recipe)} book={book} side={reading.side} onTurn={reading.turn} qrs={qrs} />
          <div className="r-row r-row--between">
            <Btn kind="line" small disabled={!reading.hasPrevious} onClick={() => reading.turn(-1)}>이전 쪽</Btn>
            <b>{reading.label}</b>
            <Btn kind="line" small disabled={!reading.hasNext} onClick={() => reading.turn(1)}>다음 쪽</Btn>
          </div>
        </> : <p className="r-lead">아직 구성한 레시피북이 없어요.</p>}
      </Body>
      <Foot><Btn kind="line" onClick={() => navigate('/recipe/list')}>내 레시피 보기</Btn></Foot>
    </Screen>
  );
}
