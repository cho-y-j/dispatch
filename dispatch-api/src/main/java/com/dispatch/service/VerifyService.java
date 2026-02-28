package com.dispatch.service;

import com.dispatch.dto.verify.*;
import com.dispatch.entity.Driver;
import com.dispatch.entity.DriverVerification;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DriverRepository;
import com.dispatch.repository.DriverVerificationRepository;
import com.dispatch.repository.UserRepository;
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
    private final UserRepository userRepository;
    private final LocalStorageService localStorageService;
    private final com.dispatch.repository.EquipmentRepository equipmentRepository;

    @Value("${verify.api.url:http://localhost:8080}")
    private String verifyApiUrl;

    @Value("${verify.api.key:}")
    private String verifyApiKey;

    public VerifyService(DriverRepository driverRepository,
                         DriverVerificationRepository driverVerificationRepository,
                         UserRepository userRepository,
                         LocalStorageService localStorageService,
                         com.dispatch.repository.EquipmentRepository equipmentRepository) {
        this.restTemplate = new RestTemplate();
        this.driverRepository = driverRepository;
        this.driverVerificationRepository = driverVerificationRepository;
        this.userRepository = userRepository;
        this.localStorageService = localStorageService;
        this.equipmentRepository = equipmentRepository;
    }

    // ===== Methods used by VerificationController =====

    /**
     * OCR 추출 - 이미지에서 텍스트/필드 추출
     * verify-api는 flat map을 반환하므로 Map으로 받아서 OcrExtractResponse로 변환
     */
    @SuppressWarnings("unchecked")
    public OcrExtractResponse extractFromImage(String type, MultipartFile image) {
        log.info("OCR extraction requested: type={}, filename={}", type, image.getOriginalFilename());

        // 파일 저장
        String fileKey = null;
        try {
            String subDir = "verifications/" + type.toLowerCase();
            String relativePath = localStorageService.storeFile(image, subDir);
            fileKey = localStorageService.getFileUrl(relativePath);
            log.info("Verification file stored: type={}, fileKey={}", type, fileKey);
        } catch (Exception e) {
            log.warn("Failed to store verification file: {}", e.getMessage());
        }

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

            String url = verifyApiUrl + "/verify/ocr/extract/" + type;
            log.debug("Calling OCR API: {}", url);

            // verify-api returns flat map: { "businessNumber": "123", "maskedImageBase64": "..." }
            ResponseEntity<Map> response = restTemplate.exchange(
                    url, HttpMethod.POST, entity, Map.class);

            Map<String, Object> rawMap = response.getBody();
            if (rawMap == null) {
                return OcrExtractResponse.error("OCR 응답이 비어있습니다");
            }

            log.info("OCR extraction result: type={}, fields={}", type, rawMap.keySet());

            // flat map → OcrExtractResponse 변환
            Map<String, String> extractedFields = new HashMap<>();
            String maskedImageBase64 = null;
            for (Map.Entry<String, Object> entry : rawMap.entrySet()) {
                String key = entry.getKey();
                if ("maskedImageBase64".equals(key) && entry.getValue() != null) {
                    maskedImageBase64 = entry.getValue().toString();
                } else if (!"error".equals(key) && entry.getValue() != null) {
                    extractedFields.put(key, entry.getValue().toString());
                }
            }

            return OcrExtractResponse.builder()
                    .type(type)
                    .fileKey(fileKey)
                    .extractedFields(extractedFields)
                    .maskedImageBase64(maskedImageBase64)
                    .build();

        } catch (IOException e) {
            log.error("OCR extraction failed - file read error: {}", e.getMessage());
            // OCR 실패해도 파일이 저장되었으면 fileKey 반환
            if (fileKey != null) {
                return OcrExtractResponse.builder()
                        .type(type).fileKey(fileKey)
                        .message("OCR 실패, 파일은 저장됨").build();
            }
            return OcrExtractResponse.error("파일 읽기 실패: " + e.getMessage());
        } catch (RestClientException e) {
            log.error("OCR extraction failed: {}", e.getMessage());
            if (fileKey != null) {
                return OcrExtractResponse.builder()
                        .type(type).fileKey(fileKey)
                        .message("OCR 서버 연결 실패, 파일은 저장됨").build();
            }
            return OcrExtractResponse.error("OCR 서버 연결 실패: " + e.getMessage());
        }
    }

    /**
     * 수정된 데이터로 검증 수행 - 외부 API 호출 후 결과 저장
     */
    @Transactional
    public DriverVerificationResponse verifyWithData(Long driverId, String type,
                                                      VerificationSubmitRequest request,
                                                      Long verifiedByUserId) {
        log.info("Verification with data requested: driverId={}, type={}", driverId, type);

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType;
        try {
            verificationType = DriverVerification.VerificationType.valueOf(type.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw CustomException.badRequest("잘못된 검증 유형: " + type);
        }

        Map<String, String> data = request.getFields();
        DriverVerification.VerificationResult result = DriverVerification.VerificationResult.UNKNOWN;
        String message = "검증 처리 대기 중";
        String reasonCode = null;

        try {
            switch (verificationType) {
                case LICENSE: {
                    String licenseNumber = data.get("licenseNumber");
                    String name = data.get("name");
                    String licenseTypeCode = data.getOrDefault("licenseTypeCode", "12");
                    VerifyResponse resp = verifyDriverLicense(licenseNumber, name, licenseTypeCode);
                    if (resp != null) {
                        result = mapVerifyResult(resp.getResult());
                        message = resp.getMessage();
                        reasonCode = resp.getReasonCode();
                    }
                    break;
                }
                case BUSINESS: {
                    String businessNumber = data.get("businessNumber");
                    VerifyResponse resp = verifyBusinessRegistration(businessNumber);
                    if (resp != null) {
                        result = mapVerifyResult(resp.getResult());
                        message = resp.getMessage();
                        reasonCode = resp.getReasonCode();
                    }
                    break;
                }
                case CARGO: {
                    CargoVerifyRequest cargoReq = new CargoVerifyRequest();
                    cargoReq.setName(data.get("name"));
                    cargoReq.setBirth(data.getOrDefault("birth", "1900-01-01"));
                    cargoReq.setLcnsNo(data.get("lcnsNo"));
                    cargoReq.setArea(data.get("area"));
                    VerifyResponse resp = verifyCargo(cargoReq);
                    if (resp != null) {
                        result = mapVerifyResult(resp.getResult());
                        message = resp.getMessage();
                        reasonCode = resp.getReasonCode();
                    }
                    break;
                }
                case KOSHA: {
                    String ocrName = data.get("name");
                    User user = userRepository.findById(verifiedByUserId).orElse(null);
                    String registeredName = (user != null) ? user.getName() : null;

                    if (ocrName != null && registeredName != null
                            && ocrName.trim().equals(registeredName.trim())) {
                        result = DriverVerification.VerificationResult.VALID;
                        message = "교육이수증 확인 완료 (이름 일치)";
                        reasonCode = "NAME_MATCH";
                    } else if (ocrName != null) {
                        result = DriverVerification.VerificationResult.VALID;
                        message = "교육이수증 확인 완료";
                        reasonCode = "OCR_VERIFIED";
                    } else {
                        message = "교육이수증 OCR 데이터가 없습니다";
                    }
                    break;
                }
                case HEALTH_CHECK:
                case EQUIPMENT_REGISTRATION:
                case EQUIPMENT_INSURANCE:
                case EQUIPMENT_NDT:
                case EQUIPMENT_SAFETY: {
                    result = DriverVerification.VerificationResult.PENDING;
                    message = "서류 제출 완료 (관리자 검토 대기)";
                    reasonCode = "FILE_SUBMITTED";
                    break;
                }
                default:
                    message = "지원하지 않는 검증 유형입니다";
                    break;
            }
        } catch (Exception e) {
            log.error("Verification API call failed: type={}, error={}", type, e.getMessage());
            message = "검증 API 호출 실패: " + e.getMessage();
        }

        // fileKey를 documentFilePath로 저장
        String documentFilePath = request.getFileKey();

        DriverVerification verification = DriverVerification.builder()
                .driver(driver)
                .verificationType(verificationType)
                .result(result)
                .reasonCode(reasonCode)
                .message(message)
                .documentFilePath(documentFilePath)
                .verifiedBy(verifiedByUserId)
                .build();

        DriverVerification saved = driverVerificationRepository.save(verification);
        log.info("Verification record created: id={}, driverId={}, type={}, result={}",
                saved.getId(), driverId, type, result);

        return DriverVerificationResponse.from(saved, saved.getDocumentFilePath());
    }

    private DriverVerification.VerificationResult mapVerifyResult(VerifyResponse.VerifyResult verifyResult) {
        if (verifyResult == null) return DriverVerification.VerificationResult.UNKNOWN;
        switch (verifyResult) {
            case VALID: return DriverVerification.VerificationResult.VALID;
            case INVALID: return DriverVerification.VerificationResult.INVALID;
            default: return DriverVerification.VerificationResult.UNKNOWN;
        }
    }

    /**
     * 전체 장비 공급사 검증 요약 목록 조회
     */
    @Transactional(readOnly = true)
    public List<DriverVerificationSummary> getAllDriverVerificationSummaries() {
        List<Driver> drivers = driverRepository.findAll();

        return drivers.stream()
                .map(driver -> buildVerificationSummary(driver))
                .collect(Collectors.toList());
    }

    /**
     * 특정 장비 공급사 검증 요약 조회
     */
    @Transactional(readOnly = true)
    public DriverVerificationSummary getVerificationSummary(Long driverId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        return buildVerificationSummary(driver);
    }

    /**
     * 특정 장비 공급사 검증 이력 조회
     */
    @Transactional(readOnly = true)
    public List<DriverVerificationResponse> getVerificationHistory(Long driverId) {
        driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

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
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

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
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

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

    // ===== 서류 대리 업로드 =====

    /**
     * 기사 서류 업로드 (MASTER 대리 또는 본인)
     * 파일 저장 → PENDING 상태로 DriverVerification 생성
     */
    @Transactional
    public DriverVerificationResponse uploadDocumentForDriver(Long driverId, String type,
                                                               MultipartFile file, Long uploadedByUserId) {
        log.info("Document upload for driver: driverId={}, type={}, uploadedBy={}", driverId, type, uploadedByUserId);

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType = parseVerificationType(type);

        // 파일 저장
        String subDir = "verifications/" + type.toLowerCase();
        String relativePath = localStorageService.storeFile(file, subDir);
        String fileUrl = localStorageService.getFileUrl(relativePath);

        DriverVerification verification = DriverVerification.builder()
                .driver(driver)
                .verificationType(verificationType)
                .result(DriverVerification.VerificationResult.PENDING)
                .reasonCode("FILE_SUBMITTED")
                .message("서류 제출 완료 (관리자 검토 대기)")
                .documentFilePath(fileUrl)
                .verifiedBy(uploadedByUserId)
                .build();

        DriverVerification saved = driverVerificationRepository.save(verification);
        log.info("Document uploaded: id={}, driverId={}, type={}", saved.getId(), driverId, type);

        return DriverVerificationResponse.from(saved, saved.getDocumentFilePath());
    }

    /**
     * 장비 서류 업로드 (MASTER 대리)
     * 파일 저장 → PENDING 상태로 DriverVerification 생성 (equipment_id 포함)
     */
    @Transactional
    public DriverVerificationResponse uploadDocumentForEquipment(Long driverId, Long equipmentId, String type,
                                                                  MultipartFile file, Long uploadedByUserId) {
        log.info("Equipment document upload: driverId={}, equipmentId={}, type={}, uploadedBy={}",
                driverId, equipmentId, type, uploadedByUserId);

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        com.dispatch.entity.Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType = parseVerificationType(type);

        // 파일 저장
        String subDir = "verifications/equipment/" + type.toLowerCase();
        String relativePath = localStorageService.storeFile(file, subDir);
        String fileUrl = localStorageService.getFileUrl(relativePath);

        DriverVerification verification = DriverVerification.builder()
                .driver(driver)
                .equipment(equipment)
                .verificationType(verificationType)
                .result(DriverVerification.VerificationResult.PENDING)
                .reasonCode("FILE_SUBMITTED")
                .message("장비 서류 제출 완료 (관리자 검토 대기)")
                .documentFilePath(fileUrl)
                .verifiedBy(uploadedByUserId)
                .build();

        DriverVerification saved = driverVerificationRepository.save(verification);
        log.info("Equipment document uploaded: id={}, driverId={}, equipmentId={}, type={}",
                saved.getId(), driverId, equipmentId, type);

        return DriverVerificationResponse.from(saved, saved.getDocumentFilePath());
    }

    /**
     * Admin 기사 서류 직접 업로드 (바로 VALID 처리)
     */
    @Transactional
    public DriverVerificationResponse adminUploadDocument(Long driverId, String type,
                                                           MultipartFile file, Long adminId) {
        log.info("Admin document upload: driverId={}, type={}, adminId={}", driverId, type, adminId);

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType = parseVerificationType(type);

        // 파일 저장
        String subDir = "verifications/" + type.toLowerCase();
        String relativePath = localStorageService.storeFile(file, subDir);
        String fileUrl = localStorageService.getFileUrl(relativePath);

        DriverVerification verification = DriverVerification.builder()
                .driver(driver)
                .verificationType(verificationType)
                .result(DriverVerification.VerificationResult.VALID)
                .reasonCode("ADMIN_UPLOAD")
                .message("관리자 직접 등록 승인")
                .documentFilePath(fileUrl)
                .verifiedBy(adminId)
                .build();

        DriverVerification saved = driverVerificationRepository.save(verification);
        log.info("Admin document uploaded (VALID): id={}, driverId={}, type={}", saved.getId(), driverId, type);

        return DriverVerificationResponse.from(saved, saved.getDocumentFilePath());
    }

    /**
     * Admin 장비 서류 직접 업로드 (바로 VALID 처리)
     */
    @Transactional
    public DriverVerificationResponse adminUploadEquipmentDocument(Long driverId, Long equipmentId, String type,
                                                                     MultipartFile file, Long adminId) {
        log.info("Admin equipment document upload: driverId={}, equipmentId={}, type={}, adminId={}",
                driverId, equipmentId, type, adminId);

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        com.dispatch.entity.Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        DriverVerification.VerificationType verificationType = parseVerificationType(type);

        // 파일 저장
        String subDir = "verifications/equipment/" + type.toLowerCase();
        String relativePath = localStorageService.storeFile(file, subDir);
        String fileUrl = localStorageService.getFileUrl(relativePath);

        DriverVerification verification = DriverVerification.builder()
                .driver(driver)
                .equipment(equipment)
                .verificationType(verificationType)
                .result(DriverVerification.VerificationResult.VALID)
                .reasonCode("ADMIN_UPLOAD")
                .message("관리자 직접 등록 승인")
                .documentFilePath(fileUrl)
                .verifiedBy(adminId)
                .build();

        DriverVerification saved = driverVerificationRepository.save(verification);
        log.info("Admin equipment document uploaded (VALID): id={}, driverId={}, equipmentId={}, type={}",
                saved.getId(), driverId, equipmentId, type);

        return DriverVerificationResponse.from(saved, saved.getDocumentFilePath());
    }

    private DriverVerification.VerificationType parseVerificationType(String type) {
        try {
            return DriverVerification.VerificationType.valueOf(type.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw CustomException.badRequest("잘못된 검증 유형: " + type);
        }
    }

    // ===== Helper methods =====

    private static final Set<DriverVerification.VerificationType> EQUIPMENT_DOC_TYPES = EnumSet.of(
            DriverVerification.VerificationType.EQUIPMENT_REGISTRATION,
            DriverVerification.VerificationType.EQUIPMENT_INSURANCE,
            DriverVerification.VerificationType.EQUIPMENT_NDT,
            DriverVerification.VerificationType.EQUIPMENT_SAFETY
    );

    private DriverVerificationSummary buildVerificationSummary(Driver driver) {
        List<DriverVerification> verifications = driverVerificationRepository
                .findByDriverIdOrderByCreatedAtDesc(driver.getId());

        // 기사 서류 (equipment_id가 null인 것들)
        Map<DriverVerification.VerificationType, DriverVerificationSummary.TypeStatus> driverStatusMap = new EnumMap<>(DriverVerification.VerificationType.class);

        // 장비별 서류 그룹핑 (equipmentId → (type → status))
        Map<Long, Map<DriverVerification.VerificationType, DriverVerificationSummary.TypeStatus>> equipmentStatusMap = new LinkedHashMap<>();

        for (DriverVerification v : verifications) {
            DriverVerificationSummary.TypeStatus status = DriverVerificationSummary.TypeStatus.builder()
                    .result(v.getResult())
                    .message(v.getMessage())
                    .documentFileUrl(v.getDocumentFilePath())
                    .verifiedAt(v.getCreatedAt())
                    .build();

            if (v.getEquipment() != null) {
                // 장비 서류
                Long eqId = v.getEquipment().getId();
                equipmentStatusMap.computeIfAbsent(eqId, k -> new EnumMap<>(DriverVerification.VerificationType.class));
                equipmentStatusMap.get(eqId).putIfAbsent(v.getVerificationType(), status);
            } else if (!EQUIPMENT_DOC_TYPES.contains(v.getVerificationType())) {
                // 기사 서류 (장비 타입이 아닌 것만)
                driverStatusMap.putIfAbsent(v.getVerificationType(), status);
            } else {
                // 이전 데이터: 장비 타입인데 equipment 연결이 없는 경우 → 기사 서류에 포함
                driverStatusMap.putIfAbsent(v.getVerificationType(), status);
            }
        }

        // 장비별 서류 그룹 리스트 생성
        List<DriverVerificationSummary.EquipmentVerificationGroup> equipmentGroups = new ArrayList<>();
        for (Map.Entry<Long, Map<DriverVerification.VerificationType, DriverVerificationSummary.TypeStatus>> entry : equipmentStatusMap.entrySet()) {
            com.dispatch.entity.Equipment eq = equipmentRepository.findById(entry.getKey()).orElse(null);
            if (eq != null) {
                equipmentGroups.add(DriverVerificationSummary.EquipmentVerificationGroup.builder()
                        .equipmentId(eq.getId())
                        .vehicleNumber(eq.getVehicleNumber())
                        .equipmentType(eq.getType().name())
                        .equipmentDisplayName(eq.getType().getDisplayName()
                                + (eq.getTonnage() != null ? " " + eq.getTonnage() : "")
                                + (eq.getMaxHeight() != null ? " " + eq.getMaxHeight() + "m" : ""))
                        .verifications(entry.getValue())
                        .build());
            }
        }

        // MASTER의 DriverGroup에 속한 장비 중 서류가 아직 없는 장비도 포함
        if (driver.getUser() != null && driver.getUser().getDriverGroup() != null) {
            List<com.dispatch.entity.Equipment> groupEquipments = equipmentRepository
                    .findByDriverGroupId(driver.getUser().getDriverGroup().getId());
            for (com.dispatch.entity.Equipment eq : groupEquipments) {
                if (!equipmentStatusMap.containsKey(eq.getId())) {
                    equipmentGroups.add(DriverVerificationSummary.EquipmentVerificationGroup.builder()
                            .equipmentId(eq.getId())
                            .vehicleNumber(eq.getVehicleNumber())
                            .equipmentType(eq.getType().name())
                            .equipmentDisplayName(eq.getType().getDisplayName()
                                    + (eq.getTonnage() != null ? " " + eq.getTonnage() : "")
                                    + (eq.getMaxHeight() != null ? " " + eq.getMaxHeight() + "m" : ""))
                            .verifications(new EnumMap<>(DriverVerification.VerificationType.class))
                            .build());
                }
            }
        }

        String accountType = null;
        if (driver.getUser() != null && driver.getUser().getDriverGroup() != null
                && driver.getUser().getDriverGroup().getAccountType() != null) {
            accountType = driver.getUser().getDriverGroup().getAccountType().name();
        }

        return DriverVerificationSummary.builder()
                .driverId(driver.getId())
                .driverName(driver.getUser() != null ? driver.getUser().getName() : null)
                .driverEmail(driver.getUser() != null ? driver.getUser().getEmail() : null)
                .accountType(accountType)
                .verifications(driverStatusMap)
                .equipmentVerifications(equipmentGroups.isEmpty() ? null : equipmentGroups)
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

            String url = verifyApiUrl + "/verify/kosha/upload";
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
     * 사업자등록번호 검증 (verify-api의 NTS API 연동)
     */
    public VerifyResponse verifyBusinessRegistration(String businessNumber) {
        log.info("Verifying business registration: {}", businessNumber);

        // 하이픈 제거
        String cleaned = businessNumber != null ? businessNumber.replaceAll("-", "") : "";

        if (!cleaned.matches("\\d{10}")) {
            return VerifyResponse.builder()
                    .result(VerifyResponse.VerifyResult.INVALID)
                    .reasonCode("INVALID_FORMAT")
                    .message("사업자등록번호 형식이 올바르지 않습니다 (10자리 숫자)")
                    .build();
        }

        if (!validateBusinessNumberChecksum(cleaned)) {
            return VerifyResponse.builder()
                    .result(VerifyResponse.VerifyResult.INVALID)
                    .reasonCode("INVALID_CHECKSUM")
                    .message("사업자등록번호 체크섬이 올바르지 않습니다")
                    .build();
        }

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            if (verifyApiKey != null && !verifyApiKey.isEmpty()) {
                headers.set("X-API-KEY", verifyApiKey);
            }

            Map<String, String> body = new HashMap<>();
            body.put("bizNo", cleaned);

            HttpEntity<Map<String, String>> entity = new HttpEntity<>(body, headers);

            String url = verifyApiUrl + "/verify/biz";
            log.debug("Calling biz verify API: {}", url);

            ResponseEntity<VerifyResponse> response = restTemplate.postForEntity(
                    url, entity, VerifyResponse.class);

            VerifyResponse result = response.getBody();
            log.info("Business verification result: {}", result != null ? result.getResult() : "null");
            return result;

        } catch (RestClientException e) {
            log.error("Business verification failed: {}", e.getMessage());
            return VerifyResponse.error("사업자 검증 서버 연결 실패: " + e.getMessage());
        }
    }

    /**
     * 운전면허 검증 (verify-api의 RIMS API 연동)
     */
    public VerifyResponse verifyDriverLicense(String licenseNumber, String name, String licenseTypeCode) {
        log.info("Verifying driver license: licenseNumber={}, name={}", licenseNumber, name);

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            if (verifyApiKey != null && !verifyApiKey.isEmpty()) {
                headers.set("X-API-KEY", verifyApiKey);
            }

            Map<String, String> body = new HashMap<>();
            body.put("f_license_no", licenseNumber);
            body.put("f_resident_name", name);
            body.put("f_licn_con_code", licenseTypeCode != null ? licenseTypeCode : "12");

            HttpEntity<Map<String, String>> entity = new HttpEntity<>(body, headers);

            String url = verifyApiUrl + "/verify/rims/license";
            log.debug("Calling RIMS verify API: {}", url);

            ResponseEntity<VerifyResponse> response = restTemplate.postForEntity(
                    url, entity, VerifyResponse.class);

            VerifyResponse result = response.getBody();
            log.info("Driver license verification result: {}", result != null ? result.getResult() : "null");
            return result;

        } catch (RestClientException e) {
            log.error("Driver license verification failed: {}", e.getMessage());
            return VerifyResponse.error("운전면허 검증 서버 연결 실패: " + e.getMessage());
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
}
