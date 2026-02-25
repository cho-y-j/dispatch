package com.dispatch.dto.driver;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateTeamMemberRequest {

    @NotBlank(message = "이름은 필수입니다")
    private String name;

    @NotBlank(message = "전화번호는 필수입니다")
    private String phone;

    // 이메일 (선택 - 없으면 phone@driver.local 자동생성)
    private String email;

    // 비밀번호 (선택 - 기본값 11112222)
    private String password;
}
