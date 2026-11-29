// 알림함 (H-09) — 홈 소유. 각 파트는 이벤트가 생길 때 notifications 에 insert 한다.
//   type   : my_book (내 책) · family (가족) · re_news (RE 소식)   ← 알림함 필터 탭
//   event  : 아이콘을 고르는 데 쓴다 (아래 EVENT_ICON)
//   target_screen + target_id : 눌렀을 때 갈 화면 (아래 TARGET_PATH)
import { supabase } from '../lib/supabase.js';
import * as notificationRepository from '../repositories/notification.repository.js';
import { AppError } from '../utils/AppError.js';
import { groupLabel, relativeLabel } from '../utils/date.js';
import { isUuid } from '../utils/validate.js';

const TYPES = ['my_book', 'family', 're_news'];

const EVENT_ICON = {
  order_paid: 'doc',
  step_started: 'doc',
  completed: 'gift',
  restore_done: 'image',
  proof_arrived: 'doc',
  proof_confirmed: 'doc',
  shipped: 'truck',
  family_upload: 'upload',
  family_reaction: 'heart',
  anniversary: 'gift',
  recommendation: 'gift',
};

const TARGET_PATH = {
  record: (id) => `/records/${id}`,
  gather: (id) => `/gather/${id}`,
  recommendation: (id) => `/home/recommendations/${id}`,
  cart: () => '/cart',
  anniversary: () => '/anniversary',
};

export async function getNotifications(user, type) {
  if (type && type !== 'all' && !TYPES.includes(type)) {
    throw new AppError(400, 'INVALID_INPUT', 'type 은 my_book · family · re_news 중 하나예요.');
  }
  const rows = await notificationRepository.findAllByUser(user.id, type && type !== 'all' ? type : null);
  const now = new Date();
  return rows.map((n) => ({
    id: n.id,
    type: n.type,
    icon: EVENT_ICON[n.event] ?? 'doc',
    title: n.title,
    sub: n.body ?? '',
    time: relativeLabel(n.created_at, now),
    group: groupLabel(n.created_at, now),
    read: n.read_at !== null,
    to: TARGET_PATH[n.target_screen]?.(n.target_id) ?? null,
  }));
}

export const getUnreadCount = (user) => (user ? notificationRepository.countUnread(user.id) : 0);

// 이미 읽은 알림이어도 오류로 보지 않는다 (두 번 눌러도 괜찮게)
export async function markRead(user, id) {
  if (!isUuid(id)) throw new AppError(404, 'NOTIFICATION_NOT_FOUND', '알림을 찾을 수 없어요.');
  await notificationRepository.markRead(user.id, id);
  return null;
}

export async function markAllRead(user) {
  await notificationRepository.markAllRead(user.id);
  return null;
}

// 각 파트가 이벤트마다 부른다. 알림은 부가 기능이라 실패해도 원래 요청(결제 · 단계 진행)은 막지 않는다.
//   notify(userId, { type: 'my_book', event: 'order_paid', title, body, targetScreen: 'record', targetId })
export async function notify(userId, { type = 'my_book', event, title, body = null, targetScreen = null, targetId = null }) {
  // 시연 저장소(DB 밖) 책은 id 가 uuid 가 아니라서 알림을 남길 수 없다
  if (!supabase || !isUuid(userId) || (targetId && !isUuid(targetId))) return;
  try {
    await notificationRepository.insert({
      user_id: userId,
      type,
      event,
      title,
      body,
      target_screen: targetScreen,
      target_id: targetId,
    });
  } catch (err) {
    console.warn('[notify] 알림을 남기지 못했어요', event, err.message);
  }
}
