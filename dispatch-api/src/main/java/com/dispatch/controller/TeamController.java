package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.team.*;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.TeamService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/teams")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'HEAD_OFFICE', 'ADMIN')")
@Tag(name = "팀 관리", description = "팀 CRUD 및 팀원 관리 API")
public class TeamController {

    private final TeamService teamService;
    private final com.dispatch.service.UserWithdrawalService userWithdrawalService;

    @PostMapping
    @Operation(summary = "팀 생성")
    public ResponseEntity<ApiResponse<TeamResponse>> createTeam(
            @Valid @RequestBody TeamCreateRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TeamResponse response = teamService.createTeam(userDetails.getUser(), request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("팀이 생성되었습니다", response));
    }

    @GetMapping
    @Operation(summary = "내 회사 팀 목록")
    public ResponseEntity<ApiResponse<List<TeamResponse>>> getTeams(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<TeamResponse> response = teamService.getTeams(userDetails.getUser());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/company/{companyId}")
    @PreAuthorize("hasAnyRole('HEAD_OFFICE', 'ADMIN')")
    @Operation(summary = "특정 설치 협력사의 팀 목록 (원청/관리자)")
    public ResponseEntity<ApiResponse<List<TeamResponse>>> getCompanyTeams(
            @PathVariable Long companyId) {

        List<TeamResponse> response = teamService.getTeamsByCompanyId(companyId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    @Operation(summary = "팀 상세 (멤버 포함)")
    public ResponseEntity<ApiResponse<TeamResponse>> getTeam(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TeamResponse response = teamService.getTeam(id, userDetails.getUser());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PutMapping("/{id}")
    @Operation(summary = "팀 수정")
    public ResponseEntity<ApiResponse<TeamResponse>> updateTeam(
            @PathVariable Long id,
            @Valid @RequestBody TeamCreateRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TeamResponse response = teamService.updateTeam(id, request, userDetails.getUser());
        return ResponseEntity.ok(ApiResponse.success("팀이 수정되었습니다", response));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "팀 삭제")
    public ResponseEntity<ApiResponse<Void>> deleteTeam(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        teamService.deleteTeam(id, userDetails.getUser());
        return ResponseEntity.ok(ApiResponse.success("팀이 삭제되었습니다", null));
    }

    @PostMapping("/{id}/members")
    @Operation(summary = "팀원 계정 생성")
    public ResponseEntity<ApiResponse<TeamMemberResponse>> createMember(
            @PathVariable Long id,
            @Valid @RequestBody TeamMemberCreateRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TeamMemberResponse response = teamService.createMember(id, request, userDetails.getUser());
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("팀원이 추가되었습니다", response));
    }

    @DeleteMapping("/{id}/members/{userId}")
    @Operation(summary = "팀원 제거")
    public ResponseEntity<ApiResponse<Void>> removeMember(
            @PathVariable Long id,
            @PathVariable Long userId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        teamService.removeMember(id, userId, userDetails.getUser());
        return ResponseEntity.ok(ApiResponse.success("팀원이 제거되었습니다", null));
    }

    @GetMapping("/members")
    @Operation(summary = "내 회사 전체 멤버 목록 (팀 미배정 포함)")
    public ResponseEntity<ApiResponse<List<TeamMemberResponse>>> getMyCompanyMembers(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        var user = userDetails.getUser();
        if (user.getCompany() == null) {
            throw com.dispatch.exception.CustomException.badRequest("소속 회사가 없습니다");
        }
        List<TeamMemberResponse> response = teamService.getCompanyMembers(user.getCompany().getId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/members")
    @Operation(summary = "내 회사 멤버 생성 (팀 미배정)")
    public ResponseEntity<ApiResponse<TeamMemberResponse>> createMyCompanyMember(
            @Valid @RequestBody TeamMemberCreateRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        var user = userDetails.getUser();
        if (user.getCompany() == null) {
            throw com.dispatch.exception.CustomException.badRequest("소속 회사가 없습니다");
        }
        if (user.getOrgRole() != com.dispatch.entity.User.OrgRole.MASTER
                && user.getRole() != com.dispatch.entity.User.UserRole.ADMIN) {
            throw com.dispatch.exception.CustomException.forbidden("권한이 없습니다");
        }
        TeamMemberResponse response = teamService.createCompanyMember(user.getCompany().getId(), request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("멤버가 생성되었습니다", response));
    }

    @GetMapping("/company/{companyId}/members")
    @PreAuthorize("hasAnyRole('HEAD_OFFICE', 'ADMIN')")
    @Operation(summary = "설치 협력사 전체 멤버 목록 (팀 미배정 포함)")
    public ResponseEntity<ApiResponse<List<TeamMemberResponse>>> getCompanyMembers(
            @PathVariable Long companyId) {

        List<TeamMemberResponse> response = teamService.getCompanyMembers(companyId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/company/{companyId}/members")
    @PreAuthorize("hasAnyRole('HEAD_OFFICE', 'ADMIN')")
    @Operation(summary = "설치 협력사 멤버 생성 (팀 미배정) - 어드민용")
    public ResponseEntity<ApiResponse<TeamMemberResponse>> createCompanyMember(
            @PathVariable Long companyId,
            @Valid @RequestBody TeamMemberCreateRequest request) {

        TeamMemberResponse response = teamService.createCompanyMember(companyId, request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("멤버가 생성되었습니다", response));
    }

    @DeleteMapping("/members/{userId}/withdraw")
    @Operation(summary = "팀원 계정 삭제 (탈퇴)", description = "팀원의 계정을 탈퇴 처리합니다")
    public ResponseEntity<ApiResponse<Void>> withdrawMember(
            @PathVariable Long userId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        // MASTER 또는 ADMIN만 가능
        var caller = userDetails.getUser();
        if (caller.getOrgRole() != com.dispatch.entity.User.OrgRole.MASTER
                && caller.getRole() != com.dispatch.entity.User.UserRole.ADMIN
                && caller.getRole() != com.dispatch.entity.User.UserRole.HEAD_OFFICE) {
            throw com.dispatch.exception.CustomException.forbidden("권한이 없습니다");
        }
        userWithdrawalService.withdraw(userId);
        return ResponseEntity.ok(ApiResponse.success("팀원이 탈퇴 처리되었습니다", null));
    }

    @PutMapping("/members/{userId}/transfer")
    @Operation(summary = "팀 이동")
    public ResponseEntity<ApiResponse<TeamMemberResponse>> transferMember(
            @PathVariable Long userId,
            @Valid @RequestBody TransferRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TeamMemberResponse response = teamService.transferMember(userId, request, userDetails.getUser());
        return ResponseEntity.ok(ApiResponse.success("팀이 이동되었습니다", response));
    }

    @PutMapping("/members/{userId}")
    @Operation(summary = "팀원 정보 수정", description = "팀원의 이름, 팀원코드, 역할을 수정합니다")
    public ResponseEntity<ApiResponse<TeamMemberResponse>> updateMember(
            @PathVariable Long userId,
            @RequestBody java.util.Map<String, String> request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        var caller = userDetails.getUser();
        if (caller.getOrgRole() != com.dispatch.entity.User.OrgRole.MASTER
                && caller.getRole() != com.dispatch.entity.User.UserRole.ADMIN
                && caller.getRole() != com.dispatch.entity.User.UserRole.HEAD_OFFICE) {
            throw com.dispatch.exception.CustomException.forbidden("권한이 없습니다");
        }

        String name = request.get("name");
        String memberCode = request.get("memberCode");
        String orgRoleStr = request.get("orgRole");
        com.dispatch.entity.User.OrgRole orgRole = null;
        if (orgRoleStr != null && !orgRoleStr.isBlank()) {
            try { orgRole = com.dispatch.entity.User.OrgRole.valueOf(orgRoleStr); } catch (Exception ignored) {}
        }

        TeamMemberResponse response = teamService.updateMember(userId, name, memberCode, orgRole, caller);
        return ResponseEntity.ok(ApiResponse.success("팀원 정보가 수정되었습니다", response));
    }

    @PutMapping("/members/{userId}/reset-password")
    @Operation(summary = "팀원 비밀번호 변경", description = "관리자가 팀원의 비밀번호를 변경합니다")
    public ResponseEntity<ApiResponse<Void>> resetMemberPassword(
            @PathVariable Long userId,
            @Valid @RequestBody ResetPasswordRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        var caller = userDetails.getUser();
        if (caller.getOrgRole() != com.dispatch.entity.User.OrgRole.MASTER
                && caller.getRole() != com.dispatch.entity.User.UserRole.ADMIN
                && caller.getRole() != com.dispatch.entity.User.UserRole.HEAD_OFFICE) {
            throw com.dispatch.exception.CustomException.forbidden("권한이 없습니다");
        }
        teamService.resetMemberPassword(userId, request.getNewPassword(), caller);
        return ResponseEntity.ok(ApiResponse.success("비밀번호가 변경되었습니다", null));
    }

    @PostMapping("/members/bulk-upload")
    @Operation(summary = "팀원 일괄 등록", description = "엑셀에서 파싱한 데이터로 팀원을 일괄 생성합니다")
    public ResponseEntity<ApiResponse<BulkMemberCreateResponse>> bulkCreateMembers(
            @Valid @RequestBody BulkMemberCreateRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        var user = userDetails.getUser();
        if (user.getCompany() == null) {
            throw com.dispatch.exception.CustomException.badRequest("소속 회사가 없습니다");
        }
        if (user.getOrgRole() != com.dispatch.entity.User.OrgRole.MASTER
                && user.getRole() != com.dispatch.entity.User.UserRole.ADMIN) {
            throw com.dispatch.exception.CustomException.forbidden("권한이 없습니다");
        }
        BulkMemberCreateResponse response = teamService.createBulkMembers(user.getCompany().getId(), request, user);
        return ResponseEntity.ok(ApiResponse.success(
                String.format("일괄 등록 완료: 성공 %d명, 실패 %d명", response.getSuccessCount(), response.getFailCount()),
                response));
    }
}
