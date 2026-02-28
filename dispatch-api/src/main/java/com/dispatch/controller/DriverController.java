package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.driver.CreateTeamMemberRequest;
import com.dispatch.dto.driver.DriverRegisterRequest;
import com.dispatch.dto.driver.DriverResponse;
import com.dispatch.dto.driver.LocationUpdateRequest;
import com.dispatch.dto.statistics.DriverStatistics;
import com.dispatch.dto.verify.DriverVerificationResponse;
import com.dispatch.dto.verify.DriverVerificationSummary;
import com.dispatch.dto.verify.OcrExtractResponse;
import com.dispatch.dto.verify.VerificationSubmitRequest;
import com.dispatch.entity.Driver;
import com.dispatch.entity.Equipment;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DriverRepository;
import com.dispatch.repository.EquipmentRepository;
import com.dispatch.repository.UserRepository;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.dto.rating.RatingResponse;
import com.dispatch.dto.driver.DriverPreferenceRequest;
import com.dispatch.dto.driver.DriverPreferenceResponse;
import com.dispatch.service.DriverPreferenceService;
import com.dispatch.service.DriverService;
import com.dispatch.service.RatingService;
import com.dispatch.service.StatisticsService;
import com.dispatch.service.VerifyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/drivers")
@RequiredArgsConstructor
@Tag(name = "장비 공급사", description = "장비 공급사 등록 및 관리 API")
public class DriverController {

    private final DriverService driverService;
    private final DriverPreferenceService preferenceService;
    private final RatingService ratingService;
    private final StatisticsService statisticsService;
    private final VerifyService verifyService;
    private final DriverRepository driverRepository;
    private final UserRepository userRepository;
    private final EquipmentRepository equipmentRepository;

    @PostMapping("/register")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 공급사 등록", description = "장비 공급사 정보와 장비를 등록합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> register(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody DriverRegisterRequest request) {

        DriverResponse response = driverService.register(userDetails.getUserId(), request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("장비 공급사 등록이 완료되었습니다", response));
    }

    @PostMapping(value = "/documents/business-registration", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "사업자등록증 업로드", description = "사업자등록증 이미지를 업로드합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> uploadBusinessRegistration(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam("file") MultipartFile file) {

        DriverResponse response = driverService.uploadBusinessRegistration(userDetails.getUserId(), file);
        return ResponseEntity.ok(ApiResponse.success("사업자등록증이 업로드되었습니다", response));
    }

    @PostMapping(value = "/documents/driver-license", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "운전면허증 업로드", description = "운전면허증 이미지를 업로드합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> uploadDriverLicense(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam("file") MultipartFile file) {

        DriverResponse response = driverService.uploadDriverLicense(userDetails.getUserId(), file);
        return ResponseEntity.ok(ApiResponse.success("운전면허증이 업로드되었습니다", response));
    }

    @GetMapping("/profile")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 프로필 조회", description = "장비 공급사 본인의 프로필을 조회합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> getProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        DriverResponse response = driverService.getProfile(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PutMapping("/profile")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 프로필 수정", description = "장비 공급사 본인의 프로필 정보를 수정합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> updateProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody java.util.Map<String, String> request) {

        DriverResponse response = driverService.updateProfile(
                userDetails.getUserId(),
                request.get("businessRegistrationNumber"),
                request.get("businessName"),
                request.get("driverLicenseNumber"));
        return ResponseEntity.ok(ApiResponse.success("프로필이 수정되었습니다", response));
    }

    @PutMapping("/location")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "위치 업데이트", description = "장비 공급사의 현재 위치를 업데이트합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> updateLocation(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody LocationUpdateRequest request) {

        DriverResponse response = driverService.updateLocation(userDetails.getUserId(), request);
        return ResponseEntity.ok(ApiResponse.success("위치가 업데이트되었습니다", response));
    }

    @PutMapping("/active")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "활동 상태 변경", description = "장비 공급사의 활동 상태를 변경합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> setActive(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam boolean active) {

        DriverResponse response = driverService.setActive(userDetails.getUserId(), active);
        String message = active ? "활동 상태로 변경되었습니다" : "비활동 상태로 변경되었습니다";
        return ResponseEntity.ok(ApiResponse.success(message, response));
    }

    @GetMapping("/statistics")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 통계", description = "장비 공급사 본인의 통계를 조회합니다")
    public ResponseEntity<ApiResponse<DriverStatistics>> getMyStatistics(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        DriverStatistics statistics = statisticsService.getMyDriverStatistics(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(statistics));
    }

    // ===== 배차 선호 설정 =====

    @GetMapping("/preferences")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "배차 선호 설정 조회", description = "장비 공급사 본인의 배차 선호 설정을 조회합니다")
    public ResponseEntity<ApiResponse<DriverPreferenceResponse>> getPreferences(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        DriverPreferenceResponse response = preferenceService.getPreference(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PutMapping("/preferences")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "배차 선호 설정 수정", description = "장비 공급사 본인의 배차 선호 설정을 수정합니다")
    public ResponseEntity<ApiResponse<DriverPreferenceResponse>> updatePreferences(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody DriverPreferenceRequest request) {

        DriverPreferenceResponse response = preferenceService.updatePreference(userDetails.getUserId(), request);
        return ResponseEntity.ok(ApiResponse.success("설정이 저장되었습니다", response));
    }

    // ===== 장비 공급사 서류 검증 (본인용) =====

    @PostMapping(value = "/verifications/extract/{type}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "서류 OCR 추출", description = "장비 공급사 본인 서류 이미지를 업로드하여 OCR 추출합니다")
    public ResponseEntity<ApiResponse<OcrExtractResponse>> extractMyDocument(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String type,
            @RequestParam("image") MultipartFile image) {

        OcrExtractResponse response = verifyService.extractFromImage(type, image);
        return ResponseEntity.ok(ApiResponse.success("OCR 추출 완료", response));
    }

    @PostMapping("/verifications/verify/{type}")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "서류 검증 제출", description = "추출된 데이터로 검증을 요청합니다")
    public ResponseEntity<ApiResponse<DriverVerificationResponse>> verifyMyDocument(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String type,
            @Valid @RequestBody VerificationSubmitRequest request) {

        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        DriverVerificationResponse response = verifyService.verifyWithData(
                driver.getId(), type, request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("검증이 완료되었습니다", response));
    }

    @PostMapping(value = "/verifications/upload/{type}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "서류 직접 업로드", description = "OCR 없이 서류를 직접 업로드합니다 (관리자 검토 대기)")
    public ResponseEntity<ApiResponse<DriverVerificationResponse>> uploadMyDocument(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String type,
            @RequestParam("file") MultipartFile file) {

        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        DriverVerificationResponse response = verifyService.uploadDocumentForDriver(
                driver.getId(), type, file, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("서류가 업로드되었습니다", response));
    }

    @PostMapping(value = "/verifications/equipment/{equipmentId}/{type}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 서류 업로드 (본인)", description = "소속 장비의 서류를 업로드합니다")
    public ResponseEntity<ApiResponse<DriverVerificationResponse>> uploadMyEquipmentDocument(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long equipmentId,
            @PathVariable String type,
            @RequestParam("file") MultipartFile file) {

        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        com.dispatch.entity.DriverGroup group = user.getDriverGroup();
        if (group == null) {
            throw CustomException.badRequest("소속 운송사/팀이 없습니다");
        }

        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));
        if (!equipment.getDriverGroup().getId().equals(group.getId())) {
            throw CustomException.forbidden("같은 조직의 장비만 서류를 업로드할 수 있습니다");
        }

        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        DriverVerificationResponse response = verifyService.uploadDocumentForEquipment(
                driver.getId(), equipmentId, type, file, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("장비 서류가 업로드되었습니다", response));
    }

    @GetMapping("/verifications/summary")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 검증 요약", description = "장비 공급사 본인의 검증 상태 요약을 조회합니다")
    public ResponseEntity<ApiResponse<DriverVerificationSummary>> getMyVerificationSummary(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        DriverVerificationSummary response = verifyService.getVerificationSummary(driver.getId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/verifications")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 검증 이력", description = "장비 공급사 본인의 검증 이력을 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverVerificationResponse>>> getMyVerificationHistory(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        List<DriverVerificationResponse> response = verifyService.getVerificationHistory(driver.getId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    // ===== 내 평가 (장비 공급사 본인) =====

    @GetMapping("/me/ratings")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 평가 목록", description = "장비 공급사 본인이 받은 평가 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<RatingResponse>>> getMyRatings(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        List<RatingResponse> ratings = ratingService.getRatingsByDriver(driver.getId());
        return ResponseEntity.ok(ApiResponse.success(ratings));
    }

    @GetMapping("/me/rating-summary")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 평가 요약", description = "장비 공급사 본인의 평균 평점과 총 평가 수를 조회합니다")
    public ResponseEntity<ApiResponse<?>> getMyRatingSummary(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        return ResponseEntity.ok(ApiResponse.success(java.util.Map.of(
                "overallAverageRating", driver.getAverageRating() != null ? driver.getAverageRating() : 0.0,
                "totalRatingCount", driver.getTotalRatings() != null ? driver.getTotalRatings() : 0
        )));
    }

    @GetMapping("/my-team")
    @PreAuthorize("hasRole('DRIVER')")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    @Operation(summary = "내 팀원 목록", description = "장비 공급사 본인이 소속된 운송사/팀의 멤버 목록을 조회합니다")
    public ResponseEntity<ApiResponse<?>> getMyTeamMembers(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        com.dispatch.entity.DriverGroup group = user.getDriverGroup();

        if (group == null) {
            return ResponseEntity.ok(ApiResponse.success(java.util.Map.of(
                    "groupName", "미소속",
                    "members", java.util.List.of()
            )));
        }

        List<java.util.Map<String, Object>> members = group.getMembers().stream()
                .filter(m -> m.getRole() == User.UserRole.DRIVER)
                .map(m -> {
                    java.util.Map<String, Object> map = new java.util.LinkedHashMap<>();
                    map.put("id", m.getId());
                    map.put("name", m.getName());
                    map.put("phone", m.getPhone());
                    map.put("orgRole", m.getOrgRole() != null ? m.getOrgRole().name() : null);
                    return map;
                })
                .toList();

        return ResponseEntity.ok(ApiResponse.success(java.util.Map.of(
                "groupId", group.getId(),
                "groupName", group.getName(),
                "members", members
        )));
    }

    @PostMapping("/my-team/create")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "팀원 계정 생성", description = "MASTER가 새 장비 공급사 계정을 생성하여 그룹에 추가합니다")
    public ResponseEntity<ApiResponse<?>> createTeamMember(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody CreateTeamMemberRequest request) {

        var response = driverService.createTeamMember(userDetails.getUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("팀원 계정이 생성되었습니다", response));
    }

    @PostMapping("/my-team/add")
    @PreAuthorize("hasRole('DRIVER')")
    @org.springframework.transaction.annotation.Transactional
    @Operation(summary = "팀원 추가", description = "MASTER가 전화번호로 장비 공급사를 그룹에 추가합니다")
    public ResponseEntity<ApiResponse<?>> addTeamMember(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody java.util.Map<String, String> request) {

        User master = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        if (master.getOrgRole() != User.OrgRole.MASTER) {
            throw CustomException.forbidden("조직 관리자(MASTER)만 팀원을 추가할 수 있습니다");
        }

        com.dispatch.entity.DriverGroup group = master.getDriverGroup();
        if (group == null) {
            throw CustomException.badRequest("소속 운송사/팀이 없습니다");
        }

        String phone = request.get("phone");
        if (phone == null || phone.isBlank()) {
            throw CustomException.badRequest("전화번호를 입력해주세요");
        }
        phone = phone.replaceAll("[^0-9]", "");

        User target = userRepository.findByPhone(phone)
                .orElseThrow(() -> CustomException.notFound("해당 전화번호의 장비 공급사를 찾을 수 없습니다"));

        if (target.getRole() != User.UserRole.DRIVER) {
            throw CustomException.badRequest("장비 공급사 계정만 추가할 수 있습니다");
        }

        if (target.getDriverGroup() != null) {
            if (target.getDriverGroup().getId().equals(group.getId())) {
                throw CustomException.conflict("이미 소속된 장비 공급사입니다");
            }
            throw CustomException.conflict("다른 운송사/팀에 소속된 장비 공급사입니다");
        }

        target.setDriverGroup(group);
        target.setOrgRole(User.OrgRole.SUB);
        userRepository.save(target);

        return ResponseEntity.ok(ApiResponse.success("팀원이 추가되었습니다", java.util.Map.of(
                "id", target.getId(),
                "name", target.getName(),
                "phone", target.getPhone(),
                "orgRole", "SUB"
        )));
    }

    // ===== MASTER 서류 대리 업로드 =====

    @PostMapping(value = "/my-team/{userId}/documents/{type}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "팀원 서류 대리 업로드", description = "MASTER가 소속 팀원의 기사 서류를 대리 업로드합니다")
    public ResponseEntity<ApiResponse<DriverVerificationResponse>> uploadTeamMemberDocument(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long userId,
            @PathVariable String type,
            @RequestParam("file") MultipartFile file) {

        User master = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        if (master.getOrgRole() != User.OrgRole.MASTER) {
            throw CustomException.forbidden("조직 관리자(MASTER)만 서류를 대리 업로드할 수 있습니다");
        }

        com.dispatch.entity.DriverGroup group = master.getDriverGroup();
        if (group == null) {
            throw CustomException.badRequest("소속 운송사/팀이 없습니다");
        }

        // 대상 사용자가 같은 그룹인지 확인
        User target = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("대상 사용자를 찾을 수 없습니다"));
        if (target.getDriverGroup() == null || !target.getDriverGroup().getId().equals(group.getId())) {
            throw CustomException.forbidden("같은 조직의 팀원만 서류를 대리 업로드할 수 있습니다");
        }

        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        DriverVerificationResponse response = verifyService.uploadDocumentForDriver(
                driver.getId(), type, file, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("서류가 업로드되었습니다", response));
    }

    @PostMapping(value = "/equipment/{equipmentId}/documents/{type}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 서류 업로드", description = "MASTER가 소속 장비의 서류를 업로드합니다")
    public ResponseEntity<ApiResponse<DriverVerificationResponse>> uploadEquipmentDocument(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long equipmentId,
            @PathVariable String type,
            @RequestParam("file") MultipartFile file) {

        User master = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        if (master.getOrgRole() != User.OrgRole.MASTER) {
            throw CustomException.forbidden("조직 관리자(MASTER)만 장비 서류를 업로드할 수 있습니다");
        }

        com.dispatch.entity.DriverGroup group = master.getDriverGroup();
        if (group == null) {
            throw CustomException.badRequest("소속 운송사/팀이 없습니다");
        }

        // 장비가 같은 그룹 소유인지 확인
        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));
        if (!equipment.getDriverGroup().getId().equals(group.getId())) {
            throw CustomException.forbidden("같은 조직의 장비만 서류를 업로드할 수 있습니다");
        }

        // MASTER의 Driver 정보로 연결
        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        DriverVerificationResponse response = verifyService.uploadDocumentForEquipment(
                driver.getId(), equipmentId, type, file, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("장비 서류가 업로드되었습니다", response));
    }

    @DeleteMapping("/my-team/{userId}")
    @PreAuthorize("hasRole('DRIVER')")
    @org.springframework.transaction.annotation.Transactional
    @Operation(summary = "팀원 제거", description = "MASTER가 장비 공급사를 그룹에서 제거합니다")
    public ResponseEntity<ApiResponse<Void>> removeTeamMember(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long userId) {

        User master = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        if (master.getOrgRole() != User.OrgRole.MASTER) {
            throw CustomException.forbidden("조직 관리자(MASTER)만 팀원을 제거할 수 있습니다");
        }

        com.dispatch.entity.DriverGroup group = master.getDriverGroup();
        if (group == null) {
            throw CustomException.badRequest("소속 운송사/팀이 없습니다");
        }

        if (master.getId().equals(userId)) {
            throw CustomException.badRequest("자기 자신은 제거할 수 없습니다");
        }

        User target = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (target.getDriverGroup() == null || !target.getDriverGroup().getId().equals(group.getId())) {
            throw CustomException.badRequest("같은 조직의 장비 공급사만 제거할 수 있습니다");
        }

        // 해당 장비 공급사의 장비 배정 해제
        List<Equipment> assignedEquipments = equipmentRepository.findByAssignedDriverId(userId);
        for (Equipment eq : assignedEquipments) {
            eq.setAssignedDriver(null);
        }
        equipmentRepository.saveAll(assignedEquipments);

        target.setDriverGroup(null);
        target.setOrgRole(null);
        userRepository.save(target);

        return ResponseEntity.ok(ApiResponse.success("팀원이 제거되었습니다", null));
    }
}
