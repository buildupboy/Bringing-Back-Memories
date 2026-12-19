import { useRef, useState } from 'react';
import './Memories.css';

export default function ImageCrop({ file, onApply, onCancel, requireSelection = false, selectionMessage = '글자 한 개만 드래그하거나 경계를 조절해 선택해 주세요.', title = '수록할 영역 선택', instructions = '사진 위에서 손가락이나 마우스를 드래그해 영역을 선택하세요. 아래 조절기로도 바꿀 수 있어요.', hideAdjustments = false }) {
  const [area, setArea] = useState({ left:0, top:0, right:100, bottom:100 });
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(false);
  const origin = useRef(null);
  const update = (name, value) => { setSelected(true); setArea(current => ({...current,[name]:Number(value)})); };
  const point = event => { const rect=event.currentTarget.getBoundingClientRect(); return {x:Math.max(0,Math.min(100,(event.clientX-rect.left)/rect.width*100)), y:Math.max(0,Math.min(100,(event.clientY-rect.top)/rect.height*100))}; };
  const start = event => { if (event.button !== 0) return; origin.current=point(event); event.currentTarget.setPointerCapture(event.pointerId); };
  const move = event => { if (!origin.current) return; const end=point(event); setSelected(true); setArea({left:Math.min(origin.current.x,end.x),top:Math.min(origin.current.y,end.y),right:Math.max(origin.current.x,end.x),bottom:Math.max(origin.current.y,end.y)}); };
  const finish = () => { origin.current=null; };
  const apply = async () => {
    if (requireSelection && !selected) return setError(selectionMessage);
    if (area.right <= area.left || area.bottom <= area.top) return setError('이미지에서 영역을 드래그하거나 경계를 조절해 주세요.');
    try {
      const image = new Image(); image.src=file.data; await image.decode();
      const x=Math.round(image.naturalWidth*area.left/100), y=Math.round(image.naturalHeight*area.top/100);
      const width=Math.max(1,Math.min(image.naturalWidth-x,Math.round(image.naturalWidth*(area.right-area.left)/100)));
      const height=Math.max(1,Math.min(image.naturalHeight-y,Math.round(image.naturalHeight*(area.bottom-area.top)/100)));
      const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
      const context=canvas.getContext('2d'); if (!context) throw new Error('이미지를 편집할 수 없어요.');
      context.filter=`brightness(${brightness}%) contrast(${contrast}%)`; context.drawImage(image,x,y,width,height,0,0,width,height);
      onApply({...file,originalData:file.originalData || file.data,data:canvas.toDataURL('image/png'),type:'image/png'}, {...area});
    } catch { setError('이미지를 편집하지 못했어요. 다른 이미지를 사용해 주세요.'); }
  };
  return <section className="memory__card"><h3>{title}</h3><p>{instructions}</p><div className="memory__crop" onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}><img src={file.data} alt="남길 영역을 선택할 이미지" draggable="false" style={{filter:`brightness(${brightness}%) contrast(${contrast}%)`}} /><div className="memory__crop-selection" style={{left:`${area.left}%`,top:`${area.top}%`,right:`${100-area.right}%`,bottom:`${100-area.bottom}%`}} /></div>{[['left','왼쪽'],['top','위'],['right','오른쪽'],['bottom','아래']].map(([key,label]) => <label className="memory__field" key={key}>{label} {Math.round(area[key])}%<input type="range" min="0" max="100" value={area[key]} onChange={e => update(key,e.target.value)} /></label>)}{!hideAdjustments && <><label className="memory__field">밝기 {brightness}%<input type="range" min="50" max="150" value={brightness} onChange={e => setBrightness(Number(e.target.value))} /></label><label className="memory__field">대비 {contrast}%<input type="range" min="50" max="150" value={contrast} onChange={e => setContrast(Number(e.target.value))} /></label><p>밝기와 대비 조절은 AI 복원이 아니며 원본은 별도로 유지돼요.</p></>}{error && <p className="memory__error" role="alert">{error}</p>}<div className="memory__row"><button className="memory__secondary" onClick={onCancel}>취소</button><button className="memory__primary" onClick={apply}>적용</button></div></section>;
}
