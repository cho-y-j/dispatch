package com.dispatch.controller;

import com.dispatch.dto.user.NotificationSettingsRequest;
import com.dispatch.dto.user.NotificationSettingsResponse;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.UserRepository;
import com.dispatch.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Slf4j
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;

    /**
     * 알림 설정 조회
     */
    @GetMapping("/notification-settings")
    public ResponseEntity<NotificationSettingsResponse> getNotificationSettings(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        return ResponseEntity.ok(NotificationSettingsResponse.from(user));
    }

    /**
     * 알림 설정 업데이트
     */
    @PutMapping("/notification-settings")
    public ResponseEntity<NotificationSettingsResponse> updateNotificationSettings(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody NotificationSettingsRequest request) {

        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (request.getPushEnabled() != null) {
            user.setPushEnabled(request.getPushEnabled());
        }
        if (request.getNewDispatchAlert() != null) {
            user.setNewDispatchAlert(request.getNewDispatchAlert());
        }
        if (request.getDispatchStatusAlert() != null) {
            user.setDispatchStatusAlert(request.getDispatchStatusAlert());
        }
        if (request.getChatAlert() != null) {
            user.setChatAlert(request.getChatAlert());
        }
        if (request.getMarketingAlert() != null) {
            user.setMarketingAlert(request.getMarketingAlert());
        }

        userRepository.save(user);
        log.info("Notification settings updated for user: {}", user.getId());

        return ResponseEntity.ok(NotificationSettingsResponse.from(user));
    }
}
