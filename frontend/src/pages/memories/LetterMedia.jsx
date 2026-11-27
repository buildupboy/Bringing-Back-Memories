import { useEffect, useState } from 'react';

export default function LetterMedia({ media }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [media?.data]);
  if (!media) return null;
  const isAudio = media.type?.startsWith('audio/');
  const isVideo = media.type?.startsWith('video/');
  if (!isAudio && !isVideo) return <p className="memory__error" role="alert">지원하지 않는 미디어 형식이에요.</p>;
  return <div className="memory__letter-media"><p>{media.name}</p>{isAudio ? <audio className="memory__media" controls src={media.data} onError={() => setFailed(true)} /> : <video className="memory__media" controls playsInline src={media.data} onError={() => setFailed(true)} />}{failed && <p className="memory__error" role="alert">이 기기에서 재생할 수 없는 파일이에요. 다른 파일을 선택해 주세요.</p>}</div>;
}
