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
 * Grade-based dispatch notification service with preference filtering.
 *
 * db-refactor notes:
 * - preferredDriver field removed from DispatchRequest
 * - pushEnabled/newDispatchAlert fields removed from User entity
 * - Equipments now belong to DriverGroup, not Driver
 * - DispatchMatch uses executor (User) + driverGroup instead of driver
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
     * Send new dispatch notification (grade-based scheduling).
     */
    @Transactional
    public void sendNewDispatchNotification(DispatchRequest dispatch) {
        log.info("sendNewDispatchNotification called: dispatchId={}", dispatch.getId());

        LocalDateTime now = LocalDateTime.now();

        // GRADE_1: immediate notification
        sendToDriversByGrade(dispatch, Driver.DriverGrade.GRADE_1);

        // GRADE_2, GRADE_3: delayed notification scheduling
        int grade2Delay = systemSettingService.getSettingIntValue("grade_2_delay_minutes", 5);
        int grade3Delay = systemSettingService.getSettingIntValue("grade_3_delay_minutes", 15);

        PendingNotification grade2Notification = PendingNotification.builder()
                .dispatch(dispatch)
                .targetGrade(Driver.DriverGrade.GRADE_2)
                .scheduledAt(now.plusMinutes(grade2Delay))
                .processed(false)
                .build();
        pendingNotificationRepository.save(grade2Notification);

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
     * Send notifications to drivers of a specific grade (with preference filtering).
     */
    @Transactional
    public int sendToDriversByGrade(DispatchRequest dispatch, Driver.DriverGrade grade) {
        if (dispatch.getStatus() != DispatchRequest.DispatchStatus.OPEN) {
            log.info("Dispatch already matched, skipping notification: dispatchId={}, status={}",
                    dispatch.getId(), dispatch.getStatus());
            return 0;
        }

        // Filter active drivers by grade (findActiveDrivers returns VERIFIED + active)
        List<Driver> drivers = driverRepository.findActiveDrivers().stream()
                .filter(d -> d.getGrade() == grade)
                .collect(Collectors.toList());

        log.info("Found {} drivers for grade {} (VERIFIED, active)", drivers.size(), grade);

        if (drivers.isEmpty()) {
            log.info("No active drivers found for grade {}", grade);
            return 0;
        }

        List<Long> eligibleUserIds = new ArrayList<>();
        String equipmentType = dispatch.getEquipmentType() != null ? dispatch.getEquipmentType().name() : null;

        for (Driver driver : drivers) {
            User user = driver.getUser();

            if (user.getStatus() != User.UserStatus.APPROVED) {
                continue;
            }

            // NOTE: pushEnabled and newDispatchAlert were removed from User in db-refactor.
            // All approved users are considered eligible for notifications.

            if (!driverPreferenceService.hasEquipmentType(driver, equipmentType)) {
                continue;
            }

            DriverPreference preference = preferenceRepository.findByDriverId(driver.getId()).orElse(null);

            if (preference != null && preference.getNotifyOnlyMatching()) {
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

        String title = "새 배차 요청";
        String body = String.format("%s 근처 새 배차가 등록되었습니다.", dispatch.getSiteAddress());

        WebSocketMessage<DispatchNotification> message = WebSocketMessage.of(
                MessageType.NEW_DISPATCH,
                title,
                body,
                DispatchNotification.from(dispatch)
        );
        messagingTemplate.convertAndSend("/topic/dispatches", message);

        Map<String, String> data = createDispatchData(dispatch);
        fcmService.sendToUsers(eligibleUserIds, title, body, data);

        log.info("Dispatch notification sent to {} drivers of grade {}", eligibleUserIds.size(), grade);
        return eligibleUserIds.size();
    }

    /**
     * Process pending notifications (scheduler - runs every minute).
     */
    @Scheduled(fixedRate = 60000)
    @Transactional
    public void processPendingNotifications() {
        LocalDateTime now = LocalDateTime.now();
        List<PendingNotification> pendingList = pendingNotificationRepository.findPendingToProcess(now);

        for (PendingNotification pending : pendingList) {
            try {
                DispatchRequest dispatch = dispatchRequestRepository.findById(pending.getDispatch().getId())
                        .orElse(null);

                if (dispatch == null || dispatch.getStatus() != DispatchRequest.DispatchStatus.OPEN) {
                    pending.setProcessed(true);
                    pending.setProcessedAt(now);
                    pending.setSentCount(0);
                    pendingNotificationRepository.save(pending);
                    continue;
                }

                int sentCount = sendToDriversByGrade(dispatch, pending.getTargetGrade());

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
     * Cancel pending notifications when dispatch is cancelled.
     */
    @Transactional
    public void cancelPendingNotifications(Long dispatchId) {
        pendingNotificationRepository.cancelByDispatchId(dispatchId, LocalDateTime.now());
        log.info("Pending notifications cancelled for dispatch: {}", dispatchId);
    }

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
