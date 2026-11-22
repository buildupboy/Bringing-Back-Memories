// 의도된 에러는 이걸 throw 한다. errorHandler 가 fail(code, message) 응답으로 바꿔준다.
//   throw new AppError(404, 'PROJECT_NOT_FOUND', '프로젝트를 찾을 수 없습니다.');
//   code 는 대문자 스네이크 케이스.
export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}
