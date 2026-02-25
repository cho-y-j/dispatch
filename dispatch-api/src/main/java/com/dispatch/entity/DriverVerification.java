package com.dispatch.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "driver_verifications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DriverVerification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "driver_id", nullable = false)
    private Driver driver;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "equipment_id")
    private Equipment equipment;  // nullable - 장비 서류일 때만 연결

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_type", nullable = false)
    private VerificationType verificationType;

    @Enumerated(EnumType.STRING)
    @Column(name = "result", nullable = false)
    private VerificationResult result;

    @Column(name = "reason_code")
    private String reasonCode;

    @Column(name = "message")
    private String message;

    @Column(name = "raw_response", columnDefinition = "TEXT")
    private String rawResponse;

    @Column(name = "document_file_path")
    private String documentFilePath;

    @Column(name = "verified_by")
    private Long verifiedBy;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    public enum VerificationType {
        LICENSE,                // 운전면허증
        BUSINESS,               // 사업자등록증
        CARGO,                  // 화물운송자격증
        KOSHA,                  // KOSHA 교육이수증
        HEALTH_CHECK,           // 건강검진
        EQUIPMENT_REGISTRATION, // 자동차 등록증
        EQUIPMENT_INSURANCE,    // 보험
        EQUIPMENT_NDT,          // 비파괴 검사
        EQUIPMENT_SAFETY        // 안전점검
    }

    public enum VerificationResult {
        VALID,
        INVALID,
        PENDING,
        UNKNOWN
    }
}
