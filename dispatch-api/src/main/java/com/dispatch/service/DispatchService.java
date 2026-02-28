package com.dispatch.service;

import com.dispatch.dto.dispatch.DispatchCreateRequest;
import com.dispatch.dto.dispatch.DispatchResponse;
import com.dispatch.dto.dispatch.EtaResponse;
import com.dispatch.dto.dispatch.EtaUpdateRequest;
import com.dispatch.dto.dispatch.SignatureRequest;
import com.dispatch.dto.dispatch.CodeNumberUpdateRequest;
import com.dispatch.dto.dispatch.WorkDetailsUpdateRequest;
import com.dispatch.dto.dispatch.WorkReportResponse;
import com.dispatch.entity.*;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class DispatchService {

    @Value("${file.upload-dir:./uploads}")
    private String uploadDir;

    private final DispatchRequestRepository dispatchRequestRepository;
    private final DispatchMatchRepository dispatchMatchRepository;
    private final UserRepository userRepository;
    private final DriverRepository driverRepository;
    private final EquipmentRepository equipmentRepository;
    private final CompanyRepository companyRepository;
    private final WorkCodeRepository workCodeRepository;
    private final PartnershipRepository partnershipRepository;
    private final NotificationService notificationService;
    private final DispatchNotificationService dispatchNotificationService;
    private final PdfGenerationService pdfGenerationService;
    private final KakaoGeocodingService kakaoGeocodingService;
    private final KakaoMobilityService kakaoMobilityService;

    // ========== 직원용 API ==========

    @Transactional
    public DispatchResponse createDispatch(Long staffId, DispatchCreateRequest request) {
        User staff = userRepository.findById(staffId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        // 설치 협력사 설정: 어드민 대리등록(companyId 직접 지정) or 본인 소속 회사
        Company company = null;
        if (request.getCompanyId() != null) {
            company = companyRepository.findById(request.getCompanyId())
                    .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));
        } else if (staff.getRole() == User.UserRole.STAFF || staff.getRole() == User.UserRole.COMPANY) {
            company = companyRepository.findByEmployeesUserId(staffId).orElse(null);
        }

        // 작업 코드 처리 (선택적)
        WorkCode workCodeEntity = null;
        HeadOffice headOffice = null;
        if (request.getWorkCode() != null && !request.getWorkCode().isBlank()) {
            var workCodeOpt = workCodeRepository.findByCode(request.getWorkCode());

            if (workCodeOpt.isPresent()) {
                workCodeEntity = workCodeOpt.get();

                // 상태 검증
                if (workCodeEntity.getStatus() != WorkCode.WorkCodeStatus.AVAILABLE) {
                    throw CustomException.badRequest("이미 사용되었거나 만료된 작업 코드입니다");
                }

                // 설치 협력사 권한 검증
                if (workCodeEntity.getTargetCompany() != null) {
                    if (company == null || !company.getId().equals(workCodeEntity.getTargetCompany().getId())) {
                        throw CustomException.forbidden("이 작업 코드는 지정된 설치 협력사만 사용할 수 있습니다");
                    }
                } else if (company != null) {
                    boolean hasPartnership = partnershipRepository.existsByHeadOfficeIdAndCompanyIdAndStatus(
                            workCodeEntity.getHeadOffice().getId(), company.getId(), Partnership.PartnershipStatus.ACTIVE);
                    if (!hasPartnership) {
                        throw CustomException.forbidden("해당 원청과 계약 관계가 없습니다");
                    }
                }

                headOffice = workCodeEntity.getHeadOffice();

                // 작업 코드 정보로 자동 채움 (Override)
                if (workCodeEntity.getWorkDate() != null) request.setWorkDate(workCodeEntity.getWorkDate());
                if (workCodeEntity.getWorkTime() != null) request.setWorkTime(workCodeEntity.getWorkTime());
                if (workCodeEntity.getSiteAddress() != null) request.setSiteAddress(workCodeEntity.getSiteAddress());
                if (workCodeEntity.getSiteDetail() != null) request.setSiteDetail(workCodeEntity.getSiteDetail());
                if (workCodeEntity.getEquipmentType() != null) request.setEquipmentType(workCodeEntity.getEquipmentType());
                if (workCodeEntity.getEquipmentHeight() != null) request.setMinHeight(workCodeEntity.getEquipmentHeight());
                if (workCodeEntity.getPrice() != null) request.setPrice(workCodeEntity.getPrice());
                if (workCodeEntity.getWorkDescription() != null) request.setWorkDescription(workCodeEntity.getWorkDescription());

                // 작업 코드 사용 처리
                workCodeEntity.setStatus(WorkCode.WorkCodeStatus.USED);
                workCodeRepository.save(workCodeEntity);

                request.setCodeNumber(workCodeEntity.getCode());
                log.info("Work code applied: {} for dispatch by user: {}", workCodeEntity.getCode(), staff.getEmail());
            } else {
                // DB에 없는 코드 → codeNumber에 텍스트로 저장
                request.setCodeNumber(request.getWorkCode());
                log.info("Work code not found in DB, saved as codeNumber: {}", request.getWorkCode());
            }
        }

        DispatchRequest dispatch = DispatchRequest.builder()
                .requester(staff)
                .company(company)
                .headOffice(headOffice)
                .workCode(workCodeEntity)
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
                .tonnage(request.getTonnage())
                .price(request.getPrice())
                .priceNegotiable(request.getPriceNegotiable() != null ? request.getPriceNegotiable() : false)
                .codeNumber(request.getCodeNumber())
                .designatedDriverId(request.getDesignatedDriverId())
                .status(DispatchRequest.DispatchStatus.OPEN)
                .build();

        // 좌표가 없으면 카카오 지오코딩으로 자동 변환
        if (dispatch.getLatitude() == null && dispatch.getSiteAddress() != null) {
            try {
                double[] coords = kakaoGeocodingService.geocode(dispatch.getSiteAddress());
                if (coords != null) {
                    dispatch.setLatitude(coords[0]);
                    dispatch.setLongitude(coords[1]);
                    log.info("Auto-geocoded: {} → [{}, {}]", dispatch.getSiteAddress(), coords[0], coords[1]);
                }
            } catch (Exception e) {
                log.warn("Geocoding failed for address: {}, error: {}", dispatch.getSiteAddress(), e.getMessage());
            }
        }

        dispatchRequestRepository.save(dispatch);

        log.info("Dispatch created: id={}, staffId={}", dispatch.getId(), staffId);

        // 지정배차: 장비 공급사가 지정된 경우 자동 매칭 (DriverGroup/Equipment 없어도 강제 매칭)
        if (request.getDesignatedDriverId() != null) {
            Driver designatedDriver = driverRepository.findById(request.getDesignatedDriverId())
                    .orElseThrow(() -> CustomException.notFound("장비 공급사(ID: " + request.getDesignatedDriverId() + ")를 찾을 수 없습니다"));

            if (designatedDriver.getUser() == null) {
                throw CustomException.badRequest("장비 공급사 '" + designatedDriver.getId() + "'의 사용자 계정을 찾을 수 없습니다");
            }

            {
                User driverUser = designatedDriver.getUser();
                DriverGroup driverGroup = driverUser.getDriverGroup();

                // 장비 매칭 시도 (있으면 넣고, 없으면 null)
                Equipment equipment = null;
                if (driverGroup != null) {
                    equipment = driverGroup.getEquipments().stream()
                            .filter(e -> e.getType() == dispatch.getEquipmentType())
                            .filter(e -> e.getStatus() == Equipment.EquipmentStatus.ACTIVE)
                            .findFirst()
                            .orElse(null);
                }

                DispatchMatch match = DispatchMatch.builder()
                        .request(dispatch)
                        .driverGroup(driverGroup)
                        .executor(driverUser)
                        .equipment(equipment)
                        .matchedAt(LocalDateTime.now())
                        .status(DispatchMatch.MatchStatus.ACCEPTED)
                        .build();

                dispatchMatchRepository.save(match);
                dispatch.setStatus(DispatchRequest.DispatchStatus.MATCHED);

                log.info("Designated dispatch auto-matched: dispatchId={}, driverId={}", dispatch.getId(), designatedDriver.getId());

                notificationService.notifyDispatchAccepted(dispatch);
                return DispatchResponse.from(dispatch, match);
            }  // end inner block
        }

        // 주변 장비 공급사들에게 실시간 알림 전송 (등급별 순차 + 선호도 필터링)
        dispatchNotificationService.sendNewDispatchNotification(dispatch);

        return DispatchResponse.from(dispatch);
    }

    @Transactional(readOnly = true)
    public DispatchResponse getDispatchByWorkCodeId(Long workCodeId) {
        DispatchRequest request = dispatchRequestRepository.findByWorkCodeId(workCodeId)
                .orElseThrow(() -> CustomException.notFound("해당 작업 코드로 생성된 배차를 찾을 수 없습니다"));
        DispatchMatch match = dispatchMatchRepository.findByRequest(request).orElse(null);
        return DispatchResponse.from(request, match);
    }

    @Transactional(readOnly = true)
    public List<DispatchResponse> getAllDispatches() {
        return dispatchRequestRepository.findAll().stream()
                .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
                .map(request -> {
                    DispatchMatch match = dispatchMatchRepository.findByRequest(request).orElse(null);
                    return DispatchResponse.from(request, match);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DispatchResponse> getMyDispatches(Long staffId) {
        User staff = userRepository.findById(staffId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        // 본인이 직접 등록한 배차
        List<DispatchRequest> myDispatches = new java.util.ArrayList<>(
                dispatchRequestRepository.findByRequester(staff));

        // STAFF/COMPANY: SUB는 소속 팀 배차만, MASTER는 회사 전체
        if (staff.getRole() == User.UserRole.STAFF || staff.getRole() == User.UserRole.COMPANY) {
            List<DispatchRequest> additionalDispatches;
            if (staff.getOrgRole() == User.OrgRole.SUB && staff.getTeam() != null) {
                additionalDispatches = dispatchRequestRepository.findByTeamId(staff.getTeam().getId());
            } else {
                additionalDispatches = companyRepository.findByEmployeesUserId(staffId)
                        .map(company -> dispatchRequestRepository.findByCompanyId(company.getId()))
                        .orElse(List.of());
            }
            // 중복 제거 후 합치기
            additionalDispatches.stream()
                    .filter(d -> myDispatches.stream().noneMatch(m -> m.getId().equals(d.getId())))
                    .forEach(myDispatches::add);
        }

        return myDispatches.stream()
                .map(request -> {
                    DispatchMatch match = dispatchMatchRepository.findByRequest(request).orElse(null);
                    return DispatchResponse.from(request, match);
                })
                .toList();
    }

    // ========== 장비 공급사용 API ==========

    @Transactional(readOnly = true)
    public List<DispatchResponse> getAvailableDispatches(Long userId, Double latitude, Double longitude, Double radiusKm) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        // 계정 승인 상태 확인
        if (user.getStatus() != User.UserStatus.APPROVED) {
            throw CustomException.forbidden("계정 승인이 완료되지 않아 배차 목록을 조회할 수 없습니다");
        }

        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        if (driver.getVerificationStatus() != Driver.VerificationStatus.VERIFIED) {
            throw CustomException.forbidden("검증이 완료되지 않아 배차 목록을 조회할 수 없습니다");
        }

        List<DispatchRequest> dispatches;

        List<DispatchRequest.DispatchStatus> statuses = List.of(
                DispatchRequest.DispatchStatus.OPEN,
                DispatchRequest.DispatchStatus.MATCHED,
                DispatchRequest.DispatchStatus.DEPARTED,
                DispatchRequest.DispatchStatus.IN_PROGRESS
        );

        if (latitude != null && longitude != null && radiusKm != null) {
            dispatches = dispatchRequestRepository.findNearbyByStatusesAndWorkDateAfter(
                    latitude, longitude, radiusKm, LocalDate.now());
        } else {
            dispatches = dispatchRequestRepository.findByStatusesAndWorkDateAfter(statuses, LocalDate.now());
        }

        // 어드민 지역 필터 적용 (장비공급사는 모름)
        DriverGroup driverGroup = user.getDriverGroup();
        if (driverGroup != null && driverGroup.getAllowedRegions() != null
                && !driverGroup.getAllowedRegions().isEmpty()) {
            List<String> allowedRegions = driverGroup.getAllowedRegionsList();
            dispatches = dispatches.stream()
                    .filter(d -> matchesAllowedRegion(d.getSiteAddress(), allowedRegions))
                    .toList();
        }

        return dispatches.stream()
                .map(request -> {
                    if (request.getStatus() != DispatchRequest.DispatchStatus.OPEN) {
                        DispatchMatch match = dispatchMatchRepository.findByRequest(request).orElse(null);
                        return DispatchResponse.from(request, match);
                    }
                    return DispatchResponse.from(request);
                })
                .toList();
    }

    private boolean matchesAllowedRegion(String address, List<String> allowedRegions) {
        if (address == null) return false;
        for (String region : allowedRegions) {
            if (region.contains(">")) {
                String[] parts = region.split(">");
                if (address.contains(parts[0].trim()) && address.contains(parts[1].trim())) return true;
            } else {
                if (address.contains(region.trim())) return true;
            }
        }
        return false;
    }

    @Transactional
    public DispatchResponse acceptDispatch(Long userId, Long dispatchId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        if (driver.getVerificationStatus() != Driver.VerificationStatus.VERIFIED) {
            throw CustomException.forbidden("검증이 완료되지 않아 배차를 수락할 수 없습니다");
        }

        DriverGroup driverGroup = user.getDriverGroup();
        if (driverGroup == null) {
            throw CustomException.badRequest("소속 운송사/팀이 없습니다");
        }

        // 비관적 잠금 (FOR UPDATE) - 동시에 여러 장비 공급사가 수락해도 1명만 성공
        DispatchRequest dispatch = dispatchRequestRepository.findByIdForUpdate(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        if (dispatch.getStatus() != DispatchRequest.DispatchStatus.OPEN) {
            throw CustomException.conflict("이미 처리된 배차입니다");
        }

        // 소속 조직의 장비 중 매칭되는 장비 찾기
        Equipment equipment = driverGroup.getEquipments().stream()
                .filter(e -> e.getType() == dispatch.getEquipmentType())
                .filter(e -> e.getStatus() == Equipment.EquipmentStatus.ACTIVE)
                .findFirst()
                .orElseThrow(() -> CustomException.badRequest("해당 장비 타입을 보유하고 있지 않습니다"));

        // 매칭 생성 - 조직(driverGroup) + 수행자(user)
        DispatchMatch match = DispatchMatch.builder()
                .request(dispatch)
                .driverGroup(driverGroup)
                .executor(user)
                .equipment(equipment)
                .matchedAt(LocalDateTime.now())
                .status(DispatchMatch.MatchStatus.ACCEPTED)
                .build();

        dispatchMatchRepository.save(match);

        // 배차 상태 업데이트
        dispatch.setStatus(DispatchRequest.DispatchStatus.MATCHED);

        log.info("Dispatch accepted: dispatchId={}, driverId={}", dispatchId, driver.getId());

        // 초기 ETA 계산 (장비 공급사 위치가 있는 경우)
        if (driver.getLatitude() != null && driver.getLongitude() != null
                && dispatch.getLatitude() != null && dispatch.getLongitude() != null) {
            try {
                KakaoMobilityService.EtaResult eta = kakaoMobilityService.calculateEta(
                        driver.getLongitude(), driver.getLatitude(),
                        dispatch.getLongitude(), dispatch.getLatitude());
                if (eta != null) {
                    match.setEtaDurationSeconds(eta.getDurationSeconds());
                    match.setEtaDistanceMeters(eta.getDistanceMeters());
                    match.setDriverLatitude(driver.getLatitude());
                    match.setDriverLongitude(driver.getLongitude());
                    match.setEtaUpdatedAt(LocalDateTime.now());
                    log.info("Initial ETA calculated: dispatchId={}, {}분, {}km", dispatchId, eta.getDurationMinutes(), eta.getDistanceKm());
                }
            } catch (Exception e) {
                log.warn("Initial ETA calculation failed: {}", e.getMessage());
            }
        }

        // 직원에게 실시간 알림 전송
        notificationService.notifyDispatchAccepted(dispatch);

        return DispatchResponse.from(dispatch, match);
    }

    /**
     * MASTER(장비업체 대표)가 소속 장비 공급사를 지정하여 배차 대리 수락
     */
    @Transactional
    public DispatchResponse acceptAsSupplier(Long userId, Long dispatchId, Long equipmentId, Long executorId) {
        User masterUser = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (masterUser.getOrgRole() != User.OrgRole.MASTER) {
            throw CustomException.forbidden("조직 관리자(MASTER)만 대리 수락할 수 있습니다");
        }

        DriverGroup driverGroup = masterUser.getDriverGroup();
        if (driverGroup == null) {
            throw CustomException.badRequest("소속 운송사/팀이 없습니다");
        }

        // 비관적 잠금으로 배차 조회
        DispatchRequest dispatch = dispatchRequestRepository.findByIdForUpdate(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        if (dispatch.getStatus() != DispatchRequest.DispatchStatus.OPEN) {
            throw CustomException.conflict("이미 처리된 배차입니다");
        }

        // 장비 검증
        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        if (!equipment.getDriverGroup().getId().equals(driverGroup.getId())) {
            throw CustomException.forbidden("소속 조직의 장비만 사용할 수 있습니다");
        }

        if (equipment.getType() != dispatch.getEquipmentType()) {
            throw CustomException.badRequest("배차 요구 장비 타입과 일치하지 않습니다");
        }

        if (equipment.getStatus() != Equipment.EquipmentStatus.ACTIVE) {
            throw CustomException.badRequest("비활성 상태의 장비는 사용할 수 없습니다");
        }

        // 장비 사용 중 체크
        var activeStatuses = List.of(
                DispatchMatch.MatchStatus.ACCEPTED,
                DispatchMatch.MatchStatus.EN_ROUTE,
                DispatchMatch.MatchStatus.ARRIVED,
                DispatchMatch.MatchStatus.WORKING);
        if (dispatchMatchRepository.findActiveByEquipmentId(equipmentId, activeStatuses).isPresent()) {
            throw CustomException.conflict("해당 장비는 현재 다른 배차에서 사용 중입니다");
        }

        // 수행자(장비 공급사) 검증
        User executor = userRepository.findById(executorId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        if (executor.getDriverGroup() == null ||
            !executor.getDriverGroup().getId().equals(driverGroup.getId())) {
            throw CustomException.forbidden("같은 조직의 장비 공급사만 배정할 수 있습니다");
        }

        Driver executorDriver = driverRepository.findByUserId(executor.getId())
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        if (executorDriver.getVerificationStatus() != Driver.VerificationStatus.VERIFIED) {
            throw CustomException.forbidden("검증이 완료되지 않은 장비 공급사는 배정할 수 없습니다");
        }

        // 매칭 생성
        DispatchMatch match = DispatchMatch.builder()
                .request(dispatch)
                .driverGroup(driverGroup)
                .executor(executor)
                .equipment(equipment)
                .matchedAt(LocalDateTime.now())
                .status(DispatchMatch.MatchStatus.ACCEPTED)
                .build();

        dispatchMatchRepository.save(match);
        dispatch.setStatus(DispatchRequest.DispatchStatus.MATCHED);

        log.info("Supplier accepted dispatch: dispatchId={}, masterId={}, executorId={}, equipmentId={}",
                dispatchId, userId, executorId, equipmentId);

        // ETA 계산 시도
        if (executorDriver.getLatitude() != null && executorDriver.getLongitude() != null
                && dispatch.getLatitude() != null && dispatch.getLongitude() != null) {
            try {
                KakaoMobilityService.EtaResult eta = kakaoMobilityService.calculateEta(
                        executorDriver.getLongitude(), executorDriver.getLatitude(),
                        dispatch.getLongitude(), dispatch.getLatitude());
                if (eta != null) {
                    match.setEtaDurationSeconds(eta.getDurationSeconds());
                    match.setEtaDistanceMeters(eta.getDistanceMeters());
                    match.setDriverLatitude(executorDriver.getLatitude());
                    match.setDriverLongitude(executorDriver.getLongitude());
                    match.setEtaUpdatedAt(LocalDateTime.now());
                }
            } catch (Exception e) {
                log.warn("ETA calculation failed: {}", e.getMessage());
            }
        }

        // 설치 협력사에 알림
        notificationService.notifyDispatchAccepted(dispatch, match);

        // 배정된 장비 공급사(SUB)에게 알림 (MASTER 자신이 아닌 경우)
        if (!executor.getId().equals(userId)) {
            notificationService.notifyDriverAssigned(executor, dispatch);
        }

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
        match.getRequest().setStatus(DispatchRequest.DispatchStatus.DEPARTED);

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

        boolean isAerialPlatform = match.getRequest().getEquipmentType() == Equipment.EquipmentType.AERIAL_PLATFORM;
        if (isAerialPlatform) {
            // 고소작업대: ARRIVED(하차) → COMPLETED(하차완료)
            if (match.getStatus() != DispatchMatch.MatchStatus.ARRIVED) {
                throw CustomException.badRequest("작업 완료 처리할 수 없는 상태입니다");
            }
        } else {
            if (match.getStatus() != DispatchMatch.MatchStatus.WORKING) {
                throw CustomException.badRequest("작업 완료 처리할 수 없는 상태입니다");
            }
        }

        match.setStatus(DispatchMatch.MatchStatus.COMPLETED);
        match.setCompletedAt(LocalDateTime.now());

        log.info("Work completed: dispatchId={}", dispatchId);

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

        // 장비 공급사 서명만으로 SIGNED 전환 (현장 담당자 서명 제거)
        match.setStatus(DispatchMatch.MatchStatus.SIGNED);
        match.getRequest().setStatus(DispatchRequest.DispatchStatus.COMPLETED);

        log.info("Driver signed, dispatch completed: dispatchId={}", dispatchId);

        // 완료 알림 전송
        notificationService.notifyDispatchCompleted(match.getRequest());

        // 작업 확인서 PDF 생성
        try {
            String pdfUrl = pdfGenerationService.generateWorkReport(match);
            match.setWorkReportUrl(pdfUrl);
            log.info("Work report generated: dispatchId={}, url={}", dispatchId, pdfUrl);
        } catch (Exception e) {
            log.error("Failed to generate work report PDF: dispatchId={}, error={}", dispatchId, e.getMessage());
        }

        return DispatchResponse.from(match.getRequest(), match);
    }

    @Transactional
    public DispatchResponse signByClient(Long dispatchId, SignatureRequest request) {
        DispatchMatch match = dispatchMatchRepository.findByRequest(
                dispatchRequestRepository.findById(dispatchId)
                        .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"))
        ).orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        LocalDateTime clientSignedNow = LocalDateTime.now();
        String clientSignature = request.getSignature();
        String clientName = request.getClientName() != null ? request.getClientName() : "현장담당자";
        if (clientSignature == null || clientSignature.isBlank()) {
            clientSignature = clientName + " " +
                    clientSignedNow.format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"));
        }
        match.setClientSignature(clientSignature);
        match.setClientName(clientName);
        match.setClientSignedAt(clientSignedNow);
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
     * 설치 협력사 최종 서명 (작업 완료 후 설치 협력사가 서명 → SIGNED → PDF 생성)
     */
    @Transactional
    public DispatchResponse signByCompany(Long userId, Long dispatchId, SignatureRequest request) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        // 권한 확인 - 해당 설치 협력사 소속 직원인지
        if (!dispatch.getRequester().getId().equals(userId) &&
            (dispatch.getCompany() == null || !dispatch.getCompany().getEmployees().stream()
                .anyMatch(e -> e.getId().equals(userId)))) {
            throw CustomException.forbidden("이 배차를 확인할 권한이 없습니다");
        }

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        // COMPLETED 또는 SIGNED 상태에서 서명 가능
        if (match.getStatus() != DispatchMatch.MatchStatus.COMPLETED &&
            match.getStatus() != DispatchMatch.MatchStatus.SIGNED) {
            throw CustomException.badRequest("서명할 수 없는 상태입니다. 작업 완료 후 서명해주세요.");
        }

        // 서명 전 작업 내용 수정 반영
        if (request.getFinalPrice() != null) {
            match.setFinalPrice(request.getFinalPrice());
        }
        if (request.getWorkNotes() != null) {
            match.setWorkNotes(request.getWorkNotes());
        }


        // 작업 시간 수정 반영
        if (request.getActualWorkStart() != null) {
            try {
                String[] parts = request.getActualWorkStart().split(":");
                java.time.LocalDate workDate = dispatch.getWorkDate();
                match.setWorkStartedAt(workDate.atTime(Integer.parseInt(parts[0]), Integer.parseInt(parts[1])));
            } catch (Exception e) {
                log.warn("작업 시작 시간 파싱 실패: {}", request.getActualWorkStart());
            }
        }
        if (request.getActualWorkEnd() != null) {
            try {
                String[] parts = request.getActualWorkEnd().split(":");
                java.time.LocalDate workDate = dispatch.getWorkDate();
                match.setCompletedAt(workDate.atTime(Integer.parseInt(parts[0]), Integer.parseInt(parts[1])));
            } catch (Exception e) {
                log.warn("작업 종료 시간 파싱 실패: {}", request.getActualWorkEnd());
            }
        }
        // 설치 협력사 서명 처리
        LocalDateTime companySignedNow = LocalDateTime.now();
        String companySignature = request.getSignature();
        String companySignedBy = request.getClientName() != null ? request.getClientName() : "담당자";
        if (companySignature == null || companySignature.isBlank()) {
            companySignature = companySignedBy + " " +
                    companySignedNow.format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"));
        }
        match.setCompanySignature(companySignature);
        match.setCompanySignedBy(companySignedBy);
        match.setCompanySignedAt(companySignedNow);
        match.setCompanyConfirmed(true);

        // 고소작업대(AERIAL_PLATFORM): 설치 협력사 서명 후 COMPLETED 유지 (장비 공급사 회수 대기)
        // 기타 장비: 설치 협력사 서명으로 SIGNED 전환
        boolean isAerialPlatform = dispatch.getEquipmentType() == com.dispatch.entity.Equipment.EquipmentType.AERIAL_PLATFORM;
        if (isAerialPlatform && match.getStatus() == DispatchMatch.MatchStatus.COMPLETED) {
            // COMPLETED 유지 → 장비 공급사가 회수 후 서명하면 SIGNED
            log.info("Company signed aerial platform dispatch (stay COMPLETED): dispatchId={}, signedBy={}", dispatchId, request.getClientName());
        } else {
            // 상태 변경: COMPLETED → SIGNED
            match.setStatus(DispatchMatch.MatchStatus.SIGNED);
            dispatch.setStatus(DispatchRequest.DispatchStatus.COMPLETED);
            log.info("Company signed dispatch: dispatchId={}, signedBy={}", dispatchId, request.getClientName());

            // 완료 알림 전송
            notificationService.notifyDispatchCompleted(dispatch);

            // 작업 확인서 PDF 생성
            try {
                String pdfUrl = pdfGenerationService.generateWorkReport(match);
                match.setWorkReportUrl(pdfUrl);
                log.info("Work report generated: dispatchId={}, url={}", dispatchId, pdfUrl);
            } catch (Exception e) {
                log.error("Failed to generate work report PDF: dispatchId={}, error={}", dispatchId, e.getMessage());
            }
        }

        return DispatchResponse.from(dispatch, match);
    }

    /**
     * 고소작업대 장비 회수 (설치 협력사 서명 후 장비 공급사가 장비 회수 → SIGNED → PDF)
     */
    @Transactional
    public DispatchResponse retrieveEquipment(Long userId, Long dispatchId) {
        DispatchMatch match = getMatchForDriver(userId, dispatchId);
        DispatchRequest dispatch = match.getRequest();

        if (match.getStatus() != DispatchMatch.MatchStatus.COMPLETED) {
            throw CustomException.badRequest("회수할 수 없는 상태입니다");
        }

        if (!Boolean.TRUE.equals(match.getCompanyConfirmed())) {
            throw CustomException.badRequest("설치 협력사 서명이 완료되지 않았습니다. 서명 대기 중입니다.");
        }

        // 상태 변경: COMPLETED → SIGNED
        match.setStatus(DispatchMatch.MatchStatus.SIGNED);
        dispatch.setStatus(DispatchRequest.DispatchStatus.COMPLETED);

        log.info("Equipment retrieved, dispatch signed: dispatchId={}", dispatchId);

        // 완료 알림
        notificationService.notifyDispatchCompleted(dispatch);

        // 작업 확인서 PDF 생성
        try {
            String pdfUrl = pdfGenerationService.generateWorkReport(match);
            match.setWorkReportUrl(pdfUrl);
            log.info("Work report generated: dispatchId={}, url={}", dispatchId, pdfUrl);
        } catch (Exception e) {
            log.error("Failed to generate work report PDF: dispatchId={}, error={}", dispatchId, e.getMessage());
        }

        return DispatchResponse.from(dispatch, match);
    }

    /**
     * 서명 전 작업 내용 수정 (장비 공급사/설치 협력사 모두 가능)
     */
    @Transactional
    public DispatchResponse updateWorkDetails(Long userId, Long dispatchId, WorkDetailsUpdateRequest request) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        // COMPLETED(서명 대기) 상태에서만 수정 가능
        if (match.getStatus() != DispatchMatch.MatchStatus.COMPLETED) {
            throw CustomException.badRequest("서명 대기 상태에서만 수정할 수 있습니다");
        }

        // 권한 확인: 배차 장비 공급사이거나 설치 협력사 소속이어야 함
        boolean isDriver = match.getExecutor() != null && match.getExecutor().getId().equals(userId);
        boolean isRequester = dispatch.getRequester().getId().equals(userId);
        boolean isCompanyStaff = dispatch.getCompany() != null &&
                dispatch.getCompany().getEmployees().stream()
                        .anyMatch(e -> e.getId().equals(userId));

        if (!isDriver && !isRequester && !isCompanyStaff) {
            throw CustomException.forbidden("수정 권한이 없습니다");
        }

        if (request.getFinalPrice() != null) {
            match.setFinalPrice(request.getFinalPrice());
        }
        if (request.getWorkNotes() != null) {
            match.setWorkNotes(request.getWorkNotes());
        }

        log.info("Work details updated: dispatchId={}, updatedBy={}", dispatchId, userId);

        return DispatchResponse.from(dispatch, match);
    }

    /**
     * 공사 관리 번호 수정 (모든 상태에서 가능, CANCELLED 제외)
     */
    @Transactional
    public DispatchResponse updateCodeNumber(Long userId, Long dispatchId, CodeNumberUpdateRequest request) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        if (dispatch.getStatus() == DispatchRequest.DispatchStatus.CANCELLED) {
            throw CustomException.badRequest("취소된 배차는 수정할 수 없습니다");
        }

        // 권한 확인: 요청자, 설치 협력사 소속, 관리자
        User currentUser = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        boolean isRequester = dispatch.getRequester().getId().equals(userId);
        boolean isCompanyStaff = dispatch.getCompany() != null &&
                dispatch.getCompany().getEmployees().stream()
                        .anyMatch(e -> e.getId().equals(userId));
        boolean isAdmin = currentUser.getRole() == User.UserRole.ADMIN || currentUser.getRole() == User.UserRole.HEAD_OFFICE;

        if (!isRequester && !isCompanyStaff && !isAdmin) {
            throw CustomException.forbidden("수정 권한이 없습니다");
        }

        dispatch.setCodeNumber(request.getCodeNumber());
        log.info("Code number updated: dispatchId={}, codeNumber={}, updatedBy={}", dispatchId, request.getCodeNumber(), userId);

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch).orElse(null);
        return DispatchResponse.from(dispatch, match);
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
                List.of(DispatchMatch.MatchStatus.COMPLETED, DispatchMatch.MatchStatus.SIGNED)
        ).stream()
                .map(match -> WorkReportResponse.from(match.getRequest(), match))
                .toList();
    }

    /**
     * 설치 협력사 완료 배차 목록
     * MASTER: 회사 전체, SUB: 소속 팀만
     */
    @Transactional(readOnly = true)
    public List<WorkReportResponse> getCompanyCompletedDispatches(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        List<DispatchRequest> dispatches;

        if (user.getOrgRole() == User.OrgRole.SUB && user.getTeam() != null) {
            // SUB 계정: 소속 팀의 배차만
            dispatches = dispatchRequestRepository.findByTeamId(user.getTeam().getId());
        } else {
            // MASTER 또는 팀 미배정: 회사 전체
            Company company = companyRepository.findByEmployeesUserId(userId)
                    .orElseThrow(() -> CustomException.notFound("소속 회사를 찾을 수 없습니다"));
            dispatches = dispatchRequestRepository.findByCompanyId(company.getId());
        }

        return dispatches.stream()
                .map(d -> {
                    DispatchMatch match = dispatchMatchRepository.findByRequest(d).orElse(null);
                    if (match == null) return null;
                    if (match.getStatus() != DispatchMatch.MatchStatus.COMPLETED &&
                        match.getStatus() != DispatchMatch.MatchStatus.SIGNED) return null;
                    return WorkReportResponse.from(d, match);
                })
                .filter(r -> r != null)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DispatchResponse> getDriverDispatches(Long userId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다"));

        return dispatchMatchRepository.findByExecutorId(driver.getUser().getId()).stream()
                .map(match -> DispatchResponse.from(match.getRequest(), match))
                .toList();
    }

    @Transactional(readOnly = true)
    public LocalDateTime getLastUpdated() {
        return dispatchRequestRepository.findLastUpdated();
    }

    public long getTotalCount() {
        return dispatchRequestRepository.count();
    }

    @Transactional(readOnly = true)
    public long getOverdueCount(int alertMinutes) {
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(alertMinutes);
        return dispatchRequestRepository.countOverdueDispatches(cutoff);
    }

    @Transactional(readOnly = true)
    public DispatchResponse getDispatchDetail(Long dispatchId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch).orElse(null);
        return DispatchResponse.from(dispatch, match);
    }

    @Transactional
    public DispatchResponse cancelDispatch(Long userId, Long dispatchId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        // 권한 확인 (직원 본인 또는 관리자)
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        boolean isAdmin = user.getRole() == User.UserRole.ADMIN;
        if (!isAdmin && !dispatch.getRequester().getId().equals(userId)) {
            throw CustomException.forbidden("배차를 취소할 권한이 없습니다");
        }

        DispatchRequest.DispatchStatus currentStatus = dispatch.getStatus();
        if (currentStatus == DispatchRequest.DispatchStatus.DEPARTED ||
            currentStatus == DispatchRequest.DispatchStatus.IN_PROGRESS ||
            currentStatus == DispatchRequest.DispatchStatus.COMPLETED) {
            throw CustomException.badRequest("출발 이후에는 배차를 취소할 수 없습니다");
        }

        dispatch.setStatus(DispatchRequest.DispatchStatus.CANCELLED);

        // 매칭이 있다면 취소 처리
        dispatchMatchRepository.findByRequest(dispatch).ifPresent(match -> {
            match.setStatus(DispatchMatch.MatchStatus.CANCELLED);
        });

        log.info("Dispatch cancelled: dispatchId={}", dispatchId);

        // 관련자들에게 취소 알림 전송
        notificationService.notifyDispatchCancelled(dispatch);

        return DispatchResponse.from(dispatch);
    }

    // ========== ETA (도착 예정 시간) ==========

    /**
     * 장비 공급사 위치 업데이트 + ETA 재계산
     */
    @Transactional
    public EtaResponse updateDriverLocationAndEta(Long userId, Long dispatchId, EtaUpdateRequest request) {
        DispatchMatch match = getMatchForDriver(userId, dispatchId);

        // ACCEPTED 또는 EN_ROUTE 상태에서만 ETA 업데이트
        if (match.getStatus() != DispatchMatch.MatchStatus.ACCEPTED
                && match.getStatus() != DispatchMatch.MatchStatus.EN_ROUTE) {
            throw CustomException.badRequest("ETA를 업데이트할 수 없는 상태입니다");
        }

        DispatchRequest dispatch = match.getRequest();

        // 장비 공급사 위치 저장 (목적지 좌표 없어도 저장)
        match.setDriverLatitude(request.getLatitude());
        match.setDriverLongitude(request.getLongitude());
        match.setEtaUpdatedAt(LocalDateTime.now());

        // 목적지 좌표가 있으면 카카오 모빌리티 API로 ETA 계산
        if (dispatch.getLatitude() != null && dispatch.getLongitude() != null) {
            KakaoMobilityService.EtaResult eta = kakaoMobilityService.calculateEta(
                    request.getLongitude(), request.getLatitude(),
                    dispatch.getLongitude(), dispatch.getLatitude());

            if (eta != null) {
                match.setEtaDurationSeconds(eta.getDurationSeconds());
                match.setEtaDistanceMeters(eta.getDistanceMeters());
                log.info("ETA updated: dispatchId={}, {}분, {}km", dispatchId, eta.getDurationMinutes(), eta.getDistanceKm());
            }
        } else {
            log.info("ETA skipped (no destination coords): dispatchId={}", dispatchId);
        }

        return EtaResponse.builder()
                .dispatchId(dispatchId)
                .durationSeconds(match.getEtaDurationSeconds())
                .durationMinutes(match.getEtaDurationSeconds() != null ? (int) Math.ceil(match.getEtaDurationSeconds() / 60.0) : null)
                .distanceMeters(match.getEtaDistanceMeters())
                .distanceKm(match.getEtaDistanceMeters() != null ? Math.round(match.getEtaDistanceMeters() / 100.0) / 10.0 : null)
                .driverLatitude(match.getDriverLatitude())
                .driverLongitude(match.getDriverLongitude())
                .destinationLatitude(dispatch.getLatitude())
                .destinationLongitude(dispatch.getLongitude())
                .destinationAddress(dispatch.getSiteAddress())
                .updatedAt(match.getEtaUpdatedAt())
                .build();
    }

    /**
     * ETA 조회 (설치 협력사/관리자용) - 장비 공급사 마지막 위치 기반 재계산
     */
    @Transactional
    public EtaResponse getEta(Long dispatchId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        // 장비 공급사 마지막 위치와 목적지 좌표가 있으면 카카오 API로 재계산
        if (match.getDriverLatitude() != null && match.getDriverLongitude() != null
                && dispatch.getLatitude() != null && dispatch.getLongitude() != null) {
            try {
                KakaoMobilityService.EtaResult eta = kakaoMobilityService.calculateEta(
                        match.getDriverLongitude(), match.getDriverLatitude(),
                        dispatch.getLongitude(), dispatch.getLatitude());
                if (eta != null) {
                    match.setEtaDurationSeconds(eta.getDurationSeconds());
                    match.setEtaDistanceMeters(eta.getDistanceMeters());
                    log.info("ETA recalculated on query: dispatchId={}, {}분, {}km",
                            dispatchId, eta.getDurationMinutes(), eta.getDistanceKm());
                }
            } catch (Exception e) {
                log.warn("ETA recalculation failed: {}", e.getMessage());
            }
        }

        return EtaResponse.builder()
                .dispatchId(dispatchId)
                .durationSeconds(match.getEtaDurationSeconds())
                .durationMinutes(match.getEtaDurationSeconds() != null ? (int) Math.ceil(match.getEtaDurationSeconds() / 60.0) : null)
                .distanceMeters(match.getEtaDistanceMeters())
                .distanceKm(match.getEtaDistanceMeters() != null ? Math.round(match.getEtaDistanceMeters() / 100.0) / 10.0 : null)
                .driverLatitude(match.getDriverLatitude())
                .driverLongitude(match.getDriverLongitude())
                .destinationLatitude(dispatch.getLatitude())
                .destinationLongitude(dispatch.getLongitude())
                .destinationAddress(dispatch.getSiteAddress())
                .updatedAt(match.getEtaUpdatedAt())
                .build();
    }

    /**
     * 장비 공급사에게 위치 요청 FCM 전송
     */
    public void requestDriverLocation(Long dispatchId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        if (match.getStatus() != DispatchMatch.MatchStatus.EN_ROUTE
                && match.getStatus() != DispatchMatch.MatchStatus.ACCEPTED) {
            throw CustomException.badRequest("위치를 요청할 수 없는 상태입니다");
        }

        Long driverId = match.getExecutor().getId();
        notificationService.sendLocationRequest(driverId, dispatchId);
        log.info("Location request sent to driver: driverId={}, dispatchId={}", driverId, dispatchId);
    }

    // ========== 현장 사진 ==========

    @Transactional
    public DispatchResponse uploadWorkPhoto(Long userId, Long dispatchId, MultipartFile file) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        // 매칭 후 모든 상태에서 사진 업로드 가능 (CANCELLED 제외)
        if (match.getStatus() == DispatchMatch.MatchStatus.CANCELLED) {
            throw CustomException.badRequest("취소된 배차에는 사진을 업로드할 수 없습니다");
        }

        // 권한 확인: 장비 공급사이거나 설치 협력사 소속이거나 관리자
        boolean isDriver = match.getExecutor() != null && match.getExecutor().getId().equals(userId);
        boolean isCompanyStaff = dispatch.getCompany() != null &&
                dispatch.getCompany().getEmployees().stream().anyMatch(e -> e.getId().equals(userId));
        boolean isRequester = dispatch.getRequester().getId().equals(userId);
        boolean isAdmin = userRepository.findById(userId)
                .map(u -> u.getRole() == User.UserRole.ADMIN || u.getRole() == User.UserRole.HEAD_OFFICE)
                .orElse(false);
        if (!isDriver && !isCompanyStaff && !isRequester && !isAdmin) {
            throw CustomException.forbidden("사진 업로드 권한이 없습니다");
        }

        // 기존 사진 목록 파싱
        List<String> photos = parseWorkPhotos(match.getWorkPhotos());
        if (photos.size() >= 5) {
            throw CustomException.badRequest("사진은 최대 5장까지 업로드할 수 있습니다");
        }

        // 파일 저장
        try {
            String originalFilename = file.getOriginalFilename();
            String ext = originalFilename != null && originalFilename.contains(".")
                    ? originalFilename.substring(originalFilename.lastIndexOf(".")) : ".jpg";
            String fileName = "work-photo-" + dispatchId + "-" + UUID.randomUUID().toString().substring(0, 8) + ext;
            Path photoDir = Paths.get(uploadDir, "work-photos").toAbsolutePath();
            Files.createDirectories(photoDir);
            Path filePath = photoDir.resolve(fileName);
            file.transferTo(filePath.toAbsolutePath().toFile());

            String photoUrl = "/uploads/work-photos/" + fileName;
            photos.add(photoUrl);
            match.setWorkPhotos(toJsonArray(photos));

            log.info("Work photo uploaded: dispatchId={}, url={}", dispatchId, photoUrl);
        } catch (Exception e) {
            log.error("Failed to upload work photo: {}", e.getMessage());
            throw CustomException.badRequest("사진 업로드에 실패했습니다");
        }

        return DispatchResponse.from(dispatch, match);
    }

    @Transactional
    public DispatchResponse deleteWorkPhoto(Long userId, Long dispatchId, String photoUrl) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        if (match.getStatus() != DispatchMatch.MatchStatus.COMPLETED) {
            throw CustomException.badRequest("사진을 삭제할 수 없는 상태입니다");
        }

        List<String> photos = parseWorkPhotos(match.getWorkPhotos());
        photos.remove(photoUrl);
        match.setWorkPhotos(toJsonArray(photos));

        // 파일 삭제
        try {
            String relativePath = photoUrl.replace("/uploads/", "");
            Path filePath = Paths.get(uploadDir, relativePath);
            Files.deleteIfExists(filePath);
        } catch (Exception e) {
            log.warn("Failed to delete photo file: {}", e.getMessage());
        }

        return DispatchResponse.from(dispatch, match);
    }

    private List<String> parseWorkPhotos(String workPhotos) {
        List<String> result = new ArrayList<>();
        if (workPhotos == null || workPhotos.isBlank()) return result;
        try {
            String trimmed = workPhotos.trim();
            if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
                trimmed = trimmed.substring(1, trimmed.length() - 1);
                if (trimmed.isBlank()) return result;
                for (String s : trimmed.split(",")) {
                    String url = s.trim().replaceAll("^\"|\"$", "");
                    if (!url.isBlank()) result.add(url);
                }
            }
        } catch (Exception e) {
            log.warn("Failed to parse work photos: {}", e.getMessage());
        }
        return result;
    }

    private String toJsonArray(List<String> list) {
        if (list == null || list.isEmpty()) return "[]";
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.size(); i++) {
            if (i > 0) sb.append(",");
            sb.append("\"").append(list.get(i)).append("\"");
        }
        sb.append("]");
        return sb.toString();
    }

    // ==================== 어드민 배차 장비 공급사 배정 ====================

    @Transactional
    public DispatchResponse adminAssignDriver(Long dispatchId, Long driverId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        if (dispatch.getStatus() != DispatchRequest.DispatchStatus.OPEN) {
            throw CustomException.badRequest("대기 중인 배차만 장비 공급사를 배정할 수 있습니다");
        }

        // 이미 매칭이 있는지 확인
        if (dispatchMatchRepository.findByRequest(dispatch).isPresent()) {
            throw CustomException.badRequest("이미 매칭된 배차입니다");
        }

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        User driverUser = driver.getUser();
        if (driverUser == null) {
            throw CustomException.badRequest("장비 공급사 사용자 정보를 찾을 수 없습니다");
        }

        DriverGroup driverGroup = driverUser.getDriverGroup();

        // 장비 매칭 시도 (있으면 넣고, 없으면 null)
        Equipment equipment = null;
        if (driverGroup != null) {
            equipment = driverGroup.getEquipments().stream()
                    .filter(e -> e.getType() == dispatch.getEquipmentType())
                    .filter(e -> e.getStatus() == Equipment.EquipmentStatus.ACTIVE)
                    .findFirst()
                    .orElse(null);
        }

        DispatchMatch match = DispatchMatch.builder()
                .request(dispatch)
                .driverGroup(driverGroup)
                .executor(driverUser)
                .equipment(equipment)
                .matchedAt(LocalDateTime.now())
                .status(DispatchMatch.MatchStatus.ACCEPTED)
                .build();

        dispatchMatchRepository.save(match);
        dispatch.setStatus(DispatchRequest.DispatchStatus.MATCHED);
        dispatch.setDesignatedDriverId(driverId);

        log.info("Admin assigned driver: dispatchId={}, driverId={}", dispatchId, driverId);

        notificationService.notifyDispatchAccepted(dispatch);

        return DispatchResponse.from(dispatch, match);
    }

    // ==================== 어드민 배차 상태 관리 ====================

    @Transactional
    public DispatchResponse adminDepartForSite(Long dispatchId) {
        DispatchMatch match = getMatchForAdmin(dispatchId);

        if (match.getStatus() != DispatchMatch.MatchStatus.ACCEPTED) {
            throw CustomException.badRequest("출발 처리할 수 없는 상태입니다");
        }

        match.setStatus(DispatchMatch.MatchStatus.EN_ROUTE);
        match.setDepartedAt(LocalDateTime.now());
        match.getRequest().setStatus(DispatchRequest.DispatchStatus.DEPARTED);

        log.info("Admin departed: dispatchId={}", dispatchId);

        return DispatchResponse.from(match.getRequest(), match);
    }

    @Transactional
    public DispatchResponse adminArriveAtSite(Long dispatchId) {
        DispatchMatch match = getMatchForAdmin(dispatchId);

        if (match.getStatus() != DispatchMatch.MatchStatus.EN_ROUTE) {
            throw CustomException.badRequest("도착 처리할 수 없는 상태입니다");
        }

        match.setStatus(DispatchMatch.MatchStatus.ARRIVED);
        match.setArrivedAt(LocalDateTime.now());
        match.getRequest().setStatus(DispatchRequest.DispatchStatus.IN_PROGRESS);

        log.info("Admin arrived: dispatchId={}", dispatchId);

        notificationService.notifyDriverArrived(match.getRequest());

        return DispatchResponse.from(match.getRequest(), match);
    }

    @Transactional
    public DispatchResponse adminStartWork(Long dispatchId) {
        DispatchMatch match = getMatchForAdmin(dispatchId);

        if (match.getStatus() != DispatchMatch.MatchStatus.ARRIVED) {
            throw CustomException.badRequest("작업 시작 처리할 수 없는 상태입니다");
        }

        match.setStatus(DispatchMatch.MatchStatus.WORKING);
        match.setWorkStartedAt(LocalDateTime.now());

        log.info("Admin work started: dispatchId={}", dispatchId);

        return DispatchResponse.from(match.getRequest(), match);
    }

    @Transactional
    public DispatchResponse adminCompleteWork(Long dispatchId) {
        DispatchMatch match = getMatchForAdmin(dispatchId);

        if (match.getStatus() != DispatchMatch.MatchStatus.WORKING) {
            throw CustomException.badRequest("작업 완료 처리할 수 없는 상태입니다");
        }

        match.setStatus(DispatchMatch.MatchStatus.COMPLETED);
        match.setCompletedAt(LocalDateTime.now());

        log.info("Admin work completed: dispatchId={}", dispatchId);

        return DispatchResponse.from(match.getRequest(), match);
    }

    /**
     * 어드민 전체 서명 완료 처리 (장비 공급사서명 + 현장서명 + SIGNED + PDF)
     */
    @Transactional
    public DispatchResponse adminForceSign(Long dispatchId) {
        DispatchMatch match = getMatchForAdmin(dispatchId);

        if (match.getStatus() != DispatchMatch.MatchStatus.COMPLETED) {
            throw CustomException.badRequest("서명 처리할 수 없는 상태입니다. 작업 완료 상태여야 합니다.");
        }

        LocalDateTime now = LocalDateTime.now();

        // 장비 공급사 서명이 없으면 자동 처리
        if (match.getDriverSignature() == null) {
            match.setDriverSignature("ADMIN_SIGNED");
            match.setDriverSignedAt(now);
        }

        // 현장 담당자 서명 자동 처리
        if (match.getClientSignature() == null) {
            match.setClientSignature("ADMIN_SIGNED");
            match.setClientName("관리자 처리");
            match.setClientSignedAt(now);
        }

        // 설치 협력사 확인 서명 처리
        match.setCompanySignature("ADMIN_SIGNED");
        match.setCompanySignedBy("관리자 처리");
        match.setCompanySignedAt(now);
        match.setCompanyConfirmed(true);

        // 상태 변경
        match.setStatus(DispatchMatch.MatchStatus.SIGNED);
        match.getRequest().setStatus(DispatchRequest.DispatchStatus.COMPLETED);

        log.info("Admin force signed: dispatchId={}", dispatchId);

        // 완료 알림
        notificationService.notifyDispatchCompleted(match.getRequest());

        // PDF 생성
        try {
            String pdfUrl = pdfGenerationService.generateWorkReport(match);
            match.setWorkReportUrl(pdfUrl);
            log.info("Work report generated: dispatchId={}, url={}", dispatchId, pdfUrl);
        } catch (Exception e) {
            log.error("Failed to generate work report PDF: dispatchId={}, error={}", dispatchId, e.getMessage());
        }

        return DispatchResponse.from(match.getRequest(), match);
    }

    /**
     * 어드민 배차 취소 (권한 체크 없이)
     */
    @Transactional
    public DispatchResponse adminCancelDispatch(Long dispatchId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        if (dispatch.getStatus() == DispatchRequest.DispatchStatus.COMPLETED) {
            throw CustomException.badRequest("이미 완료된 배차는 취소할 수 없습니다");
        }

        dispatch.setStatus(DispatchRequest.DispatchStatus.CANCELLED);

        // 매칭이 있다면 취소 처리
        dispatchMatchRepository.findByRequest(dispatch).ifPresent(match -> {
            match.setStatus(DispatchMatch.MatchStatus.CANCELLED);
        });

        log.info("Admin cancelled dispatch: dispatchId={}", dispatchId);

        notificationService.notifyDispatchCancelled(dispatch);

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch).orElse(null);
        return DispatchResponse.from(dispatch, match);
    }

    private DispatchMatch getMatchForAdmin(Long dispatchId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        return dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));
    }

    private DispatchMatch getMatchForDriver(Long userId, Long dispatchId) {
        DispatchRequest dispatch = dispatchRequestRepository.findById(dispatchId)
                .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"));

        DispatchMatch match = dispatchMatchRepository.findByRequest(dispatch)
                .orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        if (!match.getExecutor().getId().equals(userId)) {
            throw CustomException.forbidden("해당 배차에 대한 권한이 없습니다");
        }

        return match;
    }
}
