import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from '../draft.js';

globalThis.FileReader = class {
  readAsDataURL(file) {
    queueMicrotask(() => {
      this.onprogress?.({lengthComputable:true,loaded:5,total:10});
      this.result = `data:${file.type};base64,${file.name}`;
      this.onload?.();
    });
  }
};
test('여러 파일을 개별 이름과 데이터로 읽는다', async () => {
  const files = [{name:'first',type:'image/png'},{name:'second',type:'image/png'}];
  const output = await Promise.all(files.map(file => readFile(file)));
  assert.deepEqual(output.map(file => file.name), ['first','second']);
  assert.notEqual(output[0].data,output[1].data);
});
test('파일 읽기 진행률을 전달한다', async () => {
  const progress = [];
  await readFile({name:'clip',type:'video/mp4'}, value => progress.push(value));
  assert.deepEqual(progress,[50]);
});
