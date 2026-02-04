package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.rating.RatingRequest;
import com.dispatch.dto.rating.RatingResponse;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.RatingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@Tag(name = "평가", description = "기사 평가 API")
public class RatingController {

    private final RatingService ratingService;

    @PostMapping("/api/dispatches/{dispatchId}/rating")
    @Operation(summary = "기사 평가", description = "완료된 배차에 대해 기사를 평가합니다")
    public ResponseEntity<ApiResponse<RatingResponse>> createRating(
            @PathVariable Long dispatchId,
            @Valid @RequestBody RatingRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        RatingResponse response = ratingService.createRating(dispatchId, request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("평가가 등록되었습니다", response));
    }

    @GetMapping("/api/dispatches/{dispatchId}/rating")
    @Operation(summary = "배차 평가 조회", description = "배차에 대한 평가를 조회합니다")
    public ResponseEntity<ApiResponse<RatingResponse>> getRatingByDispatch(
            @PathVariable Long dispatchId) {

        RatingResponse response = ratingService.getRatingByDispatch(dispatchId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/api/drivers/{driverId}/ratings")
    @Operation(summary = "기사 평가 목록", description = "기사의 모든 평가를 조회합니다")
    public ResponseEntity<ApiResponse<List<RatingResponse>>> getRatingsByDriver(
            @PathVariable Long driverId) {

        List<RatingResponse> ratings = ratingService.getRatingsByDriver(driverId);
        return ResponseEntity.ok(ApiResponse.success(ratings));
    }

    @PutMapping("/api/dispatches/{dispatchId}/rating")
    @Operation(summary = "평가 수정", description = "기존 평가를 수정합니다")
    public ResponseEntity<ApiResponse<RatingResponse>> updateRating(
            @PathVariable Long dispatchId,
            @Valid @RequestBody RatingRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        RatingResponse response = ratingService.updateRating(dispatchId, request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("평가가 수정되었습니다", response));
    }

    @DeleteMapping("/api/dispatches/{dispatchId}/rating")
    @Operation(summary = "평가 삭제", description = "평가를 삭제합니다")
    public ResponseEntity<ApiResponse<Void>> deleteRating(
            @PathVariable Long dispatchId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        ratingService.deleteRating(dispatchId, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("평가가 삭제되었습니다", null));
    }

    @GetMapping("/api/ratings/my-given")
    @Operation(summary = "내가 준 평가 목록", description = "내가 작성한 모든 평가를 조회합니다")
    public ResponseEntity<ApiResponse<List<RatingResponse>>> getMyGivenRatings(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<RatingResponse> ratings = ratingService.getMyGivenRatings(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(ratings));
    }

    @GetMapping("/api/drivers/{driverId}/rating-summary")
    @Operation(summary = "기사 평가 요약", description = "기사의 평가 요약 정보를 조회합니다")
    public ResponseEntity<ApiResponse<RatingService.DriverRatingSummary>> getDriverRatingSummary(
            @PathVariable Long driverId,
            @RequestParam(required = false) Long companyId) {

        RatingService.DriverRatingSummary summary = ratingService.getDriverRatingSummary(driverId, companyId);
        return ResponseEntity.ok(ApiResponse.success(summary));
    }

    @GetMapping("/api/drivers/me/ratings")
    @Operation(summary = "내 평가 목록", description = "현재 로그인한 기사의 평가 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<RatingResponse>>> getMyRatings(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<RatingResponse> ratings = ratingService.getMyRatings(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(ratings));
    }

    @GetMapping("/api/drivers/me/rating-summary")
    @Operation(summary = "내 평가 요약", description = "현재 로그인한 기사의 평가 요약 정보를 조회합니다")
    public ResponseEntity<ApiResponse<RatingService.DriverRatingSummary>> getMyRatingSummary(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        RatingService.DriverRatingSummary summary = ratingService.getMyRatingSummary(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(summary));
    }
}
