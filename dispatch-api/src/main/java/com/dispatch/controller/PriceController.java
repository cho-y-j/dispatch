package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.price.PriceLookupRequest;
import com.dispatch.dto.price.PriceLookupResponse;
import com.dispatch.dto.price.PriceOptionsResponse;
import com.dispatch.dto.price.PriceTableResponse;
import com.dispatch.entity.Equipment;
import com.dispatch.entity.PriceTable;
import com.dispatch.service.PriceTableService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/prices")
@RequiredArgsConstructor
@Tag(name = "단가표", description = "장비 단가 조회 API")
public class PriceController {

    private final PriceTableService priceTableService;

    @GetMapping
    @Operation(summary = "단가 조회", description = "장비 타입, 미터/톤수, 기간에 따른 단가를 조회합니다")
    public ResponseEntity<ApiResponse<PriceLookupResponse>> lookupPrice(
            @Parameter(description = "장비 타입 (AERIAL_PLATFORM, HIGH_LIFT_TRUCK)")
            @RequestParam Equipment.EquipmentType equipmentType,

            @Parameter(description = "미터 (고소작업대용: 7, 10, 12, 15)")
            @RequestParam(required = false) Integer meter,

            @Parameter(description = "톤수 (고소작업차용: 1~3.5톤, 5톤, 16톤이상)")
            @RequestParam(required = false) String tonnage,

            @Parameter(description = "기간 타입 (DAY: 일, HOUR: 시간)")
            @RequestParam PriceTable.DurationType durationType,

            @Parameter(description = "기간 값 (일수 1~4, 시간 1~8)")
            @RequestParam Integer durationValue
    ) {
        PriceLookupRequest request = PriceLookupRequest.builder()
                .equipmentType(equipmentType)
                .meter(meter)
                .tonnage(tonnage)
                .durationType(durationType)
                .durationValue(durationValue)
                .build();

        PriceLookupResponse response = priceTableService.lookupPrice(request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/options")
    @Operation(summary = "단가 옵션 조회", description = "드롭다운 표시를 위한 장비별 옵션(미터, 톤수, 시간/일수)을 조회합니다")
    public ResponseEntity<ApiResponse<PriceOptionsResponse>> getOptions() {
        PriceOptionsResponse response = priceTableService.getOptions();
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/list")
    @Operation(summary = "전체 단가 목록", description = "활성화된 전체 단가 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<PriceTableResponse>>> getActivePrices() {
        List<PriceTableResponse> prices = priceTableService.getActivePrices();
        return ResponseEntity.ok(ApiResponse.success(prices));
    }

    @GetMapping("/equipment/{equipmentType}")
    @Operation(summary = "장비별 단가 목록", description = "특정 장비 타입의 단가 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<PriceTableResponse>>> getPricesByEquipmentType(
            @PathVariable Equipment.EquipmentType equipmentType
    ) {
        List<PriceTableResponse> prices = priceTableService.getPricesByEquipmentType(equipmentType);
        return ResponseEntity.ok(ApiResponse.success(prices));
    }
}
