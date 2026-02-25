package com.dispatch.dto.auth;

import com.dispatch.entity.DriverGroup;
import com.dispatch.entity.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AuthResponse {

    private String accessToken;
    private String refreshToken;
    private String tokenType;
    private boolean passwordChangeRequired;
    private UserInfo user;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UserInfo {
        private Long id;
        private String email;
        private String name;
        private String phone;
        private User.UserRole role;
        private User.UserStatus status;
        private String profileImageUrl;
        private User.OrgRole orgRole;
        private String accountType;
    }

    public static AuthResponse of(String accessToken, String refreshToken, User user) {
        DriverGroup driverGroup = user.getDriverGroup();
        String accountType = (driverGroup != null && driverGroup.getAccountType() != null)
                ? driverGroup.getAccountType().name() : null;

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .passwordChangeRequired(Boolean.TRUE.equals(user.getIsPasswordChangeRequired()))
                .user(UserInfo.builder()
                        .id(user.getId())
                        .email(user.getEmail())
                        .name(user.getName())
                        .phone(user.getPhone())
                        .role(user.getRole())
                        .status(user.getStatus())
                        .profileImageUrl(user.getProfileImageUrl())
                        .orgRole(user.getOrgRole())
                        .accountType(accountType)
                        .build())
                .build();
    }
}
