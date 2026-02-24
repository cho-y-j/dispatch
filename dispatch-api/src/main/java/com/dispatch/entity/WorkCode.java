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
@Table(name = "work_codes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WorkCode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 50)
    private String code;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "head_office_id", nullable = false)
    private HeadOffice headOffice;

    // 특정 설치 협력사 지정 (nullable - 미지정 시 아무 계약 설치 협력사 사용 가능)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "target_company_id")
    private Company targetCompany;

    @Column(name = "work_date")
    private LocalDate workDate;

    @Column(name = "work_time")
    private LocalTime workTime;

    @Column(name = "site_address", length = 500)
    private String siteAddress;

    @Column(name = "site_detail", length = 500)
    private String siteDetail;

    @Enumerated(EnumType.STRING)
    @Column(name = "equipment_type", length = 50)
    private Equipment.EquipmentType equipmentType;

    @Column(name = "equipment_height")
    private Double equipmentHeight;

    @Column(precision = 10, scale = 2)
    private BigDecimal price;

    @Column(name = "work_description", columnDefinition = "TEXT")
    private String workDescription;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private WorkCodeStatus status = WorkCodeStatus.AVAILABLE;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum WorkCodeStatus {
        AVAILABLE,
        USED,
        EXPIRED
    }
}
