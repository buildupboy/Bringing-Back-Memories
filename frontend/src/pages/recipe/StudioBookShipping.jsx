import { useCallback, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isShippingComplete } from '../../features/address/AddressForm.jsx';
import AddressPickerSheet from '../../features/address/AddressPickerSheet.jsx';
import { formatPhoneInput } from '../my/AuthParts.jsx';
import { useAddAddress, useAddresses, useSetDefaultAddress } from '../my/useMy.js';
import StudioPostcodeSheet from './StudioPostcodeSheet.jsx';
import { Btn } from './ui.jsx';

export function getStudioBookShipping(studio) {
  return {
    name: (studio.bookRecipientName || studio.name).trim(),
    phone: (studio.bookRecipientPhone || studio.phone).trim(),
    address: studio.bookAddress.trim(),
    addressDetail: studio.bookAddressDetail.trim(),
    memo: studio.bookDeliveryMemo.trim(),
  };
}

export function hasBookShipping(studio) {
  return /^\d{5}$/.test(studio.bookPostcode) && isShippingComplete(getStudioBookShipping(studio));
}

function matchesAddress(address, shipping) {
  const digits = (value) => value.replace(/\D/g, '');
  return address.name === shipping.name && digits(address.phone) === digits(shipping.phone) &&
    address.address === shipping.address && (address.addressDetail ?? '') === shipping.addressDetail && (address.memo ?? '') === shipping.memo;
}

export default function StudioBookShipping({ studio, updateStudio }) {
  const location = useLocation();
  const from = location.pathname + location.search;
  const query = useAddresses();
  const add = useAddAddress();
  const setDefault = useSetDefaultAddress();
  const [postcodeOpen, setPostcodeOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const detailRef = useRef(null);
  const shipping = getStudioBookShipping(studio);
  const addresses = query.isError ? [] : query.data ?? [];
  const defaultAddress = addresses.find((address) => address.isDefault);
  const stored = addresses.find((address) => matchesAddress(address, shipping));
  const saving = add.isPending || setDefault.isPending ||
    (query.isFetching && (add.isSuccess || setDefault.isSuccess));
  const error = add.error ?? setDefault.error;
  const loggedOut = query.error?.status === 401 || error?.status === 401;

  const selectPostcode = useCallback(({ postcode, address }) => {
    const changed = studio.bookAddress.trim() !== address;
    updateStudio({ bookPostcode: postcode, bookAddress: address, ...(changed ? { bookAddressDetail: '' } : {}) });
    setPostcodeOpen(false);
    detailRef.current?.focus();
  }, [studio.bookAddress, updateStudio]);

  const applyAddress = (address) => {
    const sameAddress = shipping.address === address.address;
    updateStudio({
      bookPostcode: sameAddress ? studio.bookPostcode : '',
      bookAddress: address.address,
      bookAddressDetail: address.addressDetail ?? '',
      bookRecipientName: address.name,
      bookRecipientPhone: address.phone,
      bookDeliveryMemo: address.memo ?? '',
    });
    setPickerOpen(false);
    setNotice(sameAddress && studio.bookPostcode ? '배송지를 불러왔어요.' : '배송지를 불러왔어요. 우편번호를 입력하거나 검색해 주세요.');
  };

  const saveDefault = () => {
    if (!isShippingComplete(shipping) || saving) return;
    setNotice('');
    add.reset();
    setDefault.reset();
    const done = { onSuccess: () => setNotice('마이에 기본 배송지로 저장했어요.') };
    if (stored) setDefault.mutate(stored.id, done);
    else add.mutate({ ...shipping, isDefault: true }, done);
  };

  return (
    <div className="r-studio-shipping">
      <h3 className="r-h3">실물 레시피북 배송지</h3>
      {query.isPending && <p className="r-small" role="status">마이 배송지를 불러오는 중이에요.</p>}
      {loggedOut ? (
        <Link className="r-link r-small" to="/my/login" state={{ from, notice: '로그인하면 마이 배송지를 불러오고 저장할 수 있어요.' }}>로그인해서 마이 배송지 사용</Link>
      ) : query.isError ? (
        <div className="r-chips">
          <p className="r-small" role="alert">마이 배송지를 불러오지 못했어요.</p>
          <button type="button" className="r-link" onClick={() => query.refetch()}>다시 시도</button>
        </div>
      ) : query.isSuccess && (
        <div className="r-chips">
          {defaultAddress && <Btn kind="line" small disabled={saving} onClick={() => applyAddress(defaultAddress)}>기본 배송지 불러오기</Btn>}
          {addresses.length > 0 && <Btn kind="line" small disabled={saving} onClick={() => setPickerOpen(true)}>저장된 배송지 선택</Btn>}
          <Link className="r-link r-small" to="/my/addresses" state={{ from }}>마이 배송지 관리</Link>
        </div>
      )}
      <div className="r-studio-shipping__recipient">
        <label className="r-small">받는 분
          <input className="r-field" value={studio.bookRecipientName} maxLength={20} autoComplete="shipping name" placeholder={studio.name || '예약자 이름으로 받을 수 있어요'} onChange={(event) => updateStudio({ bookRecipientName: event.target.value })} />
        </label>
        <label className="r-small">받는 분 연락처
          <input className="r-field" type="tel" value={studio.bookRecipientPhone} autoComplete="shipping tel" placeholder={studio.phone || '예약자 연락처로 받을 수 있어요'} onChange={(event) => updateStudio({ bookRecipientPhone: formatPhoneInput(event.target.value) })} />
        </label>
      </div>
      <div className="r-studio-shipping__postcode">
        <label className="r-small" htmlFor="studio-book-postcode">우편번호</label>
        <input id="studio-book-postcode" className="r-field" autoComplete="shipping postal-code" inputMode="numeric" maxLength={5} placeholder="우편번호 5자리" required value={studio.bookPostcode} onChange={(event) => updateStudio({ bookPostcode: event.target.value.replace(/\D/g, '') })} />
        <Btn kind="line" onClick={() => setPostcodeOpen(true)}>우편번호 검색</Btn>
      </div>
      <label className="r-small">배송 주소
        <input className="r-field" autoComplete="shipping address-line1" maxLength={120} placeholder="도로명 주소" required value={studio.bookAddress} onChange={(event) => updateStudio({ bookAddress: event.target.value })} />
      </label>
      <label className="r-small">상세 주소 (선택)
        <input ref={detailRef} className="r-field" autoComplete="shipping address-line2" maxLength={60} placeholder="동·호수 등" value={studio.bookAddressDetail} onChange={(event) => updateStudio({ bookAddressDetail: event.target.value })} />
      </label>
      <label className="r-small">배송 메모 (선택)
        <input className="r-field" maxLength={50} placeholder="예: 문 앞에 놓아 주세요" value={studio.bookDeliveryMemo} onChange={(event) => updateStudio({ bookDeliveryMemo: event.target.value })} />
      </label>
      {query.isSuccess && !loggedOut && <Btn kind="line" small disabled={saving || !isShippingComplete(shipping) || Boolean(stored?.isDefault)} onClick={saveDefault}>
        {saving ? '저장하는 중…' : stored?.isDefault ? '마이 기본 배송지' : '마이 기본 배송지로 저장'}
      </Btn>}
      {error && !loggedOut && <p className="r-small" role="alert">{error.message}</p>}
      {notice && <p className="r-small" role="status">{notice}</p>}
      {pickerOpen && <AddressPickerSheet addresses={addresses} selectedId={stored?.id} allowNew={false} onClose={() => setPickerOpen(false)} onPick={applyAddress} />}
      {postcodeOpen && <StudioPostcodeSheet onClose={() => setPostcodeOpen(false)} onSelect={selectPostcode} />}
    </div>
  );
}
