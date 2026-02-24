package com.dispatch.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * 등급별 지연 알림을 위한 대기열
 */
@Entity
@Table(name = "pending_notifications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PendingNotification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "dispatch_id", nullable = false)
    private DispatchRequest dispatch;

    // 대상 등급
    @Column(name = "target_grade", nullable = false)
    @Enumerated(EnumType.STRING)
    private Driver.DriverGrade targetGrade;

    // 알림 예정 시간
    @Column(name = "scheduled_at", nullable = false)
    private LocalDateTime scheduledAt;

    // 처리 여부
    @Column(name = "processed")
    @Builder.Default
    private Boolean processed = false;

    // 처리 시간
    @Column(name = "processed_at")
    private LocalDateTime processedAt;

    // 알림 발송된 장비 공급사 수
    @Column(name = "sent_count")
    private Integer sentCount;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
