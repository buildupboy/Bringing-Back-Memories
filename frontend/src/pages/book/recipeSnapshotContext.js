import { createContext } from 'react';
// 편집기에서 가져온 레시피 쪽을 그릴 때 쓰는 값 { book, recipes }. 쪽마다 복사하지 않고 책 전체가 한 벌을 나눠 쓴다.
export const RecipeSnapshotContext = createContext(null);
export const LetterPaperContext = createContext(null); // 서간집 챕터 기본 편지지
