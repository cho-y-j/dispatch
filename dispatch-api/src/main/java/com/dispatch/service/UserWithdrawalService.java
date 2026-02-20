package com.dispatch.service;

import com.dispatch.entity.Driver;
import com.dispatch.entity.DriverVerification;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserWithdrawalService {

    private final UserRepository userRepository;
    private final DriverRepository driverRepository;
    private final DriverVerificationRepository driverVerificationRepository;
    private final DeviceTokenRepository deviceTokenRepository;
    private final DispatchMatchRepository dispatchMatchRepository;
    private final StorageService storageService;

    @Transactional
    public void withdraw(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (user.getWithdrawnAt() != null) {
            throw CustomException.badRequest("이미 탈퇴한 계정입니다");
        }

        // 1. 진행 중 배차 확인
        if (user.getRole() == User.UserRole.DRIVER) {
            var activeMatches = dispatchMatchRepository.findActiveMatchesByExecutor(user);
            if (!activeMatches.isEmpty()) {
                throw CustomException.badRequest("진행 중인 배차가 있어 탈퇴할 수 없습니다. 배차 완료 후 다시 시도해주세요.");
            }
        }

        // 2. FCM 디바이스 토큰 비활성화
        deviceTokenRepository.deactivateByUserId(userId);

        // 3. DRIVER인 경우 추가 처리
        if (user.getRole() == User.UserRole.DRIVER) {
            driverRepository.findByUserId(userId).ifPresent(driver -> {
                // 파일 삭제
                deleteFileIfExists(driver.getDriverLicenseImage());

                // Driver 엔티티 익명화
                driver.setDriverLicenseNumber(null);
                driver.setDriverLicenseImage(null);
                driver.setLatitude(null);
                driver.setLongitude(null);
                driver.setLocationUpdatedAt(null);
                driver.setIsActive(false);

                // 검증 이력 민감정보 삭제
                List<DriverVerification> verifications =
                        driverVerificationRepository.findByDriverIdOrderByCreatedAtDesc(driver.getId());
                for (DriverVerification v : verifications) {
                    deleteFileIfExists(v.getDocumentFilePath());
                    v.setRawResponse(null);
                    v.setDocumentFilePath(null);
                }
            });
        }

        // 4. 프로필 이미지 삭제
        deleteFileIfExists(user.getProfileImageUrl());

        // 5. 개인정보 익명화
        user.setName("탈퇴회원");
        user.setEmail("withdrawn_" + userId + "@deleted.local");
        user.setPhone(null);
        user.setProfileImageUrl(null);
        user.setStatus(User.UserStatus.SUSPENDED);
        user.setWithdrawnAt(LocalDateTime.now());

        log.info("User withdrawn: userId={}, role={}", userId, user.getRole());
    }

    private void deleteFileIfExists(String filePath) {
        if (filePath != null && !filePath.isBlank()) {
            try {
                storageService.deleteFile(filePath);
            } catch (Exception e) {
                log.warn("파일 삭제 실패 (무시): {}", filePath, e);
            }
        }
    }
}
