package com.dispatch.dto.verify;

import com.dispatch.entity.DriverVerification;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class DriverVerificationSummary {

    private Long driverId;
    private String driverName;
    private String driverEmail;
    private Map<DriverVerification.VerificationType, TypeStatus> verifications;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TypeStatus {
        private DriverVerification.VerificationResult result;
        private String message;
        private String documentFileUrl;
        private LocalDateTime verifiedAt;
    }
}
