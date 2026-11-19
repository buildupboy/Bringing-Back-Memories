// 아직 구현 전인 화면용 자리표시자. 화면을 만들면 이 컴포넌트 사용을 지운다.
export default function PagePlaceholder({ title, description, children }) {
  return (
    <section className="page">
      <h1 className="page__title">{title}</h1>
      {description && <p className="page__desc">{description}</p>}
      {children}
    </section>
  );
}
