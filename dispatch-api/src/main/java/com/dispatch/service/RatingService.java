package com.dispatch.service;

import com.dispatch.dto.rating.RatingRequest;
import com.dispatch.dto.rating.RatingResponse;
import com.dispatch.entity.*;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class RatingService {

    private final DriverRatingRepository ratingRepository;
    private final DriverRepository driverRepository;
    private final DispatchMatchRepository dispatchMatchRepository;
    private final DispatchRequestRepository dispatchRequestRepository;
    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;

    /**
     * 기사 평가 등록
     */
    @Transactional
    public RatingResponse createRating(Long dispatchId, RatingRequest request, Long raterUserId) {
        // 배차 완료 여부 확인
        DispatchMatch match = dispatchMatchRepository.findByDispatchRequestId(dispatchId)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        if (match.getStatus() != DispatchMatch.MatchStatus.SIGNED &&
            match.getStatus() != DispatchMatch.MatchStatus.COMPLETED) {
            throw CustomException.badRequest("완료된 배차만 평가할 수 있습니다");
        }

        // 이미 평가했는지 확인
        if (ratingRepository.existsByDispatchId(dispatchId)) {
            throw CustomException.conflict("이미 평가한 배차입니다");
        }

        // 평가자 정보 확인
        User rater = userRepository.findById(raterUserId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        // 발주처 ID 확인
        DispatchRequest dispatchRequest = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        Long companyId = dispatchRequest.getCompany() != null ?
                dispatchRequest.getCompany().getId() : null;

        DriverRating rating = DriverRating.builder()
                .dispatchId(dispatchId)
                .driverId(match.getDriver().getId())
                .companyId(companyId)
                .raterUserId(raterUserId)
                .rating(request.getRating())
                .comment(request.getComment())
                .build();

        ratingRepository.save(rating);

        // 기사 평균 별점 업데이트
        updateDriverAverageRating(match.getDriver().getId());

        log.info("Rating created: dispatchId={}, driverId={}, rating={}",
                dispatchId, match.getDriver().getId(), request.getRating());

        return buildRatingResponse(rating);
    }

    /**
     * 기사별 평가 목록
     */
    @Transactional(readOnly = true)
    public List<RatingResponse> getRatingsByDriver(Long driverId) {
        return ratingRepository.findByDriverIdOrderByCreatedAtDesc(driverId)
                .stream()
                .map(this::buildRatingResponse)
                .toList();
    }

    /**
     * 발주처별 평가 목록
     */
    @Transactional(readOnly = true)
    public List<RatingResponse> getRatingsByCompany(Long companyId) {
        return ratingRepository.findByCompanyIdOrderByCreatedAtDesc(companyId)
                .stream()
                .map(this::buildRatingResponse)
                .toList();
    }

    /**
     * 배차별 평가 조회
     */
    @Transactional(readOnly = true)
    public RatingResponse getRatingByDispatch(Long dispatchId) {
        DriverRating rating = ratingRepository.findByDispatchId(dispatchId)
                .orElseThrow(() -> CustomException.notFound("평가를 찾을 수 없습니다"));
        return buildRatingResponse(rating);
    }

    /**
     * 배차별 평가 조회 (없으면 null)
     */
    @Transactional(readOnly = true)
    public RatingResponse getRatingByDispatchOrNull(Long dispatchId) {
        return ratingRepository.findByDispatchId(dispatchId)
                .map(this::buildRatingResponse)
                .orElse(null);
    }

    /**
     * 평가 수정
     */
    @Transactional
    public RatingResponse updateRating(Long dispatchId, RatingRequest request, Long raterUserId) {
        DriverRating rating = ratingRepository.findByDispatchId(dispatchId)
                .orElseThrow(() -> CustomException.notFound("평가를 찾을 수 없습니다"));

        // 본인이 작성한 평가인지 확인
        if (!rating.getRaterUserId().equals(raterUserId)) {
            throw CustomException.forbidden("본인이 작성한 평가만 수정할 수 있습니다");
        }

        rating.setRating(request.getRating());
        rating.setComment(request.getComment());
        ratingRepository.save(rating);

        // 기사 평균 별점 업데이트
        updateDriverAverageRating(rating.getDriverId());

        log.info("Rating updated: dispatchId={}, rating={}", dispatchId, request.getRating());
        return buildRatingResponse(rating);
    }

    /**
     * 평가 삭제
     */
    @Transactional
    public void deleteRating(Long dispatchId, Long raterUserId) {
        DriverRating rating = ratingRepository.findByDispatchId(dispatchId)
                .orElseThrow(() -> CustomException.notFound("평가를 찾을 수 없습니다"));

        // 본인이 작성한 평가인지 확인
        if (!rating.getRaterUserId().equals(raterUserId)) {
            throw CustomException.forbidden("본인이 작성한 평가만 삭제할 수 있습니다");
        }

        Long driverId = rating.getDriverId();
        ratingRepository.delete(rating);

        // 기사 평균 별점 업데이트
        updateDriverAverageRating(driverId);

        log.info("Rating deleted: dispatchId={}", dispatchId);
    }

    /**
     * 내가 준 평가 목록
     */
    @Transactional(readOnly = true)
    public List<RatingResponse> getMyGivenRatings(Long raterUserId) {
        return ratingRepository.findByRaterUserIdOrderByCreatedAtDesc(raterUserId)
                .stream()
                .map(this::buildRatingResponse)
                .toList();
    }

    /**
     * 기사 평가 요약 (전체 평균, 총 개수, 특정 발주처 평균 등)
     */
    @Transactional(readOnly = true)
    public DriverRatingSummary getDriverRatingSummary(Long driverId, Long companyId) {
        Double overallAverage = ratingRepository.getAverageRatingByDriverId(driverId);
        Integer totalCount = ratingRepository.countByDriverId(driverId);

        Double companyAverage = null;
        Integer companyCount = null;
        if (companyId != null) {
            companyAverage = ratingRepository.getAverageRatingByCompanyIdAndDriverId(companyId, driverId);
            companyCount = ratingRepository.countByCompanyIdAndDriverId(companyId, driverId);
        }

        return DriverRatingSummary.builder()
                .driverId(driverId)
                .overallAverageRating(overallAverage != null ? overallAverage : 0.0)
                .totalRatingCount(totalCount != null ? totalCount : 0)
                .companyAverageRating(companyAverage)
                .companyRatingCount(companyCount)
                .build();
    }

    @lombok.Builder
    @lombok.Data
    public static class DriverRatingSummary {
        private Long driverId;
        private Double overallAverageRating;
        private Integer totalRatingCount;
        private Double companyAverageRating;
        private Integer companyRatingCount;
    }

    /**
     * 내 평가 목록 (로그인한 기사)
     */
    @Transactional(readOnly = true)
    public List<RatingResponse> getMyRatings(Long userId) {
        // 사용자 ID로 기사 ID 조회
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        Driver driver = driverRepository.findByUser(user)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        return getRatingsByDriver(driver.getId());
    }

    /**
     * 내 평가 요약 (로그인한 기사)
     */
    @Transactional(readOnly = true)
    public DriverRatingSummary getMyRatingSummary(Long userId) {
        // 사용자 ID로 기사 ID 조회
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        Driver driver = driverRepository.findByUser(user)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        return getDriverRatingSummary(driver.getId(), null);
    }

    /**
     * 기사 평균 별점 업데이트
     */
    private void updateDriverAverageRating(Long driverId) {
        Double avgRating = ratingRepository.getAverageRatingByDriverId(driverId);
        Integer totalRatings = ratingRepository.countByDriverId(driverId);

        driverRepository.findById(driverId).ifPresent(driver -> {
            driver.setAverageRating(avgRating != null ? avgRating : 0.0);
            driver.setTotalRatings(totalRatings != null ? totalRatings : 0);
        });
    }

    private RatingResponse buildRatingResponse(DriverRating rating) {
        RatingResponse response = RatingResponse.from(rating);

        // 기사 이름 조회
        driverRepository.findById(rating.getDriverId())
                .ifPresent(driver -> response.setDriverName(driver.getUser().getName()));

        // 발주처 이름 조회
        if (rating.getCompanyId() != null) {
            companyRepository.findById(rating.getCompanyId())
                    .ifPresent(company -> response.setCompanyName(company.getName()));
        }

        // 평가자 이름 조회
        userRepository.findById(rating.getRaterUserId())
                .ifPresent(user -> response.setRaterName(user.getName()));

        return response;
    }
}
