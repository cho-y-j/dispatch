package com.dispatch.dto.user;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationSettingsRequest {
    private Boolean pushEnabled;
    private Boolean newDispatchAlert;
    private Boolean dispatchStatusAlert;
    private Boolean chatAlert;
    private Boolean marketingAlert;
}
