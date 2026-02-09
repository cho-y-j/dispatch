package com.dispatch.controller;

import com.dispatch.dto.dispatch.WorkConfirmationRequest;
import com.dispatch.dto.dispatch.WorkConfirmationResponse;
import com.dispatch.service.WorkConfirmationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/api/dispatches/{dispatchId}/work-confirmation")
@RequiredArgsConstructor
public class WorkConfirmationController {

    private final WorkConfirmationService workConfirmationService;

    /**
     * 작업확인서 생성/수정
     */
    @PostMapping
    public ResponseEntity<WorkConfirmationResponse> createOrUpdate(
            @PathVariable Long dispatchId,
            @Valid @RequestBody WorkConfirmationRequest request) {
        log.info("Create/Update work confirmation: dispatchId={}", dispatchId);
        return ResponseEntity.ok(workConfirmationService.createOrUpdate(dispatchId, request));
    }

    /**
     * 작업확인서 조회
     */
    @GetMapping
    public ResponseEntity<WorkConfirmationResponse> get(@PathVariable Long dispatchId) {
        return ResponseEntity.ok(workConfirmationService.get(dispatchId));
    }

    /**
     * 작업확인서 존재 여부
     */
    @GetMapping("/exists")
    public ResponseEntity<Map<String, Boolean>> exists(@PathVariable Long dispatchId) {
        boolean exists = workConfirmationService.exists(dispatchId);
        return ResponseEntity.ok(Map.of("exists", exists));
    }

    /**
     * 현장확인자 서명 (PDF 자동 생성)
     */
    @PostMapping("/sign")
    public ResponseEntity<WorkConfirmationResponse> sign(
            @PathVariable Long dispatchId,
            @RequestBody Map<String, String> request) {
        String siteManagerName = request.get("siteManagerName");
        String signature = request.get("signature");
        log.info("Sign work confirmation: dispatchId={}, siteManager={}", dispatchId, siteManagerName);
        return ResponseEntity.ok(workConfirmationService.sign(dispatchId, siteManagerName, signature));
    }

    /**
     * PDF 재생성
     */
    @PostMapping("/regenerate-pdf")
    public ResponseEntity<WorkConfirmationResponse> regeneratePdf(@PathVariable Long dispatchId) {
        log.info("Regenerate PDF: dispatchId={}", dispatchId);
        return ResponseEntity.ok(workConfirmationService.regeneratePdf(dispatchId));
    }
}
