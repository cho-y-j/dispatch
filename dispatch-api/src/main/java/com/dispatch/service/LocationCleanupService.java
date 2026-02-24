package com.dispatch.service;

import com.dispatch.repository.DriverRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Slf4j
@Service
@RequiredArgsConstructor
public class LocationCleanupService {

    private final DriverRepository driverRepository;

    /**
     * 매일 새벽 3시: 30일 이상 위치 미갱신 장비 공급사의 위치정보 파기
     * (위치정보법 제24조 - 위치정보 파기 의무)
     */
    @Scheduled(cron = "0 0 3 * * *")
    @Transactional
    public void cleanupStaleLocations() {
        LocalDateTime threshold = LocalDateTime.now().minusDays(30);
        int count = driverRepository.clearStaleLocations(threshold);
        if (count > 0) {
            log.info("위치정보 자동 파기: {}건 처리 (기준: {}일 미갱신)", count, 30);
        }
    }
}
