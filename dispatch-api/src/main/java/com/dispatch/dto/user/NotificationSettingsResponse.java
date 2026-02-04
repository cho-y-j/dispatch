package com.dispatch.dto.user;

import com.dispatch.entity.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationSettingsResponse {
    private Boolean pushEnabled;
    private Boolean newDispatchAlert;
    private Boolean dispatchStatusAlert;
    private Boolean chatAlert;
    private Boolean marketingAlert;

    public static NotificationSettingsResponse from(User user) {
        return NotificationSettingsResponse.builder()
                .pushEnabled(user.getPushEnabled() != null ? user.getPushEnabled() : true)
                .newDispatchAlert(user.getNewDispatchAlert() != null ? user.getNewDispatchAlert() : true)
                .dispatchStatusAlert(user.getDispatchStatusAlert() != null ? user.getDispatchStatusAlert() : true)
                .chatAlert(user.getChatAlert() != null ? user.getChatAlert() : true)
                .marketingAlert(user.getMarketingAlert() != null ? user.getMarketingAlert() : false)
                .build();
    }
}
