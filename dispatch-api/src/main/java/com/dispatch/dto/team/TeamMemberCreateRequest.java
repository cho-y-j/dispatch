package com.dispatch.dto.team;

import com.dispatch.entity.User;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TeamMemberCreateRequest {

    @NotBlank(message = "이름은 필수입니다")
    private String name;

    @NotBlank(message = "이메일 또는 전화번호는 필수입니다")
    private String identifier;  // 이메일 또는 전화번호

    @NotBlank(message = "비밀번호는 필수입니다")
    private String password;

    private User.OrgRole orgRole;
}
