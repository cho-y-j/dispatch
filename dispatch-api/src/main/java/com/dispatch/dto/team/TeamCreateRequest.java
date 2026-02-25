package com.dispatch.dto.team;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TeamCreateRequest {

    @NotBlank(message = "팀 이름은 필수입니다")
    private String name;

    private String code;

    private String description;

    // HEAD_OFFICE/ADMIN이 특정 설치 협력사에 팀 생성 시 사용
    private Long companyId;
}
