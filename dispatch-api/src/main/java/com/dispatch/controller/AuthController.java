package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.auth.AuthResponse;
import com.dispatch.dto.auth.ChangePasswordRequest;
import com.dispatch.dto.auth.LoginRequest;
import com.dispatch.dto.auth.RegisterRequest;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import com.dispatch.entity.User;
import com.dispatch.repository.UserRepository;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "인증", description = "회원가입, 로그인, 토큰 갱신 API")
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;

    @PostMapping("/register")
    @Operation(summary = "회원가입", description = "새로운 사용자를 등록합니다")
    public ResponseEntity<ApiResponse<AuthResponse>> register(
            @Valid @RequestBody RegisterRequest request) {

        AuthResponse response = authService.register(request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("회원가입이 완료되었습니다", response));
    }

    @PostMapping("/login")
    @Operation(summary = "로그인", description = "이메일과 비밀번호로 로그인합니다")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request) {

        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(ApiResponse.success("로그인 성공", response));
    }

    @PostMapping("/refresh")
    @Operation(summary = "토큰 갱신", description = "리프레시 토큰으로 새 액세스 토큰을 발급받습니다")
    public ResponseEntity<ApiResponse<AuthResponse>> refresh(
            @RequestHeader("X-Refresh-Token") String refreshToken) {

        AuthResponse response = authService.refresh(refreshToken);
        return ResponseEntity.ok(ApiResponse.success("토큰이 갱신되었습니다", response));
    }

    @PostMapping("/change-password")
    @Operation(summary = "비밀번호 변경", description = "현재 비밀번호를 확인 후 새 비밀번호로 변경합니다")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        authService.changePassword(userDetails.getUser().getId(),
                request.getCurrentPassword(), request.getNewPassword());
        return ResponseEntity.ok(ApiResponse.success("비밀번호가 변경되었습니다", null));
    }

    @PostMapping("/find-id")
    @Operation(summary = "아이디 찾기", description = "전화번호로 마스킹된 이메일을 조회합니다")
    public ResponseEntity<ApiResponse<Map<String, String>>> findId(@RequestBody Map<String, String> request) {
        String phone = request.get("phone");
        String maskedEmail = authService.findIdByPhone(phone);
        return ResponseEntity.ok(ApiResponse.success("아이디를 찾았습니다",
                Map.of("email", maskedEmail)));
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "비밀번호 찾기", description = "이메일로 비밀번호 재설정 링크를 발송합니다")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(@RequestBody Map<String, String> request) {
        String email = request.get("email");
        authService.requestPasswordReset(email);
        return ResponseEntity.ok(ApiResponse.success("비밀번호 재설정 이메일이 발송되었습니다", null));
    }

    @PostMapping("/reset-password")
    @Operation(summary = "비밀번호 재설정", description = "토큰을 검증하고 새 비밀번호로 변경합니다")
    public ResponseEntity<ApiResponse<Void>> resetPassword(@RequestBody Map<String, String> request) {
        String token = request.get("token");
        String newPassword = request.get("newPassword");
        authService.resetPassword(token, newPassword);
        return ResponseEntity.ok(ApiResponse.success("비밀번호가 재설정되었습니다", null));
    }

    @GetMapping("/me")
    @Operation(summary = "내 정보 조회", description = "현재 로그인한 사용자 정보를 조회합니다")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getMe(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        User user = userDetails.getUser();
        String phone = user.getPhone();
        if (phone != null && phone.startsWith("tmp_")) {
            phone = null;
        }
        Map<String, Object> profile = new java.util.HashMap<>();
        profile.put("id", user.getId());
        profile.put("email", user.getEmail());
        profile.put("name", user.getName());
        profile.put("phone", phone != null ? phone : "");
        profile.put("role", user.getRole().name());
        profile.put("status", user.getStatus().name());
        profile.put("orgRole", user.getOrgRole() != null ? user.getOrgRole().name() : null);
        profile.put("memberCode", user.getMemberCode());
        return ResponseEntity.ok(ApiResponse.success(profile));
    }

    @PutMapping("/profile")
    @Operation(summary = "내 정보 수정", description = "이름과 전화번호를 수정합니다")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody Map<String, String> request) {
        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> com.dispatch.exception.CustomException.notFound("사용자를 찾을 수 없습니다"));

        String name = request.get("name");
        String phone = request.get("phone");

        if (name != null && !name.isBlank()) {
            user.setName(name.trim());
        }
        if (phone != null && !phone.isBlank()) {
            String normalized = phone.replaceAll("-", "").trim();
            user.setPhone(normalized);
        }
        String memberCode = request.get("memberCode");
        if (memberCode != null) {
            user.setMemberCode(memberCode.isBlank() ? null : memberCode.trim());
        }
        userRepository.save(user);

        Map<String, Object> updatedProfile = new java.util.HashMap<>();
        updatedProfile.put("id", user.getId());
        updatedProfile.put("email", user.getEmail());
        updatedProfile.put("name", user.getName());
        updatedProfile.put("phone", user.getPhone() != null ? user.getPhone() : "");
        updatedProfile.put("role", user.getRole().name());
        updatedProfile.put("status", user.getStatus().name());
        updatedProfile.put("orgRole", user.getOrgRole() != null ? user.getOrgRole().name() : null);
        updatedProfile.put("memberCode", user.getMemberCode());
        return ResponseEntity.ok(ApiResponse.success("저장되었습니다", updatedProfile));
    }
}
