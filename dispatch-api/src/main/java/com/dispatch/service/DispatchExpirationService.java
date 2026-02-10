package com.dispatch.service;

import com.dispatch.entity.DispatchRequest;
import com.dispatch.repository.DispatchRequestRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class DispatchExpirationService {

    private final DispatchRequestRepository dispatchRequestRepository;

    /**
     * 매일 자정에 실행: 작업일이 지난 OPEN/MATCHED 배차를 자동 취소
     */
    @Scheduled(cron = "0 0 0 * * *")
    @Transactional
    public void cancelExpiredDispatches() {
        LocalDate today = LocalDate.now();
        List<DispatchRequest> expired = dispatchRequestRepository.findExpiredDispatches(today);

        if (expired.isEmpty()) return;

        for (DispatchRequest dispatch : expired) {
            dispatch.setStatus(DispatchRequest.DispatchStatus.CANCELLED);
        }

        dispatchRequestRepository.saveAll(expired);
        log.info("만료 배차 {}건 자동 취소 처리 (workDate < {})", expired.size(), today);
    }
}
