package com.dispatch.service;

import com.dispatch.dto.dispatch.DispatchCreateRequest;
import com.dispatch.dto.dispatch.DispatchResponse;
import com.dispatch.dto.dispatch.SignatureRequest;
import com.dispatch.dto.dispatch.WorkReportResponse;
import com.dispatch.entity.*;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class DispatchService {

    private final DispatchRequestRepository dispatchRequestRepository;
    private final DispatchMatchRepository dispatchMatchRepository;
    private final UserRepository userRepository;
    private final DriverRepository driverRepository;
    private final EquipmentRepository equipmentRepository;
    private final CompanyRepository companyRepository;
    private final DriverRatingRepository driverRatingRepository;
    private final DriverPreferenceRepository driverPreferenceRepository;
    private final NotificationService notificationService;
    private final DispatchNotificationService dispatchNotificationService;
    private final PdfGenerationService pdfGenerationService;
    private final SystemSettingService systemSettingService;

    // ========== 직원용 API ==========

    @Transactional
    public DispatchResponse createDispatch(Long staffId, DispatchCreateRequest request) {
        User staff = userRepository.findById(staffId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        // 사용자의 소속 회사 조회
        Company company = staff.getCompany();
        if (company == null) {
            company = companyRepository.findByEmployeesUserId(staffId).orElse(null);
        }

        // 지정 기사가 있는 경우 조회
        Driver preferredDriver = null;
        if (request.getPreferredDriverId() != null) {
            preferredDriver = driverRepository.findById(request.getPreferredDriverId())
                    .orElseThrow(() -> CustomException.notFound("지정한 기사를 찾을 수 없습니다"));
        }

        DispatchRequest dispatch = DispatchRequest.builder()
                .staff(staff)
                .company(company)
                .siteAddress(request.getSiteAddress())
                .siteDetail(request.getSiteDetail())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .contactName(request.getContactName())
                .contactPhone(request.getContactPhone())
                .workDate(request.getWorkDate())
                .workTime(request.getWorkTime())
                .estimatedHours(request.getEstimatedHours())
                .workDescription(request.getWorkDescription())
                .equipmentType(request.getEquipmentType())
                .minHeight(request.getMinHeight())
                .equipmentRequirements(request.getEquipmentRequirements())
                .price(request.getPrice())
                .priceNegotiable(request.getPriceNegotiable() != null ? request.getPriceNegotiable() : false)
                .minDriverRating(request.getMinDriverRating())
                .minVehicleYear(request.getMinVehicleYear())
                .preferredDriver(preferredDriver)
                .preferredDriverStatus(preferredDriver != null ? DispatchRequest.PreferredDriverStatus.PENDING : null)
                .preferredDriverExpiresAt(preferredDriver != null ? LocalDateTime.now().plusMinutes(30) : null)
                .status(DispatchRequest.DispatchStatus.OPEN)
                .build();

        dispatchRequestRepository.save(dispatch);

        log.info("Dispatch created: id={}, staffId={}, preferredDriverId={}",
                dispatch.getId(), staffId, preferredDriver != null ? preferredDriver.getId() : null);

        // 등급별, 선호 설정 기반 알림 발송
        dispatchNotificationService.sendNewDispatchNotification(dispatch);

        return DispatchResponse.from(dispatch);
    }

    @Transactional(readOnly = true)
    public List<DispatchResponse> getAllDispatches() {
        return dispatchRequestRepository.findAll().stream()
                .map(request -> {
                    DispatchMatch match = dispatchMatchRepository.findByRequest(request).orElse(null);
                    DispatchResponse response = DispatchResponse.from(request, match);
                    // 평가 정보 추가
                    driverRatingRepository.findByDispatchId(request.getId()).ifPresent(rating -> {
                        response.setRating(DispatchResponse.RatingInfo.builder()
                                .id(rating.getId())
                                .rating(rating.getRating())
                                .comment(rating.getComment())
                                .createdAt(rating.getCreatedAt())
                                .updatedAt(rating.getUpdatedAt())
                                .build());
                    });
                    return response;
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DispatchResponse> getMyDispatches(Long staffId) {
        User staff = userRepository.findById(staffId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        return dispatchRequestRepository.findByStaff(staff).stream()
                .map(request -> {
                    DispatchMatch match = dispatchMatchRepository.findByRequest(request).orElse(null);
                    DispatchResponse response = DispatchResponse.from(request, match);
                    // 평가 정보 추가
                    driverRatingRepository.findByDispatchId(request.getId()).ifPresent(rating -> {
                        response.setRating(DispatchResponse.RatingInfo.builder()
                                .id(rating.getId())
                                .rating(rating.getRating())
                                .comment(rating.getComment())
                                .createdAt(rating.getCreatedAt())
                                .updatedAt(rating.getUpdatedAt())
                                .build());
                    });
                    return response;
                })
                .toList();
    }

    // ========== 기사용 API ==========

    @Transactional(readOnly = true)
    public List<DispatchResponse> getAvailableDispatches(Long userId, Double latitude, Double longitude, Double radiusKm) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        if (driver.getVerificationStatus() != Driver.VerificationStatus.VERIFIED) {
            throw CustomException.forbidden("검증이 완료되지 않아 배차 목록을 조회할 수 없습니다");
        }

        List<DispatchRequest> dispatches;

        if (latitude != null && longitude != null && radiusKm != null) {
            // 위치 기반 검색
            dispatches = dispatchRequestRepository.findNearbyAvailableDispatches(
                    latitude, longitude, radiusKm, LocalDate.now());
        } else {
            // 전체 조회
            dispatches = dispatchRequestRepository.findAvailableDispatches(LocalDate.now());
        }

        // 등급별 지연 시간 조회
        int delayMinutes = getDelayMinutesForGrade(driver.getGrade());
        LocalDateTime now = LocalDateTime.now();

        if (driver.getEquipments() == null) {
            driver.setEquipments(new java.util.ArrayList<>());
        }

        // 기사가 보유한 활성 장비 타입 목록
        Set<Equipment.EquipmentType> driverEquipmentTypes = driver.getEquipments().stream()
                .filter(e -> e.getStatus() == Equipment.EquipmentStatus.ACTIVE)
                .map(Equipment::getType)
                .collect(java.util.stream.Collectors.toSet());

        // 기사의 평균 평점
        Double driverRating = driver.getAverageRating();

        // 기사의 장비 중 가장 최신 연식 확인
        Integer driverVehicleYear = driver.getEquipments().stream()
                .filter(e -> e.getStatus() == Equipment.EquipmentStatus.ACTIVE)
                .map(Equipment::getProductionYear)
                .filter(year -> year != null)
                .max(Integer::compareTo)
                .orElse(null);

        // 만료된 지정 배차 상태 업데이트 (알림 없이 상태만 변경)
        dispatches.stream()
                .filter(d -> d.getPreferredDriverStatus() == DispatchRequest.PreferredDriverStatus.PENDING)
                .filter(d -> d.getPreferredDriverExpiresAt() != null && now.isAfter(d.getPreferredDriverExpiresAt()))
                .forEach(d -> {
                    d.setPreferredDriverStatus(DispatchRequest.PreferredDriverStatus.EXPIRED);
                    dispatchRequestRepository.save(d);
                    log.info("Preferred driver expired for dispatch: id={}", d.getId());
                    // 알림은 스케줄러에서 별도로 처리하도록 제거
                });

        // 기사의 선호 설정 조회
        DriverPreference preference = driverPreferenceRepository.findByDriverId(driver.getId()).orElse(null);
        List<String> preferredEquipmentTypes = preference != null ? preference.getPreferredEquipmentTypesList() : List.of();
        List<String> preferredRegions = preference != null ? preference.getPreferredRegionsList() : List.of();

        log.info("Driver {} preferences - equipmentTypes: {}, regions: {}, totalDispatches: {}",
                driver.getId(), preferredEquipmentTypes, preferredRegions, dispatches.size());

        // 필터링 적용
        return dispatches.stream()
                .peek(d -> log.info("Processing dispatch {} - status={}, preferredStatus={}, address={}",
                        d.getId(), d.getStatus(), d.getPreferredDriverStatus(), d.getSiteAddress()))
                // 지정 배차 필터: PENDING 상태인 경우 지정 기사에게만 노출
                .filter(dispatch -> {
                    if (dispatch.getPreferredDriverStatus() == DispatchRequest.PreferredDriverStatus.PENDING) {
                        // 지정 기사만 볼 수 있음
                        return dispatch.getPreferredDriver() != null &&
                               dispatch.getPreferredDriver().getId().equals(driver.getId());
                    }
                    return true; // REJECTED, EXPIRED, null인 경우 모든 기사에게 노출
                })
                // 등급별 지연 필터: 지정 배차가 아닌 경우에만 적용
                .filter(dispatch -> {
                    // 지정 배차(자신에게 온 것)는 등급 지연 없이 즉시 노출
                    if (dispatch.getPreferredDriver() != null &&
                        dispatch.getPreferredDriver().getId().equals(driver.getId())) {
                        return true;
                    }
                    if (delayMinutes == 0) return true; // GRADE_1은 즉시 노출
                    if (dispatch.getCreatedAt() == null) return true; // 생성일 없으면 노출 (안전책)
                    LocalDateTime visibleTime = dispatch.getCreatedAt().plusMinutes(delayMinutes);
                    return !now.isBefore(visibleTime);
                })
                // 선호 장비 타입 필터: 설정된 경우에만 필터링
                .filter(dispatch -> {
                    // PENDING 상태의 지정 배차만 필터 무시 (만료/거절된 건 일반 필터 적용)
                    if (dispatch.getPreferredDriverStatus() == DispatchRequest.PreferredDriverStatus.PENDING &&
                        dispatch.getPreferredDriver() != null &&
                        dispatch.getPreferredDriver().getId().equals(driver.getId())) {
                        return true;
                    }
                    // 선호 장비 타입이 비어있으면 모두 표시
                    if (preferredEquipmentTypes.isEmpty()) {
                        log.info("Dispatch {} - preferredEquipmentTypes is empty, showing all", dispatch.getId());
                        return true;
                    }
                    // 배차의 장비 타입이 선호 목록에 있는지 확인
                    String dispatchEquipmentType = dispatch.getEquipmentType() != null
                            ? dispatch.getEquipmentType().name() : null;
                    boolean matches = dispatchEquipmentType != null && preferredEquipmentTypes.contains(dispatchEquipmentType);
                    log.info("Dispatch {} - equipmentType='{}', preferred={}, matches={}",
                            dispatch.getId(), dispatchEquipmentType, preferredEquipmentTypes, matches);
                    return matches;
                })
                // 선호 지역 필터: 설정된 경우에만 필터링
                .filter(dispatch -> {
                    // PENDING 상태의 지정 배차만 필터 무시 (만료/거절된 건 일반 필터 적용)
                    if (dispatch.getPreferredDriverStatus() == DispatchRequest.PreferredDriverStatus.PENDING &&
                        dispatch.getPreferredDriver() != null &&
                        dispatch.getPreferredDriver().getId().equals(driver.getId())) {
                        return true;
                    }
                    // 선호 지역이 비어있으면 모두 표시
                    if (preferredRegions.isEmpty()) {
                        log.info("Dispatch {} - preferredRegions is empty, showing all", dispatch.getId());
                        return true;
                    }
                    // 배차 주소에 선호 지역이 포함되어 있는지 확인
                    String siteAddress = dispatch.getSiteAddress();
                    if (siteAddress == null || siteAddress.isEmpty()) {
                        log.info("Dispatch {} - no address, showing", dispatch.getId());
                        return true; // 주소가 없으면 표시
                    }
                    boolean matches = preferredRegions.stream().anyMatch(region -> siteAddress.contains(region));
                    log.info("Dispatch {} - address='{}', regions={}, matches={}",
                            dispatch.getId(), siteAddress, preferredRegions, matches);
                    return matches;
                })
                // canAccept 정보를 포함한 응답 생성
                .map(dispatch -> DispatchResponse.fromForDriver(
                        dispatch, driverEquipmentTypes, driverRating, driverVehicleYear))
                .toList();
    }

    /**
     * 기사 등급에 따른 배차 노출 지연 시간(분) 조회
     */
    private int getDelayMinutesForGrade(Driver.DriverGrade grade) {
        if (grade == null) grade = Driver.DriverGrade.GRADE_3;

        return switch (grade) {
            case GRADE_1 -> 0; // 즉시 노출
            case GRADE_2 -> systemSettingService.getSettingIntValue("grade_2_delay_minutes", 5);
            case GRADE_3 -> systemSettingService.getSettingIntValue("grade_3_delay_minutes", 15);
        };
    }

    /**
     * 지정 배차 거절 (지정 기사가 거절)
     */
    @Transactional
    public DispatchResponse rejectPreferredDispatch(Long userId, Long dispatchId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        // 지정 기사 확인
        if (dispatch.getPreferredDriver() == null ||
            !dispatch.getPreferredDriver().getId().equals(driver.getId())) {
            throw CustomException.forbidden("지정 배차 거절 권한이 없습니다");
        }

        if (dispatch.getPreferredDriverStatus() != DispatchRequest.PreferredDriverStatus.PENDING) {
            throw CustomException.badRequest("이미 처리된 지정 배차입니다");
        }

        // 상태 업데이트
        dispatch.setPreferredDriverStatus(DispatchRequest.PreferredDriverStatus.REJECTED);

        log.info("Preferred dispatch rejected: dispatchId={}, driverId={}", dispatchId, driver.getId());

        // 일반 배차로 전환되었으므로 모든 기사에게 알림
        notificationService.notifyNewDispatch(dispatch);

        return DispatchResponse.from(dispatch);
    }

    @Transactional
    public DispatchResponse acceptDispatch(Long userId, Long dispatchId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        if (driver.getVerificationStatus() != Driver.VerificationStatus.VERIFIED) {
            throw CustomException.forbidden("검증이 완료되지 않아 배차를 수락할 수 없습니다");
        }

        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        if (dispatch.getStatus() != DispatchRequest.DispatchStatus.OPEN) {
            throw CustomException.conflict("이미 처리된 배차입니다");
        }

        // 지정 배차인데 지정 기사가 아닌 경우 (PENDING 상태일 때만 체크)
        if (dispatch.getPreferredDriverStatus() == DispatchRequest.PreferredDriverStatus.PENDING &&
            dispatch.getPreferredDriver() != null &&
            !dispatch.getPreferredDriver().getId().equals(driver.getId())) {
            throw CustomException.forbidden("지정 기사에게 우선권이 있는 배차입니다");
        }

        // 지정 배차 상태 업데이트
        if (dispatch.getPreferredDriver() != null &&
            dispatch.getPreferredDriver().getId().equals(driver.getId())) {
            dispatch.setPreferredDriverStatus(DispatchRequest.PreferredDriverStatus.ACCEPTED);
        }

        // 기사의 장비 중 매칭되는 장비 찾기
        Equipment equipment = driver.getEquipments().stream()
                .filter(e -> e.getType() == dispatch.getEquipmentType())
                .filter(e -> e.getStatus() == Equipment.EquipmentStatus.ACTIVE)
                .findFirst()
                .orElseThrow(() -> CustomException.badRequest("해당 장비 타입을 보유하고 있지 않습니다"));

        // 매칭 생성
        DispatchMatch match = DispatchMatch.builder()
                .request(dispatch)
                .driver(driver)
                .equipment(equipment)
                .matchedAt(LocalDateTime.now())
                .status(DispatchMatch.MatchStatus.ACCEPTED)
                .build();

        dispatchMatchRepository.save(match);

        // 배차 상태 업데이트
        dispatch.setStatus(DispatchRequest.DispatchStatus.MATCHED);

        log.info("Dispatch accepted: dispatchId={}, driverId={}", dispatchId, driver.getId());

        // 직원에게 실시간 알림 전송
        notificationService.notifyDispatchAccepted(dispatch);

        return DispatchResponse.from(dispatch, match);
    }

    @Transactional
    public DispatchResponse departForSite(Long userId, Long dispatchId) {
        DispatchMatch match = getMatchForDriver(userId, dispatchId);

        if (match.getStatus() != DispatchMatch.MatchStatus.ACCEPTED) {
            throw CustomException.badRequest("출발 처리할 수 없는 상태입니다");
        }

        match.setStatus(DispatchMatch.MatchStatus.EN_ROUTE);
        match.setDepartedAt(LocalDateTime.now());

        log.info("Driver departed: dispatchId={}", dispatchId);

        return DispatchResponse.from(match.getRequest(), match);
    }

    @Transactional
    public DispatchResponse arriveAtSite(Long userId, Long dispatchId) {
        DispatchMatch match = getMatchForDriver(userId, dispatchId);

        if (match.getStatus() != DispatchMatch.MatchStatus.EN_ROUTE) {
            throw CustomException.badRequest("도착 처리할 수 없는 상태입니다");
        }

        match.setStatus(DispatchMatch.MatchStatus.ARRIVED);
        match.setArrivedAt(LocalDateTime.now());
        match.getRequest().setStatus(DispatchRequest.DispatchStatus.IN_PROGRESS);

        log.info("Driver arrived: dispatchId={}", dispatchId);

        // 직원에게 실시간 알림 전송
        notificationService.notifyDriverArrived(match.getRequest());

        return DispatchResponse.from(match.getRequest(), match);
    }

    @Transactional
    public DispatchResponse startWork(Long userId, Long dispatchId) {
        DispatchMatch match = getMatchForDriver(userId, dispatchId);

        if (match.getStatus() != DispatchMatch.MatchStatus.ARRIVED) {
            throw CustomException.badRequest("작업 시작 처리할 수 없는 상태입니다");
        }

        match.setStatus(DispatchMatch.MatchStatus.WORKING);
        match.setWorkStartedAt(LocalDateTime.now());

        log.info("Work started: dispatchId={}", dispatchId);

        return DispatchResponse.from(match.getRequest(), match);
    }

    @Transactional
    public DispatchResponse completeWork(Long userId, Long dispatchId) {
        DispatchMatch match = getMatchForDriver(userId, dispatchId);

        if (match.getStatus() != DispatchMatch.MatchStatus.WORKING) {
            throw CustomException.badRequest("작업 완료 처리할 수 없는 상태입니다");
        }

        match.setStatus(DispatchMatch.MatchStatus.COMPLETED);
        match.setCompletedAt(LocalDateTime.now());

        // 발주처에 작업 완료 알림 (서명 요청)
        notificationService.notifyDispatchCompleted(match.getRequest());

        log.info("Work completed: dispatchId={}, notified company for signature", dispatchId);

        return DispatchResponse.from(match.getRequest(), match);
    }

    @Transactional
    public DispatchResponse signByDriver(Long userId, Long dispatchId, SignatureRequest request) {
        DispatchMatch match = getMatchForDriver(userId, dispatchId);

        if (match.getStatus() != DispatchMatch.MatchStatus.COMPLETED) {
            throw CustomException.badRequest("서명할 수 없는 상태입니다");
        }

        match.setDriverSignature(request.getSignature());
        match.setDriverSignedAt(LocalDateTime.now());
        if (request.getFinalPrice() != null) {
            match.setFinalPrice(request.getFinalPrice());
        }
        if (request.getWorkNotes() != null) {
            match.setWorkNotes(request.getWorkNotes());
        }

        log.info("Driver signed: dispatchId={}", dispatchId);

        return DispatchResponse.from(match.getRequest(), match);
    }

    @Transactional
    public DispatchResponse signByClient(Long dispatchId, SignatureRequest request) {
        DispatchMatch match = dispatchMatchRepository.findByRequest(
                dispatchRequestRepository.findById(dispatchId)
                        .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"))
        ).orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        if (match.getDriverSignature() == null) {
            throw CustomException.badRequest("기사 서명이 먼저 필요합니다");
        }

        match.setClientSignature(request.getSignature());
        match.setClientName(request.getClientName());
        match.setClientSignedAt(LocalDateTime.now());
        match.setStatus(DispatchMatch.MatchStatus.SIGNED);
        match.getRequest().setStatus(DispatchRequest.DispatchStatus.COMPLETED);

        log.info("Client signed, dispatch completed: dispatchId={}", dispatchId);

        // 직원에게 완료 알림 전송
        notificationService.notifyDispatchCompleted(match.getRequest());

        // 작업 확인서 PDF 생성
        try {
            String pdfUrl = pdfGenerationService.generateWorkReport(match);
            match.setWorkReportUrl(pdfUrl);
            log.info("Work report generated: dispatchId={}, url={}", dispatchId, pdfUrl);
        } catch (Exception e) {
            log.error("Failed to generate work report PDF: dispatchId={}, error={}", dispatchId, e.getMessage());
            // PDF 생성 실패해도 배차 완료 처리는 진행
        }

        return DispatchResponse.from(match.getRequest(), match);
    }

    /**
     * 발주처 확인/서명
     * - 기사가 작업 완료(COMPLETED) 후 발주처가 서명하면 최종 완료(SIGNED) 처리
     */
    @Transactional
    public DispatchResponse signByCompany(Long userId, Long dispatchId, SignatureRequest request) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        // 권한 확인 - 해당 발주처 소속 직원인지
        if (!dispatch.getStaff().getId().equals(userId) &&
            !dispatch.getCompany().getEmployees().stream()
                .anyMatch(e -> e.getId().equals(userId))) {
            throw CustomException.forbidden("이 배차를 확인할 권한이 없습니다");
        }

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        // COMPLETED 또는 SIGNED 상태에서 서명 가능
        if (match.getStatus() != DispatchMatch.MatchStatus.COMPLETED &&
            match.getStatus() != DispatchMatch.MatchStatus.SIGNED) {
            throw CustomException.badRequest("작업 완료 후에만 서명할 수 있습니다");
        }

        // 발주처 서명 처리 (현장 담당자 서명으로 저장)
        if (request.getSignature() != null && !request.getSignature().isEmpty()) {
            match.setClientSignature(request.getSignature());
        }
        match.setClientName(request.getClientName());
        match.setClientSignedAt(LocalDateTime.now());

        // COMPLETED 상태면 SIGNED로 변경하고 배차 요청도 완료 처리
        if (match.getStatus() == DispatchMatch.MatchStatus.COMPLETED) {
            match.setStatus(DispatchMatch.MatchStatus.SIGNED);
            dispatch.setStatus(DispatchRequest.DispatchStatus.COMPLETED);
        }

        // 발주처 확인 완료 표시
        match.setCompanySignedBy(request.getClientName());
        match.setCompanySignedAt(LocalDateTime.now());
        match.setCompanyConfirmed(true);

        // 작업 확인서 PDF 재생성 (서명 포함)
        try {
            String pdfUrl = pdfGenerationService.generateWorkReport(match);
            match.setWorkReportUrl(pdfUrl);
            log.info("Work report regenerated with signature: dispatchId={}", dispatchId);
        } catch (Exception e) {
            log.error("Failed to regenerate work report PDF: {}", e.getMessage());
        }

        log.info("Company signed dispatch: dispatchId={}, signedBy={}", dispatchId, request.getClientName());

        return DispatchResponse.from(match.getRequest(), match);
    }

    /**
     * 작업 확인서 조회
     */
    @Transactional(readOnly = true)
    public WorkReportResponse getWorkReport(Long dispatchId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        return WorkReportResponse.from(dispatch, match);
    }

    /**
     * 완료된 배차 목록 (작업 확인서 목록)
     */
    @Transactional(readOnly = true)
    public List<WorkReportResponse> getCompletedDispatches() {
        return dispatchMatchRepository.findByStatusIn(
                List.of(DispatchMatch.MatchStatus.SIGNED)
        ).stream()
                .map(match -> WorkReportResponse.from(match.getRequest(), match))
                .toList();
    }

    /**
     * 발주처 작업 확인서 목록 (서명 대기 + 완료)
     */
    @Transactional(readOnly = true)
    public List<WorkReportResponse> getCompanyCompletedDispatches(Long userId) {
        // 사용자의 소속 회사 찾기
        Company company = companyRepository.findByEmployeesUserId(userId)
                .orElseThrow(() -> CustomException.notFound("소속 회사를 찾을 수 없습니다"));

        return dispatchRequestRepository.findByCompanyId(company.getId()).stream()
                .map(d -> {
                    DispatchMatch match = dispatchMatchRepository.findByRequest(d).orElse(null);
                    if (match == null) return null;
                    // COMPLETED(서명 대기) 또는 SIGNED(완료) 상태만 포함
                    if (match.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        match.getStatus() == DispatchMatch.MatchStatus.SIGNED) {
                        return WorkReportResponse.from(d, match);
                    }
                    return null;
                })
                .filter(r -> r != null)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DispatchResponse> getDriverDispatches(Long userId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        return dispatchMatchRepository.findByDriverOrderByMatchedAtDesc(driver).stream()
                .map(match -> {
                    DispatchResponse response = DispatchResponse.from(match.getRequest(), match);
                    driverRatingRepository.findByDispatchId(match.getRequest().getId()).ifPresent(rating -> {
                        response.setRating(DispatchResponse.RatingInfo.builder()
                                .id(rating.getId())
                                .rating(rating.getRating())
                                .comment(rating.getComment())
                                .createdAt(rating.getCreatedAt())
                                .updatedAt(rating.getUpdatedAt())
                                .build());
                    });
                    return response;
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DispatchResponse> getCompanyDispatches(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        Company company = user.getCompany();
        if (company == null) {
            throw CustomException.badRequest("발주처 정보를 찾을 수 없습니다");
        }

        List<DispatchRequest> dispatches = dispatchRequestRepository.findByCompanyId(company.getId());
        return dispatches.stream()
                .map(dispatch -> {
                    DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch).orElse(null);
                    DispatchResponse response = DispatchResponse.from(dispatch, match);
                    driverRatingRepository.findByDispatchId(dispatch.getId()).ifPresent(rating -> {
                        response.setRating(DispatchResponse.RatingInfo.builder()
                                .id(rating.getId())
                                .rating(rating.getRating())
                                .comment(rating.getComment())
                                .createdAt(rating.getCreatedAt())
                                .updatedAt(rating.getUpdatedAt())
                                .build());
                    });
                    return response;
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public DispatchResponse getDispatchDetail(Long dispatchId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch).orElse(null);
        DispatchResponse response = DispatchResponse.from(dispatch, match);
        driverRatingRepository.findByDispatchId(dispatchId).ifPresent(rating -> {
            response.setRating(DispatchResponse.RatingInfo.builder()
                    .id(rating.getId())
                    .rating(rating.getRating())
                    .comment(rating.getComment())
                    .createdAt(rating.getCreatedAt())
                    .updatedAt(rating.getUpdatedAt())
                    .build());
        });
        return response;
    }

    @Transactional
    public DispatchResponse cancelDispatch(Long userId, Long dispatchId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        // 권한 확인 (직원 본인 또는 관리자)
        if (!dispatch.getStaff().getId().equals(userId)) {
            throw CustomException.forbidden("배차를 취소할 권한이 없습니다");
        }

        if (dispatch.getStatus() == DispatchRequest.DispatchStatus.COMPLETED) {
            throw CustomException.badRequest("완료된 배차는 취소할 수 없습니다");
        }

        dispatch.setStatus(DispatchRequest.DispatchStatus.CANCELLED);

        // 매칭이 있다면 취소 처리
        dispatchMatchRepository.findByRequest(dispatch).ifPresent(match -> {
            match.setStatus(DispatchMatch.MatchStatus.CANCELLED);
        });

        log.info("Dispatch cancelled: dispatchId={}", dispatchId);

        // 대기 중인 알림 취소
        dispatchNotificationService.cancelPendingNotifications(dispatchId);

        // 관련자들에게 취소 알림 전송
        notificationService.notifyDispatchCancelled(dispatch);

        return DispatchResponse.from(dispatch);
    }

    private DispatchMatch getMatchForDriver(Long userId, Long dispatchId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        if (!match.getDriver().getId().equals(driver.getId())) {
            throw CustomException.forbidden("해당 배차에 대한 권한이 없습니다");
        }

        return match;
    }
}
