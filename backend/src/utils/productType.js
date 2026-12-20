// DB(projects.product_type 등)와 프론트가 쓰는 상품 값이 다르다. 변환은 이 파일에서만 한다.
//   DB   : photobook · recipebook · letterbook · keyring        (통합본 schema.sql)
//   프론트: photo-album · recipe-book · letter-book · nfc-keyring (라우트 /product/:type)
const DB_TO_CLIENT = {
  photobook: 'photo-album',
  recipebook: 'recipe-book',
  letterbook: 'letter-book',
  integratedbook: 'integrated-book',
  keyring: 'nfc-keyring',
};
const CLIENT_TO_DB = Object.fromEntries(Object.entries(DB_TO_CLIENT).map(([db, client]) => [client, db]));

export const PRODUCT_LABEL = {
  photobook: '사진첩 복원',
  recipebook: '레시피북',
  letterbook: '서간집',
  integratedbook: '통합 책',
  keyring: 'NFC 키링',
};

export const toClientType = (dbType) => DB_TO_CLIENT[dbType] ?? dbType;

// 프론트 값이 들어와도, DB 값이 들어와도 DB 값으로 돌려준다. 모르는 값이면 null.
export const toDbType = (type) => CLIENT_TO_DB[type] ?? (DB_TO_CLIENT[type] ? type : null);
