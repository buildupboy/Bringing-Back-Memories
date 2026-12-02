import { useState } from 'react';
import { requestLetterOcr } from './letterProcessing.js';

// 결과는 실제 서비스 응답이 있을 때만 보여 주고, 사용자가 직접 선택해 반영한다.
export default function OcrStatus({ files, onApply }) {
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const [text, setText] = useState('');
  const [selection, setSelection] = useState(null);
  const run = async () => {
    setStatus('loading');
    setMessage('');
    try {
      const result = await requestLetterOcr(files);
      if (typeof result?.text !== 'string' || !result.text.trim()) throw new Error('인식된 글자가 없어요. 이미지를 확인하거나 직접 입력해 주세요.');
      setText(result.text);
      setSelection(null);
      setStatus('review');
    } catch (error) {
      setStatus('error');
      setMessage(error.message || '글자 인식 요청에 실패했어요. 다시 시도해 주세요.');
    }
  };
  const selectedText = selection && selection.end > selection.start ? text.slice(selection.start, selection.end) : '';
  return <section className="memory__card memory__ocr" aria-live="polite"><h3>글자 인식</h3>{status !== 'review' && <p>인식을 요청하면 선택한 이미지가 CLOVA OCR로 전송돼요. 결과는 확인하고 수정할 수 있어요.</p>}{status === 'loading' && <p role="status">글자 인식을 요청하고 있어요…</p>}{status === 'error' && <p className="memory__error" role="alert">{message}</p>}{status === 'review' && <><p>인식된 내용을 확인하고 수정하세요. 일부만 수록하려면 텍스트를 선택해 주세요.</p><div className="memory__ocr-comparison"><section className="memory__ocr-original" aria-label="인식에 사용한 편지 사진"><h4>편지 사진</h4>{files.map((file, index) => <figure key={`${file.name || 'photo'}-${index}`}><img src={file.data} alt={`${index + 1}번째 편지 사진`} /><figcaption>{files.length > 1 ? `${index + 1}번째 사진` : '원본 사진'}</figcaption></figure>)}</section><label className="memory__field">인식 결과 · 직접 수정할 수 있어요<textarea value={text} onChange={event => { setText(event.target.value); setSelection(null); }} onSelect={event => setSelection({start:event.currentTarget.selectionStart,end:event.currentTarget.selectionEnd})} /></label></div><button type="button" className="memory__secondary" onClick={() => onApply(text)} disabled={!text.trim()}>전체 내용 적용</button><button type="button" className="memory__secondary" onMouseDown={event => event.preventDefault()} onClick={() => onApply(selectedText)} disabled={!selectedText.trim()}>선택한 부분만 적용</button></>}<button className="memory__secondary" type="button" onClick={run} disabled={status === 'loading'}>{status === 'error' ? '다시 확인하기' : status === 'review' ? '다시 인식하기' : '글자 인식 요청'}</button></section>;
}
