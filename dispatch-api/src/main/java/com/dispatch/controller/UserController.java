package com.dispatch.controller;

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
     * NOTE: Notification settings fields were removed from User entity in db-refactor.
     * Returns default values for now until a separate notification_settings table is implemented.
     */
    @GetMapping("/notification-settings")
    public ResponseEntity<NotificationSettingsResponse> getNotificationSettings(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        return ResponseEntity.ok(NotificationSettingsResponse.defaults());
    }

    /**
     * 알림 설정 업데이트
     * NOTE: Notification settings fields were removed from User entity in db-refactor.
     * This is a no-op stub that returns defaults until a separate notification_settings table is implemented.
     */
    @PutMapping("/notification-settings")
    public ResponseEntity<NotificationSettingsResponse> updateNotificationSettings(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody(required = false) Object request) {

        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        // TODO: Persist notification settings to a separate table once implemented
        log.info("Notification settings update requested for user: {} (not persisted - pending migration)", user.getId());

        return ResponseEntity.ok(NotificationSettingsResponse.defaults());
    }
}
