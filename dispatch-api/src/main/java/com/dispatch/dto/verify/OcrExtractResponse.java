package com.dispatch.dto.verify;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class OcrExtractResponse {

    private String type;
    private String fileKey;
    private Map<String, String> extractedFields;
    private String maskedImageBase64;
    private String message;

    public static OcrExtractResponse error(String message) {
        return OcrExtractResponse.builder()
                .message(message)
                .build();
    }
}
