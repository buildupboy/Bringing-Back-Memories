// 「가족에게 자료 요청하기」 카드 — 레시피 만드는 방법을 고르는 화면 아래에 하나만 둔다.
// 마이(가족 수집)의 링크 공유와 같은 방식: 공유창(카톡 등)을 열고, 안 열리면 링크와 안내 문구를 복사한다.
import Toast, { useToast } from '../../components/common/Toast.jsx';
import { inviteUrl, shareLink } from '../gather/useGather.js';
import { Btn } from './ui.jsx';

export default function FamilyRequestCard() {
  const toast = useToast();

  async function send() {
    try {
      const result = await shareLink({
        url: inviteUrl('/recipe/new'),
        title: 'RE · 우리 가족 레시피북',
        text: '가족 레시피북에 담을 레시피를 같이 남겨 주세요. 요리 영상, 손글씨 메모, 질문에 답하며 쓰기, 말로 설명하기 중 편한 방법으로 올리면 돼요.',
      });
      if (result === 'copied') toast.show('링크와 안내 문구를 복사했어요. 카톡에 붙여넣어 주세요');
    } catch {
      toast.show('링크를 공유하지 못했어요. 잠시 뒤 다시 시도해 주세요');
    }
  }

  return (
    <div className="r-card r-card--cream">
      <b>가족에게 자료 요청하기</b>
      <p className="r-small" style={{ margin: '4px 0 10px' }}>“엄마, 예전에 적어둔 메모 있으면 찍어줘요” 링크를 보내면 가족도 영상, 메모, 글, 녹음으로 레시피를 남길 수 있어요</p>
      <Btn kind="line" small onClick={send}>링크 보내기</Btn>
      <Toast state={toast} />
    </div>
  );
}
