export const emptyAlbumApplication = {
  applicantName: '', applicantPhone: '', recipientName: '', recipientPhone: '', postcode: '', address: '', addressDetail: '',
  deliveryNote: '', productionNote: '', demoNoticeAccepted: false, costReviewed: false,
};

export function validateAlbumApplication(values) {
  const errors = {};
  const required = (key, label) => { if (!values[key]?.trim()) errors[key] = `${label}을(를) 입력해 주세요.`; };
  required('applicantName', '신청자 이름');
  required('applicantPhone', '신청자 연락처');
  required('recipientName', '받는 사람 이름');
  required('recipientPhone', '받는 사람 연락처');
  required('postcode', '우편번호');
  required('address', '배송 주소');
  required('addressDetail', '상세 주소');
  const phone = /^0\d{1,2}-?\d{3,4}-?\d{4}$/;
  if (values.applicantPhone?.trim() && !phone.test(values.applicantPhone.trim())) errors.applicantPhone = '연락처 형식을 확인해 주세요. 예: 010-1234-5678';
  if (values.recipientPhone?.trim() && !phone.test(values.recipientPhone.trim())) errors.recipientPhone = '연락처 형식을 확인해 주세요. 예: 010-1234-5678';
  if (values.postcode?.trim() && !/^\d{5}$/.test(values.postcode.trim())) errors.postcode = '우편번호 5자리를 입력해 주세요.';
  if (!values.demoNoticeAccepted) errors.demoNoticeAccepted = '데모용 개인정보 안내를 확인해 주세요.';
  if (!values.costReviewed) errors.costReviewed = '제작 내용과 요금 미정 안내를 확인해 주세요.';
  return errors;
}
