package com.dispatch.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "work_confirmations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WorkConfirmation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "dispatch_match_id", nullable = false, unique = true)
    private DispatchMatch dispatchMatch;

    // 작업 날짜
    @Column(name = "work_date", nullable = false)
    private LocalDate workDate;

    // 설치 협력사명
    @Column(name = "company_name", nullable = false)
    private String companyName;

    // 장비 공급사명
    @Column(name = "driver_name", nullable = false)
    private String driverName;

    // 차량번호
    @Column(name = "vehicle_number", nullable = false)
    private String vehicleNumber;

    // 작업 내용
    @Column(name = "work_content", columnDefinition = "TEXT")
    private String workContent;

    // 주간(오전) 시간 - "09:00 ~ 12:00" 형식
    @Column(name = "morning_time")
    private String morningTime;

    // 주간(오전) 총 시간
    @Column(name = "morning_hours", precision = 4, scale = 1)
    private BigDecimal morningHours;

    // 주간(오후) 시간 - "13:00 ~ 18:00" 형식
    @Column(name = "afternoon_time")
    private String afternoonTime;

    // 주간(오후) 총 시간
    @Column(name = "afternoon_hours", precision = 4, scale = 1)
    private BigDecimal afternoonHours;

    // 연장 시간 - "18:00 ~ 20:00" 형식
    @Column(name = "overtime")
    private String overtime;

    // 연장 총 시간
    @Column(name = "overtime_hours", precision = 4, scale = 1)
    private BigDecimal overtimeHours;

    // 철야 시간 - "22:00 ~ 06:00" 형식
    @Column(name = "night_time")
    private String nightTime;

    // 철야 총 시간
    @Column(name = "night_hours", precision = 4, scale = 1)
    private BigDecimal nightHours;

    // 총 작업 시간
    @Column(name = "total_hours", precision = 5, scale = 1)
    private BigDecimal totalHours;

    // 비고
    @Column(columnDefinition = "TEXT")
    private String remarks;

    // 현장확인자 이름
    @Column(name = "site_manager_name")
    private String siteManagerName;

    // 현장확인자 서명 (Base64)
    @Column(name = "site_manager_signature", columnDefinition = "TEXT")
    private String siteManagerSignature;

    // 현장확인자 서명 시간
    @Column(name = "site_manager_signed_at")
    private LocalDateTime siteManagerSignedAt;

    // 생성된 PDF 파일 경로
    @Column(name = "pdf_path")
    private String pdfPath;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
