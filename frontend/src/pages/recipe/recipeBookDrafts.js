const DEFAULT_BOOK = {
  title: '', size: '정사각형', cover: '하드커버', design: '사진 크게', paper: '무광',
  spreads: null, opts: { stories: true, memo: true },
};

const makeDraft = (saved) => ({
  id: saved.id,
  book: { ...DEFAULT_BOOK, ...saved.book },
  bookPick: Array.isArray(saved.bookPick) ? saved.bookPick : [],
  qrPlaces: saved.qrPlaces ?? {},
  paid: Boolean(saved.paid),
  delivery: saved.delivery || 'both',
  qty: saved.qty || 2,
  updatedAt: saved.updatedAt ?? 0,
});

const hasDraft = ({ book, bookPick }) => Boolean(book.spreads?.length || bookPick.length);
const keepActive = ({ active, saved }) => hasDraft(active) ? [active, ...saved] : saved;

export function restoreBookDrafts(snapshot = {}) {
  const id = snapshot.activeBookId ?? 'original';
  return {
    active: makeDraft({ ...snapshot, id, updatedAt: snapshot.bookUpdatedAt }),
    saved: (Array.isArray(snapshot.savedBookDrafts) ? snapshot.savedBookDrafts : [])
      .filter((draft) => draft?.id && draft.id !== id)
      .map(makeDraft)
      .filter(hasDraft),
  };
}

export function updateBookDraft(state, field, update, updatedAt) {
  const value = typeof update === 'function' ? update(state.active[field]) : update;
  if (Object.is(state.active[field], value)) return state;
  return { ...state, active: { ...state.active, [field]: value, updatedAt } };
}

export function startBookDraft(state, id) {
  return { active: makeDraft({ id }), saved: keepActive(state) };
}

export function openBookDraft(state, id) {
  const active = state.saved.find((draft) => draft.id === id);
  if (!active) return state;
  return { active, saved: keepActive(state).filter((draft) => draft.id !== id) };
}

// 만들던 책 하나를 지운다. 지금 편집 중인 책이면 빈 책으로 바꾸고, 저장해 둔 책이면 목록에서만 뺀다. 레시피·영상은 건드리지 않는다.
export function deleteBookDraft(state, id, freshId) {
  if (state.active.id === id) return { active: makeDraft({ id: freshId }), saved: state.saved };
  return { ...state, saved: state.saved.filter((draft) => draft.id !== id) };
}

export function listBookDrafts(state) {
  return keepActive(state).slice().sort((a, b) => b.updatedAt - a.updatedAt);
}
