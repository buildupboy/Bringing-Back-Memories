// 스튜디오 촬영 예약: 안내 → 날짜·시간 → 촬영 내용·예약자 → 예약금 결제 → 예약 완료
// 가격·예약 가능 여부는 서버 연결 전 샘플이다. (결제도 실제 PG 연결 전의 화면 흐름만 있다)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRecipe } from './RecipeContext.jsx';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import StudioPostcodeSheet from './StudioPostcodeSheet.jsx';
import { CHAPTERS, RECIPE_INGREDIENTS, STUDIO } from './mock.js';
import { Badge, Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const won = (n) => `₩${Number(n).toLocaleString('ko-KR')}`;
// 필요한 재료를 알려 줘야 하는 마감일: 촬영 STUDIO.prepDays 일 전
export const prepDeadline = (k) => {
  if (!k) return '';
  const [y, m, d] = k.split('-').map(Number);
  const t = new Date(y, m - 1, d - STUDIO.prepDays);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
export const fmtDate = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return `${m}월 ${d}일 (${DOW[new Date(y, m - 1, d).getDay()]})`;
};

// 금액: 촬영비(기본 + 추가 레시피) + 실물 책. 디지털 레시피북은 촬영비에 포함. 예약금은 촬영비의 일정 비율(책 값은 당일 결제).
export function studioPrice(recipes, copies = 0) {
  const n = Math.max(STUDIO.includedRecipes, recipes.filter((r) => r.trim()).length);
  const extra = (n - STUDIO.includedRecipes) * STUDIO.extraRecipePrice;
  const studioFee = STUDIO.basePrice + extra;
  const book = copies * STUDIO.physicalBookPrice;
  const total = studioFee + book;
  const deposit = Math.round((studioFee * STUDIO.depositRate) / 1000) * 1000;
  return { count: n, extra, studioFee, book, total, deposit, balance: total - deposit };
}

function hasBookShipping(studio) {
  return /^\d{5}$/.test(studio.bookPostcode) && Boolean(studio.bookAddress.trim());
}

function BookShippingSummary({ studio }) {
  if (!(studio.bookCopies > 0) || !hasBookShipping(studio)) return null;
  return (
    <div className="r-studio-shipping-summary">
      <b>실물 레시피북 배송지</b>
      <span>({studio.bookPostcode}) {studio.bookAddress.trim()} {studio.bookAddressDetail.trim()}</span>
    </div>
  );
}

// 예약 가능 여부(샘플): 요일에 관계없이 예약할 수 있고(일요일 포함), 오늘부터 며칠 뒤부터 가능하며, 일부 날짜·시간대는 마감으로 보인다.
const closedDay = () => false;
const fullSlot = (d, idx) => (d.getDate() * 7 + idx * 3 + d.getMonth()) % 5 === 0;

// 작은 숫자 조절: 글자·버튼을 작게, 가로 한 줄로
function Counter({ label, sub, value, onMinus, onPlus, minusLabel, plusLabel }) {
  const btn = { width: 30, height: 30, borderRadius: 15, background: 'var(--r-cream)', fontSize: 18, lineHeight: '30px' };
  return (
    <div className="r-row r-row--between" style={{ gap: 12 }}>
      <span style={{ minWidth: 0 }}>
        <b style={{ fontSize: 15 }}>{label}</b>
        {sub && <><br /><span className="r-small">{sub}</span></>}
      </span>
      <span className="r-row" style={{ gap: 10, flex: 'none' }}>
        <button type="button" style={btn} aria-label={minusLabel} onClick={onMinus}>−</button>
        <b style={{ minWidth: 40, textAlign: 'center', fontSize: 15 }}>{value}</b>
        <button type="button" style={btn} aria-label={plusLabel} onClick={onPlus}>+</button>
      </span>
    </div>
  );
}

// 세트장에 기본으로 있는 양념·재료 이름 (STUDIO.provided 의 '기본 양념', '기본 재료')
const BASIC = new Set(STUDIO.provided.filter(([g]) => g.startsWith('기본')).flatMap(([, v]) => v.split('·').map((x) => x.trim())));
const isBasic = (name) => BASIC.has(name.trim());

function Steps({ now }) {
  return (
    <div className="r-bar" aria-hidden="true"><i style={{ width: `${(now / 4) * 100}%` }} /></div>
  );
}

/* ---------- 1. 안내 ---------- */
export function StudioIntroPage() {
  const navigate = useNavigate();
  const { studio } = useRecipe();
  const booked = studio.status === 'paid';
  return (
    <Screen>
      <RHeader title="스튜디오 촬영 예약" />
      <Body>
        {booked && (
          <button type="button" className="r-card r-row r-row--between" style={{ textAlign: 'left' }} onClick={() => navigate('/recipe/studio/done')}>
            <span>
              <Badge tone="ok">예약됨</Badge>
              <br />
              <b>{fmtDate(studio.date)} {studio.time}</b>
              <br />
              <span className="r-small">예약번호 {studio.bookingNo} · 눌러서 보기</span>
            </span>
            <Icon name="chevron" />
          </button>
        )}
        <div>
          <p className="r-eyebrow">전문 촬영</p>
          <h2 className="r-h1" style={{ margin: '8px 0' }}>{'우리 가족의 요리를\n스튜디오에서 담아요'}</h2>
          <p className="r-lead">할머니·어머니의 요리 장면과 이야기를 전문가가 촬영해서 레시피북에 바로 넣어 드려요</p>
        </div>

        <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="r-h3">촬영에 포함돼요</h3>
          {STUDIO.includes.map((t) => (
            <p key={t} className="r-row" style={{ gap: 8 }}><Icon name="check" size={16} /> <span>{t}</span></p>
          ))}
        </section>

        <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="r-h3">레시피북</h3>
          <div className="r-row r-row--between"><span>디지털 레시피북</span><Badge tone="ok">촬영비에 포함</Badge></div>
          <div className="r-row r-row--between"><span>실물 레시피북</span><b>+{won(STUDIO.physicalBookPrice)} / 권</b></div>
          <p className="r-small">{STUDIO.bookNote}</p>
        </section>

        <section className="r-card r-card--cream" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="r-h3">세트장에 이런 것들이 있어요</h3>
          {STUDIO.provided.map(([g, items]) => (
            <p key={g}><b>{g}</b> <span className="r-small">{items}</span></p>
          ))}
          <p className="r-small">{STUDIO.prepNote}</p>
          <p className="r-small">예약할 때 필요한 재료 목록을 적어 주세요. 촬영 {STUDIO.prepDays}일 전까지 수정할 수 있어요.</p>
        </section>

        <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="r-h3">이용 안내</h3>
          <div className="r-row r-row--between"><span>촬영 시간</span><b>약 {STUDIO.durationHours}시간 (+ 정리 {STUDIO.bufferHours}시간)</b></div>
          <div className="r-row r-row--between"><span>기본 촬영 (레시피 {STUDIO.includedRecipes}개)</span><b>{won(STUDIO.basePrice)}</b></div>
          <div className="r-row r-row--between"><span>레시피 추가 (1개당)</span><b>+{won(STUDIO.extraRecipePrice)}</b></div>
          <div className="r-row r-row--between"><span>예약금 (예약 확정 시 결제)</span><b>촬영비의 {Math.round(STUDIO.depositRate * 100)}%</b></div>
          <p className="r-small">남은 금액은 촬영 당일 스튜디오에서 결제해요</p>
        </section>
      </Body>
      <Foot>
        <Btn onClick={() => navigate('/recipe/studio/schedule')}>{booked ? '다른 날짜로 새로 예약하기' : '날짜와 시간 고르기'}</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- 2. 날짜·시간 ---------- */
export function StudioSchedulePage() {
  const navigate = useNavigate();
  const { studio, updateStudio } = useRecipe();
  const today = useMemo(() => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; }, []);
  const earliest = useMemo(() => { const t = new Date(today); t.setDate(t.getDate() + STUDIO.leadDays); return t; }, [today]);
  const [monthOffset, setMonthOffset] = useState(0);
  const first = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1))];
  const selDate = studio.date ? (() => { const [y, m, d] = studio.date.split('-').map(Number); return new Date(y, m - 1, d); })() : null;

  return (
    <Screen>
      <RHeader title="날짜·시간" right="1 / 3" />
      <Body>
        <Steps now={1} />
        <div className="r-row r-row--between">
          <button type="button" className="r-chip" disabled={monthOffset === 0} onClick={() => setMonthOffset((m) => m - 1)} aria-label="이전 달">‹</button>
          <b>{first.getFullYear()}년 {first.getMonth() + 1}월</b>
          <button type="button" className="r-chip" disabled={monthOffset >= 2} onClick={() => setMonthOffset((m) => m + 1)} aria-label="다음 달">›</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center' }} role="grid" aria-label="촬영 날짜">
          {DOW.map((w, i) => <span key={w} className="r-small" style={{ color: i === 0 ? 'var(--danger)' : undefined }}>{w}</span>)}
          {cells.map((d, i) => {
            if (!d) return <span key={`e${i}`} />;
            const off = d < earliest || closedDay(d);
            const on = selDate && keyOf(d) === keyOf(selDate);
            return (
              <button
                key={keyOf(d)}
                type="button"
                disabled={off}
                aria-pressed={Boolean(on)}
                onClick={() => updateStudio({ date: keyOf(d), time: '' })}
                style={{
                  height: 40, borderRadius: 10, fontWeight: on ? 800 : 500,
                  background: on ? 'var(--r-dark)' : 'transparent', color: on ? 'var(--on-primary)' : off ? 'var(--r-line)' : 'var(--r-dark)',
                }}
              >{d.getDate()}</button>
            );
          })}
        </div>
        <p className="r-small">요일 상관없이 예약할 수 있어요 · 오늘부터 {STUDIO.leadDays}일 뒤부터 가능해요</p>

        {selDate && (
          <section>
            <h3 className="r-h3" style={{ marginBottom: 8 }}>{fmtDate(studio.date)} 시간 고르기</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {STUDIO.slots.map((s, idx) => {
                const full = fullSlot(selDate, idx);
                const on = studio.time === s;
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={full}
                    className={`r-opt ${on ? 'is-on' : ''}`}
                    style={{ flexDirection: 'column', gap: 2, padding: '12px 4px', justifyContent: 'center', textAlign: 'center' }}
                    onClick={() => updateStudio({ time: s })}
                  >
                    <b>{s}</b>
                    <span className="r-small">{full ? '마감' : `~${endTime(s)}`}</span>
                  </button>
                );
              })}
            </div>
            <p className="r-small" style={{ marginTop: 8 }}>촬영은 약 {STUDIO.durationHours}시간이에요. 끝난 뒤 {STUDIO.bufferHours}시간은 청소·세트 정리 시간이라 다음 예약은 그 뒤에 잡혀요</p>
          </section>
        )}
      </Body>
      <Foot>
        <Btn disabled={!studio.date || !studio.time} onClick={() => navigate('/recipe/studio/details')}>
          {studio.date && studio.time ? `${fmtDate(studio.date)} ${studio.time} · 다음` : '날짜와 시간을 골라 주세요'}
        </Btn>
      </Foot>
    </Screen>
  );
}
const endTime = (s) => {
  const [h, m] = s.split(':').map(Number);
  return `${pad(h + STUDIO.durationHours)}:${pad(m)}`;
};

/* ---------- 3. 촬영 내용·예약자 ---------- */
export function StudioDetailsPage() {
  const navigate = useNavigate();
  const { studio, updateStudio, recipeName } = useRecipe();
  const [postcodeOpen, setPostcodeOpen] = useState(false);
  const bookAddressDetailRef = useRef(null);
  const selectBookAddress = useCallback(({ postcode, address }) => {
    updateStudio({
      bookPostcode: postcode,
      bookAddress: address,
      ...(studio.bookPostcode !== postcode || studio.bookAddress !== address ? { bookAddressDetail: '' } : {}),
    });
    setPostcodeOpen(false);
    bookAddressDetailRef.current?.focus();
  }, [studio.bookAddress, studio.bookPostcode, updateStudio]);
  // 처음 들어오면 지금 만들던 레시피 이름을 첫 촬영 레시피로 넣어 둔다
  useEffect(() => {
    if (!studio.recipes.length) updateStudio({ recipes: [recipeName.trim()] });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const recipes = studio.recipes.length ? studio.recipes : [''];
  const { ingredients } = useRecipe();
  const setItem = (id, patch) => updateStudio({ items: studio.items.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  // 앱에서 정리한 재료가 있으면 불러와 쓸 수 있게 한다 (이미 적은 재료는 뺀다)
  const have = new Set((studio.items ?? []).map((x) => x.name.trim()));
  // 등록된 레시피(샘플 목록). 1번은 지금 만들던 레시피라 이름과 재료를 앱에서 정리한 실제 값으로 쓴다.
  const registered = CHAPTERS.flatMap((c) => c.items.map((r) => ({
    key: `r${r.id}`,
    name: r.id === 1 ? (recipeName.trim() || r.name) : r.name,
    sub: `${c.name} · ${r.by}`,
    ingredients: r.id === 1 && ingredients?.length
      ? ingredients.filter((x) => x.name).map((x) => ({ name: x.name, amount: x.amount ?? '' }))
      : (RECIPE_INGREDIENTS[r.id] ?? []).map(([name, amount]) => ({ name, amount })),
  })));
  const [pickOpen, setPickOpen] = useState(false); // 등록된 레시피 고르는 시트
  const [itemsOpen, setItemsOpen] = useState(true); // 적은 재료 목록 펼침 (많아지면 접어 둘 수 있다)
  const [pickSel, setPickSel] = useState([]); // 시트에서 체크한 레시피 key
  const [unchecked, setUnchecked] = useState({}); // 재료 불러오기에서 체크를 푼 항목 `${recipeKey}:${재료}`
  const chosenKeys = registered.filter((r) => recipes.some((x) => x.trim() === r.name)).map((r) => r.key); // 촬영할 레시피로 담은 등록 레시피
  const addRecipes = (names) => {
    const clean = names.filter((n) => n && !recipes.some((x) => x.trim() === n));
    const base = recipes.length === 1 && !recipes[0].trim() ? [] : recipes; // 비어 있는 첫 칸은 대신 채운다
    updateStudio({ recipes: [...base, ...clean].slice(0, STUDIO.maxRecipes) });
  };
  const addItems = (list) => {
    setItemsOpen(true);
    const names = new Set((studio.items ?? []).map((x) => x.name.trim()));
    const fresh = list.filter((x) => !names.has(x.name.trim()));
    updateStudio({ noExtra: false, items: [...(studio.items ?? []), ...fresh.map((x, k) => ({ id: `i${Date.now()}${k}`, name: x.name, amount: x.amount ?? '', bring: false }))] });
  };
  const setRecipe = (i, v) => updateStudio({ recipes: recipes.map((r, k) => (k === i ? v : r)) });
  const price = studioPrice(recipes, studio.bookCopies ?? 0);
  const phoneOk = studio.phone.replace(/\D/g, '').length >= 9;
  const hasItems = (studio.items ?? []).some((x) => x.name.trim());
  const basicOk = Boolean(recipes.some((r) => r.trim()) && studio.name.trim() && phoneOk);
  const needsShipping = studio.bookCopies > 0;
  const shippingOk = !needsShipping || hasBookShipping(studio);
  const ingredientsOk = hasItems || studio.noExtra;
  const ok = basicOk && ingredientsOk && shippingOk;
  let nextLabel = '예약금 결제로 가기';
  if (basicOk && !ingredientsOk) nextLabel = '필요한 재료를 적어 주세요';
  else if (basicOk && !shippingOk) nextLabel = '배송지를 입력해 주세요';

  if (!studio.date || !studio.time) {
    return (
      <Screen>
        <RHeader title="촬영 내용" right="2 / 3" />
        <Body><p className="r-lead">먼저 날짜와 시간을 골라 주세요.</p></Body>
        <Foot><Btn onClick={() => navigate('/recipe/studio/schedule', { replace: true })}>날짜 고르기</Btn></Foot>
      </Screen>
    );
  }

  return (
    <Screen>
      <RHeader title="촬영 내용" right="2 / 3" />
      <Body>
        <Steps now={2} />
        <div className="r-card r-card--cream r-row r-row--between">
          <span><b>{fmtDate(studio.date)} {studio.time}</b><br /><span className="r-small">약 {STUDIO.durationHours}시간</span></span>
          <button type="button" className="r-link" onClick={() => navigate('/recipe/studio/schedule')}>변경</button>
        </div>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="r-h3">촬영할 레시피 <span className="r-small">{STUDIO.includedRecipes}개까지 기본 포함</span></h3>
          {recipes.map((r, i) => (
            <div key={i} className="r-row" style={{ gap: 8 }}>
              <input className="r-field" style={{ flex: 1 }} maxLength={30} placeholder={i === 0 ? '예) 할머니 김치찌개' : '예) 갈비찜'} aria-label={`촬영할 레시피 ${i + 1}`} value={r} onChange={(e) => setRecipe(i, e.target.value)} />
              {recipes.length > 1 && <button type="button" className="r-link" aria-label={`레시피 ${i + 1} 지우기`} onClick={() => updateStudio({ recipes: recipes.filter((_, k) => k !== i) })}>지우기</button>}
            </div>
          ))}
          {recipes.length < STUDIO.maxRecipes && (
            <div className="r-row" style={{ gap: 8 }}>
              <Btn kind="line" small onClick={() => { setPickSel([]); setPickOpen(true); }}>등록된 레시피에서 고르기</Btn>
              <Btn kind="ghost" small onClick={() => updateStudio({ recipes: [...recipes, ''] })}>직접 입력</Btn>
            </div>
          )}
          {recipes.length >= STUDIO.includedRecipes && recipes.length < STUDIO.maxRecipes && <p className="r-small">{STUDIO.includedRecipes}개를 넘으면 레시피 1개당 +{won(STUDIO.extraRecipePrice)}</p>}
        </section>

        <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Counter
            label="함께 오실 분"
            sub={`요리하시는 분과 인터뷰할 가족 모두 · 최대 ${STUDIO.maxPeople}명`}
            value={`${studio.people}명`}
            minusLabel="인원 줄이기"
            plusLabel="인원 늘리기"
            onMinus={() => updateStudio({ people: Math.max(1, studio.people - 1) })}
            onPlus={() => updateStudio({ people: Math.min(STUDIO.maxPeople, studio.people + 1) })}
          />
        </section>

        <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Counter
            label="실물 레시피북 (선택)"
            sub={`권당 ${won(STUDIO.physicalBookPrice)} · 촬영 후 제작·배송`}
            value={studio.bookCopies ? `${studio.bookCopies}권` : '없음'}
            minusLabel="권수 줄이기"
            plusLabel="권수 늘리기"
            onMinus={() => updateStudio({ bookCopies: Math.max(0, (studio.bookCopies ?? 0) - 1) })}
            onPlus={() => updateStudio({ bookCopies: Math.min(STUDIO.maxBooks, (studio.bookCopies ?? 0) + 1) })}
          />
          <p className="r-small">디지털 레시피북은 촬영비에 포함돼요</p>
          {needsShipping && (
            <div className="r-studio-shipping">
              <h3 className="r-h3">실물 레시피북 배송지</h3>
              <div className="r-studio-shipping__postcode">
                <label className="r-small" htmlFor="studio-book-postcode">우편번호</label>
                <input id="studio-book-postcode" className="r-field" autoComplete="shipping postal-code" inputMode="numeric" maxLength={5} placeholder="우편번호 5자리" required value={studio.bookPostcode} onChange={(e) => updateStudio({ bookPostcode: e.target.value.replace(/\D/g, '') })} />
                <Btn kind="line" onClick={() => setPostcodeOpen(true)}>우편번호 검색</Btn>
              </div>
              <label className="r-small">
                배송 주소
                <input className="r-field" autoComplete="shipping address-line1" maxLength={150} placeholder="도로명 주소" required value={studio.bookAddress} onChange={(e) => updateStudio({ bookAddress: e.target.value })} />
              </label>
              <label className="r-small">
                상세 주소 (선택)
                <input ref={bookAddressDetailRef} className="r-field" autoComplete="shipping address-line2" maxLength={100} placeholder="동·호수 등" value={studio.bookAddressDetail} onChange={(e) => updateStudio({ bookAddressDetail: e.target.value })} />
              </label>
              <p className="r-small">나중에 마이의 기본 배송지와 연결 · 배송 메모 추가</p>
            </div>
          )}
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <h3 className="r-h3">필요한 재료를 미리 알려 주세요</h3>
            <p className="r-small" style={{ marginTop: 4 }}>{STUDIO.prepNote}</p>
          </div>
          <details className="r-card r-card--cream" style={{ padding: 12 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700 }}>세트장에 기본으로 있는 것 보기</summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
              {STUDIO.provided.map(([g, items]) => <p key={g} className="r-small"><b>{g}</b> {items}</p>)}
            </div>
          </details>

          {(studio.items ?? []).length > 0 && (
            <details className="r-card" style={{ padding: 12 }} open={itemsOpen} onToggle={(e) => setItemsOpen(e.currentTarget.open)}>
              <summary style={{ cursor: 'pointer', fontWeight: 700 }}>
                적은 재료 {studio.items.length}개
                <span className="r-small" style={{ fontWeight: 400 }}>
                  {' '}· 직접 가져와요 {studio.items.filter((x) => x.bring).length}개
                </span>
                {!itemsOpen && (
                  <span className="r-small" style={{ display: 'block', fontWeight: 400, marginTop: 2 }}>
                    {studio.items.filter((x) => x.name.trim()).slice(0, 3).map((x) => x.name.trim()).join(', ')}
                    {studio.items.filter((x) => x.name.trim()).length > 3 ? ` 외 ${studio.items.filter((x) => x.name.trim()).length - 3}개` : ''}
                  </span>
                )}
              </summary>
              <div style={{ marginTop: 6 }}>
                <p className="r-small" style={{ marginBottom: 4 }}>오른쪽 버튼을 누르면 “스튜디오가 준비”와 “직접 가져옴”이 바뀌어요</p>
                {(studio.items ?? []).map((it, i) => (
                  <div
                    key={it.id}
                    className="r-row"
                    style={{ gap: 6, padding: '6px 0', borderTop: i ? '1px solid var(--r-line)' : undefined }}
                    // 이름을 안 적은 채 이 줄을 벗어나면 줄을 자동으로 없앤다
                    onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && !it.name.trim()) updateStudio({ items: studio.items.filter((x) => x.id !== it.id) }); }}
                  >
                    <input data-item-name className="r-field" style={{ flex: 1, minWidth: 0, padding: '7px 10px', fontSize: 14, borderRadius: 10 }} placeholder="재료 (예: 신김치)" aria-label={`재료 ${i + 1} 이름`} value={it.name} onChange={(e) => setItem(it.id, { name: e.target.value })} />
                    <input className="r-field" style={{ width: 70, padding: '7px 10px', fontSize: 14, borderRadius: 10 }} placeholder="양" aria-label={`재료 ${i + 1} 양`} value={it.amount} onChange={(e) => setItem(it.id, { amount: e.target.value })} />
                    <button
                      type="button"
                      className={`r-chip ${it.bring ? 'is-on' : ''}`}
                      style={{ padding: '5px 0', fontSize: 12, flex: 'none', width: 60, textAlign: 'center' }}
                      aria-label={`재료 ${i + 1} ${it.bring ? '직접 가져옴' : '스튜디오가 준비'} (누르면 바뀜)`}
                      onClick={() => setItem(it.id, { bring: !it.bring })}
                    >{it.bring ? '직접' : '스튜디오'}</button>
                    <button type="button" aria-label={`재료 ${i + 1} 지우기`} style={{ flex: 'none', width: 24, color: 'var(--r-mute)', fontSize: 16 }} onClick={() => updateStudio({ items: studio.items.filter((x) => x.id !== it.id) })}>✕</button>
                  </div>
                ))}
              </div>
            </details>
          )}

          <details className="r-card r-card--cream" style={{ padding: 12 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700 }}>등록된 레시피에서 재료 불러오기</summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10 }}>
              {chosenKeys.length === 0 && <p className="r-small">촬영할 레시피를 “등록된 레시피에서 고르기”로 담으면, 그 레시피의 재료를 여기서 골라 넣을 수 있어요.</p>}
              {registered.filter((r) => chosenKeys.includes(r.key)).map((r) => {
                const rows = r.ingredients;
                const on = (n) => unchecked[`${r.key}:${n}`] !== true;
                const target = rows.filter((x) => !isBasic(x.name) && on(x.name) && !have.has(x.name.trim()));
                return (
                  <div key={r.key} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <b>{r.name}</b>
                    {rows.length === 0 && <p className="r-small">이 레시피에는 정리된 재료가 없어요</p>}
                    {rows.map((x) => {
                      const added = have.has(x.name.trim());
                      const basic = isBasic(x.name);
                      return (
                        <label key={x.name} className="r-check" style={{ opacity: added || basic ? 0.6 : 1 }}>
                          <input type="checkbox" disabled={added || basic} checked={!added && !basic && on(x.name)} onChange={(e) => setUnchecked((u) => ({ ...u, [`${r.key}:${x.name}`]: !e.target.checked }))} />
                          <span>{x.name}{x.amount ? ` · ${x.amount}` : ''} {added && <Badge tone="ok">추가됨</Badge>}{basic && !added && <Badge>세트장에 있어요</Badge>}</span>
                        </label>
                      );
                    })}
                    {rows.length > 0 && (
                      <Btn kind="line" small disabled={!target.length} onClick={() => addItems(target)}>{target.length ? `선택한 재료 ${target.length}개 추가` : '추가할 재료가 없어요'}</Btn>
                    )}
                  </div>
                );
              })}
            </div>
          </details>

          <div className="r-row" style={{ gap: 8 }}>
            <Btn
              kind="line"
              small
              onClick={() => {
                setItemsOpen(true);
                // 이름이 빈 줄이 이미 있으면 새로 만들지 않고 그 줄에 커서를 둔다
                const blank = (studio.items ?? []).some((x) => !x.name.trim());
                if (blank) { setTimeout(() => [...document.querySelectorAll('input[data-item-name]')].find((el) => !el.value)?.focus(), 50); return; }
                updateStudio({ noExtra: false, items: [...(studio.items ?? []), { id: `i${Date.now()}`, name: '', amount: '', bring: false }] });
                setTimeout(() => [...document.querySelectorAll('input[data-item-name]')].at(-1)?.focus(), 80); // 방금 만든 줄에 바로 적을 수 있게
              }}
            >+ 재료 추가</Btn>
          </div>

          <label className="r-check">
            <input
              type="checkbox"
              checked={Boolean(studio.noExtra)}
              onChange={(e) => {
                if (!e.target.checked) { updateStudio({ noExtra: false }); return; }
                // 기본 재료만 쓴다고 하면 적어 둔 재료는 필요 없으니 비운다 (적어 둔 게 있으면 먼저 물어본다)
                const filled = (studio.items ?? []).filter((x) => x.name.trim()).length;
                if (filled && !window.confirm(`적어 둔 재료 ${filled}개가 모두 지워져요. 세트장 기본 재료만 쓸까요?`)) return;
                updateStudio({ noExtra: true, items: [] });
              }}
            />
            <span><b>세트장 기본 재료만으로 충분해요</b><br /><span className="r-small">추가로 필요한 재료가 없을 때만 체크해 주세요</span></span>
          </label>
          <p className="r-small">{fmtDate(prepDeadline(studio.date))}까지 재료를 수정할 수 있어요 (촬영 {STUDIO.prepDays}일 전). 이후에는 재료 준비를 맞추기 어려워요.</p>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="r-h3">촬영 때 바라는 점 <span className="r-small">(선택)</span></h3>
          <textarea className="r-field r-field--faint" rows={3} aria-label="촬영 요청 사항" placeholder="예) 어머니 인터뷰를 길게 담고 싶어요 · 손주들도 함께 나와요" value={studio.note} onChange={(e) => updateStudio({ note: e.target.value })} />
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="r-h3">예약하시는 분</h3>
          <input className="r-field" placeholder="이름" aria-label="예약자 이름" autoComplete="name" value={studio.name} onChange={(e) => updateStudio({ name: e.target.value })} />
          <input className="r-field" placeholder="연락처 (예: 010-1234-5678)" aria-label="예약자 연락처" inputMode="tel" autoComplete="tel" value={studio.phone} onChange={(e) => updateStudio({ phone: e.target.value })} />
          {studio.phone && !phoneOk && <p className="r-small" style={{ color: 'var(--danger)' }}>연락처를 끝까지 적어 주세요</p>}
          <p className="r-small">예약 확인과 일정 안내를 문자로 보내 드려요</p>
        </section>

        <section className="r-card" aria-labelledby="studio-estimated-cost">
          <h3 id="studio-estimated-cost" className="r-h3">예상 비용</h3>
          <dl className="r-studio-costs">
            <div><dt>합계</dt><dd>{won(price.total)}</dd></div>
            <div className="r-studio-costs__deposit"><dt>지금 결제할 예약금</dt><dd>{won(price.deposit)}</dd></div>
            <div><dt>촬영 당일 결제할 금액</dt><dd>{won(price.balance)}</dd></div>
          </dl>
        </section>
      </Body>
      {needsShipping && postcodeOpen && <StudioPostcodeSheet onClose={() => setPostcodeOpen(false)} onSelect={selectBookAddress} />}
      <BottomSheet open={pickOpen} onClose={() => setPickOpen(false)} title="등록된 레시피에서 고르기">
        <div className="r-sheet" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
          <p className="r-small">촬영할 레시피를 골라 주세요 (최대 {STUDIO.maxRecipes - recipes.filter((x) => x.trim()).length}개 더)</p>
          {registered.map((r) => {
            const already = recipes.some((x) => x.trim() === r.name);
            const on = pickSel.includes(r.key);
            return (
              <label key={r.key} className="r-check" style={{ opacity: already ? 0.5 : 1 }}>
                <input
                  type="checkbox"
                  disabled={already}
                  checked={already || on}
                  onChange={(e) => setPickSel((l) => (e.target.checked ? [...l, r.key] : l.filter((k) => k !== r.key)))}
                />
                <span><b>{r.name}</b> {already && <Badge tone="ok">담음</Badge>}<br /><span className="r-small">{r.sub}</span></span>
              </label>
            );
          })}
          <Btn disabled={!pickSel.length} onClick={() => { addRecipes(registered.filter((r) => pickSel.includes(r.key)).map((r) => r.name)); setPickOpen(false); }}>
            {pickSel.length ? `${pickSel.length}개 담기` : '레시피를 골라 주세요'}
          </Btn>
        </div>
      </BottomSheet>
      <Foot>
        <Btn disabled={!ok} onClick={() => { updateStudio({ items: (studio.items ?? []).filter((x) => x.name.trim()) }); navigate('/recipe/studio/pay'); }}>{nextLabel}</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- 4. 예약금 결제 ---------- */
const PAY_METHODS = ['신용·체크카드', '카카오페이', '네이버페이', '계좌이체'];

export function StudioPayPage() {
  const navigate = useNavigate();
  const { studio, updateStudio } = useRecipe();
  const [method, setMethod] = useState(PAY_METHODS[0]);
  const [agree, setAgree] = useState(false);
  const [paying, setPaying] = useState(false);
  const recipes = studio.recipes.filter((r) => r.trim());
  const price = studioPrice(recipes, studio.bookCopies ?? 0);

  if (!studio.date || !studio.time || !recipes.length) {
    return (
      <Screen>
        <RHeader title="예약금 결제" right="3 / 3" />
        <Body><p className="r-lead">예약 정보가 아직 없어요. 처음부터 진행해 주세요.</p></Body>
        <Foot><Btn onClick={() => navigate('/recipe/studio', { replace: true })}>스튜디오 안내로</Btn></Foot>
      </Screen>
    );
  }

  if (studio.bookCopies > 0 && !hasBookShipping(studio)) {
    return (
      <Screen>
        <RHeader title="예약금 결제" right="3 / 3" />
        <Body><p className="r-lead">실물 레시피북을 받을 배송지를 먼저 입력해 주세요.</p></Body>
        <Foot><Btn onClick={() => navigate('/recipe/studio/details', { replace: true })}>배송지 입력하기</Btn></Foot>
      </Screen>
    );
  }

  // 실제 결제(PG) 연결 전: 결제 성공으로 보고 예약을 확정한다. PG 가 붙으면 이 함수에서 결제 승인 후 서버에 예약을 만든다.
  const pay = async () => {
    setPaying(true);
    await new Promise((r) => setTimeout(r, 900));
    const no = `ST-${studio.date.slice(2, 4)}${studio.date.slice(5, 7)}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    updateStudio({ status: 'paid', bookingNo: no, paidAt: new Date().toISOString(), payMethod: method, deposit: price.deposit, total: price.total, book: price.book });
    navigate('/recipe/studio/done', { replace: true });
  };

  return (
    <Screen>
      <RHeader title="예약금 결제" right="3 / 3" />
      <Body>
        <Steps now={3} />
        <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h3 className="r-h3">예약 내용</h3>
          <div className="r-row r-row--between"><span>일시</span><b>{fmtDate(studio.date)} {studio.time}</b></div>
          <div className="r-row r-row--between"><span>레시피</span><b style={{ textAlign: 'right' }}>{recipes.join(', ')}</b></div>
          <div className="r-row r-row--between"><span>인원</span><b>{studio.people}명</b></div>
          {studio.bookCopies > 0 && <div className="r-row r-row--between"><span>실물 책</span><b>{studio.bookCopies}권</b></div>}
          <div className="r-row r-row--between"><span>예약자</span><b>{studio.name} · {studio.phone}</b></div>
          <BookShippingSummary studio={studio} />
          <div className="r-row r-row--between">
            <span>필요한 재료</span>
            <span style={{ textAlign: 'right' }}>{(studio.items ?? []).filter((x) => x.name.trim()).length ? `${(studio.items ?? []).filter((x) => x.name.trim()).length}개 · ${(studio.items ?? []).filter((x) => x.name.trim() && x.bring).length}개는 직접 가져와요` : '세트장 기본 재료만'}</span>
          </div>
        </section>

        <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="r-row r-row--between"><span>기본 촬영 (레시피 {STUDIO.includedRecipes}개)</span><span>{won(STUDIO.basePrice)}</span></div>
          {price.extra > 0 && <div className="r-row r-row--between"><span>추가 레시피 {price.count - STUDIO.includedRecipes}개</span><span>{won(price.extra)}</span></div>}
          <div className="r-row r-row--between"><span>디지털 레시피북</span><span>포함</span></div>
          {price.book > 0 && <div className="r-row r-row--between"><span>실물 레시피북 {studio.bookCopies}권</span><span>{won(price.book)}</span></div>}
          <div className="r-row r-row--between"><span>합계</span><span>{won(price.total)}</span></div>
          <div className="r-row r-row--between"><span>촬영 당일 결제할 금액</span><span>{won(price.balance)}</span></div>
          <div className="r-total"><span>지금 결제할 예약금</span><span>{won(price.deposit)}</span></div>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="r-h3">결제 수단</h3>
          {PAY_METHODS.map((m) => (
            <button key={m} type="button" className={`r-opt ${method === m ? 'is-on' : ''}`} onClick={() => setMethod(m)} aria-pressed={method === m}>
              <span className="r-grow"><span className="r-opt__t">{m}</span></span>
              {method === m && <Icon name="check" />}
            </button>
          ))}
        </section>

        <section className="r-card r-card--cream" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h3 className="r-h3">취소·환불 안내</h3>
          {STUDIO.refund.map(([when, what]) => (
            <div key={when} className="r-row r-row--between"><span className="r-small">{when}</span><b className="r-small">{what}</b></div>
          ))}
        </section>

        <label className="r-check">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span><b>예약 내용과 취소·환불 안내를 확인했어요</b></span>
        </label>
      </Body>
      <Foot>
        <Btn disabled={!agree || paying} onClick={pay}>{paying ? '결제 중…' : `예약금 ${won(price.deposit)} 결제하기`}</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- 5. 예약 완료 ---------- */
export function StudioDonePage() {
  const navigate = useNavigate();
  const { studio, updateStudio, resetStudio } = useRecipe();
  const canceled = studio.status === 'canceled';
  const recipes = studio.recipes.filter((r) => r.trim());

  if (studio.status !== 'paid' && !canceled) {
    return (
      <Screen>
        <RHeader title="예약 내역" left="close" onLeft={() => navigate('/recipe/new')} />
        <Body><p className="r-lead">예약 내역이 없어요.</p></Body>
        <Foot><Btn onClick={() => navigate('/recipe/studio', { replace: true })}>스튜디오 예약하기</Btn></Foot>
      </Screen>
    );
  }

  const cancel = () => {
    if (!window.confirm('예약을 취소할까요? 취소 시점에 따라 예약금이 일부만 환불될 수 있어요.')) return;
    updateStudio({ status: 'canceled' });
  };

  return (
    <Screen>
      <RHeader title={canceled ? '예약 취소됨' : '예약 완료'} left="close" onLeft={() => navigate('/recipe/new')} />
      <Body>
        <div style={{ textAlign: 'center' }}>
          <span className="r-icontile" style={{ margin: '0 auto 12px' }}><Icon name={canceled ? 'warn' : 'check'} size={28} /></span>
          <h2 className="r-h1">{canceled ? '예약이 취소됐어요' : '촬영 예약이 확정됐어요'}</h2>
          <p className="r-lead" style={{ marginTop: 8 }}>
            {canceled ? '환불은 안내된 기준에 따라 영업일 3~5일 안에 처리돼요' : `${studio.name}님 연락처로 확인 문자를 보내 드렸어요`}
          </p>
        </div>

        <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 8, opacity: canceled ? 0.6 : 1 }}>
          <div className="r-row r-row--between"><span>예약번호</span><b>{studio.bookingNo}</b></div>
          <div className="r-row r-row--between"><span>일시</span><b>{fmtDate(studio.date)} {studio.time}</b></div>
          <div className="r-row r-row--between"><span>장소</span><b>[스튜디오 주소]</b></div>
          <div className="r-row r-row--between"><span>레시피</span><b style={{ textAlign: 'right' }}>{recipes.join(', ')}</b></div>
          <div className="r-row r-row--between"><span>인원</span><b>{studio.people}명</b></div>
          {studio.bookCopies > 0 && <div className="r-row r-row--between"><span>실물 책</span><b>{studio.bookCopies}권 (촬영 후 제작)</b></div>}
          <BookShippingSummary studio={studio} />
          <div className="r-row r-row--between"><span>결제한 예약금</span><b>{won(studio.deposit ?? 0)}</b></div>
          <div className="r-row r-row--between"><span>당일 결제할 금액</span><b>{won((studio.total ?? 0) - (studio.deposit ?? 0))}</b></div>
        </section>

        {!canceled && (studio.items ?? []).some((x) => x.name.trim()) && (
          <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h3 className="r-h3">알려 주신 재료</h3>
            {studio.items.filter((x) => x.name.trim()).map((x) => (
              <div key={x.id} className="r-row r-row--between">
                <span>{x.name}{x.amount ? ` · ${x.amount}` : ''}</span>
                <Badge tone={x.bring ? 'warn' : 'ok'}>{x.bring ? '직접 가져와요' : '스튜디오 준비'}</Badge>
              </div>
            ))}
            <p className="r-small">{fmtDate(prepDeadline(studio.date))}까지 바꿀 수 있어요</p>
          </section>
        )}

        {!canceled && (
          <section className="r-card r-card--cream" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h3 className="r-h3">촬영 당일 준비하세요</h3>
            {STUDIO.todo.map((t) => <p key={t} className="r-row" style={{ gap: 8 }}><Icon name="check" size={16} /> <span>{t}</span></p>)}
            <p className="r-small">촬영이 끝나면 영상과 사진이 디지털 레시피북에 자동으로 들어가요{studio.bookCopies > 0 ? ' · 실물 책은 그다음 제작·배송돼요' : ''}</p>
          </section>
        )}
      </Body>
      <Foot>
        <div className="r-foot__row">
          {canceled ? (
            <Btn kind="ghost" onClick={() => { resetStudio(); navigate('/recipe/studio'); }}>새로 예약하기</Btn>
          ) : (
            <Btn kind="ghost" onClick={cancel}>예약 취소</Btn>
          )}
          <Btn onClick={() => navigate('/recipe/list')}>내 레시피로</Btn>
        </div>
      </Foot>
    </Screen>
  );
}
