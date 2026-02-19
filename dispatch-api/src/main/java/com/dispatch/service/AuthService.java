package com.dispatch.service;

import com.dispatch.dto.auth.AuthResponse;
import com.dispatch.dto.auth.LoginRequest;
import com.dispatch.dto.auth.RegisterRequest;
import com.dispatch.entity.Driver;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DriverRepository;
import com.dispatch.repository.UserRepository;
import com.dispatch.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import java.time.LocalDateTime;
import java.util.UUID;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final DriverRepository driverRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final AuthenticationManager authenticationManager;
    private final EmailService emailService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        // 이메일 중복 확인
        if (userRepository.existsByEmail(request.getEmail())) {
            throw CustomException.conflict("이미 등록된 이메일입니다");
        }

        // 전화번호 중복 확인
        if (userRepository.existsByPhone(request.getPhone())) {
            throw CustomException.conflict("이미 등록된 전화번호입니다");
        }

        // 역할 기본값 설정
        User.UserRole role = request.getRole() != null ? request.getRole() : User.UserRole.DRIVER;

        // 사용자 상태 설정 (기사는 승인 대기, 직원/관리자/원청은 바로 승인)
        User.UserStatus status = (role == User.UserRole.DRIVER)
                ? User.UserStatus.PENDING
                : User.UserStatus.APPROVED;

        // 동의 일시 설정
        LocalDateTime now = LocalDateTime.now();

        // 사용자 생성
        User user = User.builder()
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .name(request.getName())
                .phone(request.getPhone().replaceAll("-", ""))
                .role(role)
                .status(status)
                .termsAgreedAt(Boolean.TRUE.equals(request.getTermsConsent()) ? now : null)
                .privacyAgreedAt(Boolean.TRUE.equals(request.getPrivacyConsent()) ? now : null)
                .thirdPartyAgreedAt(Boolean.TRUE.equals(request.getThirdPartyConsent()) ? now : null)
                .marketingAgreedAt(Boolean.TRUE.equals(request.getMarketingConsent()) ? now : null)
                .locationAgreedAt(Boolean.TRUE.equals(request.getLocationConsent()) ? now : null)
                .build();

        userRepository.save(user);

        // DRIVER 역할인 경우 Driver 엔티티도 생성
        if (role == User.UserRole.DRIVER) {
            Driver driver = Driver.builder()
                    .user(user)
                    .verificationStatus(Driver.VerificationStatus.PENDING)
                    .grade(Driver.DriverGrade.GRADE_3)
                    .isActive(false)
                    .build();
            driverRepository.save(driver);
            log.info("Driver entity created for user: {}", user.getEmail());
        }

        log.info("New user registered: {} ({})", user.getEmail(), user.getRole());

        // 토큰 발급
        String accessToken = jwtTokenProvider.createToken(user.getEmail(), user.getRole().name());
        String refreshToken = jwtTokenProvider.createRefreshToken(user.getEmail());

        return AuthResponse.of(accessToken, refreshToken, user);
    }

    public AuthResponse login(LoginRequest request) {
        // 인증
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
        );

        // 사용자 조회
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        // 토큰 발급
        String accessToken = jwtTokenProvider.createToken(user.getEmail(), user.getRole().name());
        String refreshToken = jwtTokenProvider.createRefreshToken(user.getEmail());

        log.info("User logged in: {}", user.getEmail());

        return AuthResponse.of(accessToken, refreshToken, user);
    }

    @Transactional
    public void changePassword(Long userId, String currentPassword, String newPassword) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw CustomException.badRequest("현재 비밀번호가 일치하지 않습니다");
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        user.setIsPasswordChangeRequired(false);
        log.info("비밀번호 변경 완료: {}", user.getEmail());
    }

    /**
     * 아이디 찾기 - 전화번호로 마스킹된 이메일 반환
     */
    @Transactional(readOnly = true)
    public String findIdByPhone(String phone) {
        String normalizedPhone = phone.replaceAll("-", "");
        User user = userRepository.findByPhone(normalizedPhone)
                .orElseThrow(() -> CustomException.notFound("해당 전화번호로 등록된 계정이 없습니다"));

        return maskEmail(user.getEmail());
    }

    /**
     * 비밀번호 재설정 요청 - 이메일로 재설정 링크 발송
     */
    @Transactional
    public void requestPasswordReset(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> CustomException.notFound("해당 이메일로 등록된 계정이 없습니다"));

        String token = UUID.randomUUID().toString();
        user.setPasswordResetToken(token);
        user.setPasswordResetTokenExpiresAt(LocalDateTime.now().plusMinutes(30));

        emailService.sendPasswordResetEmail(email, token);
        log.info("비밀번호 재설정 이메일 발송: {}", email);
    }

    /**
     * 비밀번호 재설정 - 토큰 검증 후 비밀번호 변경
     */
    @Transactional
    public void resetPassword(String token, String newPassword) {
        User user = userRepository.findByPasswordResetToken(token)
                .orElseThrow(() -> CustomException.badRequest("유효하지 않은 재설정 링크입니다"));

        if (user.getPasswordResetTokenExpiresAt().isBefore(LocalDateTime.now())) {
            user.setPasswordResetToken(null);
            user.setPasswordResetTokenExpiresAt(null);
            throw CustomException.badRequest("재설정 링크가 만료되었습니다. 다시 요청해 주세요.");
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        user.setPasswordResetToken(null);
        user.setPasswordResetTokenExpiresAt(null);
        user.setIsPasswordChangeRequired(false);
        log.info("비밀번호 재설정 완료: {}", user.getEmail());
    }

    private String maskEmail(String email) {
        int atIdx = email.indexOf('@');
        if (atIdx <= 2) return email.charAt(0) + "***" + email.substring(atIdx);
        return email.substring(0, 2) + "***" + email.substring(atIdx);
    }

    public AuthResponse refresh(String refreshToken) {
        if (!jwtTokenProvider.validateToken(refreshToken)) {
            throw CustomException.unauthorized("유효하지 않은 리프레시 토큰입니다");
        }

        String email = jwtTokenProvider.getEmail(refreshToken);
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        String newAccessToken = jwtTokenProvider.createToken(user.getEmail(), user.getRole().name());
        String newRefreshToken = jwtTokenProvider.createRefreshToken(user.getEmail());

        return AuthResponse.of(newAccessToken, newRefreshToken, user);
    }
}
