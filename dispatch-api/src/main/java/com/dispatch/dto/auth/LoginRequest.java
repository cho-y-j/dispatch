package com.dispatch.dto.auth;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginRequest {

    @NotBlank(message = "이메일 또는 전화번호를 입력해주세요")
    private String email;  // 이메일 또는 전화번호 (하위 호환용 필드명 유지)

    @NotBlank(message = "비밀번호는 필수입니다")
    private String password;
}
