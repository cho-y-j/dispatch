package com.dispatch.dto.driver;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DriverCreateRequest {

    @NotBlank(message = "이름은 필수입니다")
    private String name;

    @NotBlank(message = "이메일은 필수입니다")
    @Email(message = "올바른 이메일 형식이 아닙니다")
    private String email;

    @NotBlank(message = "전화번호는 필수입니다")
    private String phone;

    // 비밀번호 (비워두면 자동 생성)
    @Size(min = 1, message = "비밀번호는 8자 이상이어야 합니다")
    private String password;

    // 장비 정보 (선택)
    private String equipmentType;   // AERIAL_PLATFORM or HIGH_LIFT_TRUCK
    private String vehicleNumber;
    private String model;
    private String tonnage;         // 고소작업차: "1톤 (12미터)" 등
    private Double maxHeight;       // 고소작업대: 7, 10, 12, 15
}
