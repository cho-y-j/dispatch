package com.dispatch.dto.dispatch;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SignatureRequest {

    private String signature;  // Base64 encoded signature image (선택 - 미입력 시 이름+날짜 자동)

    private String clientName;

    private BigDecimal finalPrice;

    private String workNotes;

    private String actualWorkStart; // "HH:mm" 형식

    private String actualWorkEnd;   // "HH:mm" 형식
}
