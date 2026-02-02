package com.dispatch.config;

import com.dispatch.entity.Equipment;
import com.dispatch.entity.PriceTable;
import com.dispatch.entity.User;
import com.dispatch.repository.PriceTableRepository;
import com.dispatch.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;

@Slf4j
@Configuration
@RequiredArgsConstructor
public class DataInitializer {

    private final PasswordEncoder passwordEncoder;

    @Bean
    @Profile({"dev", "docker"})
    CommandLineRunner initData(UserRepository userRepository, PriceTableRepository priceTableRepository) {
        return args -> {
            // 관리자 계정이 없으면 생성
            if (!userRepository.existsByEmail("admin@dispatch.com")) {
                User admin = User.builder()
                        .email("admin@dispatch.com")
                        .password(passwordEncoder.encode("admin123"))
                        .name("관리자")
                        .phone("010-0000-0000")
                        .role(User.UserRole.ADMIN)
                        .status(User.UserStatus.APPROVED)
                        .build();

                userRepository.save(admin);
                log.info("===========================================");
                log.info("Admin user created:");
                log.info("  Email: admin@dispatch.com");
                log.info("  Password: admin123");
                log.info("===========================================");
            }

            // 테스트용 직원 계정
            if (!userRepository.existsByEmail("staff@dispatch.com")) {
                User staff = User.builder()
                        .email("staff@dispatch.com")
                        .password(passwordEncoder.encode("staff123"))
                        .name("직원")
                        .phone("010-1111-1111")
                        .role(User.UserRole.STAFF)
                        .status(User.UserStatus.APPROVED)
                        .build();

                userRepository.save(staff);
                log.info("Staff user created: staff@dispatch.com / staff123");
            }

            // 단가표 초기 데이터
            initializePriceTables(priceTableRepository);
        };
    }

    private void initializePriceTables(PriceTableRepository priceTableRepository) {
        // 이미 데이터가 있으면 스킵
        if (priceTableRepository.count() > 0) {
            log.info("Price tables already initialized, skipping...");
            return;
        }

        log.info("Initializing price tables...");

        // ========== 고소작업대 (AERIAL_PLATFORM) - 일 기준 ==========
        // meter: 7, 10, 12, 15
        // day: 1, 2, 3, 4
        int[][] aerialPrices = {
                // 1일, 2일, 3일, 4일
                {185000, 250000, 350000, 450000},  // 7m
                {205000, 270000, 370000, 470000},  // 10m
                {225000, 290000, 390000, 490000},  // 12m
                {300000, 365000, 465000, 565000},  // 15m
        };
        int[] meters = {7, 10, 12, 15};

        for (int i = 0; i < meters.length; i++) {
            for (int day = 1; day <= 4; day++) {
                PriceTable price = PriceTable.builder()
                        .equipmentType(Equipment.EquipmentType.AERIAL_PLATFORM)
                        .meter(meters[i])
                        .durationType(PriceTable.DurationType.DAY)
                        .durationValue(day)
                        .basePrice(BigDecimal.valueOf(aerialPrices[i][day - 1]))
                        .isActive(true)
                        .build();
                priceTableRepository.save(price);
            }
        }
        log.info("  - AERIAL_PLATFORM prices initialized: {} rows", meters.length * 4);

        // ========== 고소작업차 (HIGH_LIFT_TRUCK) - 시간 기준 ==========
        // tonnage: "1~3.5톤", "5톤", "16톤이상"
        // hour: 1~8
        int[][] truckPrices = {
                // 1h, 2h, 3h, 4h, 5h, 6h, 7h, 8h
                {150000, 200000, 250000, 300000, 350000, 400000, 450000, 500000},  // 1~3.5톤
                {240000, 290000, 340000, 340000, 390000, 440000, 490000, 490000},  // 5톤
                {600000, 700000, 800000, 800000, 900000, 1000000, 1100000, 1100000},  // 16톤이상
        };
        String[] tonnages = {"1~3.5톤", "5톤", "16톤이상"};

        for (int i = 0; i < tonnages.length; i++) {
            for (int hour = 1; hour <= 8; hour++) {
                PriceTable price = PriceTable.builder()
                        .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                        .tonnage(tonnages[i])
                        .durationType(PriceTable.DurationType.HOUR)
                        .durationValue(hour)
                        .basePrice(BigDecimal.valueOf(truckPrices[i][hour - 1]))
                        .isActive(true)
                        .build();
                priceTableRepository.save(price);
            }
        }
        log.info("  - HIGH_LIFT_TRUCK prices initialized: {} rows", tonnages.length * 8);

        log.info("Price tables initialization completed!");
    }
}
