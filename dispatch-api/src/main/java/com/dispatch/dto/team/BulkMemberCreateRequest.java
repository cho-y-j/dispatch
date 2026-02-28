package com.dispatch.dto.team;

import com.dispatch.entity.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BulkMemberCreateRequest {

    @NotEmpty(message = "멤버 목록은 비어있을 수 없습니다")
    @Valid
    private List<BulkMemberItem> members;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BulkMemberItem {
        private String teamCode;
        private String teamName;
        private String memberCode;

        @NotBlank(message = "이름은 필수입니다")
        private String name;

        @NotBlank(message = "이메일 또는 전화번호는 필수입니다")
        private String identifier;

        @NotBlank(message = "비밀번호는 필수입니다")
        private String password;

        private User.OrgRole orgRole;
    }
}
