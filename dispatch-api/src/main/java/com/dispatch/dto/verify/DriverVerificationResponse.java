package com.dispatch.dto.verify;

import com.dispatch.entity.DriverVerification;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class DriverVerificationResponse {

    private Long id;
    private Long driverId;
    private Long equipmentId;
    private DriverVerification.VerificationType verificationType;
    private DriverVerification.VerificationResult result;
    private String reasonCode;
    private String message;
    private String documentFileUrl;
    private Long verifiedBy;
    private LocalDateTime createdAt;

    public static DriverVerificationResponse from(DriverVerification v, String fileUrl) {
        return DriverVerificationResponse.builder()
                .id(v.getId())
                .driverId(v.getDriver().getId())
                .equipmentId(v.getEquipment() != null ? v.getEquipment().getId() : null)
                .verificationType(v.getVerificationType())
                .result(v.getResult())
                .reasonCode(v.getReasonCode())
                .message(v.getMessage())
                .documentFileUrl(fileUrl)
                .verifiedBy(v.getVerifiedBy())
                .createdAt(v.getCreatedAt())
                .build();
    }
}
