package com.dispatch.dto.verify;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VerificationSubmitRequest {

    private String fileKey;

    private Map<String, String> fields;

    // 이름 불일치 여부 - true면 PENDING 상태로 저장 (신원 도용 방지)
    private Boolean nameMismatch;
}
