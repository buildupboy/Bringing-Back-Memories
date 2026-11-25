export function validateClip(clip, duration) {
  if (!clip?.enabled) return '';
  const start = Number(clip.start);
  const end = Number(clip.end);
  if (clip.start === '' || clip.end === '' || !Number.isFinite(start) || !Number.isFinite(end)) return '시작과 끝 시간을 초 단위로 입력해 주세요.';
  if (!Number.isFinite(duration) || duration <= 0) return '영상 길이를 확인할 수 없어요. 다른 파일을 선택해 주세요.';
  if (start < 0 || end <= start || end > duration) return '시작 시간은 0초 이상, 끝 시간은 시작 시간보다 크고 영상 길이 이하여야 해요.';
  return '';
}
