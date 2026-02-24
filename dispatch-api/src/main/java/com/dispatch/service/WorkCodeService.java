package com.dispatch.service;

import com.dispatch.dto.workcode.WorkCodeCreateRequest;
import com.dispatch.dto.workcode.WorkCodeResponse;
import com.dispatch.entity.*;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.CompanyRepository;
import com.dispatch.repository.PartnershipRepository;
import com.dispatch.repository.UserRepository;
import com.dispatch.repository.WorkCodeRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class WorkCodeService {

    private final WorkCodeRepository workCodeRepository;
    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final PartnershipRepository partnershipRepository;

    // O와 0 제외한 문자셋 (34자)
    private static final String CODE_CHARS = "ABCDEFGHIJKLMNPQRSTUVWXYZ123456789";
    private static final int CODE_LENGTH = 4;
    private static final int MAX_RETRY = 10;
    private static final SecureRandom RANDOM = new SecureRandom();

    @Transactional
    public WorkCodeResponse createWorkCode(Long userId, WorkCodeCreateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (user.getHeadOffice() == null) {
            throw CustomException.forbidden("원청 소속이 아닙니다");
        }

        HeadOffice headOffice = user.getHeadOffice();

        // targetCompanyId 검증 (지정된 경우)
        Company targetCompany = null;
        if (request.getTargetCompanyId() != null) {
            targetCompany = companyRepository.findById(request.getTargetCompanyId())
                    .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));

            // 파트너십 검증
            boolean hasPartnership = partnershipRepository.existsByHeadOfficeIdAndCompanyIdAndStatus(
                    headOffice.getId(), targetCompany.getId(), Partnership.PartnershipStatus.ACTIVE);
            if (!hasPartnership) {
                throw CustomException.badRequest("해당 설치 협력사와 계약 관계가 없습니다");
            }
        }

        // 코드: 수기 입력 또는 자동 생성
        String code;
        if (request.getCode() != null && !request.getCode().isBlank()) {
            code = request.getCode().trim().toUpperCase();
            if (workCodeRepository.existsByCode(code)) {
                throw CustomException.conflict("이미 존재하는 코드입니다: " + code);
            }
        } else {
            code = generateUniqueCode(headOffice);
        }

        WorkCode workCode = WorkCode.builder()
                .code(code)
                .headOffice(headOffice)
                .targetCompany(targetCompany)
                .workDate(request.getWorkDate())
                .workTime(request.getWorkTime())
                .siteAddress(request.getSiteAddress())
                .siteDetail(request.getSiteDetail())
                .equipmentType(request.getEquipmentType())
                .equipmentHeight(request.getEquipmentHeight())
                .price(request.getPrice())
                .workDescription(request.getWorkDescription())
                .status(WorkCode.WorkCodeStatus.AVAILABLE)
                .build();

        workCodeRepository.save(workCode);
        log.info("Work code created: {} by user: {}", code, user.getEmail());

        return WorkCodeResponse.from(workCode);
    }

    @Transactional(readOnly = true)
    public List<WorkCodeResponse> getWorkCodes(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (user.getHeadOffice() == null) {
            throw CustomException.forbidden("원청 소속이 아닙니다");
        }

        return workCodeRepository.findByHeadOfficeIdOrderByCreatedAtDesc(user.getHeadOffice().getId())
                .stream()
                .map(WorkCodeResponse::from)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public WorkCodeResponse getWorkCodeByCode(String code) {
        WorkCode workCode = workCodeRepository.findByCode(code)
                .orElseThrow(() -> CustomException.notFound("작업 코드를 찾을 수 없습니다"));

        return WorkCodeResponse.from(workCode);
    }

    @Transactional
    public void deleteWorkCode(Long userId, Long workCodeId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        WorkCode workCode = workCodeRepository.findById(workCodeId)
                .orElseThrow(() -> CustomException.notFound("작업 코드를 찾을 수 없습니다"));

        if (user.getHeadOffice() == null || !workCode.getHeadOffice().getId().equals(user.getHeadOffice().getId())) {
            throw CustomException.forbidden("삭제 권한이 없습니다");
        }

        if (workCode.getStatus() != WorkCode.WorkCodeStatus.AVAILABLE) {
            throw CustomException.badRequest("사용 가능한 상태의 코드만 삭제할 수 있습니다");
        }

        workCodeRepository.delete(workCode);
        log.info("Work code deleted: {} by user: {}", workCode.getCode(), user.getEmail());
    }

    private String generateUniqueCode(HeadOffice headOffice) {
        String prefix = headOffice.getCodePrefix() != null ? headOffice.getCodePrefix() : "WC";

        for (int i = 0; i < MAX_RETRY; i++) {
            StringBuilder sb = new StringBuilder(prefix).append("-");
            for (int j = 0; j < CODE_LENGTH; j++) {
                sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            String code = sb.toString();
            if (!workCodeRepository.existsByCode(code)) {
                return code;
            }
        }
        throw CustomException.serverError("코드 생성에 실패했습니다. 다시 시도해주세요.");
    }
}
