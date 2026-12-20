import * as projectRepository from '../repositories/project.repository.js';
import * as integratedBookRepository from '../repositories/integrated_book.repository.js';
import { AppError } from '../utils/AppError.js';

export async function get(userId, projectId) {
  const project = await projectRepository.findByIdForUser(userId, projectId);
  if (!project || project.product_type !== 'integratedbook') throw new AppError(404, 'INTEGRATED_BOOK_NOT_FOUND', '통합 책을 찾을 수 없어요.');
  const [book] = await integratedBookRepository.findByProjects([projectId]);
  if (!book) throw new AppError(404, 'INTEGRATED_BOOK_NOT_FOUND', '통합 책 내용을 찾을 수 없어요.');
  const { data, error } = await integratedBookRepository.download(book.composition_path);
  if (error) throw new AppError(503, 'INTEGRATED_BOOK_READ_FAILED', '통합 책 내용을 불러오지 못했어요.');
  try { return { projectId, pageCount: book.page_count, composition: JSON.parse(await data.text()) }; }
  catch { throw new AppError(500, 'INTEGRATED_BOOK_INVALID', '저장된 통합 책 내용을 읽을 수 없어요.'); }
}
