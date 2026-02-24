package com.dispatch.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(name = "dispatch_requests")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DispatchRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // 배차 요청자 (Master 또는 Sub 모두 가능)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "requester_id", nullable = false)
    private User requester;

    // 설치 협력사 (업체)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id")
    private Company company;

    // 발주 팀 (팀 단위 이력 관리)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "team_id")
    private Team team;

    // 원청 (원청 경유 배차인 경우)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "head_office_id")
    private HeadOffice headOffice;

    // 현장 정보
    @Column(name = "site_address", nullable = false)
    private String siteAddress;

    @Column(name = "site_detail")
    private String siteDetail;

    // 좌표 (선택적 - 주소 검색으로 자동 설정)
    private Double latitude;

    private Double longitude;

    // 담당자 정보
    @Column(name = "contact_name")
    private String contactName;

    @Column(name = "contact_phone")
    private String contactPhone;

    // 작업 정보
    @Column(name = "work_date", nullable = false)
    private LocalDate workDate;

    @Column(name = "work_time", nullable = false)
    private LocalTime workTime;

    @Column(name = "estimated_hours")
    private Integer estimatedHours;

    @Column(name = "work_description", columnDefinition = "TEXT")
    private String workDescription;

    // 장비 요구사항
    @Enumerated(EnumType.STRING)
    @Column(name = "equipment_type", nullable = false)
    private Equipment.EquipmentType equipmentType;

    @Column(name = "min_height")
    private Double minHeight;

    @Column(name = "equipment_requirements")
    private String equipmentRequirements;

    // 톤수 (고소작업차)
    @Column(name = "tonnage")
    private String tonnage;

    // 코드 번호
    @Column(name = "code_number")
    private String codeNumber;

    // 작업 코드 (원청 생성 코드 사용 시)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "work_code_id")
    private WorkCode workCode;

    // 요금
    @Column(precision = 10, scale = 2)
    private BigDecimal price;

    @Column(name = "price_negotiable")
    private Boolean priceNegotiable;

    // 상태
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DispatchStatus status;

    // 긴급 배차 옵션
    @Column(name = "is_urgent")
    @Builder.Default
    private Boolean isUrgent = false;

    // 최소 장비 공급사 별점 필터
    @Column(name = "min_driver_rating")
    private Integer minDriverRating;

    // 지정배차 장비 공급사 ID
    @Column(name = "designated_driver_id")
    private Long designatedDriverId;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    @Version
    private Long version;

    public enum DispatchStatus {
        OPEN,           // 배차 대기
        MATCHED,        // 매칭 완료
        DEPARTED,       // 출발함
        IN_PROGRESS,    // 작업 중 (현장 도착)
        COMPLETED,      // 완료
        CANCELLED       // 취소
    }
}
