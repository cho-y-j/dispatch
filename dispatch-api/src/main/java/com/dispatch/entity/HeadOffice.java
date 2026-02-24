package com.dispatch.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "head_offices")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HeadOffice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(name = "business_number", nullable = false, unique = true)
    private String businessNumber;

    @Column(name = "business_license_image")
    private String businessLicenseImage;

    @Column(name = "representative")
    private String representative;

    private String address;

    private String phone;

    @Column(name = "contact_name")
    private String contactName;

    @Column(name = "contact_email")
    private String contactEmail;

    @Column(name = "contact_phone")
    private String contactPhone;

    // 작업 코드 prefix (예: SK, HD, LG)
    @Column(name = "code_prefix", length = 10)
    private String codePrefix;

    // 도메인 매칭용 (예: "sk" → sk.on1.kr에서 가입 시 자동 소속)
    @Column(name = "domain", unique = true)
    private String domain;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private HeadOfficeStatus status = HeadOfficeStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status")
    @Builder.Default
    private Company.VerificationStatus verificationStatus = Company.VerificationStatus.PENDING;

    @Column(name = "verification_message")
    private String verificationMessage;

    @Column(name = "warning_count")
    @Builder.Default
    private Integer warningCount = 0;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @Column(name = "approved_by")
    private Long approvedBy;

    // 원청 직원 목록
    @OneToMany(mappedBy = "headOffice", cascade = CascadeType.ALL)
    @Builder.Default
    private List<User> employees = new ArrayList<>();

    // 파트너십 (원청 ↔ 설치 협력사 N:M)
    @OneToMany(mappedBy = "headOffice", cascade = CascadeType.ALL)
    @Builder.Default
    private List<Partnership> partnerships = new ArrayList<>();

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum HeadOfficeStatus {
        PENDING,
        APPROVED,
        SUSPENDED,
        BANNED
    }
}
