package com.dispatch.dto.verify;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RimsLicenseRequest {

    @NotBlank(message = "면허번호는 필수입니다")
    private String licenseNumber;

    @NotBlank(message = "성명은 필수입니다")
    private String name;

    private String licenseTypeCode;
}
