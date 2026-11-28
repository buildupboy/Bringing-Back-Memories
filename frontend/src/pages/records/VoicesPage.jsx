// N-06 목소리 모음 — 모든 책 · 사진에 담긴 목소리를 한곳에서 바로 듣는다.
//   사람별 / 책별로 묶어 보고, 들리는 말 한 줄과 담긴 쪽(QR)을 같이 보여준다. 다시 얻을 수 없는 기록이라 내려받기도 둔다.
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { formatDuration } from '../../utils/format.js';
import { useVoices } from './useRecords.js';
import './VoicesPage.css';

const GROUPS = [
  ['speaker', '사람별'],
  ['book', '책별'],
];

function groupVoices(voices, by) {
  const map = new Map();
  for (const v of voices) {
    const key = by === 'speaker' ? v.speaker : v.bookTitle;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(v);
  }
  return [...map.entries()].map(([name, list]) => ({
    name,
    list,
    totalSec: list.reduce((sum, v) => sum + (v.durationSec ?? 0), 0),
  }));
}

function VoiceRow({ voice, playing, onToggle, showBook }) {
  return (
    <li className={`voice${playing ? ' is-playing' : ''}`}>
      <button
        type="button"
        className="voice__play"
        onClick={() => onToggle(voice)}
        aria-label={`${voice.title} ${playing ? '멈추기' : '듣기'}`}
        aria-pressed={playing}
      >
        <Icon name={playing ? 'close' : 'play'} size={18} />
      </button>
      <div className="voice__body">
        <p className="voice__title">{voice.title}</p>
        <p className="text-xs muted">
          {[showBook ? voice.bookTitle : voice.speaker, voice.pageNo && `${voice.pageNo}쪽 QR`, formatDuration(voice.durationSec ?? 0)]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {voice.transcript && <p className="voice__transcript">“{voice.transcript}”</p>}
      </div>
      <div className="voice__actions">
        {voice.url && (
          <a className="voice__icon-btn" href={voice.url} download aria-label={`${voice.title} 내려받기`}>
            <Icon name="download" size={16} />
          </a>
        )}
        <Link className="voice__icon-btn" to={voice.viewerTo} aria-label={`${voice.bookTitle}에서 보기`}>
          <Icon name="chevron" size={16} />
        </Link>
      </div>
    </li>
  );
}

function Voices({ data, toast }) {
  const [by, setBy] = useState('speaker');
  const [playingId, setPlayingId] = useState(null);
  const audio = useRef(null);

  const toggle = (voice) => {
    if (playingId === voice.id) {
      audio.current?.pause();
      setPlayingId(null);
      return;
    }
    if (!voice.url) {
      toast.show('시연 데이터라 소리 파일은 없어요. 실제 녹음은 바로 재생돼요');
      return;
    }
    if (!audio.current) audio.current = new Audio();
    audio.current.src = voice.url;
    audio.current.onended = () => setPlayingId(null);
    audio.current.play().then(
      () => setPlayingId(voice.id),
      () => toast.show('재생하지 못했어요. 잠시 뒤 다시 시도해 주세요'),
    );
  };

  if (data.count === 0) {
    return (
      <div className="card voices-empty">
        <p className="text-strong">아직 담긴 목소리가 없어요</p>
        <p className="muted text-sm">사진첩 목소리 QR · 레시피북 · 키링에 녹음을 담으면 여기에 모여요.</p>
      </div>
    );
  }

  const groups = groupVoices(data.voices, by);
  return (
    <>
      <section className="card voices-hero">
        <Icon name="mic" size={22} />
        <p className="voices-hero__count">
          <b>{data.count}</b>개 · 총 {Math.max(1, Math.round(data.totalSec / 60))}분
        </p>
        <p className="muted text-sm">시간이 지나면 다시 얻을 수 없는 목소리예요. 언제든 꺼내 들으세요.</p>
      </section>

      <div className="chip-row" role="group" aria-label="묶어 보기">
        {GROUPS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={by === key}
            className={`chip${by === key ? ' is-selected' : ''}`}
            onClick={() => setBy(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {groups.map((g) => (
        <section key={g.name} className="voices-group" aria-label={g.name}>
          <h2 className="section-title">
            {g.name} <span className="muted text-sm">{g.list.length}개 · {formatDuration(g.totalSec)}</span>
          </h2>
          <ul className="voices-list">
            {g.list.map((v) => (
              <VoiceRow key={v.id} voice={v} playing={playingId === v.id} onToggle={toggle} showBook={by === 'speaker'} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export default function VoicesPage() {
  const query = useVoices();
  const toast = useToast();
  return (
    <section className="page">
      <PageHeader title="목소리 모음" backTo="/records/shelf" />
      <QueryState query={query}>{(data) => <Voices data={data} toast={toast} />}</QueryState>
      <Toast state={toast} />
    </section>
  );
}
