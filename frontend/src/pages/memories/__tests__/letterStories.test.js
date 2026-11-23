import test from 'node:test';
import assert from 'node:assert/strict';
import { hasWorkingContent } from '../letterStories.js';
import { letterBookOrderConfiguration } from '../productSpecs.js';

test('old empty drafts remain empty while story-only drafts are protected', () => {
  assert.equal(hasWorkingContent({ title: '', text: '', files: [] }), false);
  assert.equal(hasWorkingContent({ storyBefore: '그날의 기억', files: [] }), true);
  assert.equal(hasWorkingContent({ storyAfter: '지금의 마음', files: [] }), true);
  assert.equal(hasWorkingContent({ relatedPhotos: [{ data: 'photo' }] }), true);
});

test('order configuration preserves story text independently of the original letter', () => {
  const letter = { id: '1', text: '편지 원문', storyBefore: '그날\n기억', storyAfter: '지금의 마음' };
  const result = letterBookOrderConfiguration({ format: '디지털 서간집', letters: [letter] }, 1);
  assert.equal(result.letters[0].text, '편지 원문');
  assert.equal(result.letters[0].storyBefore, '그날\n기억');
  assert.equal(result.letters[0].storyAfter, '지금의 마음');
});
