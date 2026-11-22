// service: 비즈니스 로직. 여러 repository 를 조합하고, 규칙 위반은 AppError 로 throw 한다.
// req/res 를 모른다. supabase 를 직접 부르지 않는다.
import * as productRepository from '../repositories/product.repository.js';

export async function getSummary() {
  const products = await productRepository.findAllActive();

  return {
    headline: '잊고 지낸 기억을, 다시 손에 잡히는 책으로.',
    products,
  };
}
