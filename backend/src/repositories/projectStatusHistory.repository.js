// 테이블: project_status_histories
//   프로젝트의 단계 목록과 단계별 상태(done / current / pending). 화면은 이 행을 그대로 그린다.
//   프로젝트가 시연 데이터면 시연 저장소, DB 프로젝트면 Supabase 에서 읽고 쓴다 (project.repository 참고).
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

const T = 'project_status_histories';

// DB 는 in_progress, 내 기록은 current
const STATE_TO_DB = { current: 'in_progress' };
const STATE_FROM_DB = { in_progress: 'current' };
// DB 에 action 컬럼이 없다 — 단계 이름으로 어느 화면으로 보낼지 정한다 (constants/records.js STEP_TEMPLATES 와 같게)
const ACTION_BY_KEY = { proof: 'proof', measure_check: 'recipe_measure' };

const dateOnly = (iso) => (iso ? String(iso).slice(0, 10) : null);
const toIso = (date) => (date ? new Date(`${date}T00:00:00+09:00`).toISOString() : null);

function toStep(row) {
  return {
    id: row.id,
    project_id: row.project_id,
    seq: row.step_no,
    key: row.step_key,
    label: row.label,
    state: STATE_FROM_DB[row.state] ?? row.state,
    needs_customer: row.requires_customer,
    action: ACTION_BY_KEY[row.step_key] ?? null,
    occurred_at: row.completed_at,
    expected_at: toIso(row.expected_at),
    detail: row.detail,
    progress_text: null,
    due_at: null,
  };
}

function toDbPatch(patch) {
  const out = {};
  if ('project_id' in patch) out.project_id = patch.project_id;
  if ('seq' in patch) out.step_no = patch.seq;
  if ('key' in patch) out.step_key = patch.key;
  if ('label' in patch) out.label = patch.label;
  if ('state' in patch) {
    out.state = STATE_TO_DB[patch.state] ?? patch.state;
    if (patch.state === 'current') out.started_at = new Date().toISOString();
  }
  if ('needs_customer' in patch) out.requires_customer = patch.needs_customer;
  if ('occurred_at' in patch) out.completed_at = patch.occurred_at;
  if ('expected_at' in patch) out.expected_at = dateOnly(patch.expected_at);
  if ('detail' in patch) out.detail = patch.detail;
  return out;
}

const isMockProject = (projectId) => Boolean(db.findById('projects', projectId));
const useDb = (projectId) => Boolean(supabase) && !isMockProject(projectId);

export async function findAllByProject(projectId) {
  if (!useDb(projectId)) {
    return db.findMany(T, (r) => r.project_id === projectId).sort((a, b) => a.seq - b.seq);
  }
  const rows = unwrap(await supabase.from(T).select('*').eq('project_id', projectId).order('step_no'));
  return rows.map(toStep);
}

export async function findAllByProjects(projectIds) {
  const mockIds = new Set(projectIds.filter(isMockProject));
  const dbIds = supabase ? projectIds.filter((id) => !mockIds.has(id)) : [];
  const mock = db.findMany(T, (r) => mockIds.has(r.project_id));
  const real = dbIds.length ? unwrap(await supabase.from(T).select('*').in('project_id', dbIds)).map(toStep) : [];
  return [...mock, ...real].sort((a, b) => a.seq - b.seq);
}

export async function insert(row) {
  if (!useDb(row.project_id)) return db.insert(T, row);
  return toStep(unwrap(await supabase.from(T).insert(toDbPatch(row)).select('*').single()));
}

export async function update(id, patch) {
  if (db.findById(T, id) || !supabase) return db.update(T, id, patch);
  return toStep(unwrap(await supabase.from(T).update(toDbPatch(patch)).eq('id', id).select('*').single()));
}
