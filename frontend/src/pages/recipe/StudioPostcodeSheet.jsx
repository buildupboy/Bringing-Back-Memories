import { useEffect, useRef, useState } from 'react';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { Btn } from './ui.jsx';

const POSTCODE_SCRIPT = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
let postcodeLoading;

function loadPostcode() {
  if (window.kakao?.Postcode) return Promise.resolve(window.kakao.Postcode);
  if (postcodeLoading) return postcodeLoading;

  postcodeLoading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = POSTCODE_SCRIPT;
    script.async = true;

    const fail = () => {
      clearTimeout(timer);
      script.remove();
      reject(new Error('Kakao postcode service is unavailable'));
    };
    const timer = setTimeout(fail, 10000);
    script.onload = () => {
      if (!window.kakao?.Postcode) return fail();
      clearTimeout(timer);
      resolve(window.kakao.Postcode);
    };
    script.onerror = fail;
    document.head.appendChild(script);
  }).catch((error) => {
    postcodeLoading = undefined;
    throw error;
  });

  return postcodeLoading;
}

export default function StudioPostcodeSheet({ onClose, onSelect }) {
  const targetRef = useRef(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const target = targetRef.current;
    let active = true;

    loadPostcode().then((Postcode) => {
      if (!active) return;
      new Postcode({
        width: '100%',
        height: '100%',
        shorthand: false,
        submitMode: false,
        oncomplete(data) {
          if (!active) return;
          const address = (data.userSelectedType === 'R' ? data.roadAddress : data.jibunAddress) || data.address;
          if (!/^\d{5}$/.test(data.zonecode) || !address?.trim()) {
            setStatus('error');
            return;
          }
          onSelect({ postcode: data.zonecode, address: address.trim() });
        },
      }).embed(target, { autoClose: false });
      setStatus('ready');
    }).catch(() => {
      if (active) setStatus('error');
    });

    return () => {
      active = false;
      target.replaceChildren();
    };
  }, [onSelect]);

  return (
    <BottomSheet open onClose={onClose} title="우편번호 검색">
      <div className="r-studio-postcode">
        {status === 'loading' && <p className="r-small" role="status">주소 검색을 불러오는 중이에요.</p>}
        {status === 'error' && <p className="r-small" role="alert">주소 검색을 사용할 수 없어요. 닫고 배송지를 직접 입력해 주세요.</p>}
        <div ref={targetRef} className="r-studio-postcode__frame" hidden={status === 'error'} />
        <Btn small kind="line" onClick={onClose}>닫기</Btn>
      </div>
    </BottomSheet>
  );
}
