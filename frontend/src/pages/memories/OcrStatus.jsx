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
  return <section className="memory__card memory__ocr" aria-live="polite"><h3>글자 인식</h3>{status !== 'review' && <p>글자 인식과 이미지 복원은 아직 연결되지 않았어요. 원본을 확인하고 편지 내용을 직접 입력할 수 있어요.</p>}{status === 'loading' && <p role="status">글자 인식을 요청하고 있어요…</p>}{status === 'error' && <p className="memory__error" role="alert">{message}</p>}{status === 'review' && <><p>인식된 내용을 확인하고 수정하세요. 일부만 수록하려면 텍스트를 선택해 주세요.</p><label className="memory__field">인식 결과<textarea value={text} onChange={event => { setText(event.target.value); setSelection(null); }} onSelect={event => setSelection({start:event.currentTarget.selectionStart,end:event.currentTarget.selectionEnd})} /></label><button type="button" className="memory__secondary" onClick={() => onApply(text)} disabled={!text.trim()}>전체 내용 적용</button><button type="button" className="memory__secondary" onMouseDown={event => event.preventDefault()} onClick={() => onApply(selectedText)} disabled={!selectedText.trim()}>선택한 부분만 적용</button></>}<button className="memory__secondary" type="button" onClick={run} disabled={status === 'loading'}>{status === 'error' ? '다시 확인하기' : status === 'review' ? '다시 인식하기' : '글자 인식 연결 확인'}</button></section>;
}
