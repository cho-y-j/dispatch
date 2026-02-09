package com.dispatch.service;

import com.dispatch.dto.verify.*;
import com.dispatch.entity.Driver;
import com.dispatch.entity.DriverVerification;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DriverRepository;
import com.dispatch.repository.DriverVerificationRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
public class VerifyService {

    private final RestTemplate restTemplate;
    private final DriverRepository driverRepository;
    private final DriverVerificationRepository driverVerificationRepository;

    @Value("${verify.api.url:http://localhost:8080}")
    private String verifyApiUrl;

    @Value("${verify.api.key:}")
    private String verifyApiKey;

    public VerifyService(DriverRepository driverRepository,
                         DriverVerificationRepository driverVerificationRepository) {
        this.restTemplate = new RestTemplate();
        this.driverRepository = driverRepository;
        this.driverVerificationRepository = driverVerificationRepository;
    }

    // ===== Methods used by VerificationController =====

    /**
     * OCR 추출 - 이미지에서 텍스트/필드 추출
     */
    public OcrExtractResponse extractFromImage(String type, MultipartFile image) {
        log.info("OCR extraction requested: type={}, filename={}", type, image.getOriginalFilename());

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            if (verifyApiKey != null && !verifyApiKey.isEmpty()) {
                headers.set("X-API-KEY", verifyApiKey);
            }

            ByteArrayResource fileResource = new ByteArrayResource(image.getBytes()) {
                @Override
                public String getFilename() {
                    return image.getOriginalFilename();
                }
            };

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("image", fileResource);

            HttpEntity<MultiValueMap<String, Object>> entity = new HttpEntity<>(body, headers);

            String url = verifyApiUrl + "/api/verify/extract/" + type;
            ResponseEntity<OcrExtractResponse> response = restTemplate.exchange(
                    url, HttpMethod.POST, entity, OcrExtractResponse.class);

            return response.getBody();
        } catch (IOException e) {
            log.error("OCR extraction failed - file read error: {}", e.getMessage());
            return OcrExtractResponse.error("파일 읽기 실패: " + e.getMessage());
        } catch (RestClientException e) {
            log.error("OCR extraction failed: {}", e.getMessage());
            return OcrExtractResponse.error("OCR 서버 연결 실패: " + e.getMessage());
        }
    }

    /**
     * 수정된 데이터로 검증 수행
     */
    @Transactional
    public DriverVerificationResponse verifyWithData(Long driverId, String type,
                                                      VerificationSubmitRequest request,
                                                      Long verifiedByUserId) {
        log.info("Verification with data requested: driverId={}, type={}", driverId, type);

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType;
        try {
            verificationType = DriverVerification.VerificationType.valueOf(type.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw CustomException.badRequest("잘못된 검증 유형: " + type);
        }

        // TODO: Call external verification API with the submitted fields
        // For now, create a verification record with UNKNOWN result
        DriverVerification verification = DriverVerification.builder()
                .driver(driver)
                .verificationType(verificationType)
                .result(DriverVerification.VerificationResult.UNKNOWN)
                .message("검증 처리 대기 중")
                .verifiedBy(verifiedByUserId)
                .build();

        DriverVerification saved = driverVerificationRepository.save(verification);
        log.info("Verification record created: id={}, driverId={}, type={}", saved.getId(), driverId, type);

        return DriverVerificationResponse.from(saved, null);
    }

    /**
     * 전체 기사 검증 요약 목록 조회
     */
    @Transactional(readOnly = true)
    public List<DriverVerificationSummary> getAllDriverVerificationSummaries() {
        List<Driver> drivers = driverRepository.findAll();

        return drivers.stream()
                .map(driver -> buildVerificationSummary(driver))
                .collect(Collectors.toList());
    }

    /**
     * 특정 기사 검증 요약 조회
     */
    @Transactional(readOnly = true)
    public DriverVerificationSummary getVerificationSummary(Long driverId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        return buildVerificationSummary(driver);
    }

    /**
     * 특정 기사 검증 이력 조회
     */
    @Transactional(readOnly = true)
    public List<DriverVerificationResponse> getVerificationHistory(Long driverId) {
        driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        List<DriverVerification> verifications = driverVerificationRepository
                .findByDriverIdOrderByCreatedAtDesc(driverId);

        return verifications.stream()
                .map(v -> DriverVerificationResponse.from(v, v.getDocumentFilePath()))
                .collect(Collectors.toList());
    }

    /**
     * 수동 승인
     */
    @Transactional
    public void manualApprove(Long driverId, String type, String message) {
        log.info("Manual approval: driverId={}, type={}", driverId, type);

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType;
        try {
            verificationType = DriverVerification.VerificationType.valueOf(type.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw CustomException.badRequest("잘못된 검증 유형: " + type);
        }

        DriverVerification verification = DriverVerification.builder()
                .driver(driver)
                .verificationType(verificationType)
                .result(DriverVerification.VerificationResult.VALID)
                .reasonCode("MANUAL_APPROVE")
                .message(message != null ? message : "관리자 수동 승인")
                .build();

        driverVerificationRepository.save(verification);
        log.info("Manual approval saved: driverId={}, type={}", driverId, type);
    }

    /**
     * 수동 거절
     */
    @Transactional
    public void manualReject(Long driverId, String type, String message) {
        log.info("Manual rejection: driverId={}, type={}", driverId, type);

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType;
        try {
            verificationType = DriverVerification.VerificationType.valueOf(type.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw CustomException.badRequest("잘못된 검증 유형: " + type);
        }

        DriverVerification verification = DriverVerification.builder()
                .driver(driver)
                .verificationType(verificationType)
                .result(DriverVerification.VerificationResult.INVALID)
                .reasonCode("MANUAL_REJECT")
                .message(message != null ? message : "관리자 수동 거절")
                .build();

        driverVerificationRepository.save(verification);
        log.info("Manual rejection saved: driverId={}, type={}", driverId, type);
    }

    // ===== Helper methods =====

    private DriverVerificationSummary buildVerificationSummary(Driver driver) {
        List<DriverVerification> verifications = driverVerificationRepository
                .findByDriverIdOrderByCreatedAtDesc(driver.getId());

        Map<DriverVerification.VerificationType, DriverVerificationSummary.TypeStatus> statusMap = new EnumMap<>(DriverVerification.VerificationType.class);

        // Get latest verification per type
        for (DriverVerification v : verifications) {
            if (!statusMap.containsKey(v.getVerificationType())) {
                statusMap.put(v.getVerificationType(), DriverVerificationSummary.TypeStatus.builder()
                        .result(v.getResult())
                        .message(v.getMessage())
                        .documentFileUrl(v.getDocumentFilePath())
                        .verifiedAt(v.getCreatedAt())
                        .build());
            }
        }

        return DriverVerificationSummary.builder()
                .driverId(driver.getId())
                .driverName(driver.getUser() != null ? driver.getUser().getName() : null)
                .driverEmail(driver.getUser() != null ? driver.getUser().getEmail() : null)
                .verifications(statusMap)
                .build();
    }

    // ===== Original verification methods =====

    /**
     * 화물운송 자격증 검증
     */
    public VerifyResponse verifyCargo(CargoVerifyRequest request) {
        log.info("Verifying cargo license: name={}, lcnsNo={}", request.getName(), request.getLcnsNo());

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            if (verifyApiKey != null && !verifyApiKey.isEmpty()) {
                headers.set("X-API-KEY", verifyApiKey);
            }

            HttpEntity<CargoVerifyRequest> entity = new HttpEntity<>(request, headers);

            String url = verifyApiUrl + "/api/verify/cargo";
            log.debug("Calling verify API: {}", url);

            ResponseEntity<VerifyResponse> response = restTemplate.postForEntity(
                    url, entity, VerifyResponse.class);

            VerifyResponse body = response.getBody();
            log.info("Cargo verification result: {}", body != null ? body.getResult() : "null");
            return body;

        } catch (RestClientException e) {
            log.error("Cargo verification failed: {}", e.getMessage());
            return VerifyResponse.error("자격증 검증 서버 연결 실패: " + e.getMessage());
        }
    }

    /**
     * KOSHA 교육이수증 검증 (이미지 업로드)
     */
    public VerifyResponse verifyKosha(MultipartFile image) {
        log.info("Verifying KOSHA certificate: filename={}, size={}",
                image.getOriginalFilename(), image.getSize());

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            if (verifyApiKey != null && !verifyApiKey.isEmpty()) {
                headers.set("X-API-KEY", verifyApiKey);
            }

            ByteArrayResource fileResource = new ByteArrayResource(image.getBytes()) {
                @Override
                public String getFilename() {
                    return image.getOriginalFilename();
                }
            };

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("image", fileResource);

            HttpEntity<MultiValueMap<String, Object>> entity = new HttpEntity<>(body, headers);

            String url = verifyApiUrl + "/api/verify/kosha";
            log.debug("Calling verify API: {}", url);

            ResponseEntity<VerifyResponse> response = restTemplate.exchange(
                    url, HttpMethod.POST, entity, VerifyResponse.class);

            VerifyResponse result = response.getBody();
            log.info("KOSHA verification result: {}", result != null ? result.getResult() : "null");
            return result;

        } catch (IOException e) {
            log.error("KOSHA verification failed - file read error: {}", e.getMessage());
            return VerifyResponse.error("파일 읽기 실패: " + e.getMessage());
        } catch (RestClientException e) {
            log.error("KOSHA verification failed: {}", e.getMessage());
            return VerifyResponse.error("검증 서버 연결 실패: " + e.getMessage());
        }
    }

    /**
     * 사업자등록번호 검증
     */
    public VerifyResponse verifyBusinessRegistration(String businessNumber) {
        log.info("Verifying business registration: {}", businessNumber);

        if (businessNumber == null || !businessNumber.matches("\\d{10}")) {
            return VerifyResponse.builder()
                    .result(VerifyResponse.VerifyResult.INVALID)
                    .reasonCode("INVALID_FORMAT")
                    .message("사업자등록번호 형식이 올바르지 않습니다 (10자리 숫자)")
                    .build();
        }

        if (!validateBusinessNumberChecksum(businessNumber)) {
            return VerifyResponse.builder()
                    .result(VerifyResponse.VerifyResult.INVALID)
                    .reasonCode("INVALID_CHECKSUM")
                    .message("사업자등록번호 체크섬이 올바르지 않습니다")
                    .build();
        }

        return VerifyResponse.builder()
                .result(VerifyResponse.VerifyResult.UNKNOWN)
                .reasonCode("NOT_IMPLEMENTED")
                .message("사업자등록상태 조회 API 연동 대기 중")
                .build();
    }

    /**
     * 운전면허 검증
     */
    public VerifyResponse verifyDriverLicense(String licenseNumber, String name, String birth) {
        log.info("Verifying driver license: {}", licenseNumber);

        return VerifyResponse.builder()
                .result(VerifyResponse.VerifyResult.UNKNOWN)
                .reasonCode("NOT_IMPLEMENTED")
                .message("운전면허 검증 API 연동 대기 중")
                .build();
    }

    private boolean validateBusinessNumberChecksum(String number) {
        if (number == null || number.length() != 10) {
            return false;
        }

        try {
            int[] weights = {1, 3, 7, 1, 3, 7, 1, 3, 5};
            int sum = 0;

            for (int i = 0; i < 9; i++) {
                sum += Character.getNumericValue(number.charAt(i)) * weights[i];
            }

            sum += (Character.getNumericValue(number.charAt(8)) * 5) / 10;

            int checkDigit = (10 - (sum % 10)) % 10;
            return checkDigit == Character.getNumericValue(number.charAt(9));

        } catch (Exception e) {
            return false;
        }
    }
}
