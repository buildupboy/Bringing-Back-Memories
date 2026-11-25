import { PRINT_SPEC } from './printLayout.js';

export async function inspectInteriorPdf(bytes) {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.load(bytes);
  const pages = pdf.getPages();
  const pointsToMm = points => points * 25.4 / 72;
  const issues = [];
  if (pages.length !== PRINT_SPEC.targetPages) issues.push(`내지가 ${pages.length}쪽이에요. 32쪽이어야 해요.`);
  pages.forEach((page, index) => {
    const { width, height } = page.getSize();
    const crop = page.getCropBox();
    const media = page.getMediaBox();
    const cropMatches = ['x', 'y', 'width', 'height'].every(key => Math.abs(pointsToMm(crop[key] - media[key])) <= 0.5);
    if (Math.abs(pointsToMm(width) - PRINT_SPEC.sheetWidthMm) > 0.5 || Math.abs(pointsToMm(height) - PRINT_SPEC.sheetHeightMm) > 0.5 || page.getRotation().angle % 360 !== 0 || !cropMatches) {
      issues.push(`${index + 1}쪽의 크기 또는 방향이 158 × 220mm 세로와 달라요.`);
    }
  });
  return { pageCount: pages.length, issues };
}
