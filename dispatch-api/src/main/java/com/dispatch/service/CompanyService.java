package com.dispatch.service;

import com.dispatch.dto.company.CompanyCreateRequest;
import com.dispatch.dto.company.CompanyRegisterRequest;
import com.dispatch.dto.company.CompanyResponse;
import com.dispatch.dto.company.CompanyUpdateRequest;
import com.dispatch.dto.verify.VerifyResponse;
import com.dispatch.entity.Company;
import com.dispatch.entity.Driver;
import com.dispatch.entity.HeadOffice;
import com.dispatch.entity.Partnership;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.CompanyRepository;
import com.dispatch.repository.DriverRepository;
import com.dispatch.repository.HeadOfficeRepository;
import com.dispatch.repository.PartnershipRepository;
import com.dispatch.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class CompanyService {

    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final DriverRepository driverRepository;
    private final HeadOfficeRepository headOfficeRepository;
    private final PartnershipRepository partnershipRepository;
    private final FileStorageService fileStorageService;
    private final VerifyService verifyService;
    private final PasswordEncoder passwordEncoder;
    private final NotificationService notificationService;

    /**
     * 설치 협력사 직접 회원가입
     */
    @Transactional
    public CompanyResponse register(CompanyRegisterRequest request) {
        // 사업자번호 중복 체크 (입력된 경우만)
        if (request.getBusinessNumber() != null && !request.getBusinessNumber().isBlank()) {
            if (companyRepository.existsByBusinessNumber(request.getBusinessNumber())) {
                throw CustomException.conflict("이미 등록된 사업자번호입니다");
            }
        }

        // 이메일 중복 체크
        if (userRepository.existsByEmail(request.getContactEmail())) {
            throw CustomException.conflict("이미 사용 중인 이메일입니다");
        }

        // 사업자등록번호 검증 (입력된 경우만)
        String verificationMessage = null;
        Company.VerificationStatus verificationStatus = Company.VerificationStatus.PENDING;

        if (request.getBusinessNumber() != null && !request.getBusinessNumber().isBlank()) {
            VerifyResponse verifyResult = verifyService.verifyBusinessRegistration(
                    request.getBusinessNumber().replaceAll("-", ""));

            if (verifyResult.getResult() == VerifyResponse.VerifyResult.INVALID) {
                verificationMessage = "사업자등록번호 검증 실패: " + verifyResult.getMessage();
                log.warn("Business registration verification failed: {}", verificationMessage);
            } else if (verifyResult.getResult() == VerifyResponse.VerifyResult.VALID) {
                verificationMessage = "사업자등록번호 검증 완료";
                verificationStatus = Company.VerificationStatus.VERIFIED;
            }
        }

        // 도메인 기반 원청 매칭
        HeadOffice headOffice = null;
        if (request.getDomain() != null && !request.getDomain().isBlank()) {
            headOffice = headOfficeRepository.findByDomain(request.getDomain().toLowerCase().trim())
                    .orElse(null);
        }
        // 기본 원청 연결 (SK쉴더스, id=1) - 원청 미매칭 시
        if (headOffice == null) {
            headOffice = headOfficeRepository.findById(1L).orElse(null);
        }

        // 회사 생성
        Company company = Company.builder()
                .name(request.getName())
                .businessNumber(request.getBusinessNumber() != null && !request.getBusinessNumber().isBlank() ? request.getBusinessNumber() : null)
                .representative(request.getRepresentative())
                .address(request.getAddress())
                .phone(request.getPhone())
                .contactName(request.getContactName())
                .contactEmail(request.getContactEmail())
                .contactPhone(request.getContactPhone())
                .status(Company.CompanyStatus.APPROVED)
                .verificationStatus(verificationStatus)
                .verificationMessage(verificationMessage)
                .warningCount(0)
                .approvedAt(LocalDateTime.now())
                .headOffice(headOffice)
                .build();

        companyRepository.save(company);

        // 원청이 있으면 Partnership 자동 생성
        if (headOffice != null) {
            Partnership partnership = Partnership.builder()
                    .headOffice(headOffice)
                    .company(company)
                    .status(Partnership.PartnershipStatus.ACTIVE)
                    .build();
            partnershipRepository.save(partnership);
            log.info("Partnership auto-created: headOfficeId={}, companyId={}", headOffice.getId(), company.getId());
        }

        // 담당자 사용자 계정 생성
        User user = User.builder()
                .email(request.getContactEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .name(request.getContactName())
                .phone(request.getContactPhone())
                .role(User.UserRole.COMPANY)
                .status(User.UserStatus.APPROVED)
                .orgRole(User.OrgRole.MASTER)
                .company(company)
                .headOffice(headOffice)
                .build();

        userRepository.save(user);
        company.getEmployees().add(user);

        log.info("Company registered: companyId={}, name={}, headOfficeId={}", company.getId(), company.getName(),
                headOffice != null ? headOffice.getId() : "none");

        return CompanyResponse.from(company);
    }

    /**
     * 관리자가 설치 협력사 생성
     */
    @Transactional
    public CompanyResponse createByAdmin(CompanyCreateRequest request, Long adminId) {
        // 사업자번호 중복 체크 (입력된 경우만)
        if (request.getBusinessNumber() != null && !request.getBusinessNumber().isBlank()) {
            if (companyRepository.existsByBusinessNumber(request.getBusinessNumber())) {
                throw CustomException.conflict("이미 등록된 사업자번호입니다");
            }
        }

        // 이메일 중복 체크
        if (userRepository.existsByEmail(request.getContactEmail())) {
            throw CustomException.conflict("이미 사용 중인 이메일입니다");
        }

        // 회사 생성 (관리자 생성이므로 바로 승인)
        Company company = Company.builder()
                .name(request.getName())
                .businessNumber(request.getBusinessNumber() != null && !request.getBusinessNumber().isBlank() ? request.getBusinessNumber() : null)
                .representative(request.getRepresentative())
                .address(request.getAddress())
                .phone(request.getPhone())
                .contactName(request.getContactName())
                .contactEmail(request.getContactEmail())
                .contactPhone(request.getContactPhone())
                .status(Company.CompanyStatus.APPROVED)
                .verificationStatus(Company.VerificationStatus.VERIFIED)
                .verificationMessage("관리자 직접 생성")
                .warningCount(0)
                .approvedAt(LocalDateTime.now())
                .approvedBy(adminId)
                .build();

        companyRepository.save(company);

        // 담당자 사용자 계정 생성
        String password = request.getPassword() != null && !request.getPassword().isEmpty()
                ? request.getPassword() : "11112222";

        User user = User.builder()
                .email(request.getContactEmail())
                .password(passwordEncoder.encode(password))
                .name(request.getContactName())
                .phone(request.getContactPhone())
                .role(User.UserRole.COMPANY)
                .status(User.UserStatus.APPROVED)
                .orgRole(User.OrgRole.MASTER)
                .company(company)
                .isPasswordChangeRequired(true)
                .build();

        userRepository.save(user);
        company.getEmployees().add(user);

        log.info("Company created by admin: companyId={}, adminId={}", company.getId(), adminId);

        return CompanyResponse.from(company);
    }

    /**
     * 설치 협력사 목록 조회
     */
    @Transactional(readOnly = true)
    public List<CompanyResponse> getAllCompanies() {
        return companyRepository.findAll()
                .stream()
                .map(this::enrichWithPreferredDriver)
                .toList();
    }

    /**
     * 원청 소속 설치 협력사 목록 조회
     */
    @Transactional(readOnly = true)
    public List<CompanyResponse> getCompaniesByHeadOffice(Long headOfficeId) {
        return companyRepository.findByHeadOfficeId(headOfficeId)
                .stream()
                .map(this::enrichWithPreferredDriver)
                .toList();
    }

    /**
     * 승인 대기 설치 협력사 목록
     */
    @Transactional(readOnly = true)
    public List<CompanyResponse> getPendingCompanies() {
        return companyRepository.findPendingCompanies()
                .stream()
                .map(this::enrichWithPreferredDriver)
                .toList();
    }

    /**
     * 설치 협력사 상세 조회
     */
    @Transactional(readOnly = true)
    public CompanyResponse getCompany(Long companyId) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));
        return enrichWithPreferredDriver(company);
    }

    /**
     * 설치 협력사 정보 수정
     */
    @Transactional
    public CompanyResponse updateCompany(Long companyId, CompanyUpdateRequest request) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));

        if (request.getName() != null) {
            company.setName(request.getName());
        }
        if (request.getRepresentative() != null) {
            company.setRepresentative(request.getRepresentative());
        }
        if (request.getAddress() != null) {
            company.setAddress(request.getAddress());
        }
        if (request.getPhone() != null) {
            company.setPhone(request.getPhone());
        }
        if (request.getContactName() != null) {
            company.setContactName(request.getContactName());
        }
        if (request.getContactEmail() != null) {
            company.setContactEmail(request.getContactEmail());
        }
        if (request.getContactPhone() != null) {
            company.setContactPhone(request.getContactPhone());
        }

        log.info("Company updated: companyId={}", companyId);

        return CompanyResponse.from(company);
    }

    /**
     * 설치 협력사 승인
     */
    @Transactional
    public CompanyResponse approveCompany(Long companyId, Long adminId) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));

        company.setStatus(Company.CompanyStatus.APPROVED);
        company.setApprovedAt(LocalDateTime.now());
        company.setApprovedBy(adminId);

        // 소속 직원들의 상태도 APPROVED로 변경
        company.getEmployees().forEach(user -> user.setStatus(User.UserStatus.APPROVED));

        log.info("Company approved: companyId={}, adminId={}", companyId, adminId);

        return CompanyResponse.from(company);
    }

    /**
     * 설치 협력사 거절
     */
    @Transactional
    public CompanyResponse rejectCompany(Long companyId, String reason) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));

        company.setVerificationStatus(Company.VerificationStatus.REJECTED);
        company.setVerificationMessage(reason);

        // 소속 직원들의 상태도 REJECTED로 변경
        company.getEmployees().forEach(user -> user.setStatus(User.UserStatus.REJECTED));

        log.info("Company rejected: companyId={}, reason={}", companyId, reason);

        return CompanyResponse.from(company);
    }

    /**
     * 사업자등록증 업로드
     */
    @Transactional
    public CompanyResponse uploadBusinessLicense(Long companyId, MultipartFile file) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));

        String filePath = fileStorageService.storeFile(file, "business-license");
        company.setBusinessLicenseImage(filePath);

        // 검증 상태 업데이트
        if (company.getVerificationStatus() == Company.VerificationStatus.PENDING) {
            company.setVerificationStatus(Company.VerificationStatus.VERIFYING);
            company.setVerificationMessage("서류 검토 중입니다");
        }

        log.info("Business license uploaded: companyId={}", companyId);

        return CompanyResponse.from(company);
    }

    /**
     * 설치 협력사 삭제 (퇴장)
     */
    @Transactional
    public void deleteCompany(Long companyId) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));

        company.setStatus(Company.CompanyStatus.BANNED);

        // 소속 직원들의 상태도 SUSPENDED로 변경
        company.getEmployees().forEach(user -> user.setStatus(User.UserStatus.SUSPENDED));

        log.info("Company banned: companyId={}", companyId);
    }

    /**
     * 사용자의 소속 설치 협력사 조회
     */
    @Transactional(readOnly = true)
    public CompanyResponse getMyCompany(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (user.getCompany() == null) {
            throw CustomException.notFound("소속된 설치 협력사가 없습니다");
        }

        return enrichWithPreferredDriver(user.getCompany());
    }

    /**
     * 설치 협력사 검색
     */
    @Transactional(readOnly = true)
    public List<CompanyResponse> searchCompanies(String keyword) {
        return companyRepository.searchByKeyword(keyword)
                .stream()
                .map(this::enrichWithPreferredDriver)
                .toList();
    }

    /**
     * 전담 장비 공급사 설정/변경/해제
     */
    @Transactional
    public CompanyResponse setPreferredDriver(Long companyId, Long driverId) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));

        if (driverId != null) {
            // 장비 공급사 존재 확인
            driverRepository.findById(driverId)
                    .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));
        }

        company.setPreferredDriverId(driverId);
        log.info("Preferred driver set: companyId={}, driverId={}", companyId, driverId);

        return enrichWithPreferredDriver(company);
    }

    /**
     * CompanyResponse에 전담 장비 공급사 정보 보강
     */
    private CompanyResponse enrichWithPreferredDriver(Company company) {
        if (company.getPreferredDriverId() == null) {
            return CompanyResponse.from(company);
        }
        try {
            Driver driver = driverRepository.findById(company.getPreferredDriverId()).orElse(null);
            if (driver != null && driver.getUser() != null) {
                String name = driver.getUser().getName();
                String phone = driver.getUser().getPhone();
                String address = driver.getUser().getDriverGroup() != null
                        ? driver.getUser().getDriverGroup().getAddress() : null;
                return CompanyResponse.from(company, name, phone, address);
            }
        } catch (Exception e) {
            log.warn("Failed to enrich preferred driver info: companyId={}, driverId={}", company.getId(), company.getPreferredDriverId(), e);
        }
        return CompanyResponse.from(company);
    }

    private String generateRandomPassword() {
        return java.util.UUID.randomUUID().toString().substring(0, 8);
    }
}
