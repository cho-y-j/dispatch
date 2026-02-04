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

    // 발주처 직원인 경우 소속 회사
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id")
    private Company company;

    // 알림 설정
    @Column(name = "push_enabled")
    @Builder.Default
    private Boolean pushEnabled = true;

    @Column(name = "new_dispatch_alert")
    @Builder.Default
    private Boolean newDispatchAlert = true;

    @Column(name = "dispatch_status_alert")
    @Builder.Default
    private Boolean dispatchStatusAlert = true;

    @Column(name = "chat_alert")
    @Builder.Default
    private Boolean chatAlert = true;

    @Column(name = "marketing_alert")
    @Builder.Default
    private Boolean marketingAlert = false;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum UserRole {
        DRIVER,     // 기사 (장비 소유자)
        STAFF,      // 직원 (배차 요청자) - 발주처 소속
        ADMIN,      // 관리자
        COMPANY     // 발주처 직원/담당자
    }

    public enum UserStatus {
        PENDING,    // 승인 대기
        APPROVED,   // 승인됨
        REJECTED,   // 거절됨
        SUSPENDED   // 정지됨
    }
}
