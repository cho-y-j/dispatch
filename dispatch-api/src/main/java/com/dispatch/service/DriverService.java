package com.dispatch.service;

import com.dispatch.dto.admin.GradeUpdateRequest;
import com.dispatch.dto.driver.CreateTeamMemberRequest;
import com.dispatch.dto.driver.DriverCreateRequest;
import com.dispatch.dto.driver.DriverRegisterRequest;
import com.dispatch.dto.driver.DriverResponse;
import com.dispatch.dto.driver.LocationUpdateRequest;
import com.dispatch.entity.*;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DriverGradeHistoryRepository;
import com.dispatch.repository.DriverGroupRepository;
import com.dispatch.repository.DriverRepository;
import com.dispatch.repository.EquipmentRepository;
import com.dispatch.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.dispatch.dto.verify.VerifyResponse;

import com.dispatch.repository.DispatchMatchRepository;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class DriverService {

    private final DriverRepository driverRepository;
    private final DriverGroupRepository driverGroupRepository;
    private final UserRepository userRepository;
    private final EquipmentRepository equipmentRepository;
    private final DriverGradeHistoryRepository gradeHistoryRepository;
    private final FileStorageService fileStorageService;
    private final NotificationService notificationService;
    private final VerifyService verifyService;
    private final DispatchMatchRepository dispatchMatchRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public DriverResponse register(Long userId, DriverRegisterRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (user.getRole() != User.UserRole.DRIVER) {
            throw CustomException.badRequest("장비 공급사 역할의 사용자만 등록할 수 있습니다");
        }

        // 기존 장비 공급사 정보가 있으면 업데이트, 없으면 새로 생성
        Driver driver = driverRepository.findByUserId(userId).orElse(null);
        boolean isUpdate = driver != null;

        // 사업자등록번호 검증
        String verificationMessage = null;
        if (request.getBusinessRegistrationNumber() != null) {
            VerifyResponse verifyResult = verifyService.verifyBusinessRegistration(
                    request.getBusinessRegistrationNumber().replaceAll("-", ""));

            if (verifyResult.getResult() == VerifyResponse.VerifyResult.INVALID) {
                verificationMessage = "사업자등록번호 검증 실패: " + verifyResult.getMessage();
                log.warn("Business registration verification failed: {}", verificationMessage);
            } else if (verifyResult.getResult() == VerifyResponse.VerifyResult.VALID) {
                verificationMessage = "사업자등록번호 검증 완료";
            }
        }

        // DriverGroup 생성/조회 (소속 운송사/팀)
        DriverGroup driverGroup = user.getDriverGroup();
        if (driverGroup == null) {
            // 1인 차주: 본인이 Master인 DriverGroup 자동 생성
            driverGroup = DriverGroup.builder()
                    .name(request.getBusinessName() != null ? request.getBusinessName() : user.getName() + " 운송")
                    .businessRegistrationNumber(request.getBusinessRegistrationNumber())
                    .businessName(request.getBusinessName())
                    .verificationStatus(DriverGroup.VerificationStatus.VERIFIED)
                    .verificationMessage(verificationMessage)
                    .status(DriverGroup.DriverGroupStatus.APPROVED)
                    .build();
            driverGroupRepository.save(driverGroup);

            user.setDriverGroup(driverGroup);
            user.setOrgRole(User.OrgRole.MASTER);
            userRepository.save(user);

            log.info("DriverGroup created: userId={}, groupId={}", userId, driverGroup.getId());
        } else {
            // 기존 DriverGroup 정보 업데이트
            if (request.getBusinessRegistrationNumber() != null) {
                driverGroup.setBusinessRegistrationNumber(request.getBusinessRegistrationNumber());
            }
            if (request.getBusinessName() != null) {
                driverGroup.setBusinessName(request.getBusinessName());
            }
            driverGroup.setVerificationMessage(verificationMessage);
        }

        if (isUpdate) {
            // 기존 장비 공급사 정보 업데이트
            driver.setDriverLicenseNumber(request.getDriverLicenseNumber());
            driver.setVerificationMessage(verificationMessage);
            log.info("Driver updated: userId={}, driverId={}", userId, driver.getId());
        } else {
            // 장비 공급사 정보 생성
            driver = Driver.builder()
                    .user(user)
                    .driverLicenseNumber(request.getDriverLicenseNumber())
                    .verificationStatus(Driver.VerificationStatus.VERIFIED)
                    .verificationMessage(verificationMessage)
                    .isActive(true)
                    .build();
            driverRepository.save(driver);
            log.info("Driver registered: userId={}, driverId={}", userId, driver.getId());
        }

        // 장비 정보 생성 (기존에 없는 경우) - 장비는 DriverGroup 소유
        if (request.getEquipmentType() != null && driverGroup.getEquipments().isEmpty()) {
            Equipment equipment = Equipment.builder()
                    .driverGroup(driverGroup)
                    .type(request.getEquipmentType())
                    .model(request.getEquipmentModel())
                    .tonnage(request.getTonnage())
                    .maxHeight(request.getMaxHeight())
                    .vehicleNumber(request.getVehicleNumber())
                    .status(Equipment.EquipmentStatus.ACTIVE)
                    .build();

            equipmentRepository.save(equipment);
            driverGroup.getEquipments().add(equipment);
        }

        return DriverResponse.from(driver);
    }

    @Transactional
    public DriverResponse uploadBusinessRegistration(Long userId, MultipartFile file) {
        Driver driver = getDriverByUserId(userId);
        DriverGroup driverGroup = driver.getUser().getDriverGroup();

        String filePath = fileStorageService.storeFile(file, "business-registration");
        if (driverGroup != null) {
            driverGroup.setBusinessRegistrationImage(filePath);
        }

        // 검증 상태 업데이트
        updateVerificationStatus(driver);

        log.info("Business registration uploaded: driverId={}", driver.getId());

        return DriverResponse.from(driver);
    }

    @Transactional
    public DriverResponse uploadDriverLicense(Long userId, MultipartFile file) {
        Driver driver = getDriverByUserId(userId);

        String filePath = fileStorageService.storeFile(file, "driver-license");
        driver.setDriverLicenseImage(filePath);

        // 검증 상태 업데이트
        updateVerificationStatus(driver);

        log.info("Driver license uploaded: driverId={}", driver.getId());

        return DriverResponse.from(driver);
    }

    @Transactional(readOnly = true)
    public DriverResponse getProfile(Long userId) {
        Driver driver = getDriverByUserId(userId);
        return DriverResponse.from(driver);
    }

    @Transactional
    public DriverResponse updateProfile(Long userId, String businessRegistrationNumber,
                                         String businessName, String driverLicenseNumber) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        Driver driver = driverRepository.findByUserId(userId).orElse(null);
        if (driver == null) {
            driver = Driver.builder()
                    .user(user)
                    .verificationStatus(Driver.VerificationStatus.PENDING)
                    .isActive(false)
                    .build();
            driverRepository.save(driver);
        }

        if (driverLicenseNumber != null && !driverLicenseNumber.isEmpty()) {
            driver.setDriverLicenseNumber(driverLicenseNumber);
        }

        // DriverGroup 처리
        DriverGroup driverGroup = user.getDriverGroup();
        if (driverGroup == null) {
            driverGroup = DriverGroup.builder()
                    .name(businessName != null ? businessName : user.getName() + " 운송")
                    .businessRegistrationNumber(businessRegistrationNumber)
                    .businessName(businessName)
                    .verificationStatus(DriverGroup.VerificationStatus.PENDING)
                    .status(DriverGroup.DriverGroupStatus.PENDING)
                    .build();
            driverGroupRepository.save(driverGroup);
            user.setDriverGroup(driverGroup);
            user.setOrgRole(User.OrgRole.MASTER);
            userRepository.save(user);
        } else {
            if (businessRegistrationNumber != null && !businessRegistrationNumber.isEmpty()) {
                driverGroup.setBusinessRegistrationNumber(businessRegistrationNumber);
            }
            if (businessName != null && !businessName.isEmpty()) {
                driverGroup.setBusinessName(businessName);
            }
        }

        log.info("Driver profile updated: userId={}", userId);
        return DriverResponse.from(driver);
    }

    @Transactional
    public DriverResponse updateLocation(Long userId, LocationUpdateRequest request) {
        Driver driver = getDriverByUserId(userId);

        driver.setLatitude(request.getLatitude());
        driver.setLongitude(request.getLongitude());
        driver.setLocationUpdatedAt(LocalDateTime.now());

        return DriverResponse.from(driver);
    }

    @Transactional
    public DriverResponse setActive(Long userId, boolean active) {
        Driver driver = getDriverByUserId(userId);

        if (active && driver.getVerificationStatus() != Driver.VerificationStatus.VERIFIED) {
            throw CustomException.badRequest("검증이 완료되지 않아 활동 상태로 변경할 수 없습니다");
        }

        driver.setIsActive(active);
        log.info("Driver active status changed: driverId={}, active={}", driver.getId(), active);

        return DriverResponse.from(driver);
    }

    @Transactional(readOnly = true)
    public List<DriverResponse> getPendingDrivers() {
        return driverRepository.findByVerificationStatus(Driver.VerificationStatus.PENDING)
                .stream()
                .map(DriverResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DriverResponse> getAllDrivers() {
        return driverRepository.findAll()
                .stream()
                .map(DriverResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DriverResponse> getApprovedDrivers() {
        return driverRepository.findByVerificationStatus(Driver.VerificationStatus.VERIFIED)
                .stream()
                .map(DriverResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DriverResponse> getApprovedDriversForCompany(Long companyId) {
        List<Driver> drivers = driverRepository.findByVerificationStatus(Driver.VerificationStatus.VERIFIED);

        // 회사별 장비 공급사 작업 횟수 조회
        Map<Long, Long> workCountMap = new HashMap<>();
        if (companyId != null) {
            List<Object[]> counts = dispatchMatchRepository.countCompletedByCompanyGroupByDriverGroup(companyId);
            for (Object[] row : counts) {
                Long driverGroupId = (Long) row[0];
                Long count = (Long) row[1];
                workCountMap.put(driverGroupId, count);
            }
        }

        List<DriverResponse> responses = drivers.stream()
                .map(driver -> {
                    Long dgId = driver.getUser().getDriverGroup() != null
                            ? driver.getUser().getDriverGroup().getId() : null;
                    int count = dgId != null ? workCountMap.getOrDefault(dgId, 0L).intValue() : 0;
                    return DriverResponse.from(driver, count);
                })
                .toList();

        // workCountWithCompany 내림차순 정렬
        return responses.stream()
                .sorted((a, b) -> (b.getWorkCountWithCompany() != null ? b.getWorkCountWithCompany() : 0)
                        - (a.getWorkCountWithCompany() != null ? a.getWorkCountWithCompany() : 0))
                .toList();
    }


    @Transactional
    public DriverResponse approveDriver(Long driverId, Long adminId) {
        return approveDriver(driverId, adminId, null);
    }

    @Transactional
    public DriverResponse approveDriver(Long driverId, Long adminId, List<String> allowedRegions) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        // 이미 승인된 장비 공급사 중복 승인 방지
        if (driver.getVerificationStatus() == Driver.VerificationStatus.VERIFIED) {
            throw CustomException.badRequest("이미 승인된 장비 공급사입니다");
        }

        driver.setVerificationStatus(Driver.VerificationStatus.VERIFIED);
        driver.setApprovedAt(LocalDateTime.now());
        driver.setApprovedBy(adminId);

        // 사용자 상태도 APPROVED로 변경
        driver.getUser().setStatus(User.UserStatus.APPROVED);

        // DriverGroup도 함께 승인 + 지역 필터 설정
        DriverGroup driverGroup = driver.getUser().getDriverGroup();
        if (driverGroup != null) {
            driverGroup.setVerificationStatus(DriverGroup.VerificationStatus.VERIFIED);
            driverGroup.setStatus(DriverGroup.DriverGroupStatus.APPROVED);
            driverGroup.setApprovedAt(LocalDateTime.now());
            driverGroup.setApprovedBy(adminId);
            if (allowedRegions != null && !allowedRegions.isEmpty()) {
                driverGroup.setAllowedRegionsList(allowedRegions);
            }
        }

        log.info("Driver approved: driverId={}, adminId={}, regions={}", driverId, adminId, allowedRegions);

        // 알림은 실패해도 승인 처리에 영향 없도록
        try {
            notificationService.notifyDriverApproved(driver);
        } catch (Exception e) {
            log.error("Failed to send approval notification: driverId={}", driverId, e);
        }

        return DriverResponse.from(driver);
    }

    @Transactional
    public DriverResponse updateAllowedRegions(Long driverId, List<String> allowedRegions) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));
        DriverGroup driverGroup = driver.getUser().getDriverGroup();
        if (driverGroup != null) {
            driverGroup.setAllowedRegionsList(allowedRegions);
        }
        log.info("Driver regions updated: driverId={}, regions={}", driverId, allowedRegions);
        return DriverResponse.from(driver);
    }

    @Transactional
    public DriverResponse rejectDriver(Long driverId, String reason) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        // 이미 거절된 장비 공급사 중복 방지
        if (driver.getVerificationStatus() == Driver.VerificationStatus.REJECTED) {
            throw CustomException.badRequest("이미 거절된 장비 공급사입니다");
        }

        driver.setVerificationStatus(Driver.VerificationStatus.REJECTED);
        driver.setVerificationMessage(reason);

        // 사용자 상태도 REJECTED로 변경
        driver.getUser().setStatus(User.UserStatus.REJECTED);

        // DriverGroup 상태도 함께 변경
        DriverGroup driverGroup = driver.getUser().getDriverGroup();
        if (driverGroup != null) {
            driverGroup.setVerificationStatus(DriverGroup.VerificationStatus.REJECTED);
        }

        log.info("Driver rejected: driverId={}, reason={}", driverId, reason);

        // 알림은 실패해도 거절 처리에 영향 없도록
        try {
            notificationService.notifyDriverRejected(driver, reason);
        } catch (Exception e) {
            log.error("Failed to send rejection notification: driverId={}", driverId, e);
        }

        return DriverResponse.from(driver);
    }

    @Transactional
    public DriverResponse updateDriverGrade(Long driverId, GradeUpdateRequest request, Long adminId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        Driver.DriverGrade previousGrade = driver.getGrade();
        Driver.DriverGrade newGrade = request.getGrade();

        if (previousGrade == newGrade) {
            return DriverResponse.from(driver);
        }

        // 등급 변경
        driver.setGrade(newGrade);

        // 등급 변경 이력 저장
        DriverGradeHistory history = DriverGradeHistory.builder()
                .driverId(driverId)
                .previousGrade(previousGrade != null ?
                        DriverGradeHistory.DriverGrade.valueOf(previousGrade.name()) : null)
                .newGrade(DriverGradeHistory.DriverGrade.valueOf(newGrade.name()))
                .reason(request.getReason())
                .changedBy(adminId)
                .build();

        gradeHistoryRepository.save(history);

        log.info("Driver grade updated: driverId={}, {} -> {}, adminId={}",
                driverId, previousGrade, newGrade, adminId);

        return DriverResponse.from(driver);
    }

    /**
     * MASTER가 소속 팀원 계정 생성
     */
    @Transactional
    public Map<String, Object> createTeamMember(Long masterId, CreateTeamMemberRequest request) {
        User master = userRepository.findById(masterId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (master.getOrgRole() != User.OrgRole.MASTER) {
            throw CustomException.forbidden("조직 관리자(MASTER)만 팀원을 생성할 수 있습니다");
        }

        DriverGroup group = master.getDriverGroup();
        if (group == null) {
            throw CustomException.badRequest("소속 운송사/팀이 없습니다");
        }

        // 전화번호 정규화
        String phone = request.getPhone().replaceAll("[^0-9]", "");

        // 전화번호 중복 체크
        if (userRepository.findByPhone(phone).isPresent()) {
            throw CustomException.conflict("이미 등록된 전화번호입니다");
        }

        // 이메일 자동 생성 (없으면)
        String email = request.getEmail();
        if (email == null || email.isBlank()) {
            email = phone + "@driver.local";
        }

        // 이메일 중복 체크
        if (userRepository.existsByEmail(email)) {
            throw CustomException.conflict("이미 등록된 이메일입니다");
        }

        String password = request.getPassword() != null && !request.getPassword().isEmpty()
                ? request.getPassword() : "11112222";

        // User 생성
        User user = User.builder()
                .email(email)
                .password(passwordEncoder.encode(password))
                .name(request.getName())
                .phone(phone)
                .role(User.UserRole.DRIVER)
                .status(User.UserStatus.APPROVED)
                .orgRole(User.OrgRole.SUB)
                .driverGroup(group)
                .isPasswordChangeRequired(true)
                .build();
        userRepository.save(user);

        // Driver 생성
        Driver driver = Driver.builder()
                .user(user)
                .verificationStatus(Driver.VerificationStatus.VERIFIED)
                .isActive(true)
                .grade(Driver.DriverGrade.GRADE_3)
                .approvedAt(LocalDateTime.now())
                .approvedBy(masterId)
                .build();
        driverRepository.save(driver);

        log.info("Team member created by MASTER: userId={}, driverId={}, masterId={}, groupId={}",
                user.getId(), driver.getId(), masterId, group.getId());

        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("id", user.getId());
        result.put("name", user.getName());
        result.put("phone", user.getPhone());
        result.put("email", email);
        result.put("password", password);
        result.put("orgRole", "SUB");
        return result;
    }

    /**
     * 관리자가 장비 공급사 계정 생성
     */
    @Transactional
    public DriverResponse createByAdmin(DriverCreateRequest request, Long adminId) {
        // 이메일 중복 체크
        if (userRepository.existsByEmail(request.getEmail())) {
            throw CustomException.conflict("이미 등록된 이메일입니다");
        }

        String password = request.getPassword() != null && !request.getPassword().isEmpty()
                ? request.getPassword()
                : "11112222";

        // User 생성
        User user = User.builder()
                .email(request.getEmail())
                .password(passwordEncoder.encode(password))
                .name(request.getName())
                .phone(request.getPhone())
                .role(User.UserRole.DRIVER)
                .status(User.UserStatus.APPROVED)
                .build();
        userRepository.save(user);

        // DriverGroup 생성
        DriverGroup driverGroup = DriverGroup.builder()
                .name(request.getName() + " 운송")
                .verificationStatus(DriverGroup.VerificationStatus.PENDING)
                .status(DriverGroup.DriverGroupStatus.APPROVED)
                .approvedAt(LocalDateTime.now())
                .approvedBy(adminId)
                .build();
        driverGroupRepository.save(driverGroup);

        user.setDriverGroup(driverGroup);
        user.setOrgRole(User.OrgRole.MASTER);
        userRepository.save(user);

        // Driver 생성
        Driver driver = Driver.builder()
                .user(user)
                .verificationStatus(Driver.VerificationStatus.VERIFIED)
                .isActive(false)
                .grade(Driver.DriverGrade.GRADE_3)
                .approvedAt(LocalDateTime.now())
                .approvedBy(adminId)
                .build();
        driverRepository.save(driver);

        // 장비 생성 (선택)
        if (request.getEquipmentType() != null && !request.getEquipmentType().isEmpty()) {
            try {
                Equipment.EquipmentType eqType = Equipment.EquipmentType.valueOf(request.getEquipmentType());
                Equipment equipment = Equipment.builder()
                        .driverGroup(driverGroup)
                        .type(eqType)
                        .model(request.getModel() != null ? request.getModel() : "")
                        .tonnage(request.getTonnage())
                        .maxHeight(request.getMaxHeight())
                        .vehicleNumber(request.getVehicleNumber())
                        .status(Equipment.EquipmentStatus.ACTIVE)
                        .build();
                equipmentRepository.save(equipment);
                log.info("Equipment created for driver: equipmentType={}, driverGroupId={}", eqType, driverGroup.getId());
            } catch (IllegalArgumentException e) {
                log.warn("Invalid equipment type: {}", request.getEquipmentType());
            }
        }

        log.info("Driver created by admin: userId={}, driverId={}, adminId={}", user.getId(), driver.getId(), adminId);

        return DriverResponse.from(driver, password);
    }

    private Driver getDriverByUserId(Long userId) {
        return driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사 정보를 찾을 수 없습니다. 먼저 장비 공급사 등록을 해주세요."));
    }

    private void updateVerificationStatus(Driver driver) {
        // 사업자등록증(DriverGroup)과 운전면허증(Driver) 모두 업로드 완료 시 검증 대기 상태로 변경
        DriverGroup driverGroup = driver.getUser().getDriverGroup();
        boolean hasBusinessImage = driverGroup != null && driverGroup.getBusinessRegistrationImage() != null;

        if (hasBusinessImage &&
            driver.getDriverLicenseImage() != null &&
            driver.getVerificationStatus() == Driver.VerificationStatus.PENDING) {

            driver.setVerificationStatus(Driver.VerificationStatus.VERIFYING);
            driver.setVerificationMessage("서류 검토 중입니다");
        }
    }

    @Transactional(readOnly = true)
    public Long getUserIdByDriverId(Long driverId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));
        return driver.getUser().getId();
    }
}
