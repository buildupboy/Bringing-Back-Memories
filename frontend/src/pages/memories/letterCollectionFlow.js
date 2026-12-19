// Older letters keep their existing shape. Generated pages live alongside the
// original fields, so replacing the result never changes the source material.
export function insertHandwrittenPages(letters, selectedId, files, request) {
  if (!Array.isArray(files) || !files.length || !letters.some(letter => letter.id === selectedId)) return { letters, selectedId };
  return {
    selectedId,
    letters: letters.map(letter => letter.id === selectedId ? {
      ...letter,
      handwritingPages: files,
      handwritingResult: { targetText: request.targetText || '', source: request.source || 'ai-generated' },
    } : letter),
  };
}
