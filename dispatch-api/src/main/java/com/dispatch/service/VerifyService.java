package com.dispatch.service;

import com.dispatch.dto.verify.*;
import com.dispatch.entity.Driver;
import com.dispatch.entity.DriverVerification;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DriverRepository;
import com.dispatch.repository.DriverVerificationRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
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
import java.util.*;

@Slf4j
@Service
public class VerifyService {

    private final StorageService storageService;
    private final DriverVerificationRepository verificationRepository;
    private final DriverRepository driverRepository;
    private final RestTemplate restTemplate;

    @Value("${verify.api.url:http://localhost:8080}")
    private String verifyApiUrl;

    @Value("${verify.api.key:}")
    private String verifyApiKey;

    public VerifyService(StorageService storageService,
                         DriverVerificationRepository verificationRepository,
                         DriverRepository driverRepository) {
        this.storageService = storageService;
        this.verificationRepository = verificationRepository;
        this.driverRepository = driverRepository;
        this.restTemplate = new RestTemplate();
    }

    // ========== Step 1: OCR 추출 ==========

    public OcrExtractResponse extractFromImage(String type, MultipartFile image) {
        log.info("OCR extraction: type={}, filename={}", type, image.getOriginalFilename());

        String fileKey = null;

        try {
            // verify-server OCR 호출 (마스킹된 이미지도 함께 반환받음)
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            addApiKeyHeader(headers);

            ByteArrayResource fileResource = new ByteArrayResource(image.getBytes()) {
                @Override
                public String getFilename() {
                    return image.getOriginalFilename();
                }
            };

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("image", fileResource);

            HttpEntity<MultiValueMap<String, Object>> entity = new HttpEntity<>(body, headers);

            String url = verifyApiUrl + "/verify/ocr/extract/" + type.toLowerCase();
            log.debug("Calling OCR API: {}", url);

            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                    url,
                    HttpMethod.POST,
                    entity,
                    new ParameterizedTypeReference<>() {}
            );

            Map<String, Object> responseBody = response.getBody();
            if (responseBody == null) {
                responseBody = new HashMap<>();
            }

            // 마스킹된 이미지가 있으면 해당 이미지를 S3에 저장
            String maskedImageBase64 = (String) responseBody.remove("maskedImageBase64");
            if (maskedImageBase64 != null && !maskedImageBase64.isEmpty()) {
                log.info("Masked image received, storing to S3...");
                try {
                    byte[] maskedBytes = java.util.Base64.getDecoder().decode(maskedImageBase64);
                    fileKey = storageService.storeBytes(maskedBytes, "verifications/" + type.toLowerCase(),
                            image.getOriginalFilename(), "image/jpeg");
                    log.info("Masked image stored: fileKey={}", fileKey);
                } catch (Exception e) {
                    log.warn("Failed to store masked image, storing original: {}", e.getMessage());
                    fileKey = storageService.storeFile(image, "verifications/" + type.toLowerCase());
                }
            } else {
                // 마스킹된 이미지가 없으면 원본 저장
                try {
                    fileKey = storageService.storeFile(image, "verifications/" + type.toLowerCase());
                } catch (Exception e) {
                    log.warn("S3 storage failed: {}", e.getMessage());
                }
            }

            // 추출된 필드 (maskedImageBase64 제외)
            Map<String, String> extractedFields = new HashMap<>();
            for (Map.Entry<String, Object> entry : responseBody.entrySet()) {
                if (entry.getValue() != null) {
                    extractedFields.put(entry.getKey(), entry.getValue().toString());
                }
            }

            log.info("OCR extraction result: type={}, fields={}", type, extractedFields.keySet());

            return OcrExtractResponse.builder()
                    .type(type)
                    .fileKey(fileKey)
                    .extractedFields(extractedFields)
                    .message("OCR 추출 완료")
                    .build();

        } catch (IOException e) {
            log.error("OCR extraction failed - file read error: {}", e.getMessage());
            // 실패 시 원본 이미지라도 저장 시도
            try {
                fileKey = storageService.storeFile(image, "verifications/" + type.toLowerCase());
            } catch (Exception se) {
                log.warn("S3 storage also failed: {}", se.getMessage());
            }
            return OcrExtractResponse.builder()
                    .type(type)
                    .fileKey(fileKey)
                    .extractedFields(new HashMap<>())
                    .message("OCR 추출 실패 (파일 읽기 오류). 직접 입력해주세요.")
                    .build();

        } catch (RestClientException e) {
            log.error("OCR extraction failed - API error: {}", e.getMessage());
            // 실패 시 원본 이미지라도 저장 시도
            try {
                fileKey = storageService.storeFile(image, "verifications/" + type.toLowerCase());
            } catch (Exception se) {
                log.warn("S3 storage also failed: {}", se.getMessage());
            }
            return OcrExtractResponse.builder()
                    .type(type)
                    .fileKey(fileKey)
                    .extractedFields(new HashMap<>())
                    .message("OCR 서버 연결 실패. 직접 입력해주세요.")
                    .build();
        }
    }

    // ========== Step 2: 검증 요청 ==========

    @Transactional
    public DriverVerificationResponse verifyWithData(Long driverId, String type,
                                                      VerificationSubmitRequest request,
                                                      Long verifiedBy) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType = parseVerificationType(type);

        // verify-server 검증 API 호출
        VerifyResponse verifyResult = callVerifyApi(verificationType, request.getFields());

        // 이름 불일치 시 UNKNOWN 상태로 저장 (신원 도용 방지 - 관리자 확인 필요)
        if (Boolean.TRUE.equals(request.getNameMismatch())) {
            log.warn("Name mismatch detected for driver {}, type {}", driverId, type);
            verifyResult = VerifyResponse.builder()
                    .result(VerifyResponse.VerifyResult.UNKNOWN)
                    .reasonCode("NAME_MISMATCH")
                    .message("회원가입 이름과 서류 이름이 다릅니다. 관리자 확인이 필요합니다.")
                    .build();
        }

        // 검증 이력 저장
        DriverVerification verification = saveVerificationHistory(
                driver, verificationType, verifyResult, request.getFileKey(), verifiedBy);

        String fileUrl = storageService.getFileUrl(verification.getDocumentFilePath());
        return DriverVerificationResponse.from(verification, fileUrl);
    }

    // ========== 이력 조회 ==========

    @Transactional(readOnly = true)
    public List<DriverVerificationResponse> getVerificationHistory(Long driverId) {
        List<DriverVerification> verifications =
                verificationRepository.findByDriverIdOrderByCreatedAtDesc(driverId);

        return verifications.stream()
                .map(v -> {
                    String fileUrl = storageService.getFileUrl(v.getDocumentFilePath());
                    return DriverVerificationResponse.from(v, fileUrl);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public DriverVerificationSummary getVerificationSummary(Long driverId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        Map<DriverVerification.VerificationType, DriverVerificationSummary.TypeStatus> statusMap =
                new EnumMap<>(DriverVerification.VerificationType.class);

        for (DriverVerification.VerificationType vType : DriverVerification.VerificationType.values()) {
            verificationRepository
                    .findTopByDriverIdAndVerificationTypeOrderByCreatedAtDesc(driverId, vType)
                    .ifPresent(v -> {
                        String fileUrl = storageService.getFileUrl(v.getDocumentFilePath());
                        statusMap.put(vType, DriverVerificationSummary.TypeStatus.builder()
                                .result(v.getResult())
                                .message(v.getMessage())
                                .documentFileUrl(fileUrl)
                                .verifiedAt(v.getCreatedAt())
                                .build());
                    });
        }

        return DriverVerificationSummary.builder()
                .driverId(driverId)
                .driverName(driver.getUser().getName())
                .driverEmail(driver.getUser().getEmail())
                .verifications(statusMap)
                .build();
    }

    @Transactional(readOnly = true)
    public List<DriverVerificationSummary> getAllDriverVerificationSummaries() {
        List<Driver> drivers = driverRepository.findAll();
        return drivers.stream()
                .map(driver -> {
                    Map<DriverVerification.VerificationType, DriverVerificationSummary.TypeStatus> statusMap =
                            new EnumMap<>(DriverVerification.VerificationType.class);

                    for (DriverVerification.VerificationType vType : DriverVerification.VerificationType.values()) {
                        verificationRepository
                                .findTopByDriverIdAndVerificationTypeOrderByCreatedAtDesc(driver.getId(), vType)
                                .ifPresent(v -> {
                                    String fileUrl = storageService.getFileUrl(v.getDocumentFilePath());
                                    statusMap.put(vType, DriverVerificationSummary.TypeStatus.builder()
                                            .result(v.getResult())
                                            .message(v.getMessage())
                                            .documentFileUrl(fileUrl)
                                            .verifiedAt(v.getCreatedAt())
                                            .build());
                                });
                    }

                    return DriverVerificationSummary.builder()
                            .driverId(driver.getId())
                            .driverName(driver.getUser().getName())
                            .driverEmail(driver.getUser().getEmail())
                            .verifications(statusMap)
                            .build();
                })
                .toList();
    }

    // ========== 기존 검증 메서드 (하위 호환) ==========

    public VerifyResponse verifyCargo(CargoVerifyRequest request) {
        log.info("Verifying cargo license: name={}, lcnsNo={}", request.getName(), request.getLcnsNo());

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            addApiKeyHeader(headers);

            HttpEntity<CargoVerifyRequest> entity = new HttpEntity<>(request, headers);

            String url = verifyApiUrl + "/verify/cargo";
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

    public VerifyResponse verifyKosha(MultipartFile image) {
        log.info("Verifying KOSHA certificate: filename={}, size={}",
                image.getOriginalFilename(), image.getSize());

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            addApiKeyHeader(headers);

            ByteArrayResource fileResource = new ByteArrayResource(image.getBytes()) {
                @Override
                public String getFilename() {
                    return image.getOriginalFilename();
                }
            };

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("image", fileResource);

            HttpEntity<MultiValueMap<String, Object>> entity = new HttpEntity<>(body, headers);

            String url = verifyApiUrl + "/verify/kosha/upload";
            log.debug("Calling verify API: {}", url);

            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                    url, HttpMethod.POST, entity,
                    new ParameterizedTypeReference<>() {});

            Map<String, Object> respBody = response.getBody();
            log.info("KOSHA verification response: {}", respBody);

            if (respBody == null) {
                return VerifyResponse.error("KOSHA 응답이 비어있습니다");
            }

            String resultStr = respBody.getOrDefault("result", "UNKNOWN").toString();
            String reasonCode = respBody.getOrDefault("reasonCode", "").toString();
            String message = respBody.getOrDefault("message", "").toString();

            VerifyResponse.VerifyResult verifyResult;
            switch (resultStr) {
                case "VALID" -> verifyResult = VerifyResponse.VerifyResult.VALID;
                case "INVALID" -> verifyResult = VerifyResponse.VerifyResult.INVALID;
                default -> verifyResult = VerifyResponse.VerifyResult.UNKNOWN;
            }

            return VerifyResponse.builder()
                    .result(verifyResult)
                    .reasonCode(reasonCode)
                    .message(message.isEmpty() ? (verifyResult == VerifyResponse.VerifyResult.VALID ? "KOSHA 이수증 검증 완료" : "KOSHA 이수증 검증 실패") : message)
                    .provider("KOSHA")
                    .build();

        } catch (IOException e) {
            log.error("KOSHA verification failed - file read error: {}", e.getMessage());
            return VerifyResponse.error("파일 읽기 실패: " + e.getMessage());
        } catch (RestClientException e) {
            log.error("KOSHA verification failed: {}", e.getMessage());
            return VerifyResponse.error("검증 서버 연결 실패: " + e.getMessage());
        }
    }

    /**
     * 사업자등록번호만으로 검증 (체크섬만 확인, 실제 API 호출 불가)
     */
    public VerifyResponse verifyBusinessRegistration(String businessNumber) {
        return verifyBusinessRegistration(businessNumber, null, null);
    }

    /**
     * 사업자등록 검증 (국세청 API 호출)
     */
    public VerifyResponse verifyBusinessRegistration(String businessNumber, String startDate, String representativeName) {
        log.info("Verifying business registration: bizNo={}, startDate={}, rep={}",
                businessNumber, startDate, representativeName);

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

        // startDate, representativeName 없으면 UNKNOWN 반환
        if (startDate == null || startDate.isBlank() || representativeName == null || representativeName.isBlank()) {
            return VerifyResponse.builder()
                    .result(VerifyResponse.VerifyResult.UNKNOWN)
                    .reasonCode("MISSING_FIELDS")
                    .message("개업일자와 대표자명이 필요합니다")
                    .build();
        }

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            addApiKeyHeader(headers);

            // verify-server biz 검증 API 호출
            Map<String, String> bizBody = new HashMap<>();
            bizBody.put("bizNo", businessNumber);
            bizBody.put("startDate", startDate.replaceAll("-", ""));
            bizBody.put("ownerName", representativeName);

            HttpEntity<Map<String, String>> entity = new HttpEntity<>(bizBody, headers);

            String url = verifyApiUrl + "/verify/biz";
            log.debug("Calling BIZ verify API: {}", url);

            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                    url, HttpMethod.POST, entity,
                    new ParameterizedTypeReference<>() {}
            );

            Map<String, Object> body = response.getBody();
            log.info("BIZ verify response: {}", body);

            if (body == null) {
                return VerifyResponse.error("사업자등록 검증 응답이 비어있습니다");
            }

            String result = body.getOrDefault("result", "UNKNOWN").toString();
            String reasonCode = body.getOrDefault("reasonCode", "").toString();
            String message = body.getOrDefault("message", "").toString();

            VerifyResponse.VerifyResult verifyResult;
            switch (result) {
                case "VALID" -> { verifyResult = VerifyResponse.VerifyResult.VALID; }
                case "INVALID" -> { verifyResult = VerifyResponse.VerifyResult.INVALID; }
                default -> { verifyResult = VerifyResponse.VerifyResult.UNKNOWN; }
            }

            return VerifyResponse.builder()
                    .result(verifyResult)
                    .reasonCode(reasonCode)
                    .message(message.isEmpty() ? (verifyResult == VerifyResponse.VerifyResult.VALID ? "사업자등록 검증 완료" : "사업자등록 검증 실패") : message)
                    .provider("NTS")
                    .raw(body.get("raw"))
                    .build();

        } catch (RestClientException e) {
            log.error("BIZ verification failed: {}", e.getMessage());
            return VerifyResponse.error("사업자등록 검증 서버 연결 실패: " + e.getMessage());
        }
    }

    public VerifyResponse verifyDriverLicense(String licenseNumber, String name, String licenseTypeCode) {
        log.info("Verifying driver license: licenseNo={}, name={}, typeCode={}", licenseNumber, name, licenseTypeCode);

        if (licenseNumber == null || licenseNumber.isBlank() || name == null || name.isBlank()) {
            return VerifyResponse.builder()
                    .result(VerifyResponse.VerifyResult.INVALID)
                    .reasonCode("INVALID_INPUT")
                    .message("면허번호와 성명은 필수입니다")
                    .build();
        }

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            addApiKeyHeader(headers);

            // RIMS 요청 body 생성
            Map<String, String> rimsBody = new HashMap<>();
            rimsBody.put("f_license_no", licenseNumber.replace("-", ""));
            rimsBody.put("f_resident_name", name);
            rimsBody.put("f_licn_con_code", (licenseTypeCode != null && !licenseTypeCode.isBlank()) ? licenseTypeCode : "12");

            HttpEntity<Map<String, String>> entity = new HttpEntity<>(rimsBody, headers);

            String url = verifyApiUrl + "/verify/rims/license";
            log.debug("Calling RIMS API: {}", url);

            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                    url, HttpMethod.POST, entity,
                    new ParameterizedTypeReference<>() {}
            );

            Map<String, Object> body = response.getBody();
            log.info("RIMS response body: {}", body);
            if (body == null) {
                return VerifyResponse.error("RIMS 응답이 비어있습니다");
            }

            String result = body.getOrDefault("result", "UNKNOWN").toString();
            String reasonCode = body.getOrDefault("reasonCode", "").toString();
            log.info("RIMS parsed: result={}, reasonCode={}, raw={}", result, reasonCode, body.get("raw"));

            VerifyResponse.VerifyResult verifyResult;
            String message;
            switch (result) {
                case "VALID" -> { verifyResult = VerifyResponse.VerifyResult.VALID; message = "운전면허 검증 완료 (적합)"; }
                case "INVALID" -> { verifyResult = VerifyResponse.VerifyResult.INVALID; message = "운전면허 검증 실패 (부적합): " + reasonCode; }
                default -> { verifyResult = VerifyResponse.VerifyResult.UNKNOWN; message = "운전면허 검증 결과를 확인할 수 없습니다: " + reasonCode; }
            }

            return VerifyResponse.builder()
                    .result(verifyResult)
                    .reasonCode(reasonCode)
                    .provider("RIMS")
                    .message(message)
                    .raw(body.get("raw"))
                    .build();

        } catch (RestClientException e) {
            log.error("RIMS verification failed: {}", e.getMessage());
            return VerifyResponse.error("운전면허 검증 서버 연결 실패: " + e.getMessage());
        }
    }

    // ========== 기사 본인용 서류 제출 ==========

    @Transactional
    public DriverVerificationResponse submitByDriver(Long userId, String type,
                                                       VerificationSubmitRequest request) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType = parseVerificationType(type);

        // HEALTH_CHECK, EQUIPMENT_* 은 검증 없이 파일만 저장 (관리자 확인 대기)
        VerifyResponse verifyResult;
        if (isManualReviewType(verificationType)) {
            verifyResult = VerifyResponse.builder()
                    .result(VerifyResponse.VerifyResult.UNKNOWN)
                    .reasonCode("MANUAL_REVIEW")
                    .message("관리자 확인 대기 중")
                    .build();
        } else {
            // 기존 검증 API 호출
            verifyResult = callVerifyApi(verificationType, request.getFields());
        }

        // 검증 이력 저장
        DriverVerification verification = saveVerificationHistory(
                driver, verificationType, verifyResult, request.getFileKey(), null);

        String fileUrl = (verification.getDocumentFilePath() != null)
                ? storageService.getFileUrl(verification.getDocumentFilePath())
                : null;
        return DriverVerificationResponse.from(verification, fileUrl);
    }

    @Transactional(readOnly = true)
    public DriverVerificationSummary getMyVerificationSummary(Long userId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));
        return getVerificationSummary(driver.getId());
    }

    @Transactional(readOnly = true)
    public List<DriverVerificationResponse> getMyVerificationHistory(Long userId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));
        return getVerificationHistory(driver.getId());
    }

    // ========== VerifyController용 결과 저장 메서드 ==========

    /**
     * 기존 검증 API 호출 후 결과를 저장 (VerifyController에서 사용)
     */
    @Transactional
    public void saveVerificationResultForUser(Long userId, String type, VerifyResponse response) {
        saveVerificationResultForUser(userId, type, response, null);
    }

    /**
     * 기존 검증 API 호출 후 결과를 저장 (fileKey 포함)
     */
    @Transactional
    public void saveVerificationResultForUser(Long userId, String type, VerifyResponse response, String fileKey) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElse(null);

        if (driver == null) {
            log.warn("Driver not found for userId={}, skipping verification save", userId);
            return;
        }

        try {
            DriverVerification.VerificationType verificationType = parseVerificationType(type);
            saveVerificationHistory(driver, verificationType, response, fileKey, null);
            log.info("Saved verification result: userId={}, type={}, result={}, fileKey={}",
                    userId, type, response.getResult(), fileKey);
        } catch (Exception e) {
            log.error("Failed to save verification result: userId={}, type={}", userId, type, e);
        }
    }

    // ========== Private 메서드 ==========

    private VerifyResponse callVerifyApi(DriverVerification.VerificationType type,
                                          Map<String, String> fields) {
        if (fields == null) {
            fields = new HashMap<>();
        }

        try {
            switch (type) {
                case LICENSE -> {
                    return verifyDriverLicense(
                            fields.getOrDefault("licenseNumber", ""),
                            fields.getOrDefault("name", ""),
                            fields.getOrDefault("licenseTypeCode", "")
                    );
                }
                case BUSINESS -> {
                    String bizNum = fields.getOrDefault("businessNumber", "").replaceAll("-", "");
                    String startDate = fields.getOrDefault("startDate", "");
                    String representativeName = fields.getOrDefault("representativeName", "");
                    return verifyBusinessRegistration(bizNum, startDate, representativeName);
                }
                case CARGO -> {
                    CargoVerifyRequest req = CargoVerifyRequest.builder()
                            .name(fields.getOrDefault("name", ""))
                            .birth(fields.getOrDefault("birth", ""))
                            .lcnsNo(fields.getOrDefault("lcnsNo", ""))
                            .area(fields.getOrDefault("area", ""))
                            .build();
                    return verifyCargo(req);
                }
                case KOSHA -> {
                    // KOSHA는 이미지 기반이므로 Step 1에서 이미 처리됨
                    // 여기서는 필드 기반 검증 불가 → UNKNOWN 반환
                    return VerifyResponse.builder()
                            .result(VerifyResponse.VerifyResult.UNKNOWN)
                            .reasonCode("IMAGE_BASED")
                            .message("KOSHA 검증은 이미지 기반으로 처리됩니다")
                            .build();
                }
                case HEALTH_CHECK, EQUIPMENT_REGISTRATION, EQUIPMENT_INSURANCE, EQUIPMENT_NDT, EQUIPMENT_SAFETY -> {
                    return VerifyResponse.builder()
                            .result(VerifyResponse.VerifyResult.UNKNOWN)
                            .reasonCode("MANUAL_REVIEW")
                            .message("관리자 확인 대기 중")
                            .build();
                }
                default -> {
                    return VerifyResponse.error("지원하지 않는 검증 타입입니다: " + type);
                }
            }
        } catch (Exception e) {
            log.error("Verification API call failed: type={}", type, e);
            return VerifyResponse.error("검증 API 호출 실패: " + e.getMessage());
        }
    }

    private DriverVerification saveVerificationHistory(Driver driver,
                                                        DriverVerification.VerificationType type,
                                                        VerifyResponse verifyResult,
                                                        String fileKey,
                                                        Long verifiedBy) {
        DriverVerification.VerificationResult result;
        if (verifyResult.getResult() == VerifyResponse.VerifyResult.VALID) {
            result = DriverVerification.VerificationResult.VALID;
        } else if (verifyResult.getResult() == VerifyResponse.VerifyResult.INVALID) {
            result = DriverVerification.VerificationResult.INVALID;
        } else {
            result = DriverVerification.VerificationResult.UNKNOWN;
        }

        DriverVerification verification = DriverVerification.builder()
                .driver(driver)
                .verificationType(type)
                .result(result)
                .reasonCode(verifyResult.getReasonCode())
                .message(verifyResult.getMessage())
                .rawResponse(verifyResult.getRaw() != null ? verifyResult.getRaw().toString() : null)
                .documentFilePath(fileKey)
                .verifiedBy(verifiedBy)
                .build();

        return verificationRepository.save(verification);
    }

    private DriverVerification.VerificationType parseVerificationType(String type) {
        try {
            return DriverVerification.VerificationType.valueOf(type.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw CustomException.badRequest("지원하지 않는 검증 타입입니다: " + type
                    + " (가능한 값: LICENSE, BUSINESS, CARGO, KOSHA, HEALTH_CHECK, EQUIPMENT_REGISTRATION, EQUIPMENT_INSURANCE, EQUIPMENT_NDT, EQUIPMENT_SAFETY)");
        }
    }

    private boolean isManualReviewType(DriverVerification.VerificationType type) {
        return type == DriverVerification.VerificationType.HEALTH_CHECK
                || type == DriverVerification.VerificationType.EQUIPMENT_REGISTRATION
                || type == DriverVerification.VerificationType.EQUIPMENT_INSURANCE
                || type == DriverVerification.VerificationType.EQUIPMENT_NDT
                || type == DriverVerification.VerificationType.EQUIPMENT_SAFETY;
    }

    private void addApiKeyHeader(HttpHeaders headers) {
        if (verifyApiKey != null && !verifyApiKey.isEmpty()) {
            headers.set("X-API-KEY", verifyApiKey);
        }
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

    // ========== 관리자 수동 승인/거절 ==========

    @Transactional
    public void manualApprove(Long driverId, String type, String message) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType = parseVerificationType(type);

        VerifyResponse response = VerifyResponse.builder()
                .result(VerifyResponse.VerifyResult.VALID)
                .reasonCode("MANUAL_APPROVE")
                .message(message != null ? message : "관리자 수동 승인")
                .build();

        saveVerificationHistory(driver, verificationType, response, null, null);
        log.info("Manual approval: driverId={}, type={}", driverId, type);
    }

    @Transactional
    public void manualReject(Long driverId, String type, String message) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType = parseVerificationType(type);

        VerifyResponse response = VerifyResponse.builder()
                .result(VerifyResponse.VerifyResult.INVALID)
                .reasonCode("MANUAL_REJECT")
                .message(message != null ? message : "관리자 수동 거절")
                .build();

        saveVerificationHistory(driver, verificationType, response, null, null);
        log.info("Manual rejection: driverId={}, type={}", driverId, type);
    }
}
