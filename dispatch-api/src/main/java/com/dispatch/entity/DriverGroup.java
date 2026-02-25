package com.dispatch.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "driver_groups")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DriverGroup {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // 운송사/팀 이름
    @Column(nullable = false)
    private String name;

    // 사업자 정보 (Driver에서 이관)
    @Column(name = "business_registration_number")
    private String businessRegistrationNumber;

    @Column(name = "business_registration_image")
    private String businessRegistrationImage;

    @Column(name = "business_name")
    private String businessName;

    // 대표자
    @Column(name = "representative")
    private String representative;

    // 사업장 주소
    private String address;

    // 대표 전화번호
    private String phone;

    // 상태
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private DriverGroupStatus status = DriverGroupStatus.PENDING;

    // 검증 상태
    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status")
    @Builder.Default
    private VerificationStatus verificationStatus = VerificationStatus.PENDING;

    @Column(name = "verification_message")
    private String verificationMessage;

    // 경고 횟수
    @Column(name = "warning_count")
    @Builder.Default
    private Integer warningCount = 0;

    // 승인 정보
    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @Column(name = "approved_by")
    private Long approvedBy;

    // 계정 타입 (고소작업차/고소작업대)
    @Enumerated(EnumType.STRING)
    @Column(name = "account_type")
    private AccountType accountType;

    // 어드민이 설정한 허용 지역 (CSV: "서울>강남구,서울>강서구,경기>수원시")
    @Column(name = "allowed_regions", columnDefinition = "TEXT")
    private String allowedRegions;

    // 소속 멤버 (DRIVER role 유저들)
    @OneToMany(mappedBy = "driverGroup", cascade = CascadeType.ALL)
    @Builder.Default
    private List<User> members = new ArrayList<>();

    // 보유 장비 (조직 소유)
    @OneToMany(mappedBy = "driverGroup", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<Equipment> equipments = new ArrayList<>();

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum DriverGroupStatus {
        PENDING,        // 승인 대기
        APPROVED,       // 승인됨
        SUSPENDED,      // 정지됨
        BANNED          // 퇴장 (영구 정지)
    }

    public enum AccountType {
        SKY,            // 고소작업차 (스카이)
        RENTAL          // 고소작업대 (렌탈)
    }

    public List<String> getAllowedRegionsList() {
        if (allowedRegions == null || allowedRegions.isEmpty()) return new ArrayList<>();
        return new ArrayList<>(List.of(allowedRegions.split(",")));
    }

    public void setAllowedRegionsList(List<String> regions) {
        if (regions == null || regions.isEmpty()) {
            this.allowedRegions = null;
        } else {
            this.allowedRegions = String.join(",", regions);
        }
    }

    public enum VerificationStatus {
        PENDING,        // 검증 대기
        VERIFYING,      // 검증 중
        VERIFIED,       // 검증 완료
        FAILED,         // 검증 실패
        REJECTED        // 관리자 거절
    }
}
