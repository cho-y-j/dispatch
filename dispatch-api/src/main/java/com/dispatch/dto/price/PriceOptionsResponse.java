package com.dispatch.dto.price;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PriceOptionsResponse {

    private AerialPlatformOptions aerialPlatform;
    private HighLiftTruckOptions highLiftTruck;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AerialPlatformOptions {
        private List<Integer> meters;
        private DurationOptions durations;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class HighLiftTruckOptions {
        private List<String> tonnages;
        private DurationOptions durations;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DurationOptions {
        private String type;  // "DAY" or "HOUR"
        private List<Integer> values;
    }
}
