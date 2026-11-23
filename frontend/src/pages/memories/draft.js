import { useCallback, useEffect, useState } from 'react';
import { readRecord, writeRecord } from './localStore.js';

// 로컬 저장은 브라우저별로 유지되며 지워질 수 있다.
export function useLocalDraft(key, initial) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    readRecord(key).then(value => { if (active) { if (value !== undefined) setDraft(value); setLoaded(true); } }).catch(() => { if (active) setError('저장된 초안을 불러오지 못했어요. 브라우저 저장소 설정을 확인해 주세요.'); }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [key]);
  useEffect(() => {
    if (!ready || !loaded) return;
    let active = true;
    writeRecord(key, draft).then(() => { if (active) setError(''); }).catch(() => { if (active) setError('이 기기에 저장하지 못했어요. 저장 공간과 브라우저 설정을 확인해 주세요.'); });
    return () => { active = false; };
  }, [key, draft, ready, loaded]);
  const persist = useCallback(value => writeRecord(key, value), [key]);
  return [draft, setDraft, error, ready, persist, loaded];
}
export function useLocalRecord(key) {
  const [state, setState] = useState({loading:true, value:null, error:''});
  useEffect(() => {
    let active = true;
    setState({loading:true,value:null,error:''});
    readRecord(key).then(value => { if (active) setState({loading:false,value:value ?? null,error:''}); }).catch(() => { if (active) setState({loading:false,value:null,error:'이 기기의 저장소를 열 수 없어요.'}); });
    return () => { active = false; };
  }, [key]);
  return state;
}
export function readFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = event => { if (event.lengthComputable) onProgress?.(Math.round(event.loaded / event.total * 100)); };
    reader.onload = () => resolve({ name: file.name, type: file.type, data: reader.result });
    reader.onerror = () => reject(new Error('파일을 읽지 못했어요.'));
    reader.readAsDataURL(file);
  });
}
export function prepareOrder(productType, configuration) { return { productType, configuration, preparedAt:new Date().toISOString(), status:'local-draft' }; }

