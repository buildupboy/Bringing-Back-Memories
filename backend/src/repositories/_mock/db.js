// 개발·발표용 인메모리 저장소.
//
// 왜 있나: 아직 Supabase 프로젝트(.env)가 없는 상태에서도 내 기록 · MY 화면을 끝까지 시연하기 위해서다.
// 규칙: 이 파일은 repositories/ 만 import 한다. service·controller 는 repository 함수만 쓴다.
//      → 나중에 Supabase 로 옮길 때 repository 내부만 바꾸면 된다. (테이블 설계 초안은 supabase/drafts/records_my_draft.sql)
//
// 데이터는 서버 프로세스 메모리에만 있다. 서버를 재시작하면 시드 상태로 돌아간다.
import { randomUUID } from 'node:crypto';
import { DEMO_USER, isDemoMode } from '../../lib/demo.js';
import { seedOrders } from './seedOrders.js';
import { seedUser } from './seed.js';

const tables = new Map();

function table(name) {
  if (!tables.has(name)) tables.set(name, new Map());
  return tables.get(name);
}

const clone = (row) => (row ? structuredClone(row) : null);

export function insert(name, row) {
  const now = new Date().toISOString();
  const saved = { id: randomUUID(), created_at: now, updated_at: now, ...row };
  table(name).set(saved.id, saved);
  return clone(saved);
}

export function findById(name, id) {
  return clone(table(name).get(id));
}

export function findOne(name, predicate) {
  for (const row of table(name).values()) if (predicate(row)) return clone(row);
  return null;
}

export function findMany(name, predicate = () => true) {
  return [...table(name).values()].filter(predicate).map(clone);
}

export function update(name, id, patch) {
  const row = table(name).get(id);
  if (!row) return null;
  Object.assign(row, patch, { updated_at: new Date().toISOString() });
  return clone(row);
}

export function remove(name, id) {
  return table(name).delete(id);
}

export function removeMany(name, predicate) {
  for (const [id, row] of table(name)) if (predicate(row)) table(name).delete(id);
}

// ── 사용자별 시드 ─────────────────────────────────────────────
// 처음 보는 사용자(req.user.id)면 시연용 데이터를 채워 넣는다.
const seeded = new Set();

export function ensureSeed(userId, profile = {}) {
  if (!userId || seeded.has(userId)) return;
  seeded.add(userId);
  seedUser({ insert, findOne, update }, userId, profile);
  seedOrders({ insert, findOne, findMany, update }, userId); // 시드 프로젝트의 결제 내역 (주문 내역 · 영수증)
}

// 시연 리허설용: 한 사용자의 데이터를 전부 지우고 다시 시드한다.
export function resetUser(userId, profile = {}) {
  const ownedProjectIds = new Set(
    findMany('projects', (p) => p.owner_id === userId).map((p) => p.id),
  );
  for (const [name, rows] of tables) {
    for (const [id, row] of rows) {
      if (row.owner_id === userId || row.user_id === userId || ownedProjectIds.has(row.project_id)) {
        rows.delete(id);
      }
    }
    if (name === 'users') rows.delete(userId);
  }
  seeded.delete(userId);
  ensureSeed(userId, profile);
}

// 시연 모드면 서버가 뜨자마자 시연용 사용자를 채워 둔다 → 가족 업로드 링크(/gather/join/demo-family)가 바로 열린다
if (isDemoMode) ensureSeed(DEMO_USER.id);
