export function hasWorkingContent(letter) {
  return Boolean(letter.title || letter.author || letter.recipient || letter.date || letter.text || letter.storyBefore || letter.storyAfter || letter.files?.length || letter.relatedPhotos?.length || letter.qrRequested || letter.qrMedia);
}
