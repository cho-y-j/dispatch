package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.user.NotificationSettingsResponse;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.UserRepository;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.StorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;
    private final StorageService storageService;

    @PostMapping(value = "/profile-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<Map<String, String>>> uploadProfileImage(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam("file") MultipartFile file) {

        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        String imageUrl = storageService.storeFile(file, "profile-images");
        user.setProfileImageUrl(imageUrl);
        userRepository.save(user);

        log.info("Profile image uploaded for user: {}", user.getId());
        return ResponseEntity.ok(ApiResponse.success("프로필 사진이 업로드되었습니다",
                Map.of("profileImageUrl", imageUrl)));
    }

    @GetMapping("/notification-settings")
    public ResponseEntity<NotificationSettingsResponse> getNotificationSettings(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        return ResponseEntity.ok(NotificationSettingsResponse.defaults());
    }

    @PutMapping("/notification-settings")
    public ResponseEntity<NotificationSettingsResponse> updateNotificationSettings(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody(required = false) Object request) {

        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        log.info("Notification settings update requested for user: {} (not persisted - pending migration)", user.getId());

        return ResponseEntity.ok(NotificationSettingsResponse.defaults());
    }
}
