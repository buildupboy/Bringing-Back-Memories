// OCR 공급자는 나중에 RE 백엔드에 연결한다. 브라우저에 키를 두지 않는다.
export async function requestLetterOcr() {
  const error = new Error('아직 글자 인식 서비스가 연결되지 않았어요. 편지 내용을 직접 입력해 주세요.');
  error.code = 'OCR_NOT_CONNECTED';
  throw error;
}
