// 적립 내역 한 줄. 적립은 초록 +, 사용 · 소멸은 붉은 −. 부호와 금액은 서버 값 그대로.
//   라벨에 어떤 기록에서 생겼는지(sourceLabel)를 함께 적는다.
import { formatMonthDay } from '../../../utils/format.js';
import './PointHistoryRow.css';

const TYPE_TEXT = { earn: '적립', use: '사용', expire: '소멸' };

export default function PointHistoryRow({ item }) {
  const plus = item.amount > 0;
  const amount = `${plus ? '+' : '−'}${Math.abs(item.amount).toLocaleString('ko-KR')}`;
  return (
    <li className="point-row">
      <span className="point-row__body">
        <span className="point-row__reason">
          {item.sourceLabel && item.type !== 'earn' ? `${item.sourceLabel} ${item.reason}` : item.reason}
        </span>
        <span className="point-row__meta">
          {formatMonthDay(item.createdAt)} · {TYPE_TEXT[item.type]}
          {item.sourceLabel && item.type === 'earn' && ` · ${item.sourceLabel}`}
        </span>
      </span>
      <span className={`point-row__amount ${plus ? 'is-plus' : 'is-minus'}`}>{amount}</span>
    </li>
  );
}
