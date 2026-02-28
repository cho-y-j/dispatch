package com.dispatch.dto.team;

import com.dispatch.entity.User;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class TeamMemberResponse {

    private Long id;
    private String name;
    private String email;
    private String phone;
    private String memberCode;
    private User.OrgRole orgRole;
    private String teamName;
    private Long teamId;
    private String profileImageUrl;

    public static TeamMemberResponse from(User user) {
        return TeamMemberResponse.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .phone(user.getPhone())
                .memberCode(user.getMemberCode())
                .orgRole(user.getOrgRole())
                .teamName(user.getTeam() != null ? user.getTeam().getName() : null)
                .teamId(user.getTeam() != null ? user.getTeam().getId() : null)
                .profileImageUrl(user.getProfileImageUrl())
                .build();
    }
}
