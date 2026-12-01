// 테이블: projects
//   위: 내 기록 · 모으기 / 아래: 사진첩 · 서간집 (Supabase)
//
// 내 기록은 두 곳의 프로젝트를 합쳐서 본다.
//   - 시연 데이터(_mock/db.js): 시안 · 원본 수거 · 가족 업로드처럼 아직 DB 테이블이 없는 기능의 예시
//   - Supabase projects: 만들기 화면에서 실제로 만든 책 · 결제한 주문 (Supabase 연결 시)
//   서비스 쪽은 어느 쪽인지 몰라도 된다. 아래 toProject / toDbPatch 가 DB 행 ↔ 내 기록 모양을 바꿔 준다.
import { toAppProductType, toDbProductType } from '../constants/products.js';
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

const T = 'projects';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 상태값 이름이 DB 와 내 기록이 조금 다르다 (통합본: in_production · awaiting_customer · canceled)
const STATUS_TO_DB = { producing: 'in_production', awaiting_approval: 'awaiting_customer', cancelled: 'canceled' };
const STATUS_FROM_DB = Object.fromEntries(Object.entries(STATUS_TO_DB).map(([app, dbValue]) => [dbValue, app]));
const REORDER_TO_DB = { to_physical: 'digital_to_print' };
const REORDER_FROM_DB = { digital_to_print: 'to_physical' };

// orders 와 FK 가 두 개(projects.order_id · orders.project_id)라 어느 쪽인지 이름으로 고른다
const DB_SELECT = '*, order:orders!projects_order_fk(order_no)';

const dateOnly = (iso) => (iso ? String(iso).slice(0, 10) : null);

function toProject(row) {
  return {
    id: row.id,
    owner_id: row.user_id,
    product_type: toAppProductType(row.product_type),
    title: row.title,
    status: STATUS_FROM_DB[row.status] ?? row.status,
    intake_method: 'mobile', // DB 에 접수 방식 컬럼이 없다 — 만들기 화면 주문은 모두 모바일 접수형
    order_id: row.order_id,
    order_no: row.order?.order_no ?? null,
    expected_arrival_at: row.estimated_arrival_at ? new Date(`${row.estimated_arrival_at}T00:00:00+09:00`).toISOString() : null,
    reorder_of: row.source_project_id,
    reorder_type: REORDER_FROM_DB[row.reorder_type] ?? row.reorder_type,
    has_physical: true,
    thumb_tone: 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
    source: 'db',
  };
}

// 내 기록 모양 → DB 컬럼. DB 에 없는 값(시연용 표지 색 등)은 버린다.
function toDbPatch(patch) {
  const out = {};
  if ('owner_id' in patch) out.user_id = patch.owner_id;
  if ('product_type' in patch) out.product_type = toDbProductType(patch.product_type);
  if ('title' in patch) out.title = patch.title;
  if ('status' in patch) out.status = STATUS_TO_DB[patch.status] ?? patch.status;
  if ('order_id' in patch) out.order_id = patch.order_id;
  if ('expected_arrival_at' in patch) out.estimated_arrival_at = dateOnly(patch.expected_arrival_at);
  if ('reorder_of' in patch) out.source_project_id = patch.reorder_of;
  if ('reorder_type' in patch) out.reorder_type = REORDER_TO_DB[patch.reorder_type] ?? patch.reorder_type;
  if ('current_step' in patch) out.current_step = patch.current_step;
  if ('total_steps' in patch) out.total_steps = patch.total_steps;
  return out;
}

const isMock = (id) => Boolean(db.findById(T, id));

// DB 에 있는 프로젝트인지 (주문을 DB 에도 남길지 고를 때)
export function isDbProject(project) {
  return project?.source === 'db';
}

// statuses 를 주면 그 상태만
export async function findAllByOwner(ownerId, statuses) {
  db.ensureSeed(ownerId);
  const mock = db.findMany(T, (r) => r.owner_id === ownerId);
  const real = supabase
    ? unwrap(await supabase.from(T).select(DB_SELECT).eq('user_id', ownerId)).map(toProject)
    : [];
  return [...mock, ...real].filter((p) => !statuses || statuses.includes(p.status));
}

export async function findById(id) {
  const mock = db.findById(T, id);
  if (mock || !supabase || !UUID.test(String(id))) return mock;
  const row = unwrap(await supabase.from(T).select(DB_SELECT).eq('id', id).maybeSingle());
  return row ? toProject(row) : null;
}

// store: 'mock'(기본) | 'db' — 실제 주문으로 생긴 프로젝트만 DB 에 만든다
export async function insert(row, { store = 'mock' } = {}) {
  if (store !== 'db' || !supabase) return db.insert(T, row);
  const saved = unwrap(
    await supabase
      .from(T)
      .insert({ current_step: 0, total_steps: 0, ...toDbPatch(row) })
      .select(DB_SELECT)
      .single(),
  );
  return toProject(saved);
}

export async function update(id, patch) {
  if (isMock(id) || !supabase) return db.update(T, id, patch);
  const dbPatch = toDbPatch(patch);
  if (Object.keys(dbPatch).length === 0) return findById(id);
  const saved = unwrap(
    await supabase
      .from(T)
      .update({ ...dbPatch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select(DB_SELECT)
      .single(),
  );
  return toProject(saved);
}

// ── 홈 · 장바구니 (읽기 전용, Supabase) ──
const COLUMNS = 'id, title, product_type, status, current_step, total_steps, estimated_arrival_at, updated_at, created_at';

// ── 사진첩 · 서간집 (Supabase) ──
export function listCompletedAlbums(ownerId) {
  return supabase.from('projects').select('id,title,photo_albums!inner(project_id)').eq('user_id', ownerId).eq('product_type', 'photobook').eq('status', 'completed').order('updated_at', { ascending: false });
}

export function findCompletedAlbum(ownerId, id) {
  return supabase.from('projects').select('id,title,photo_albums!inner(project_id)').eq('user_id', ownerId).eq('id', id).eq('product_type', 'photobook').eq('status', 'completed').maybeSingle();
}

export async function findAllByUser(userId) {
  return unwrap(
    await supabase.from('projects').select(COLUMNS).eq('user_id', userId).order('updated_at', { ascending: false }),
  );
}

export async function findByIdsForUser(userId, ids) {
  if (!ids.length) return [];
  return unwrap(await supabase.from('projects').select(COLUMNS).eq('user_id', userId).in('id', ids));
}

export async function findByIdForUser(userId, id) {
  return unwrap(await supabase.from('projects').select(COLUMNS).eq('user_id', userId).eq('id', id).maybeSingle());
}

export async function removeDraftForUser(userId, id) {
  unwrap(await supabase.from('projects').delete().eq('user_id', userId).eq('id', id).eq('status', 'draft'));
}

export async function searchByTitle(userId, term, limit = 10) {
  return unwrap(
    await supabase
      .from('projects')
      .select(COLUMNS)
      .eq('user_id', userId)
      .neq('status', 'draft')
      .ilike('title', `%${term}%`)
      .limit(limit),
  );
}
