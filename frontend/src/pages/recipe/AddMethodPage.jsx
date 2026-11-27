// R-01. 레시피 추가 방법 선택
import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { METHODS, RECIPE_CATEGORIES } from './mock.js';
import { useRecipe } from './RecipeContext.jsx';
import { SourcesSheet } from './ResultPages.jsx';
import { Badge, Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

export default function AddMethodPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { resetDraft, recipeName, setRecipeName, recipeCategory, setRecipeCategory } = useRecipe();
  const nameRef = useRef(null);
  const [needName, setNeedName] = useState(false);
  // 방법을 고르기 전에 레시피 이름을 먼저 적게 한다
  const go = (to) => {
    if (!recipeName.trim()) {
      setNeedName(true);
      nameRef.current?.focus();
      return;
    }
    navigate(to);
  };
  // 튜토리얼을 건너뛴 사용자에게는 팁을 1회만 보여준다.
  const [showTip, setShowTip] = useState(Boolean(state?.skippedTutorial));

  return (
    <Screen>
      <RHeader title="레시피 추가" left="close" onLeft={() => navigate('/')} right="3 / 20" />
      <Body>
        <div>
          <p className="r-eyebrow">새 레시피</p>
          <h2 className="r-h1" style={{ margin: '8px 0' }}>{'어떤 방법으로\n레시피를 남길까요?'}</h2>
          <p className="r-lead">여러 방법을 섞어도 하나의 레시피로 합쳐져요.</p>
        </div>

        <div>
          <label className="r-small" htmlFor="recipe-name">레시피 이름</label>
          <input
            id="recipe-name"
            ref={nameRef}
            className="r-field"
            maxLength={30}
            placeholder="예) 할머니 김치찌개"
            value={recipeName}
            onChange={(e) => { setRecipeName(e.target.value); setNeedName(false); }}
            style={{ marginTop: 6, borderColor: needName ? 'var(--danger)' : undefined }}
          />
          {needName && <p className="r-small" style={{ color: 'var(--danger)', marginTop: 4 }}>레시피 이름을 먼저 적어주세요</p>}
        </div>

        <div>
          <p className="r-small">분류 <span style={{ color: 'var(--r-mute)' }}>· 나중에 분류별로 모아서 책에 넣어요</span></p>
          <div className="r-chips" style={{ marginTop: 6 }}>
            {RECIPE_CATEGORIES.map((c) => (
              <button key={c} type="button" className={`r-chip ${recipeCategory === c ? 'is-on' : ''}`} onClick={() => setRecipeCategory(c)}>{c}</button>
            ))}
            <button type="button" className={`r-chip ${!RECIPE_CATEGORIES.includes(recipeCategory) ? 'is-on' : 'r-chip--line'}`} onClick={() => { if (RECIPE_CATEGORIES.includes(recipeCategory)) setRecipeCategory(''); }}>직접 입력</button>
          </div>
          {!RECIPE_CATEGORIES.includes(recipeCategory) && (
            <input className="r-field" style={{ marginTop: 8 }} maxLength={12} placeholder="분류 이름 (예: 제사 음식)" aria-label="분류 직접 입력" value={recipeCategory} onChange={(e) => setRecipeCategory(e.target.value)} />
          )}
        </div>

        {showTip && (
          <button type="button" className="r-tip" style={{ textAlign: 'left' }} onClick={() => setShowTip(false)}>
            여러 방법을 섞어도 하나의 레시피로 합쳐져요
          </button>
        )}

        {METHODS.map((m) => (
          <button key={m.id} type="button" className={`r-opt ${m.dark ? 'r-opt--dark' : ''} ${m.badge ? 'is-on' : ''}`} onClick={() => (m.id === 'studio' ? navigate(m.to) : go(m.to))}>
            <span className="r-icontile"><Icon name={m.icon} /></span>
            <span className="r-grow">
              <span className="r-opt__t">{m.title}{m.badge && <Badge>{m.badge}</Badge>}</span>
              <span className="r-small">{m.desc}</span>
            </span>
            <Icon name="chevron" />
          </button>
        ))}

        {/* 아이콘과 글자 높이가 맞도록 한 줄을 가운데 정렬한 flex 로 둔다 */}
        <p className="r-small" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, lineHeight: 1 }}>
          <Icon name="info" size={14} />
          <span>임시저장된 레시피 1개 ·</span>
          <button type="button" className="r-link" style={{ lineHeight: 1 }} onClick={() => go('/recipe/result')}>이어서 하기</button>
        </p>
        <p className="r-small" style={{ textAlign: 'center' }}>
          작성 내용은 이 브라우저에 자동 저장돼요 ·{' '}
          <button
            type="button"
            className="r-link"
            style={{ fontSize: 12, fontWeight: 400, color: 'var(--r-mute)' }}
            onClick={() => window.confirm('저장된 작성 내용(영상·녹음·사진 포함)을 모두 지우고 처음부터 다시 시작할까요?') && resetDraft()}
          >
            처음부터 다시 시작
          </button>
        </p>
      </Body>
    </Screen>
  );
}

/* ---------- 자료 모으기: AI 정리 맡기기 전에 한 레시피에 여러 방법을 더한다 ---------- */
const SOURCE_OF = { video: 'video', memo: 'memo', write: 'write', voice: 'voice' }; // 방법 id → 담긴 자료 키

export function CollectPage() {
  const navigate = useNavigate();
  const { recipeTitle, sources, videoCount, pickedVideos, voice, memoPhotos } = useRecipe();
  const [view, setView] = useState(null); // 눌러서 보는 담은 자료 ('영상'|'메모'|'글'|'녹음')
  const added = [
    sources.video && { k: 'video', f: '영상', t: `영상 ${videoCount}개`, d: '요리 영상' },
    sources.memo && { k: 'memo', f: '메모', t: `손글씨 메모 ${memoPhotos.length || 1}장`, d: '메모 사진' },
    sources.write && { k: 'write', f: '글', t: '직접 쓴 글', d: '질문에 답하며 쓴 글' },
    sources.voice && { k: 'voice', f: '녹음', t: '녹음 1개', d: '말로 설명한 녹음' },
  ].filter(Boolean);

  return (
    <Screen>
      <RHeader title="자료 모으기" left="close" onLeft={() => navigate('/recipe/new')} />
      <Body>
        <div>
          <p className="r-eyebrow">{recipeTitle}</p>
          <h2 className="r-h1" style={{ margin: '8px 0' }}>{'한 가지 방법이 더 있으면\n레시피가 더 정확해져요'}</h2>
          <p className="r-lead">영상, 메모, 글, 녹음을 섞어도 하나의 레시피로 합쳐져요. 다 모았으면 정리를 맡기세요</p>
        </div>

        <section>
          <h3 className="r-h3">지금까지 담은 자료 <span className="r-small">{added.length}가지</span></h3>
          {added.length ? (
            <ul className="r-list">
              {added.map((a) => (
                <li key={a.k}>
                  {/* 눌러서 담은 자료(영상·메모·글·녹음)를 바로 확인한다 */}
                  <button type="button" className="r-row r-grow" style={{ gap: 10, textAlign: 'left', justifyContent: 'space-between' }} onClick={() => setView(a.f)}>
                    <span className="r-row" style={{ gap: 10 }}>
                      <Icon name="check" size={18} />
                      <span><b>{a.t}</b><br /><span className="r-small">{a.d} · 눌러서 보기</span></span>
                    </span>
                    <Icon name="chevron" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="r-small" style={{ marginTop: 6 }}>아직 담은 자료가 없어요. 아래에서 방법을 골라 주세요.</p>
          )}
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 className="r-h3">다른 방법으로 더하기</h3>
          {METHODS.filter((m) => m.id !== 'studio').map((m) => {
            const done = sources[SOURCE_OF[m.id]];
            return (
              <button key={m.id} type="button" className="r-opt" onClick={() => navigate(m.to)}>
                <span className="r-icontile"><Icon name={m.icon} /></span>
                <span className="r-grow">
                  <span className="r-opt__t">{m.title}{done && <Badge tone="ok">담음</Badge>}</span>
                  <span className="r-small">{done ? '더 추가할 수 있어요' : m.desc}</span>
                </span>
                <Icon name="chevron" />
              </button>
            );
          })}
        </section>
      </Body>
      <SourcesSheet open={Boolean(view)} onClose={() => setView(null)} pickedVideos={pickedVideos} focus={view ?? ''} sources={sources} voice={voice} />
      <Foot note="여러 방법을 섞어도 하나의 레시피로 합쳐져요">
        <Btn disabled={!added.length} onClick={() => navigate('/recipe/processing')}>RE에게 정리 맡기기</Btn>
      </Foot>
    </Screen>
  );
}
