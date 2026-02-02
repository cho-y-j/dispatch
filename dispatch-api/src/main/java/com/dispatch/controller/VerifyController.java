package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.verify.CargoVerifyRequest;
import com.dispatch.dto.verify.VerifyResponse;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.VerifyService;
import com.dispatch.dto.verify.OcrExtractResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/verify")
@RequiredArgsConstructor
@Tag(name = "자격증 검증", description = "자격증 진위여부 검증 API")
public class VerifyController {

    private final VerifyService verifyService;

    @PostMapping(value = "/extract/{type}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('DRIVER', 'ADMIN')")
    @Operation(summary = "서류 OCR 추출", description = "서류 이미지를 업로드하여 OCR로 필드를 추출합니다")
    public ResponseEntity<ApiResponse<OcrExtractResponse>> extractOcr(
            @PathVariable String type,
            @RequestParam("image") MultipartFile image) {

        OcrExtractResponse response = verifyService.extractFromImage(type, image);
        return ResponseEntity.ok(ApiResponse.success("OCR 추출 완료", response));
    }

    @PostMapping("/cargo")
    @PreAuthorize("hasAnyRole('DRIVER', 'ADMIN')")
    @Operation(summary = "화물운송 자격증 검증", description = "화물운송(운수종사자) 자격증의 진위여부를 검증합니다")
    public ResponseEntity<ApiResponse<VerifyResponse>> verifyCargo(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody CargoVerifyRequest request) {

        VerifyResponse response = verifyService.verifyCargo(request);

        // 검증 결과 저장 (fileKey가 있으면 함께 저장)
        if (userDetails != null) {
            verifyService.saveVerificationResultForUser(
                    userDetails.getUserId(), "CARGO", response, request.getFileKey());
        }

        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping(value = "/kosha", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('DRIVER', 'ADMIN')")
    @Operation(summary = "KOSHA 교육이수증 검증",
            description = "교육이수증 이미지(QR 코드 포함)를 업로드하여 진위여부를 검증합니다")
    public ResponseEntity<ApiResponse<VerifyResponse>> verifyKosha(
            @RequestParam("image") MultipartFile image) {

        VerifyResponse response = verifyService.verifyKosha(image);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/business-registration")
    @PreAuthorize("hasAnyRole('DRIVER', 'ADMIN')")
    @Operation(summary = "사업자등록번호 검증",
            description = "국세청 API를 통해 사업자등록번호의 유효성을 검증합니다")
    public ResponseEntity<ApiResponse<VerifyResponse>> verifyBusinessRegistration(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam String businessNumber,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String representativeName,
            @RequestParam(required = false) String fileKey) {

        VerifyResponse response = verifyService.verifyBusinessRegistration(businessNumber, startDate, representativeName);

        // 검증 결과 저장 (fileKey가 있으면 함께 저장)
        if (userDetails != null) {
            verifyService.saveVerificationResultForUser(
                    userDetails.getUserId(), "BUSINESS", response, fileKey);
        }

        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/driver-license")
    @PreAuthorize("hasAnyRole('DRIVER', 'ADMIN')")
    @Operation(summary = "운전면허 검증",
            description = "RIMS API를 통해 운전면허의 진위여부를 검증합니다")
    public ResponseEntity<ApiResponse<VerifyResponse>> verifyDriverLicense(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam String licenseNumber,
            @RequestParam String name,
            @RequestParam(defaultValue = "12") String licenseTypeCode,
            @RequestParam(required = false) String fileKey) {

        VerifyResponse response = verifyService.verifyDriverLicense(licenseNumber, name, licenseTypeCode);

        // 검증 결과 저장 (fileKey가 있으면 함께 저장)
        if (userDetails != null) {
            verifyService.saveVerificationResultForUser(
                    userDetails.getUserId(), "LICENSE", response, fileKey);
        }

        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
