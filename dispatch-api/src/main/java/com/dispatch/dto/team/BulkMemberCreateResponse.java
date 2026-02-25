package com.dispatch.dto.team;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BulkMemberCreateResponse {

    private int totalCount;
    private int successCount;
    private int skippedCount;
    private int failCount;
    private List<BulkResultItem> results;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BulkResultItem {
        private String name;
        private String identifier;
        private boolean success;
        private String error;  // 실패 사유 (성공 시 null)
    }
}
