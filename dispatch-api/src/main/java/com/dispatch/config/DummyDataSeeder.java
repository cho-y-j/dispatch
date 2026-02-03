package com.dispatch.config;

import com.dispatch.entity.*;
import com.dispatch.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * 통계/정산 테스트용 더미 데이터 시드 스크립트
 *
 * 안전 규칙:
 * - 기존 데이터 삭제 없이 추가만 수행
 * - 중복 방지를 위해 이메일/사업자번호 체크
 * - dev, docker 프로필에서만 실행
 *
 * 생성 데이터:
 * - 5개 발주처 (Company)
 * - 10명 기사 (Driver) - 주요 2명: '통계왕_김기사', '성실한_박기사'
 * - 100+ 배차 (지난달 ~ 오늘)
 * - 상태 분포: 80% COMPLETED/SIGNED, 10% CANCELLED, 10% OPEN/IN_PROGRESS
 */
@Slf4j
@Configuration
@RequiredArgsConstructor
public class DummyDataSeeder {

    private final PasswordEncoder passwordEncoder;
    private final Random random = new Random(42); // 재현 가능한 시드

    // 서울 주요 지역 주소
    private static final String[] ADDRESSES = {
            "서울특별시 강남구 테헤란로 123",
            "서울특별시 서초구 서초대로 456",
            "서울특별시 송파구 올림픽로 789",
            "서울특별시 영등포구 여의대로 321",
            "서울특별시 마포구 마포대로 654",
            "서울특별시 성동구 왕십리로 987",
            "서울특별시 용산구 이태원로 111",
            "서울특별시 중구 을지로 222",
            "서울특별시 종로구 종로 333",
            "서울특별시 광진구 능동로 444"
    };

    // 작업 설명
    private static final String[] WORK_DESCRIPTIONS = {
            "외벽 청소 및 유리창 작업",
            "간판 설치 작업",
            "에어컨 실외기 설치",
            "CCTV 설치 작업",
            "외벽 도장 작업",
            "조명 설치 작업",
            "통신 케이블 설치",
            "건물 외부 점검",
            "창문 교체 작업",
            "옥상 방수 작업"
    };

    @Bean
    @Profile({"dev", "docker"})
    @Order(2) // DataInitializer 이후 실행
    CommandLineRunner seedDummyData(
            UserRepository userRepository,
            CompanyRepository companyRepository,
            DriverRepository driverRepository,
            EquipmentRepository equipmentRepository,
            DispatchRequestRepository dispatchRequestRepository,
            DispatchMatchRepository dispatchMatchRepository
    ) {
        return args -> {
            log.info("===========================================");
            log.info("📊 더미 데이터 시딩 시작");
            log.info("⚠️  기존 데이터를 보존하며 더미 데이터를 추가합니다...");
            log.info("===========================================");

            // 1. 발주처 (Company) 생성
            List<Company> companies = createCompanies(companyRepository, userRepository);

            // 2. 기사 (Driver) 생성
            List<Driver> drivers = createDrivers(userRepository, driverRepository, equipmentRepository);

            // 3. 배차 데이터 생성
            createDispatches(companies, drivers, dispatchRequestRepository, dispatchMatchRepository);

            log.info("===========================================");
            log.info("✅ 더미 데이터 시딩 완료!");
            log.info("===========================================");
        };
    }

    /**
     * 5개 발주처 생성 (각 발주처당 직원 1명)
     */
    private List<Company> createCompanies(CompanyRepository companyRepository, UserRepository userRepository) {
        log.info("\n📦 발주처 생성 시작...");

        List<Company> companies = new ArrayList<>();
        String[][] companyData = {
                {"테스트건설(주)", "123-45-67890", "김건설", "test-company1@dispatch.com"},
                {"(주)스마트빌딩", "234-56-78901", "이스마트", "test-company2@dispatch.com"},
                {"그린에너지(주)", "345-67-89012", "박에너지", "test-company3@dispatch.com"},
                {"하이테크(주)", "456-78-90123", "최하이", "test-company4@dispatch.com"},
                {"블루스카이(주)", "567-89-01234", "정스카이", "test-company5@dispatch.com"}
        };

        for (int i = 0; i < companyData.length; i++) {
            String[] data = companyData[i];
            String businessNumber = data[1];
            String email = data[3];

            // 이미 존재하는지 체크
            if (companyRepository.existsByBusinessNumber(businessNumber)) {
                log.info("  - {} 이미 존재 (건너뜀)", data[0]);
                companyRepository.findByBusinessNumber(businessNumber)
                        .ifPresent(companies::add);
                continue;
            }

            // 직원(STAFF) 계정 생성
            User staff = User.builder()
                    .email(email)
                    .password(passwordEncoder.encode("test1234"))
                    .name(data[2])
                    .phone("010-" + String.format("%04d", 1000 + i) + "-" + String.format("%04d", 1000 + i))
                    .role(User.UserRole.STAFF)
                    .status(User.UserStatus.APPROVED)
                    .build();

            // 발주처 생성
            Company company = Company.builder()
                    .name(data[0])
                    .businessNumber(businessNumber)
                    .representative(data[2])
                    .address(ADDRESSES[i])
                    .phone("02-" + String.format("%04d", 1000 + i) + "-" + String.format("%04d", 1000 + i))
                    .contactName(data[2])
                    .contactEmail(email)
                    .contactPhone(staff.getPhone())
                    .status(Company.CompanyStatus.APPROVED)
                    .verificationStatus(Company.VerificationStatus.VERIFIED)
                    .approvedAt(LocalDateTime.now().minusDays(30))
                    .build();

            company = companyRepository.save(company);

            // 직원을 회사에 연결
            staff.setCompany(company);
            userRepository.save(staff);

            companies.add(company);
            log.info("  ✅ {} 생성 완료 (사업자번호: {})", data[0], businessNumber);
        }

        log.info("📦 발주처 생성 완료: {}개", companies.size());
        return companies;
    }

    /**
     * 10명 기사 생성 (2명 주요 기사: 통계왕_김기사, 성실한_박기사)
     */
    private List<Driver> createDrivers(UserRepository userRepository, DriverRepository driverRepository, EquipmentRepository equipmentRepository) {
        log.info("\n🚗 기사 생성 시작...");

        List<Driver> drivers = new ArrayList<>();

        // 기사 데이터: 이름, 이메일, 등급, 평점, 완료건수
        Object[][] driverData = {
                // 주요 기사 2명 (많은 배차 데이터)
                {"통계왕_김기사", "star-driver1@dispatch.com", Driver.DriverGrade.GRADE_1, 4.8, 45},
                {"성실한_박기사", "star-driver2@dispatch.com", Driver.DriverGrade.GRADE_1, 4.6, 38},
                // 일반 기사 8명
                {"열정_이기사", "driver3@dispatch.com", Driver.DriverGrade.GRADE_2, 4.2, 15},
                {"신입_최기사", "driver4@dispatch.com", Driver.DriverGrade.GRADE_3, 3.8, 8},
                {"베테랑_정기사", "driver5@dispatch.com", Driver.DriverGrade.GRADE_1, 4.5, 22},
                {"꼼꼼_한기사", "driver6@dispatch.com", Driver.DriverGrade.GRADE_2, 4.0, 12},
                {"빠른_윤기사", "driver7@dispatch.com", Driver.DriverGrade.GRADE_2, 4.1, 14},
                {"친절_강기사", "driver8@dispatch.com", Driver.DriverGrade.GRADE_2, 4.3, 18},
                {"안전_조기사", "driver9@dispatch.com", Driver.DriverGrade.GRADE_3, 3.9, 6},
                {"새벽_임기사", "driver10@dispatch.com", Driver.DriverGrade.GRADE_3, 3.7, 4}
        };

        for (int i = 0; i < driverData.length; i++) {
            Object[] data = driverData[i];
            String name = (String) data[0];
            String email = (String) data[1];
            Driver.DriverGrade grade = (Driver.DriverGrade) data[2];
            Double rating = (Double) data[3];
            Integer completedCount = (Integer) data[4];

            // 이미 존재하는지 체크
            if (userRepository.existsByEmail(email)) {
                log.info("  - {} 이미 존재 (건너뜀)", name);
                userRepository.findByEmail(email)
                        .flatMap(user -> driverRepository.findByUser(user))
                        .ifPresent(drivers::add);
                continue;
            }

            // 사용자 생성
            User user = User.builder()
                    .email(email)
                    .password(passwordEncoder.encode("test1234"))
                    .name(name)
                    .phone("010-" + String.format("%04d", 2000 + i) + "-" + String.format("%04d", 2000 + i))
                    .role(User.UserRole.DRIVER)
                    .status(User.UserStatus.APPROVED)
                    .build();
            user = userRepository.save(user);

            // 기사 프로필 생성
            Driver driver = Driver.builder()
                    .user(user)
                    .businessRegistrationNumber("111-22-" + String.format("%05d", 33000 + i))
                    .businessName(name + " 개인사업")
                    .driverLicenseNumber("11-" + String.format("%02d", 10 + i) + "-" + String.format("%06d", 100000 + i))
                    .verificationStatus(Driver.VerificationStatus.VERIFIED)
                    .latitude(37.5 + (random.nextDouble() * 0.1)) // 서울 좌표
                    .longitude(127.0 + (random.nextDouble() * 0.1))
                    .locationUpdatedAt(LocalDateTime.now())
                    .isActive(true)
                    .grade(grade)
                    .averageRating(rating)
                    .totalRatings(completedCount)
                    .totalCompletedDispatches(completedCount)
                    .warningCount(0)
                    .approvedAt(LocalDateTime.now().minusDays(60))
                    .build();
            driver = driverRepository.save(driver);

            // 장비 생성 (기사당 1-2개)
            createEquipmentForDriver(driver, equipmentRepository, i);

            drivers.add(driver);
            log.info("  ✅ {} 생성 완료 (등급: {}, 평점: {})", name, grade, rating);
        }

        log.info("🚗 기사 생성 완료: {}명", drivers.size());
        return drivers;
    }

    /**
     * 기사별 장비 생성
     */
    private void createEquipmentForDriver(Driver driver, EquipmentRepository equipmentRepository, int index) {
        // 고소작업차 또는 고소작업대 중 하나
        Equipment.EquipmentType type = (index % 2 == 0)
                ? Equipment.EquipmentType.HIGH_LIFT_TRUCK
                : Equipment.EquipmentType.AERIAL_PLATFORM;

        String[] tonnages = {"1~3.5톤", "5톤", "16톤이상"};
        Double[] heights = {7.0, 10.0, 12.0, 15.0};

        Equipment equipment = Equipment.builder()
                .driver(driver)
                .type(type)
                .model(type == Equipment.EquipmentType.HIGH_LIFT_TRUCK ? "현대 HD" : "JLG 시저")
                .tonnage(type == Equipment.EquipmentType.HIGH_LIFT_TRUCK ? tonnages[index % 3] : null)
                .maxHeight(type == Equipment.EquipmentType.AERIAL_PLATFORM ? heights[index % 4] : null)
                .vehicleNumber(String.format("%02d가 %04d", 10 + index, 1000 + index))
                .productionYear(2020 + (index % 5))
                .status(Equipment.EquipmentStatus.ACTIVE)
                .build();

        equipmentRepository.save(equipment);
    }

    /**
     * 배차 데이터 생성 (지난달 ~ 오늘)
     * 상태 분포: 80% COMPLETED/SIGNED, 10% CANCELLED, 10% OPEN/IN_PROGRESS
     */
    private void createDispatches(
            List<Company> companies,
            List<Driver> drivers,
            DispatchRequestRepository dispatchRequestRepository,
            DispatchMatchRepository dispatchMatchRepository
    ) {
        log.info("\n📋 배차 데이터 생성 시작...");

        if (companies.isEmpty() || drivers.isEmpty()) {
            log.warn("⚠️  발주처 또는 기사가 없어 배차 생성을 건너뜁니다.");
            return;
        }

        LocalDate today = LocalDate.now();
        LocalDate startDate = today.minusDays(35); // 약 한달 전부터

        int totalDispatches = 0;
        int completedCount = 0;
        int cancelledCount = 0;
        int pendingCount = 0;

        // 주요 기사 2명에게 집중 배차 (각 35건 이상)
        Driver mainDriver1 = drivers.get(0); // 통계왕_김기사
        Driver mainDriver2 = drivers.get(1); // 성실한_박기사

        // 주요 기사 1: 35건 배차
        for (int i = 0; i < 35; i++) {
            LocalDate workDate = startDate.plusDays(i);
            if (workDate.isAfter(today)) break;

            String status = getStatusByDistribution(i);
            createDispatch(
                    companies.get(i % companies.size()),
                    mainDriver1,
                    workDate,
                    status,
                    dispatchRequestRepository,
                    dispatchMatchRepository
            );
            totalDispatches++;
            if (status.equals("COMPLETED")) completedCount++;
            else if (status.equals("CANCELLED")) cancelledCount++;
            else pendingCount++;
        }

        // 주요 기사 2: 32건 배차
        for (int i = 0; i < 32; i++) {
            LocalDate workDate = startDate.plusDays(i);
            if (workDate.isAfter(today)) break;

            String status = getStatusByDistribution(i + 35);
            createDispatch(
                    companies.get((i + 1) % companies.size()),
                    mainDriver2,
                    workDate,
                    status,
                    dispatchRequestRepository,
                    dispatchMatchRepository
            );
            totalDispatches++;
            if (status.equals("COMPLETED")) completedCount++;
            else if (status.equals("CANCELLED")) cancelledCount++;
            else pendingCount++;
        }

        // 나머지 기사들: 각 5-15건
        for (int d = 2; d < drivers.size(); d++) {
            Driver driver = drivers.get(d);
            int dispatchCount = 5 + random.nextInt(11); // 5~15건

            for (int i = 0; i < dispatchCount; i++) {
                LocalDate workDate = startDate.plusDays(random.nextInt(35));
                if (workDate.isAfter(today)) continue;

                String status = getStatusByDistribution(totalDispatches);
                createDispatch(
                        companies.get(random.nextInt(companies.size())),
                        driver,
                        workDate,
                        status,
                        dispatchRequestRepository,
                        dispatchMatchRepository
                );
                totalDispatches++;
                if (status.equals("COMPLETED")) completedCount++;
                else if (status.equals("CANCELLED")) cancelledCount++;
                else pendingCount++;
            }
        }

        log.info("📋 배차 생성 완료:");
        log.info("  - 총 배차: {}건", totalDispatches);
        log.info("  - 완료: {}건 ({}%)", completedCount, (completedCount * 100 / totalDispatches));
        log.info("  - 취소: {}건 ({}%)", cancelledCount, (cancelledCount * 100 / totalDispatches));
        log.info("  - 진행중/대기: {}건 ({}%)", pendingCount, (pendingCount * 100 / totalDispatches));
    }

    /**
     * 상태 분포에 따라 상태 결정 (80% COMPLETED, 10% CANCELLED, 10% OPEN/IN_PROGRESS)
     */
    private String getStatusByDistribution(int index) {
        int mod = index % 10;
        if (mod < 8) return "COMPLETED";      // 80%
        else if (mod == 8) return "CANCELLED"; // 10%
        else return "PENDING";                 // 10%
    }

    /**
     * 개별 배차 생성
     */
    private void createDispatch(
            Company company,
            Driver driver,
            LocalDate workDate,
            String statusType,
            DispatchRequestRepository dispatchRequestRepository,
            DispatchMatchRepository dispatchMatchRepository
    ) {
        // 직원 찾기 (회사의 첫 번째 직원)
        User staff = company.getEmployees().isEmpty() ? null : company.getEmployees().get(0);
        if (staff == null) return;

        // 장비 타입 결정
        Equipment equipment = driver.getEquipments().isEmpty() ? null : driver.getEquipments().get(0);
        Equipment.EquipmentType equipmentType = (equipment != null)
                ? equipment.getType()
                : Equipment.EquipmentType.HIGH_LIFT_TRUCK;

        // 가격 결정 (15만 ~ 60만)
        BigDecimal price = BigDecimal.valueOf(150000 + random.nextInt(450000));

        // 작업 시간 (8시 ~ 16시)
        LocalTime workTime = LocalTime.of(8 + random.nextInt(8), 0);

        // DispatchRequest 상태 결정
        DispatchRequest.DispatchStatus requestStatus;
        DispatchMatch.MatchStatus matchStatus;

        switch (statusType) {
            case "COMPLETED":
                requestStatus = DispatchRequest.DispatchStatus.COMPLETED;
                matchStatus = DispatchMatch.MatchStatus.SIGNED;
                break;
            case "CANCELLED":
                requestStatus = DispatchRequest.DispatchStatus.CANCELLED;
                matchStatus = DispatchMatch.MatchStatus.CANCELLED;
                break;
            default: // PENDING
                if (workDate.isBefore(LocalDate.now())) {
                    // 과거 날짜면 IN_PROGRESS
                    requestStatus = DispatchRequest.DispatchStatus.IN_PROGRESS;
                    matchStatus = DispatchMatch.MatchStatus.WORKING;
                } else {
                    // 오늘 또는 미래면 OPEN/MATCHED
                    requestStatus = DispatchRequest.DispatchStatus.MATCHED;
                    matchStatus = DispatchMatch.MatchStatus.ACCEPTED;
                }
                break;
        }

        // DispatchRequest 생성
        DispatchRequest request = DispatchRequest.builder()
                .staff(staff)
                .company(company)
                .siteAddress(ADDRESSES[random.nextInt(ADDRESSES.length)])
                .siteDetail(String.format("%d층", 1 + random.nextInt(20)))
                .latitude(37.5 + (random.nextDouble() * 0.1))
                .longitude(127.0 + (random.nextDouble() * 0.1))
                .contactName(staff.getName())
                .contactPhone(staff.getPhone())
                .workDate(workDate)
                .workTime(workTime)
                .estimatedHours(1 + random.nextInt(4))
                .workDescription(WORK_DESCRIPTIONS[random.nextInt(WORK_DESCRIPTIONS.length)])
                .equipmentType(equipmentType)
                .minHeight(equipmentType == Equipment.EquipmentType.AERIAL_PLATFORM ? 7.0 + random.nextInt(8) : null)
                .price(price)
                .priceNegotiable(false)
                .status(requestStatus)
                .isUrgent(random.nextInt(10) == 0) // 10% 긴급
                .build();

        request = dispatchRequestRepository.save(request);

        // DispatchMatch 생성 (OPEN이 아닌 경우)
        if (requestStatus != DispatchRequest.DispatchStatus.OPEN) {
            LocalDateTime baseTime = workDate.atTime(workTime);

            DispatchMatch match = DispatchMatch.builder()
                    .request(request)
                    .driver(driver)
                    .equipment(equipment)
                    .matchedAt(baseTime.minusHours(2))
                    .finalPrice(price)
                    .status(matchStatus)
                    .build();

            // 상태에 따라 시간 기록 추가
            if (matchStatus == DispatchMatch.MatchStatus.SIGNED ||
                matchStatus == DispatchMatch.MatchStatus.COMPLETED ||
                matchStatus == DispatchMatch.MatchStatus.WORKING) {
                match.setDepartedAt(baseTime.minusMinutes(30));
                match.setArrivedAt(baseTime);
                match.setWorkStartedAt(baseTime.plusMinutes(10));
            }

            if (matchStatus == DispatchMatch.MatchStatus.SIGNED ||
                matchStatus == DispatchMatch.MatchStatus.COMPLETED) {
                match.setCompletedAt(baseTime.plusHours(2));
            }

            if (matchStatus == DispatchMatch.MatchStatus.SIGNED) {
                match.setDriverSignature("data:image/png;base64,DUMMY_SIGNATURE");
                match.setDriverSignedAt(baseTime.plusHours(2).plusMinutes(5));
                match.setClientSignature("data:image/png;base64,DUMMY_CLIENT_SIGNATURE");
                match.setClientName("현장담당자");
                match.setClientSignedAt(baseTime.plusHours(2).plusMinutes(10));
                match.setCompanyConfirmed(true);
            }

            dispatchMatchRepository.save(match);
        }
    }
}
