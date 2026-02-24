package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.driver.DriverResponse;
import com.dispatch.entity.Equipment;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.EquipmentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/equipments")
@RequiredArgsConstructor
@Tag(name = "장비", description = "장비(차량) 관리 API")
public class EquipmentController {

    private final EquipmentService equipmentService;

    @GetMapping("/my")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 장비 목록", description = "현재 로그인한 장비 공급사의 장비 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverResponse.EquipmentInfo>>> getMyEquipments(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<DriverResponse.EquipmentInfo> equipments = equipmentService.getMyEquipments(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(equipments));
    }

    @PostMapping
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 추가", description = "새 장비를 등록합니다")
    public ResponseEntity<ApiResponse<DriverResponse.EquipmentInfo>> addEquipment(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody Map<String, Object> request) {

        Equipment.EquipmentType type = Equipment.EquipmentType.valueOf((String) request.get("type"));
        String model = (String) request.get("model");
        String tonnage = request.get("tonnage") != null ? String.valueOf(request.get("tonnage")) : null;
        Double maxHeight = request.get("maxHeight") != null
                ? ((Number) request.get("maxHeight")).doubleValue() : null;
        String vehicleNumber = (String) request.get("vehicleNumber");
        Integer productionYear = request.get("productionYear") != null
                ? ((Number) request.get("productionYear")).intValue() : null;
        LocalDate registrationDate = null;
        if (request.get("registrationDate") != null) {
            String dateStr = (String) request.get("registrationDate");
            try {
                registrationDate = LocalDate.parse(dateStr);
            } catch (Exception e) {
                // 날짜 파싱 실패 시 무시
            }
        }

        DriverResponse.EquipmentInfo equipment = equipmentService.addEquipment(
                userDetails.getUserId(), type, model, tonnage, maxHeight, vehicleNumber,
                productionYear, registrationDate);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("장비가 등록되었습니다", equipment));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 수정", description = "장비 정보를 수정합니다")
    public ResponseEntity<ApiResponse<DriverResponse.EquipmentInfo>> updateEquipment(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @RequestBody Map<String, Object> request) {

        Equipment.EquipmentType type = request.get("type") != null
                ? Equipment.EquipmentType.valueOf((String) request.get("type")) : null;
        String model = (String) request.get("model");
        String tonnage = request.get("tonnage") != null ? String.valueOf(request.get("tonnage")) : null;
        Double maxHeight = request.get("maxHeight") != null
                ? ((Number) request.get("maxHeight")).doubleValue() : null;
        String vehicleNumber = (String) request.get("vehicleNumber");

        DriverResponse.EquipmentInfo equipment = equipmentService.updateEquipment(
                userDetails.getUserId(), id, type, model, tonnage, maxHeight, vehicleNumber);

        return ResponseEntity.ok(ApiResponse.success("장비 정보가 수정되었습니다", equipment));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 삭제", description = "장비를 삭제합니다")
    public ResponseEntity<ApiResponse<Void>> deleteEquipment(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        equipmentService.deleteEquipment(userDetails.getUserId(), id);
        return ResponseEntity.ok(ApiResponse.success("장비가 삭제되었습니다", null));
    }

    @PostMapping(value = "/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 이미지 추가", description = "장비 이미지를 추가합니다")
    public ResponseEntity<ApiResponse<String>> uploadEquipmentImage(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {

        String imageUrl = equipmentService.addEquipmentImage(userDetails.getUserId(), id, file);
        return ResponseEntity.ok(ApiResponse.success("이미지가 등록되었습니다", imageUrl));
    }

    @GetMapping("/group")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "조직 장비 목록", description = "소속 조직의 전체 장비 목록 (배정 장비 공급사 + 사용 중 여부 포함)")
    public ResponseEntity<ApiResponse<List<DriverResponse.EquipmentInfo>>> getGroupEquipments(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<DriverResponse.EquipmentInfo> equipments = equipmentService.getGroupEquipments(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(equipments));
    }

    @PutMapping("/{id}/assign-driver")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비에 장비 공급사 배정", description = "MASTER가 장비에 장비 공급사를 배정합니다")
    public ResponseEntity<ApiResponse<DriverResponse.EquipmentInfo>> assignDriver(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @RequestBody Map<String, Long> request) {

        Long driverId = request.get("driverId");
        if (driverId == null) {
            return ResponseEntity.badRequest().body(ApiResponse.error("driverId를 입력해주세요"));
        }

        DriverResponse.EquipmentInfo equipment = equipmentService.assignDriver(
                userDetails.getUserId(), id, driverId);
        return ResponseEntity.ok(ApiResponse.success("장비 공급사가 배정되었습니다", equipment));
    }

    @DeleteMapping("/{id}/assign-driver")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 장비 공급사 배정 해제", description = "MASTER가 장비의 장비 공급사 배정을 해제합니다")
    public ResponseEntity<ApiResponse<DriverResponse.EquipmentInfo>> unassignDriver(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        DriverResponse.EquipmentInfo equipment = equipmentService.unassignDriver(
                userDetails.getUserId(), id);
        return ResponseEntity.ok(ApiResponse.success("장비 공급사 배정이 해제되었습니다", equipment));
    }
}
