package com.dispatch.service;

import com.dispatch.dto.team.*;
import com.dispatch.entity.Company;
import com.dispatch.entity.Team;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.CompanyRepository;
import com.dispatch.repository.TeamRepository;
import com.dispatch.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class TeamService {

    private final TeamRepository teamRepository;
    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public TeamResponse createTeam(User currentUser, TeamCreateRequest request) {
        Company company;

        if (isAdminLike(currentUser) && request.getCompanyId() != null) {
            company = companyRepository.findById(request.getCompanyId())
                    .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));
        } else {
            company = currentUser.getCompany();
            if (company == null) {
                throw CustomException.badRequest("소속 회사가 없습니다");
            }
        }

        if (teamRepository.existsByNameAndCompanyId(request.getName(), company.getId())) {
            throw CustomException.conflict("같은 이름의 팀이 이미 존재합니다");
        }

        Team team = Team.builder()
                .name(request.getName())
                .code(request.getCode())
                .description(request.getDescription())
                .company(company)
                .createdBy(currentUser.getId())
                .build();

        teamRepository.save(team);
        log.info("팀 생성: {} (company={}, by={})", team.getName(), company.getId(), currentUser.getEmail());

        return TeamResponse.from(team);
    }

    @Transactional(readOnly = true)
    public List<TeamResponse> getTeams(User currentUser) {
        Company company = currentUser.getCompany();
        if (company == null) {
            throw CustomException.badRequest("소속 회사가 없습니다");
        }

        return teamRepository.findByCompanyIdOrderByCreatedAtAsc(company.getId())
                .stream()
                .map(TeamResponse::fromWithMembers)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TeamResponse> getTeamsByCompanyId(Long companyId) {
        return teamRepository.findByCompanyIdOrderByCreatedAtAsc(companyId)
                .stream()
                .map(TeamResponse::fromWithMembers)
                .toList();
    }

    @Transactional(readOnly = true)
    public TeamResponse getTeam(Long teamId, User currentUser) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> CustomException.notFound("팀을 찾을 수 없습니다"));

        validateAccess(team, currentUser);
        return TeamResponse.fromWithMembers(team);
    }

    @Transactional
    public TeamResponse updateTeam(Long teamId, TeamCreateRequest request, User currentUser) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> CustomException.notFound("팀을 찾을 수 없습니다"));

        validateAccess(team, currentUser);

        if (!team.getName().equals(request.getName())
                && teamRepository.existsByNameAndCompanyId(request.getName(), team.getCompany().getId())) {
            throw CustomException.conflict("같은 이름의 팀이 이미 존재합니다");
        }

        team.setName(request.getName());
        team.setCode(request.getCode());
        team.setDescription(request.getDescription());

        log.info("팀 수정: {} (id={}, by={})", team.getName(), team.getId(), currentUser.getEmail());
        return TeamResponse.from(team);
    }

    @Transactional
    public void deleteTeam(Long teamId, User currentUser) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> CustomException.notFound("팀을 찾을 수 없습니다"));

        validateAccess(team, currentUser);

        if (team.getMembers() != null && !team.getMembers().isEmpty()) {
            throw CustomException.badRequest("멤버가 있는 팀은 삭제할 수 없습니다. 멤버를 먼저 이동하세요.");
        }

        teamRepository.delete(team);
        log.info("팀 삭제: {} (id={}, by={})", team.getName(), team.getId(), currentUser.getEmail());
    }

    @Transactional
    public TeamMemberResponse createMember(Long teamId, TeamMemberCreateRequest request, User currentUser) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> CustomException.notFound("팀을 찾을 수 없습니다"));

        validateAccess(team, currentUser);

        String[] resolved = resolveIdentifier(request.getIdentifier());
        String email = resolved[0];
        String phone = resolved[1];

        if (userRepository.existsByEmail(email)) {
            throw CustomException.conflict("이미 등록된 이메일/전화번호입니다: " + request.getIdentifier());
        }
        if (phone != null && !phone.isEmpty() && userRepository.existsByPhone(phone)) {
            throw CustomException.conflict("이미 등록된 전화번호입니다: " + request.getIdentifier());
        }

        User.OrgRole orgRole = request.getOrgRole() != null ? request.getOrgRole() : User.OrgRole.SUB;

        User member = User.builder()
                .email(email)
                .password(passwordEncoder.encode(request.getPassword()))
                .name(request.getName())
                .phone(phone != null ? phone : "tmp_" + System.currentTimeMillis())
                .role(User.UserRole.COMPANY)
                .status(User.UserStatus.APPROVED)
                .orgRole(orgRole)
                .team(team)
                .company(team.getCompany())
                .headOffice(team.getCompany().getHeadOffice())
                .isPasswordChangeRequired(true)
                .build();

        userRepository.save(member);
        log.info("팀원 생성: {} → 팀 {} (identifier={}, by={})", member.getName(), team.getName(), request.getIdentifier(), currentUser.getEmail());

        return TeamMemberResponse.from(member);
    }

    @Transactional
    public void removeMember(Long teamId, Long userId, User currentUser) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> CustomException.notFound("팀을 찾을 수 없습니다"));

        validateAccess(team, currentUser);

        User member = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (member.getTeam() == null || !member.getTeam().getId().equals(teamId)) {
            throw CustomException.badRequest("해당 팀의 멤버가 아닙니다");
        }

        member.setTeam(null);
        log.info("팀원 제거: {} ← 팀 {} (by={})", member.getName(), team.getName(), currentUser.getEmail());
    }

    @Transactional
    public TeamMemberResponse transferMember(Long userId, TransferRequest request, User currentUser) {
        User member = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        Team toTeam = teamRepository.findById(request.getToTeamId())
                .orElseThrow(() -> CustomException.notFound("이동할 팀을 찾을 수 없습니다"));

        validateAccess(toTeam, currentUser);

        String fromTeamName = member.getTeam() != null ? member.getTeam().getName() : "미배정";
        member.setTeam(toTeam);

        log.info("팀 이동: {} ({} → {}, by={})", member.getName(), fromTeamName, toTeam.getName(), currentUser.getEmail());
        return TeamMemberResponse.from(member);
    }

    @Transactional
    public TeamMemberResponse createCompanyMember(Long companyId, TeamMemberCreateRequest request) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));

        String[] resolved = resolveIdentifier(request.getIdentifier());
        String email = resolved[0];
        String phone = resolved[1];

        if (userRepository.existsByEmail(email)) {
            throw CustomException.conflict("이미 등록된 이메일/전화번호입니다: " + request.getIdentifier());
        }
        if (phone != null && !phone.isEmpty() && userRepository.existsByPhone(phone)) {
            throw CustomException.conflict("이미 등록된 전화번호입니다: " + request.getIdentifier());
        }

        User.OrgRole orgRole = request.getOrgRole() != null ? request.getOrgRole() : User.OrgRole.SUB;

        User member = User.builder()
                .email(email)
                .password(passwordEncoder.encode(request.getPassword()))
                .name(request.getName())
                .phone(phone != null ? phone : "tmp_" + System.currentTimeMillis())
                .role(User.UserRole.COMPANY)
                .status(User.UserStatus.APPROVED)
                .orgRole(orgRole)
                .team(null)
                .company(company)
                .headOffice(company.getHeadOffice())
                .isPasswordChangeRequired(true)
                .build();

        userRepository.save(member);
        log.info("회사 멤버 생성 (미배정): {} → company {} (identifier={})", member.getName(), company.getName(), request.getIdentifier());

        return TeamMemberResponse.from(member);
    }

    @Transactional
    public BulkMemberCreateResponse createBulkMembers(Long companyId, BulkMemberCreateRequest request, User currentUser) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> CustomException.notFound("설치 협력사를 찾을 수 없습니다"));

        List<BulkMemberCreateResponse.BulkResultItem> results = new ArrayList<>();
        int successCount = 0;
        int skippedCount = 0;
        int failCount = 0;

        for (BulkMemberCreateRequest.BulkMemberItem item : request.getMembers()) {
            try {
                String[] resolved = resolveIdentifier(item.getIdentifier());
                String email = resolved[0];
                String phone = resolved[1];

                // 중복 체크 → 스킵 (같은 엑셀 재사용 지원)
                if (userRepository.existsByEmail(email)) {
                    skippedCount++;
                    results.add(BulkMemberCreateResponse.BulkResultItem.builder()
                            .name(item.getName()).identifier(item.getIdentifier())
                            .success(true).error("이미 등록됨 (스킵)").build());
                    continue;
                }
                if (phone != null && !phone.isEmpty() && userRepository.existsByPhone(phone)) {
                    skippedCount++;
                    results.add(BulkMemberCreateResponse.BulkResultItem.builder()
                            .name(item.getName()).identifier(item.getIdentifier())
                            .success(true).error("이미 등록됨 (스킵)").build());
                    continue;
                }

                // 팀 매칭 (코드 우선, 없으면 이름으로)
                Team team = null;
                if (item.getTeamCode() != null && !item.getTeamCode().isBlank()) {
                    team = teamRepository.findByCodeAndCompanyId(item.getTeamCode(), company.getId())
                            .orElse(null);
                }
                if (team == null && item.getTeamName() != null && !item.getTeamName().isBlank()) {
                    final String teamCode = item.getTeamCode();
                    team = teamRepository.findByNameAndCompanyId(item.getTeamName(), company.getId())
                            .orElseGet(() -> {
                                Team newTeam = Team.builder()
                                        .name(item.getTeamName())
                                        .code(teamCode != null && !teamCode.isBlank() ? teamCode : null)
                                        .company(company)
                                        .createdBy(currentUser.getId())
                                        .build();
                                teamRepository.save(newTeam);
                                log.info("일괄 등록 중 팀 자동 생성: {} (code={}, company={})", item.getTeamName(), teamCode, company.getId());
                                return newTeam;
                            });
                }

                User.OrgRole orgRole = item.getOrgRole() != null ? item.getOrgRole() : User.OrgRole.SUB;

                User member = User.builder()
                        .email(email)
                        .password(passwordEncoder.encode(item.getPassword()))
                        .name(item.getName())
                        .phone(phone != null ? phone : "tmp_" + System.currentTimeMillis())
                        .role(User.UserRole.COMPANY)
                        .status(User.UserStatus.APPROVED)
                        .orgRole(orgRole)
                        .memberCode(item.getMemberCode() != null && !item.getMemberCode().isBlank() ? item.getMemberCode() : null)
                        .team(team)
                        .company(company)
                        .headOffice(company.getHeadOffice())
                        .isPasswordChangeRequired(true)
                        .build();

                userRepository.save(member);
                successCount++;

                results.add(BulkMemberCreateResponse.BulkResultItem.builder()
                        .name(item.getName())
                        .identifier(item.getIdentifier())
                        .success(true)
                        .build());

            } catch (Exception e) {
                failCount++;
                results.add(BulkMemberCreateResponse.BulkResultItem.builder()
                        .name(item.getName())
                        .identifier(item.getIdentifier())
                        .success(false)
                        .error(e.getMessage())
                        .build());
            }
        }

        log.info("일괄 멤버 생성 완료: 성공 {}, 스킵 {}, 실패 {} (company={}, by={})",
                successCount, skippedCount, failCount, company.getName(), currentUser.getEmail());

        return BulkMemberCreateResponse.builder()
                .totalCount(request.getMembers().size())
                .successCount(successCount)
                .skippedCount(skippedCount)
                .failCount(failCount)
                .results(results)
                .build();
    }

    @Transactional
    public TeamMemberResponse updateMember(Long userId, String name, String memberCode, User.OrgRole orgRole, User currentUser) {
        User member = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        // 같은 회사 소속인지 확인 (ADMIN은 무조건 가능)
        if (!isAdminLike(currentUser)) {
            if (currentUser.getCompany() == null || member.getCompany() == null
                    || !currentUser.getCompany().getId().equals(member.getCompany().getId())) {
                throw CustomException.forbidden("같은 회사의 멤버만 수정할 수 있습니다");
            }
        }

        if (name != null && !name.isBlank()) {
            member.setName(name.trim());
        }
        member.setMemberCode(memberCode != null && !memberCode.isBlank() ? memberCode.trim() : null);
        if (orgRole != null) {
            member.setOrgRole(orgRole);
        }

        log.info("팀원 정보 수정: {} (id={}, by={})", member.getName(), member.getId(), currentUser.getEmail());
        return TeamMemberResponse.from(member);
    }

    @Transactional
    public void resetMemberPassword(Long userId, String newPassword, User currentUser) {
        User member = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        // 같은 회사 소속인지 확인 (ADMIN은 무조건 가능)
        if (currentUser.getRole() != User.UserRole.ADMIN) {
            if (currentUser.getCompany() == null || member.getCompany() == null
                    || !currentUser.getCompany().getId().equals(member.getCompany().getId())) {
                throw CustomException.forbidden("같은 회사의 멤버만 비밀번호를 변경할 수 있습니다");
            }
        }

        member.setPassword(passwordEncoder.encode(newPassword));
        member.setIsPasswordChangeRequired(false);
        log.info("관리자 비밀번호 변경: {} (by={})", member.getEmail(), currentUser.getEmail());
    }

    @Transactional(readOnly = true)
    public List<TeamMemberResponse> getCompanyMembers(Long companyId) {
        return userRepository.findByCompanyIdOrderByNameAsc(companyId)
                .stream()
                .map(TeamMemberResponse::from)
                .toList();
    }

    /**
     * identifier를 이메일 또는 전화번호로 판별하여 [email, phone] 배열 반환
     * - 전화번호: email = "{phone}@phone.local", phone = 정규화된 번호
     * - 이메일: email = 입력값, phone = null
     */
    private String[] resolveIdentifier(String identifier) {
        String normalized = identifier.replaceAll("-", "").trim();
        if (normalized.matches("^01[0-9]{8,9}$")) {
            // 전화번호
            return new String[]{ normalized + "@phone.local", normalized };
        } else {
            // 이메일
            return new String[]{ identifier.trim(), null };
        }
    }

    private boolean isAdminLike(User user) {
        return user.getRole() == User.UserRole.HEAD_OFFICE
                || user.getRole() == User.UserRole.ADMIN;
    }

    private void validateAccess(Team team, User currentUser) {
        if (isAdminLike(currentUser)) {
            return;
        }
        if (currentUser.getCompany() == null
                || !team.getCompany().getId().equals(currentUser.getCompany().getId())) {
            throw CustomException.forbidden("다른 회사의 팀에 접근할 수 없습니다");
        }
    }
}
