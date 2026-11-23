import { useState } from 'react';
import './Memories.css';

// Keep the original image intact and create a separate selected-area image.
export default function ImageCrop({ file, onApply, onCancel }) {
  const [area, setArea] = useState({ left: 0, top: 0, right: 100, bottom: 100 });
  const [error, setError] = useState('');
  const update = (name, value) => setArea(a => ({ ...a, [name]: Number(value) }));
  const apply = async () => {
    if (area.right <= area.left || area.bottom <= area.top) return setError('오른쪽과 아래쪽 경계가 시작점보다 커야 해요.');
    try {
      const image = new Image();
      image.src = file.data;
      await image.decode();
      const x = Math.round(image.naturalWidth * area.left / 100);
      const y = Math.round(image.naturalHeight * area.top / 100);
      const width = Math.max(1, Math.round(image.naturalWidth * (area.right - area.left) / 100));
      const height = Math.max(1, Math.round(image.naturalHeight * (area.bottom - area.top) / 100));
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('이미지를 편집할 수 없어요.');
      context.drawImage(image, x, y, width, height, 0, 0, width, height);
      onApply({ ...file, originalData: file.originalData || file.data, data: canvas.toDataURL('image/png'), type: 'image/png' });
    } catch { setError('이미지를 편집하지 못했어요. 다른 이미지를 사용해 주세요.'); }
  };
  return <section className="memory__card"><h3>수록할 영역 선택</h3><div className="memory__crop"><img src={file.data} alt="영역을 선택할 이미지" /><div className="memory__crop-selection" style={{ left:`${area.left}%`, top:`${area.top}%`, right:`${100-area.right}%`, bottom:`${100-area.bottom}%` }} /></div>{[['left','왼쪽'],['top','위'],['right','오른쪽'],['bottom','아래']].map(([key,label]) => <label className="memory__field" key={key}>{label} {area[key]}%<input type="range" min="0" max="100" value={area[key]} onChange={e => update(key,e.target.value)} /></label>)}{error && <p className="memory__error" role="alert">{error}</p>}<div className="memory__row"><button className="memory__secondary" onClick={onCancel}>취소</button><button className="memory__primary" onClick={apply}>영역 적용</button></div></section>;
}
