package com.dispatch.service;

import com.dispatch.dto.dispatch.WorkConfirmationRequest;
import com.dispatch.dto.dispatch.WorkConfirmationResponse;
import com.dispatch.entity.DispatchMatch;
import com.dispatch.entity.WorkConfirmation;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DispatchMatchRepository;
import com.dispatch.repository.DispatchRequestRepository;
import com.dispatch.repository.WorkConfirmationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Slf4j
@Service
@RequiredArgsConstructor
public class WorkConfirmationService {

    private final WorkConfirmationRepository workConfirmationRepository;
    private final DispatchMatchRepository dispatchMatchRepository;
    private final DispatchRequestRepository dispatchRequestRepository;
    private final PdfGenerationService pdfGenerationService;

    /**
     * 작업확인서 생성/수정
     */
    @Transactional
    public WorkConfirmationResponse createOrUpdate(Long dispatchId, WorkConfirmationRequest request) {
        DispatchMatch match = dispatchMatchRepository.findByRequest(
                dispatchRequestRepository.findById(dispatchId)
                        .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"))
        ).orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        WorkConfirmation wc = workConfirmationRepository.findByDispatchMatchId(match.getId())
                .orElse(WorkConfirmation.builder()
                        .dispatchMatch(match)
                        .build());

        // 필드 업데이트
        wc.setWorkDate(request.getWorkDate());
        wc.setCompanyName(request.getCompanyName());
        wc.setDriverName(request.getDriverName());
        wc.setVehicleNumber(request.getVehicleNumber());
        wc.setWorkContent(request.getWorkContent());
        wc.setRemarks(request.getRemarks());

        // 작업 시간
        wc.setMorningTime(request.getMorningTime());
        wc.setMorningHours(request.getMorningHours());
        wc.setAfternoonTime(request.getAfternoonTime());
        wc.setAfternoonHours(request.getAfternoonHours());
        wc.setOvertime(request.getOvertime());
        wc.setOvertimeHours(request.getOvertimeHours());
        wc.setNightTime(request.getNightTime());
        wc.setNightHours(request.getNightHours());

        // 총 시간 계산
        BigDecimal total = BigDecimal.ZERO;
        if (request.getMorningHours() != null) total = total.add(request.getMorningHours());
        if (request.getAfternoonHours() != null) total = total.add(request.getAfternoonHours());
        if (request.getOvertimeHours() != null) total = total.add(request.getOvertimeHours());
        if (request.getNightHours() != null) total = total.add(request.getNightHours());
        wc.setTotalHours(request.getTotalHours() != null ? request.getTotalHours() : total);

        // 현장확인자 서명
        if (request.getSiteManagerName() != null) {
            wc.setSiteManagerName(request.getSiteManagerName());
        }
        if (request.getSiteManagerSignature() != null && !request.getSiteManagerSignature().isEmpty()) {
            wc.setSiteManagerSignature(request.getSiteManagerSignature());
            wc.setSiteManagerSignedAt(LocalDateTime.now());
        }

        workConfirmationRepository.save(wc);
        log.info("Work confirmation saved: dispatchId={}, id={}", dispatchId, wc.getId());

        return WorkConfirmationResponse.from(wc);
    }

    /**
     * 작업확인서 조회
     */
    @Transactional(readOnly = true)
    public WorkConfirmationResponse get(Long dispatchId) {
        DispatchMatch match = dispatchMatchRepository.findByRequest(
                dispatchRequestRepository.findById(dispatchId)
                        .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"))
        ).orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        WorkConfirmation wc = workConfirmationRepository.findByDispatchMatchId(match.getId())
                .orElseThrow(() -> CustomException.notFound("작업확인서를 찾을 수 없습니다"));

        return WorkConfirmationResponse.from(wc);
    }

    /**
     * 작업확인서 존재 여부
     */
    @Transactional(readOnly = true)
    public boolean exists(Long dispatchId) {
        try {
            DispatchMatch match = dispatchMatchRepository.findByRequest(
                    dispatchRequestRepository.findById(dispatchId).orElse(null)
            ).orElse(null);
            if (match == null) return false;
            return workConfirmationRepository.existsByDispatchMatchId(match.getId());
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * 현장확인자 서명 추가 및 PDF 생성
     */
    @Transactional
    public WorkConfirmationResponse sign(Long dispatchId, String siteManagerName, String signature) {
        DispatchMatch match = dispatchMatchRepository.findByRequest(
                dispatchRequestRepository.findById(dispatchId)
                        .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"))
        ).orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        WorkConfirmation wc = workConfirmationRepository.findByDispatchMatchId(match.getId())
                .orElseThrow(() -> CustomException.notFound("작업확인서를 찾을 수 없습니다"));

        wc.setSiteManagerName(siteManagerName);
        wc.setSiteManagerSignature(signature);
        wc.setSiteManagerSignedAt(LocalDateTime.now());

        // PDF 생성 (using DispatchMatch-based work report)
        try {
            String pdfPath = pdfGenerationService.generateWorkReport(match);
            wc.setPdfPath(pdfPath);
            log.info("Work confirmation PDF generated: {}", pdfPath);
        } catch (Exception e) {
            log.error("Failed to generate PDF: {}", e.getMessage(), e);
        }

        workConfirmationRepository.save(wc);
        log.info("Work confirmation signed: dispatchId={}, siteManager={}", dispatchId, siteManagerName);

        return WorkConfirmationResponse.from(wc);
    }

    /**
     * PDF 재생성
     */
    @Transactional
    public WorkConfirmationResponse regeneratePdf(Long dispatchId) {
        DispatchMatch match = dispatchMatchRepository.findByRequest(
                dispatchRequestRepository.findById(dispatchId)
                        .orElseThrow(() -> CustomException.notFound("배차를 찾을 수 없습니다"))
        ).orElseThrow(() -> CustomException.notFound("매칭 정보를 찾을 수 없습니다"));

        WorkConfirmation wc = workConfirmationRepository.findByDispatchMatchId(match.getId())
                .orElseThrow(() -> CustomException.notFound("작업확인서를 찾을 수 없습니다"));

        try {
            String pdfPath = pdfGenerationService.generateWorkReport(match);
            wc.setPdfPath(pdfPath);
            workConfirmationRepository.save(wc);
            log.info("Work confirmation PDF regenerated: {}", pdfPath);
        } catch (Exception e) {
            log.error("Failed to regenerate PDF: {}", e.getMessage(), e);
            throw CustomException.badRequest("PDF 생성 실패: " + e.getMessage());
        }

        return WorkConfirmationResponse.from(wc);
    }
}
