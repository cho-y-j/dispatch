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
            // HEAD_OFFICE/ADMIN이 특정 발주처에 팀 생성
            company = companyRepository.findById(request.getCompanyId())
                    .orElseThrow(() -> CustomException.notFound("발주처를 찾을 수 없습니다"));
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

        if (userRepository.existsByEmail(request.getEmail())) {
            throw CustomException.conflict("이미 등록된 이메일입니다");
        }
        if (userRepository.existsByPhone(request.getPhone().replaceAll("-", ""))) {
            throw CustomException.conflict("이미 등록된 전화번호입니다");
        }

        User.OrgRole orgRole = request.getOrgRole() != null ? request.getOrgRole() : User.OrgRole.SUB;

        User member = User.builder()
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .name(request.getName())
                .phone(request.getPhone().replaceAll("-", ""))
                .role(User.UserRole.COMPANY)
                .status(User.UserStatus.APPROVED)
                .orgRole(orgRole)
                .team(team)
                .company(team.getCompany())
                .isPasswordChangeRequired(true)
                .build();

        userRepository.save(member);
        log.info("팀원 생성: {} → 팀 {} (email={}, by={})", member.getName(), team.getName(), member.getEmail(), currentUser.getEmail());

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
                .orElseThrow(() -> CustomException.notFound("발주처를 찾을 수 없습니다"));

        if (userRepository.existsByEmail(request.getEmail())) {
            throw CustomException.conflict("이미 등록된 이메일입니다");
        }
        if (userRepository.existsByPhone(request.getPhone().replaceAll("-", ""))) {
            throw CustomException.conflict("이미 등록된 전화번호입니다");
        }

        User.OrgRole orgRole = request.getOrgRole() != null ? request.getOrgRole() : User.OrgRole.SUB;

        User member = User.builder()
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .name(request.getName())
                .phone(request.getPhone().replaceAll("-", ""))
                .role(User.UserRole.COMPANY)
                .status(User.UserStatus.APPROVED)
                .orgRole(orgRole)
                .team(null)
                .company(company)
                .isPasswordChangeRequired(true)
                .build();

        userRepository.save(member);
        log.info("회사 멤버 생성 (미배정): {} → company {} (email={})", member.getName(), company.getName(), member.getEmail());

        return TeamMemberResponse.from(member);
    }

    @Transactional(readOnly = true)
    public List<TeamMemberResponse> getCompanyMembers(Long companyId) {
        return userRepository.findByCompanyIdOrderByNameAsc(companyId)
                .stream()
                .map(TeamMemberResponse::from)
                .toList();
    }

    private boolean isAdminLike(User user) {
        return user.getRole() == User.UserRole.HEAD_OFFICE
                || user.getRole() == User.UserRole.ADMIN;
    }

    private void validateAccess(Team team, User currentUser) {
        // HEAD_OFFICE, ADMIN은 모든 회사 팀 접근 가능
        if (isAdminLike(currentUser)) {
            return;
        }
        if (currentUser.getCompany() == null
                || !team.getCompany().getId().equals(currentUser.getCompany().getId())) {
            throw CustomException.forbidden("다른 회사의 팀에 접근할 수 없습니다");
        }
    }
}
