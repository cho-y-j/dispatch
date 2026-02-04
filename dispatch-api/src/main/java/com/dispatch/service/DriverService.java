package com.dispatch.service;

import com.dispatch.dto.admin.GradeUpdateRequest;
import com.dispatch.dto.driver.DriverRegisterRequest;
import com.dispatch.dto.driver.DriverResponse;
import com.dispatch.dto.driver.DriverSearchResponse;
import com.dispatch.dto.driver.LocationUpdateRequest;
import com.dispatch.entity.Driver;
import com.dispatch.entity.DriverGradeHistory;
import com.dispatch.entity.Equipment;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DispatchMatchRepository;
import com.dispatch.repository.DriverGradeHistoryRepository;
import com.dispatch.repository.DriverRatingRepository;
import com.dispatch.repository.DriverRepository;
import com.dispatch.repository.EquipmentRepository;
import com.dispatch.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.dispatch.dto.verify.VerifyResponse;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class DriverService {

    private final DriverRepository driverRepository;
    private final UserRepository userRepository;
    private final EquipmentRepository equipmentRepository;
    private final DriverGradeHistoryRepository gradeHistoryRepository;
    private final DispatchMatchRepository dispatchMatchRepository;
    private final DriverRatingRepository driverRatingRepository;
    private final StorageService storageService;
    private final NotificationService notificationService;
    private final VerifyService verifyService;

    @Transactional
    public DriverResponse register(Long userId, DriverRegisterRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (user.getRole() != User.UserRole.DRIVER) {
            throw CustomException.badRequest("기사 역할의 사용자만 등록할 수 있습니다");
        }

        // 기존 기사 정보가 있으면 업데이트, 없으면 새로 생성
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

        if (isUpdate) {
            // 기존 기사 정보 업데이트
            driver.setBusinessRegistrationNumber(request.getBusinessRegistrationNumber());
            driver.setBusinessName(request.getBusinessName());
            driver.setDriverLicenseNumber(request.getDriverLicenseNumber());
            driver.setVerificationMessage(verificationMessage);
            log.info("Driver updated: userId={}, driverId={}", userId, driver.getId());
        } else {
            // 기사 정보 생성
            driver = Driver.builder()
                    .user(user)
                    .businessRegistrationNumber(request.getBusinessRegistrationNumber())
                    .businessName(request.getBusinessName())
                    .driverLicenseNumber(request.getDriverLicenseNumber())
                    .verificationStatus(Driver.VerificationStatus.PENDING)
                    .verificationMessage(verificationMessage)
                    .isActive(false)
                    .build();
            driverRepository.save(driver);
            log.info("Driver registered: userId={}, driverId={}", userId, driver.getId());
        }

        // 장비 정보 생성 (기존에 없는 경우)
        if (request.getEquipmentType() != null && driver.getEquipments().isEmpty()) {
            LocalDate registrationDate = null;
            if (request.getRegistrationDate() != null && !request.getRegistrationDate().isEmpty()) {
                try {
                    registrationDate = LocalDate.parse(request.getRegistrationDate());
                } catch (Exception e) {
                    log.warn("Failed to parse registration date: {}", request.getRegistrationDate());
                }
            }

            Equipment equipment = Equipment.builder()
                    .driver(driver)
                    .type(request.getEquipmentType())
                    .model(request.getEquipmentModel())
                    .tonnage(request.getTonnage())
                    .maxHeight(request.getMaxHeight())
                    .vehicleNumber(request.getVehicleNumber())
                    .productionYear(request.getProductionYear())
                    .registrationDate(registrationDate)
                    .status(Equipment.EquipmentStatus.ACTIVE)
                    .build();

            equipmentRepository.save(equipment);
            driver.getEquipments().add(equipment);
        }

        return toDriverResponse(driver);
    }

    @Transactional
    public DriverResponse uploadBusinessRegistration(Long userId, MultipartFile file) {
        Driver driver = getDriverByUserId(userId);

        String filePath = storageService.storeFile(file, "business-registration");
        driver.setBusinessRegistrationImage(filePath);

        // 검증 상태 업데이트
        updateVerificationStatus(driver);

        log.info("Business registration uploaded: driverId={}", driver.getId());

        return toDriverResponse(driver);
    }

    @Transactional
    public DriverResponse uploadDriverLicense(Long userId, MultipartFile file) {
        Driver driver = getDriverByUserId(userId);

        String filePath = storageService.storeFile(file, "driver-license");
        driver.setDriverLicenseImage(filePath);

        // 검증 상태 업데이트
        updateVerificationStatus(driver);

        log.info("Driver license uploaded: driverId={}", driver.getId());

        return toDriverResponse(driver);
    }

    @Transactional(readOnly = true)
    public DriverResponse getProfile(Long userId) {
        Driver driver = getDriverByUserId(userId);
        return toDriverResponse(driver);
    }

    @Transactional
    public DriverResponse updateLocation(Long userId, LocationUpdateRequest request) {
        Driver driver = getDriverByUserId(userId);

        driver.setLatitude(request.getLatitude());
        driver.setLongitude(request.getLongitude());
        driver.setLocationUpdatedAt(LocalDateTime.now());

        return toDriverResponse(driver);
    }

    @Transactional
    public DriverResponse setActive(Long userId, boolean active) {
        Driver driver = getDriverByUserId(userId);

        if (active && driver.getVerificationStatus() != Driver.VerificationStatus.VERIFIED) {
            throw CustomException.badRequest("검증이 완료되지 않아 활동 상태로 변경할 수 없습니다");
        }

        driver.setIsActive(active);
        log.info("Driver active status changed: driverId={}, active={}", driver.getId(), active);

        return toDriverResponse(driver);
    }

    @Transactional(readOnly = true)
    public List<DriverResponse> getPendingDrivers() {
        return driverRepository.findByVerificationStatus(Driver.VerificationStatus.PENDING)
                .stream()
                .map(this::toDriverResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DriverResponse> getAllDrivers() {
        return driverRepository.findAll()
                .stream()
                .map(this::toDriverResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DriverResponse> getApprovedDrivers() {
        return driverRepository.findByVerificationStatus(Driver.VerificationStatus.VERIFIED)
                .stream()
                .map(this::toDriverResponse)
                .toList();
    }

    @Transactional
    public DriverResponse approveDriver(Long driverId, Long adminId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        driver.setVerificationStatus(Driver.VerificationStatus.VERIFIED);
        driver.setApprovedAt(LocalDateTime.now());
        driver.setApprovedBy(adminId);

        // 사용자 상태도 APPROVED로 변경
        driver.getUser().setStatus(User.UserStatus.APPROVED);

        log.info("Driver approved: driverId={}, adminId={}", driverId, adminId);

        // 기사에게 승인 알림 전송
        notificationService.notifyDriverApproved(driver);

        return toDriverResponse(driver);
    }

    @Transactional
    public DriverResponse rejectDriver(Long driverId, String reason) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        driver.setVerificationStatus(Driver.VerificationStatus.REJECTED);
        driver.setVerificationMessage(reason);

        // 사용자 상태도 REJECTED로 변경
        driver.getUser().setStatus(User.UserStatus.REJECTED);

        log.info("Driver rejected: driverId={}, reason={}", driverId, reason);

        // 기사에게 거절 알림 전송
        notificationService.notifyDriverRejected(driver, reason);

        return toDriverResponse(driver);
    }

    @Transactional
    public DriverResponse updateDriverGrade(Long driverId, GradeUpdateRequest request, Long adminId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("기사를 찾을 수 없습니다"));

        Driver.DriverGrade previousGrade = driver.getGrade();
        Driver.DriverGrade newGrade = request.getGrade();

        if (previousGrade == newGrade) {
            return toDriverResponse(driver);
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

        return toDriverResponse(driver);
    }

    private Driver getDriverByUserId(Long userId) {
        return driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다. 먼저 기사 등록을 해주세요."));
    }

    private void updateVerificationStatus(Driver driver) {
        // 사업자등록증과 운전면허증 모두 업로드 완료 시 검증 대기 상태로 변경
        if (driver.getBusinessRegistrationImage() != null &&
            driver.getDriverLicenseImage() != null &&
            driver.getVerificationStatus() == Driver.VerificationStatus.PENDING) {

            driver.setVerificationStatus(Driver.VerificationStatus.VERIFYING);
            driver.setVerificationMessage("서류 검토 중입니다");
        }
    }

    private DriverResponse toDriverResponse(Driver driver) {
        DriverResponse response = DriverResponse.from(driver);

        // 파일 경로를 접근 가능한 URL로 변환
        response.setBusinessRegistrationImage(
                storageService.getFileUrl(driver.getBusinessRegistrationImage()));
        response.setDriverLicenseImage(
                storageService.getFileUrl(driver.getDriverLicenseImage()));

        return response;
    }

    /**
     * 기사 검색 (지정배차용)
     * 사업자명, 이름, 전화번호, 이메일로 검색
     */
    @Transactional(readOnly = true)
    public List<DriverSearchResponse> searchDrivers(String keyword, Long companyId) {
        if (keyword == null || keyword.trim().isEmpty()) {
            return new ArrayList<>();
        }

        String searchKeyword = keyword.trim().toLowerCase();

        // 승인된 기사만 검색
        List<Driver> allDrivers = driverRepository.findByVerificationStatus(Driver.VerificationStatus.VERIFIED);

        List<DriverSearchResponse> results = new ArrayList<>();

        for (Driver driver : allDrivers) {
            User user = driver.getUser();
            boolean matches = false;

            // 이름 검색
            if (user.getName() != null && user.getName().toLowerCase().contains(searchKeyword)) {
                matches = true;
            }
            // 이메일 검색
            if (!matches && user.getEmail() != null && user.getEmail().toLowerCase().contains(searchKeyword)) {
                matches = true;
            }
            // 전화번호 검색
            if (!matches && user.getPhone() != null && user.getPhone().contains(searchKeyword)) {
                matches = true;
            }
            // 사업자명 검색
            if (!matches && driver.getBusinessName() != null && driver.getBusinessName().toLowerCase().contains(searchKeyword)) {
                matches = true;
            }

            if (matches) {
                // 해당 발주처와 함께 작업한 횟수 계산
                Integer workCount = 0;
                if (companyId != null) {
                    workCount = dispatchMatchRepository.countCompletedByDriverIdAndCompanyId(driver.getId(), companyId);
                }

                // 평균 평점과 총 평가 수 조회
                Double avgRating = driverRatingRepository.getAverageRatingByDriverId(driver.getId());
                Integer totalRatings = driverRatingRepository.countByDriverId(driver.getId());

                results.add(DriverSearchResponse.builder()
                        .id(driver.getId())
                        .name(user.getName())
                        .businessName(driver.getBusinessName())
                        .email(user.getEmail())
                        .maskedPhone(DriverSearchResponse.maskPhone(user.getPhone()))
                        .averageRating(avgRating != null ? avgRating : 0.0)
                        .totalRatings(totalRatings != null ? totalRatings : 0)
                        .workCountWithCompany(workCount != null ? workCount : 0)
                        .build());
            }
        }

        // 함께 작업한 횟수가 많은 순으로 정렬
        results.sort((a, b) -> b.getWorkCountWithCompany().compareTo(a.getWorkCountWithCompany()));

        return results;
    }
}
