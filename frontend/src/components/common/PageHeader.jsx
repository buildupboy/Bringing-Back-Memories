// 하위 화면 상단: 뒤로 · 제목 · 오른쪽 보조 정보
import { useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import './PageHeader.css';

export default function PageHeader({ title, right, backTo, onBack }) {
  const navigate = useNavigate();
  const goBack = () => {
    if (onBack) return onBack();
    if (backTo) return navigate(backTo);
    return navigate(-1);
  };
  return (
    <header className="page-header">
      <button type="button" className="page-header__back" onClick={goBack} aria-label="뒤로">
        <Icon name="back" />
      </button>
      <h1 className="page-header__title">{title}</h1>
      {right && <div className="page-header__right">{right}</div>}
    </header>
  );
}
