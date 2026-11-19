// 모든 응답은 이 두 함수를 거친다.
//   성공: res.json(ok(data))
//   실패: res.status(4xx).json(fail(code, message))   ← code 가 첫 번째 인자!
// 실패 응답은 보통 직접 만들지 말고 AppError 를 throw 해서 errorHandler 에 맡긴다.

export const ok = (data) => ({ success: true, data });

export const fail = (code, message) => ({ success: false, error: { code, message } });
