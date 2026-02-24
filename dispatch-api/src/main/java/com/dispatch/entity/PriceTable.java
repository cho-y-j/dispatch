package com.dispatch.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "price_tables")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PriceTable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "equipment_type", nullable = false)
    private Equipment.EquipmentType equipmentType;

    // 고소작업대 옵션: 미터 (8, 10, 12, 14)
    private Integer meter;

    // 고소작업차 옵션: 톤수 ("1톤 (12미터)", "2.5톤 (18미터)", "3.5톤 (23미터)", "5톤 (40미터)")
    private String tonnage;

    @Enumerated(EnumType.STRING)
    @Column(name = "duration_type", nullable = false)
    private DurationType durationType;

    @Column(name = "duration_value", nullable = false)
    private Integer durationValue;

    @Column(name = "base_price", nullable = false, precision = 15, scale = 2)
    private BigDecimal basePrice;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum DurationType {
        HOUR,   // 시간 기준 (고소작업차)
        DAY     // 일 기준 (고소작업대)
    }
}
