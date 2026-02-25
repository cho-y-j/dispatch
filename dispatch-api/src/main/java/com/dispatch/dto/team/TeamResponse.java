package com.dispatch.dto.team;

import com.dispatch.entity.Team;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class TeamResponse {

    private Long id;
    private String name;
    private String code;
    private String description;
    private int memberCount;
    private List<TeamMemberResponse> members;
    private LocalDateTime createdAt;

    public static TeamResponse from(Team team) {
        return TeamResponse.builder()
                .id(team.getId())
                .name(team.getName())
                .code(team.getCode())
                .description(team.getDescription())
                .memberCount(team.getMembers() != null ? team.getMembers().size() : 0)
                .createdAt(team.getCreatedAt())
                .build();
    }

    public static TeamResponse fromWithMembers(Team team) {
        return TeamResponse.builder()
                .id(team.getId())
                .name(team.getName())
                .code(team.getCode())
                .description(team.getDescription())
                .memberCount(team.getMembers() != null ? team.getMembers().size() : 0)
                .members(team.getMembers() != null
                        ? team.getMembers().stream().map(TeamMemberResponse::from).toList()
                        : List.of())
                .createdAt(team.getCreatedAt())
                .build();
    }
}
