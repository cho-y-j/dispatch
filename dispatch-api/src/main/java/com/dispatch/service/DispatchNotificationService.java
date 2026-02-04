package com.dispatch.service;

import com.dispatch.dto.websocket.DispatchNotification;
import com.dispatch.dto.websocket.WebSocketMessage;
import com.dispatch.dto.websocket.WebSocketMessage.MessageType;
import com.dispatch.entity.*;
import com.dispatch.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 등급별, 선호 설정 기반 배차 알림 서비스
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class DispatchNotificationService {

    private final SimpMessagingTemplate messagingTemplate;
    private final FcmService fcmService;
    private final DriverRepository driverRepository;
    private final DriverPreferenceRepository preferenceRepository;
    private final PendingNotificationRepository pendingNotificationRepository;
    private final DispatchRequestRepository dispatchRequestRepository;
    private final SystemSettingService systemSettingService;
    private final DriverPreferenceService driverPreferenceService;

    /**
     * 새 배차 알림 발송 (등급별 + 선호 설정 기반)
     */
    @Transactional
    public void sendNewDispatchNotification(DispatchRequest dispatch) {
        log.info("sendNewDispatchNotification called: dispatchId={}, preferredDriver={}",
                 dispatch.getId(), dispatch.getPreferredDriver() != null);

        // 지정 배차인 경우 해당 기사에게만 알림
        if (dispatch.getPreferredDriver() != null) {
            sendPreferredDriverNotification(dispatch);
            return;
        }

        // 일반 배차: 등급별 알림 스케줄링
        LocalDateTime now = LocalDateTime.now();

        // GRADE_1 기사들에게 즉시 알림
        sendToDriversByGrade(dispatch, Driver.DriverGrade.GRADE_1);

        // GRADE_2, GRADE_3 기사들을 위한 지연 알림 스케줄링
        int grade2Delay = systemSettingService.getSettingIntValue("grade_2_delay_minutes", 5);
        int grade3Delay = systemSettingService.getSettingIntValue("grade_3_delay_minutes", 15);

        // GRADE_2 지연 알림 등록
        PendingNotification grade2Notification = PendingNotification.builder()
                .dispatch(dispatch)
                .targetGrade(Driver.DriverGrade.GRADE_2)
                .scheduledAt(now.plusMinutes(grade2Delay))
                .processed(false)
                .build();
        pendingNotificationRepository.save(grade2Notification);

        // GRADE_3 지연 알림 등록
        PendingNotification grade3Notification = PendingNotification.builder()
                .dispatch(dispatch)
                .targetGrade(Driver.DriverGrade.GRADE_3)
                .scheduledAt(now.plusMinutes(grade3Delay))
                .processed(false)
                .build();
        pendingNotificationRepository.save(grade3Notification);

        log.info("Dispatch notification scheduled: dispatchId={}, grade2At={}, grade3At={}",
                dispatch.getId(), now.plusMinutes(grade2Delay), now.plusMinutes(grade3Delay));
    }

    /**
     * 지정 배차 알림 발송
     */
    private void sendPreferredDriverNotification(DispatchRequest dispatch) {
        Driver driver = dispatch.getPreferredDriver();
        User user = driver.getUser();

        // 선호 설정 확인
        DriverPreference preference = preferenceRepository.findByDriverId(driver.getId()).orElse(null);
        if (preference != null && !preference.getNotifyPreferred()) {
            log.info("Driver opted out of preferred dispatch notifications: driverId={}", driver.getId());
            return;
        }

        // 푸시 알림 설정 확인
        log.info("Checking push settings: driverId={}, userId={}, userEmail={}, pushEnabled={}",
                driver.getId(), user.getId(), user.getEmail(), user.getPushEnabled());
        if (user.getPushEnabled() == null || !user.getPushEnabled()) {
            log.info("Driver push notifications disabled: driverId={}", driver.getId());
            return;
        }

        String title = "지정 배차 요청";
        String body = String.format("고객이 당신을 지정하여 배차를 요청했습니다. (%s)", dispatch.getSiteAddress());

        // WebSocket 알림
        WebSocketMessage<DispatchNotification> message = WebSocketMessage.of(
                MessageType.NEW_DISPATCH,
                title,
                body,
                DispatchNotification.from(dispatch)
        );
        messagingTemplate.convertAndSendToUser(user.getEmail(), "/queue/notifications", message);

        // FCM 알림
        Map<String, String> data = createDispatchData(dispatch);
        data.put("isPreferred", "true");
        fcmService.sendToUser(user.getId(), title, body, data);

        log.info("Preferred dispatch notification sent: driverId={}, dispatchId={}", driver.getId(), dispatch.getId());
    }

    /**
     * 특정 등급의 기사들에게 알림 발송 (선호 설정 필터링 적용)
     */
    @Transactional
    public int sendToDriversByGrade(DispatchRequest dispatch, Driver.DriverGrade grade) {
        // 배차가 이미 매칭되었는지 확인
        if (dispatch.getStatus() != DispatchRequest.DispatchStatus.OPEN) {
            log.info("Dispatch already matched, skipping notification: dispatchId={}, status={}",
                    dispatch.getId(), dispatch.getStatus());
            return 0;
        }

        // 해당 등급의 활성 기사 조회
        List<Driver> drivers = driverRepository.findByGradeAndVerificationStatusAndIsActive(
                grade, Driver.VerificationStatus.VERIFIED, true);

        log.info("Found {} drivers for grade {} (VERIFIED, active)", drivers.size(), grade);

        // 모든 기사 조회해서 상태 확인 (디버그용)
        List<Driver> allDrivers = driverRepository.findAll();
        for (Driver d : allDrivers) {
            log.info("Driver id={}, grade={}, verificationStatus={}, isActive={}, userId={}",
                    d.getId(), d.getGrade(), d.getVerificationStatus(), d.getIsActive(), d.getUser().getId());
        }

        if (drivers.isEmpty()) {
            log.info("No active drivers found for grade {}", grade);
            return 0;
        }

        // 필터링할 기사 목록
        List<Long> eligibleUserIds = new ArrayList<>();
        String equipmentType = dispatch.getEquipmentType() != null ? dispatch.getEquipmentType().name() : null;

        for (Driver driver : drivers) {
            User user = driver.getUser();

            // 사용자 상태 확인
            if (user.getStatus() != User.UserStatus.APPROVED) {
                continue;
            }

            // 푸시 알림 설정 확인
            if (user.getPushEnabled() == null || !user.getPushEnabled()) {
                continue;
            }

            // 새 배차 알림 설정 확인
            if (user.getNewDispatchAlert() == null || !user.getNewDispatchAlert()) {
                continue;
            }

            // 장비 타입 보유 여부 확인
            if (!driverPreferenceService.hasEquipmentType(driver, equipmentType)) {
                continue;
            }

            // 선호 설정 확인
            DriverPreference preference = preferenceRepository.findByDriverId(driver.getId()).orElse(null);

            if (preference != null && preference.getNotifyOnlyMatching()) {
                // 조건 맞는 것만 알림 받기 설정된 경우 필터링
                if (!driverPreferenceService.matchesDispatch(preference, equipmentType,
                        dispatch.getLatitude(), dispatch.getLongitude(), dispatch.getSiteAddress())) {
                    continue;
                }
            }

            eligibleUserIds.add(user.getId());
        }

        if (eligibleUserIds.isEmpty()) {
            log.info("No eligible drivers after filtering for grade {}", grade);
            return 0;
        }

        // 알림 발송
        String title = "새 배차 요청";
        String body = String.format("%s 근처 새 배차가 등록되었습니다.", dispatch.getSiteAddress());

        // WebSocket 브로드캐스트
        WebSocketMessage<DispatchNotification> message = WebSocketMessage.of(
                MessageType.NEW_DISPATCH,
                title,
                body,
                DispatchNotification.from(dispatch)
        );
        messagingTemplate.convertAndSend("/topic/dispatches", message);

        // FCM 발송
        Map<String, String> data = createDispatchData(dispatch);
        fcmService.sendToUsers(eligibleUserIds, title, body, data);

        log.info("Dispatch notification sent to {} drivers of grade {}", eligibleUserIds.size(), grade);
        return eligibleUserIds.size();
    }

    /**
     * 대기 중인 알림 처리 (스케줄러)
     * 매 분마다 실행
     */
    @Scheduled(fixedRate = 60000) // 1분마다
    @Transactional
    public void processPendingNotifications() {
        LocalDateTime now = LocalDateTime.now();
        List<PendingNotification> pendingList = pendingNotificationRepository.findPendingToProcess(now);

        for (PendingNotification pending : pendingList) {
            try {
                // 배차 상태 다시 확인 (fresh load)
                DispatchRequest dispatch = dispatchRequestRepository.findById(pending.getDispatch().getId())
                        .orElse(null);

                if (dispatch == null || dispatch.getStatus() != DispatchRequest.DispatchStatus.OPEN) {
                    // 이미 매칭되었거나 취소된 배차
                    pending.setProcessed(true);
                    pending.setProcessedAt(now);
                    pending.setSentCount(0);
                    pendingNotificationRepository.save(pending);
                    continue;
                }

                // 알림 발송
                int sentCount = sendToDriversByGrade(dispatch, pending.getTargetGrade());

                // 처리 완료 표시
                pending.setProcessed(true);
                pending.setProcessedAt(now);
                pending.setSentCount(sentCount);
                pendingNotificationRepository.save(pending);

                log.info("Pending notification processed: id={}, grade={}, sentCount={}",
                        pending.getId(), pending.getTargetGrade(), sentCount);
            } catch (Exception e) {
                log.error("Error processing pending notification: id={}", pending.getId(), e);
            }
        }
    }

    /**
     * 배차 취소 시 대기 중인 알림 취소
     */
    @Transactional
    public void cancelPendingNotifications(Long dispatchId) {
        pendingNotificationRepository.cancelByDispatchId(dispatchId, LocalDateTime.now());
        log.info("Pending notifications cancelled for dispatch: {}", dispatchId);
    }

    /**
     * 배차 FCM 데이터 생성
     */
    private Map<String, String> createDispatchData(DispatchRequest dispatch) {
        Map<String, String> data = new HashMap<>();
        data.put("type", "DISPATCH");
        data.put("dispatchId", String.valueOf(dispatch.getId()));
        data.put("status", dispatch.getStatus().name());
        data.put("siteAddress", dispatch.getSiteAddress());
        if (dispatch.getEquipmentType() != null) {
            data.put("equipmentType", dispatch.getEquipmentType().name());
        }
        return data;
    }
}
