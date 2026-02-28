package com.dispatch.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String email;

    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String phone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private UserRole role;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private UserStatus status;

    // 조직 내 역할 (MASTER: 관리자+작업자, SUB: 작업자만)
    @Enumerated(EnumType.STRING)
    @Column(name = "org_role")
    private OrgRole orgRole;

    // 설치 협력사 직원인 경우 소속 회사
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id")
    private Company company;

    // 소속 팀 (Company > Team > User 계층)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "team_id")
    private Team team;

    // 관리자가 계정 생성 시 첫 로그인에서 비밀번호 변경 필요 (자체 가입은 false)
    @Column(name = "is_password_change_required")
    @Builder.Default
    private Boolean isPasswordChangeRequired = false;

    // 장비 공급사인 경우 소속 운송사/팀
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "driver_group_id")
    private DriverGroup driverGroup;

    // 원청 직원인 경우 소속 원청
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "head_office_id")
    private HeadOffice headOffice;

    // 팀원 코드 (중복 허용)
    @Column(name = "member_code")
    private String memberCode;

    @Column(name = "profile_image_url")
    private String profileImageUrl;

    // 약관 동의 일시
    @Column(name = "terms_agreed_at")
    private LocalDateTime termsAgreedAt;

    @Column(name = "privacy_agreed_at")
    private LocalDateTime privacyAgreedAt;

    @Column(name = "third_party_agreed_at")
    private LocalDateTime thirdPartyAgreedAt;

    @Column(name = "marketing_agreed_at")
    private LocalDateTime marketingAgreedAt;

    @Column(name = "location_agreed_at")
    private LocalDateTime locationAgreedAt;

    // 비밀번호 재설정 토큰
    @Column(name = "password_reset_token")
    private String passwordResetToken;

    @Column(name = "password_reset_token_expires_at")
    private LocalDateTime passwordResetTokenExpiresAt;

    // 탈퇴 일시
    @Column(name = "withdrawn_at")
    private LocalDateTime withdrawnAt;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum UserRole {
        DRIVER,      // 장비 공급사 (장비 소유자)
        STAFF,       // 직원 (배차 요청자) - 설치 협력사 소속
        ADMIN,       // 관리자
        COMPANY,     // 설치 협력사 직원/담당자
        HEAD_OFFICE  // 원청 직원/담당자
    }

    public enum UserStatus {
        PENDING,    // 승인 대기
        APPROVED,   // 승인됨
        REJECTED,   // 거절됨
        SUSPENDED   // 정지됨
    }

    public enum OrgRole {
        MASTER,     // 조직 관리자 (관리 + 현장 작업 가능)
        SUB         // 조직 멤버 (현장 작업만 가능)
    }
}
