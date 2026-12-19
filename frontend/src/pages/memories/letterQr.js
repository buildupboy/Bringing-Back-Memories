import QRCode from 'qrcode';

// Use only media that the photo album has already linked and uploaded.
export function albumQrChoices(album) {
  const choices = [];
  for (const photo of album.photos || []) {
    const title = album.photoInfo?.[photo.id]?.title || photo.name || '사진';
    const voice = (album.recordings || []).find(item => item.id === album.qrLinks?.[photo.id]);
    if (voice?.serverId) choices.push({ mediaId: voice.serverId, kind: 'voice', title: `${title} · 목소리` });
    const video = album.videoQrVideos?.[photo.id];
    if (video?.serverId && album.videoQrStatus?.[photo.id] === 'linked') choices.push({ mediaId: video.serverId, kind: 'video', title: `${title} · 동영상` });
  }
  return choices;
}

export function isLocalQrUrl(value) {
  try { const url = new URL(value); const host = url.hostname.toLowerCase(); return url.protocol !== 'https:' || ['localhost', '0.0.0.0', '[::1]', '::1'].includes(host) || host.endsWith('.localhost') || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host); }
  catch { return true; }
}

export async function createLetterQr(choice, origin) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(choice.mediaId)) throw new Error('사진첩에 저장된 QR 정보를 확인해 주세요.');
  const url = new URL(`/qr/${choice.mediaId}`, origin).href;
  const data = await QRCode.toDataURL(url, { margin: 4, width: 1000, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
  return { mediaId: choice.mediaId, kind: choice.kind, url, data };
}
