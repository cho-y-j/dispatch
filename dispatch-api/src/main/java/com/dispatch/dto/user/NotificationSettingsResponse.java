package com.dispatch.dto.user;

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

    /**
     * Returns default notification settings.
     * NOTE: Notification settings fields were removed from User entity in db-refactor.
     * This provides sensible defaults until a separate notification_settings table is implemented.
     */
    public static NotificationSettingsResponse defaults() {
        return NotificationSettingsResponse.builder()
                .pushEnabled(true)
                .newDispatchAlert(true)
                .dispatchStatusAlert(true)
                .chatAlert(true)
                .marketingAlert(false)
                .build();
    }
}
