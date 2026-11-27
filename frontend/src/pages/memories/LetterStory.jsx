export function LetterStory({ label, text, before = false }) {
  if (!text?.trim()) return null;
  return <aside className={`memory__story ${before ? 'memory__page-story--before' : ''}`}><p className="memory__story-label">{label}</p><p className="memory__pre">{text}</p></aside>;
}

export function LetterStoryEditor({ letter, onChange }) {
  return <details className="memory__story-editor" key={letter.id}>
    <summary>이 편지에 이야기 더하기 <span>선택</span></summary>
    <p>편지에 얽힌 기억이나 지금의 마음을 남겨 보세요. 편지 원문과 구분해 보여드려요.</p>
    <label className="memory__field">편지 앞 이야기<textarea value={letter.storyBefore || ''} onChange={event => onChange({storyBefore:event.target.value})} placeholder="이 편지를 받았던 날의 이야기를 적어 보세요" /></label>
    <label className="memory__field">편지 뒤 이야기<textarea value={letter.storyAfter || ''} onChange={event => onChange({storyAfter:event.target.value})} placeholder="편지를 다시 읽으며 떠오른 마음을 적어 보세요" /></label>
  </details>;
}
