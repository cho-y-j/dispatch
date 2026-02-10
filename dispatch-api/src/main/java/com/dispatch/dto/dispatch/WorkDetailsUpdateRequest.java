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
public class WorkDetailsUpdateRequest {

    private BigDecimal finalPrice;

    private String workNotes;

    private String actualWorkStart; // "HH:mm" 형식

    private String actualWorkEnd;   // "HH:mm" 형식
}
