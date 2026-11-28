// /api/v1/my — MY (노션 Y-01 ~ Y-05). 노션 API 목록의 /me/* 는 이 라우터 아래 /my/* 로 둔다.
import { Router } from 'express';
import { env } from '../config/env.js';
import * as inquiryController from '../controllers/inquiry.controller.js';
import * as myController from '../controllers/my.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

router.use(requireAuth);

router.get('/me', myController.getMe); //                              Y-01 프로필
router.patch('/me', myController.updateProfile); //                   내 정보 수정 { name, phone, marketingAgreed }
router.put('/me/profile', myController.completeProfile); //           Y-08 첫 기본 정보 + 약관 동의 (소셜 첫 로그인)

router.get('/family', myController.listFamily); //                     Y-02 우리 가족
router.post('/family', myController.addFamily);
router.patch('/family/:id', myController.updateFamily);
router.delete('/family/:id', myController.removeFamily); //            ?tags=keep|remove

router.get('/anniversaries', myController.listAnniversaries); //       Y-03 기념일
router.post('/anniversaries', myController.addAnniversary);
router.patch('/anniversaries/:id', myController.updateAnniversary);
router.delete('/anniversaries/:id', myController.removeAnniversary);

router.get('/storage', myController.getStorage); //                    Y-04 내 자료 관리
router.patch('/storage', myController.updateStorage);
router.post('/storage/deletion-request', myController.requestDeletion);
router.delete('/storage/deletion-request', myController.cancelDeletion);
router.post('/storage/export', myController.requestExport);

router.get('/addresses', myController.listAddresses); //               배송지 관리 (결제 화면 배송지 선택도 같은 목록)
router.post('/addresses', myController.addAddress); //                 { label, name, phone, address, addressDetail, memo, isDefault }
router.patch('/addresses/:id', myController.updateAddress);
router.patch('/addresses/:id/default', myController.setDefaultAddress);
router.delete('/addresses/:id', myController.removeAddress);

router.get('/inquiries', inquiryController.listInquiries); //           Y-07 1:1 문의 — 내 문의 목록
router.post('/inquiries', inquiryController.createInquiry); //          { type, title, content, orderId?, projectId? }
router.get('/inquiries/:id', inquiryController.getInquiry);

router.get('/notifications', myController.getNotifications); //        Y-05 알림 설정
router.patch('/notifications', myController.updateNotifications);

// 시연 리허설용 — 내 데이터를 시드 상태로 되돌린다. 운영에서는 등록하지 않는다.
if (!env.isProd) {
  router.post('/_demo/reset', myController.resetDemo);
  router.post('/inquiries/:id/_demo/answer', inquiryController.demoAnswer); // 운영자 답변 대신
}

export default router;
