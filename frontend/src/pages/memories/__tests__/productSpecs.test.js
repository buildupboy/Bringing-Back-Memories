import test from 'node:test';
import assert from 'node:assert/strict';
import { LETTER_BOOK_CLASSIC, MEMORY_KEYRING_CLASSIC, keyringOrderConfiguration, letterBookOrderConfiguration, validQuantity } from '../productSpecs.js';

test('실물 서간집과 키링의 최소 수량을 각각 적용한다', () => {
  assert.equal(validQuantity(1, LETTER_BOOK_CLASSIC.minimumQuantity), false);
  assert.equal(validQuantity(2, LETTER_BOOK_CLASSIC.minimumQuantity), true);
  assert.equal(validQuantity(1, MEMORY_KEYRING_CLASSIC.minimumQuantity), true);
  assert.equal(validQuantity(1.5, MEMORY_KEYRING_CLASSIC.minimumQuantity), false);
});
test('기존 초안의 이전 인쇄 옵션은 클래식 제작 정보에 반영하지 않는다', () => {
  const draft = {title:'편지',format:'실물 서간집',template:'모던',printOptions:{size:'크게',binding:'하드커버',quantity:2}};
  const result = letterBookOrderConfiguration(draft,2);
  assert.equal(result.template,'클래식');
  assert.deepEqual(result.printOptions,{quantity:2});
  assert.equal(result.productSpec.widthMm,148);
  assert.equal(draft.printOptions.binding,'하드커버');
});
test('디지털만 제작할 때는 인쇄 수량을 포함하지 않는다', () => {
  assert.equal(letterBookOrderConfiguration({format:'디지털 서간집'},1).printOptions,null);
});
test('이전 키링 옵션은 제외하고 고정 사양과 콘텐츠를 유지한다', () => {
  const draft={title:'목소리',keyringShape:'circle',keyringPhoto:{name:'family.jpg',type:'image/jpeg',data:'data:image/jpeg;base64,abc'},keyringPhotoScale:1.2,keyringPhotoX:40,keyringPhotoY:55,color:'블랙',material:'금속',quantity:'3'};
  const result=keyringOrderConfiguration(draft);
  assert.equal(result.keyringShape,'circle');
  assert.equal(result.keyringPhoto.data,draft.keyringPhoto.data);
  assert.equal(result.productSpec.design,'앞면 사진 · 원형');
  assert.equal(result.color,undefined);
  assert.equal(result.material,undefined);
  assert.equal(result.title,'목소리');
  assert.equal(result.quantity,3);
  assert.equal(result.productSpec.thicknessMm,3);
  assert.equal(draft.color,'블랙');
});
