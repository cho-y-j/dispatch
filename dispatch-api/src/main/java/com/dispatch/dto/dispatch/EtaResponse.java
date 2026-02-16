package com.dispatch.dto.dispatch;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EtaResponse {

    private Long dispatchId;
    private Integer durationSeconds;
    private Integer durationMinutes;
    private Integer distanceMeters;
    private Double distanceKm;
    private Double driverLatitude;
    private Double driverLongitude;
    private Double destinationLatitude;
    private Double destinationLongitude;
    private String destinationAddress;
    private LocalDateTime updatedAt;
}
