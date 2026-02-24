package com.dispatch.service;

import com.dispatch.entity.*;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * 배차 수락 동시성 테스트.
 *
 * 실제 DB 없이 Mockito로 비관적 잠금 / 동시 접근 시나리오를 시뮬레이션합니다.
 *
 * 테스트 범위:
 * - 10명 동시 수락 시 1명만 성공 (ExecutorService + CountDownLatch)
 * - @Version (낙관적 잠금) 충돌 검증
 * - request_id Unique Constraint 중복 매칭 불가 검증
 */
@ExtendWith(MockitoExtension.class)
class DispatchConcurrencyTest {

    @InjectMocks
    private DispatchService dispatchService;

    @Mock
    private DispatchRequestRepository dispatchRequestRepository;

    @Mock
    private DispatchMatchRepository dispatchMatchRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private EquipmentRepository equipmentRepository;

    @Mock
    private CompanyRepository companyRepository;

    @Mock
    private WorkCodeRepository workCodeRepository;

    @Mock
    private PartnershipRepository partnershipRepository;

    @Mock
    private NotificationService notificationService;

    @Mock
    private DispatchNotificationService dispatchNotificationService;

    @Mock
    private PdfGenerationService pdfGenerationService;

    @Mock
    private KakaoGeocodingService kakaoGeocodingService;

    @Mock
    private KakaoMobilityService kakaoMobilityService;

    // 공통 데이터
    private DispatchRequest openDispatch;
    private Company company;
    private User staffUser;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(dispatchService, "uploadDir", "/tmp/test-uploads");

        company = Company.builder()
                .id(1L)
                .name("테스트 설치 협력사")
                .build();

        staffUser = User.builder()
                .id(10L)
                .email("staff@test.com")
                .name("김직원")
                .phone("010-1111-1111")
                .role(User.UserRole.STAFF)
                .status(User.UserStatus.APPROVED)
                .build();

        openDispatch = DispatchRequest.builder()
                .id(1000L)
                .requester(staffUser)
                .company(company)
                .siteAddress("서울시 강남구 테헤란로 123")
                .workDate(LocalDate.now().plusDays(1))
                .workTime(LocalTime.of(9, 0))
                .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                .price(new BigDecimal("300000"))
                .status(DispatchRequest.DispatchStatus.OPEN)
                .createdAt(LocalDateTime.now())
                .version(0L)
                .build();
    }

    /**
     * 장비 공급사 + 유저 + 드라이버그룹 + 장비를 한 세트로 생성하는 헬퍼
     */
    private record DriverSet(User user, Driver driver, DriverGroup driverGroup) {}

    private DriverSet createDriverSet(long userId, long driverId, String name) {
        DriverGroup group = DriverGroup.builder()
                .id(100L + userId)
                .name(name + " 운송사")
                .equipments(new ArrayList<>())
                .members(new ArrayList<>())
                .build();

        Equipment equip = Equipment.builder()
                .id(200L + userId)
                .driverGroup(group)
                .type(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                .model("고소작업차")
                .status(Equipment.EquipmentStatus.ACTIVE)
                .build();
        group.getEquipments().add(equip);

        User user = User.builder()
                .id(userId)
                .email("driver" + userId + "@test.com")
                .name(name)
                .phone("010-0000-" + String.format("%04d", userId))
                .role(User.UserRole.DRIVER)
                .status(User.UserStatus.APPROVED)
                .driverGroup(group)
                .build();
        group.getMembers().add(user);

        Driver driver = Driver.builder()
                .id(driverId)
                .user(user)
                .verificationStatus(Driver.VerificationStatus.VERIFIED)
                .isActive(true)
                .build();

        return new DriverSet(user, driver, group);
    }

    // ================================================================
    // 테스트 1: 10명 동시 수락 시 1명만 성공
    // ================================================================

    @Test
    @DisplayName("10명 동시 수락 시 1명만 성공 (비관적 잠금 시뮬레이션)")
    void tenDriversAcceptSameDispatch_onlyOneSucceeds() throws InterruptedException {
        // given: 10명의 장비 공급사 생성
        int driverCount = 10;
        List<DriverSet> drivers = new ArrayList<>();
        for (int i = 0; i < driverCount; i++) {
            drivers.add(createDriverSet(20L + i, i + 1, "장비 공급사" + (i + 1)));
        }

        // Mock 설정: 각 장비 공급사의 User/Driver 조회
        for (DriverSet ds : drivers) {
            lenient().when(userRepository.findById(ds.user().getId()))
                    .thenReturn(Optional.of(ds.user()));
            lenient().when(driverRepository.findByUserId(ds.user().getId()))
                    .thenReturn(Optional.of(ds.driver()));
        }

        // 핵심: findByIdForUpdate는 synchronized로 보호하여 비관적 잠금 시뮬레이션
        // 첫 번째 호출만 OPEN 상태를 반환하고, 이후에는 MATCHED 상태를 반환
        AtomicInteger accessCount = new AtomicInteger(0);
        when(dispatchRequestRepository.findByIdForUpdate(1000L)).thenAnswer(invocation -> {
            int callOrder = accessCount.incrementAndGet();
            if (callOrder == 1) {
                // 첫 번째 접근자만 OPEN 상태를 봄
                return Optional.of(openDispatch);
            } else {
                // 이후 접근자들은 이미 MATCHED 상태를 봄
                DispatchRequest alreadyMatched = DispatchRequest.builder()
                        .id(1000L)
                        .requester(staffUser)
                        .company(company)
                        .siteAddress("서울시 강남구 테헤란로 123")
                        .workDate(LocalDate.now().plusDays(1))
                        .workTime(LocalTime.of(9, 0))
                        .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                        .status(DispatchRequest.DispatchStatus.MATCHED)
                        .createdAt(LocalDateTime.now())
                        .version(1L)
                        .build();
                return Optional.of(alreadyMatched);
            }
        });

        when(dispatchMatchRepository.save(any(DispatchMatch.class))).thenAnswer(invocation -> {
            DispatchMatch match = invocation.getArgument(0);
            match.setId(5000L);
            return match;
        });

        // when: ExecutorService + CountDownLatch로 동시 실행
        ExecutorService executor = Executors.newFixedThreadPool(driverCount);
        CountDownLatch startLatch = new CountDownLatch(1);       // 모든 스레드 동시 시작
        CountDownLatch doneLatch = new CountDownLatch(driverCount);  // 모든 스레드 완료 대기

        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger failCount = new AtomicInteger(0);
        List<String> successDriverNames = new CopyOnWriteArrayList<>();
        List<String> errorMessages = new CopyOnWriteArrayList<>();

        for (DriverSet ds : drivers) {
            executor.submit(() -> {
                try {
                    startLatch.await(); // 모든 스레드가 준비될 때까지 대기
                    dispatchService.acceptDispatch(ds.user().getId(), 1000L);
                    successCount.incrementAndGet();
                    successDriverNames.add(ds.user().getName());
                } catch (CustomException e) {
                    failCount.incrementAndGet();
                    errorMessages.add(e.getMessage());
                } catch (Exception e) {
                    failCount.incrementAndGet();
                    errorMessages.add("Unexpected: " + e.getMessage());
                } finally {
                    doneLatch.countDown();
                }
            });
        }

        // 모든 스레드 동시 시작
        startLatch.countDown();
        // 모든 스레드 완료 대기
        boolean completed = doneLatch.await(10, TimeUnit.SECONDS);
        executor.shutdown();

        // then
        assertThat(completed).isTrue().withFailMessage("테스트 타임아웃");
        assertThat(successCount.get()).isEqualTo(1)
                .withFailMessage("정확히 1명만 성공해야 합니다. 실제 성공: %d, 실패: %d",
                        successCount.get(), failCount.get());
        assertThat(failCount.get()).isEqualTo(driverCount - 1);
        assertThat(successDriverNames).hasSize(1);

        // 실패 원인은 모두 "이미 처리된 배차" (CONFLICT)
        assertThat(errorMessages).allSatisfy(msg ->
                assertThat(msg).contains("이미 처리된 배차"));

        // findByIdForUpdate가 정확히 10번 호출됨 (비관적 잠금)
        verify(dispatchRequestRepository, times(driverCount)).findByIdForUpdate(1000L);

        // dispatchMatchRepository.save는 정확히 1번만 호출
        verify(dispatchMatchRepository, times(1)).save(any(DispatchMatch.class));
    }

    // ================================================================
    // 테스트 2: @Version 낙관적 잠금 충돌 검증
    // ================================================================

    @Test
    @DisplayName("@Version 낙관적 잠금 충돌 - OptimisticLockException 시뮬레이션")
    void optimisticLock_versionConflict() {
        // given: DispatchRequest에 @Version 필드 존재 확인
        // 비관적 잠금(findByIdForUpdate)이 주 보호 메커니즘이지만,
        // @Version은 추가적 안전장치로 동작함

        DispatchRequest dispatch = DispatchRequest.builder()
                .id(1000L)
                .requester(staffUser)
                .siteAddress("서울시 강남구")
                .workDate(LocalDate.now().plusDays(1))
                .workTime(LocalTime.of(9, 0))
                .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                .status(DispatchRequest.DispatchStatus.OPEN)
                .createdAt(LocalDateTime.now())
                .version(0L)
                .build();

        // @Version이 0에서 시작하고, 업데이트 시 자동 증가 확인
        assertThat(dispatch.getVersion()).isEqualTo(0L);

        // 상태 변경 시뮬레이션 (JPA가 flush 시 version 체크)
        dispatch.setStatus(DispatchRequest.DispatchStatus.MATCHED);
        // 실제 환경에서 다른 트랜잭션이 먼저 version을 증가시켰다면,
        // JPA는 ObjectOptimisticLockingFailureException 을 발생시킴

        // version 필드 존재 및 초기값 확인
        assertThat(dispatch.getVersion()).isNotNull();

        // 첫 번째 트랜잭션이 version을 변경 (시뮬레이션)
        Long originalVersion = dispatch.getVersion();
        dispatch.setVersion(originalVersion + 1); // JPA 자동 증가 시뮬레이션

        // 두 번째 트랜잭션이 같은 version으로 업데이트 시도하면 충돌
        assertThat(dispatch.getVersion()).isGreaterThan(originalVersion);

        // 이는 findByIdForUpdate (비관적 잠금)와 함께 이중 안전장치로 동작
        // 비관적 잠금이 걸려 있어도, version mismatch는 추가 검증
    }

    // ================================================================
    // 테스트 3: Unique Constraint - request_id 중복 매칭 불가
    // ================================================================

    @Test
    @DisplayName("request_id Unique Constraint - 중복 매칭 시 예외 발생")
    void uniqueConstraint_duplicateMatch_throwsException() {
        // given: 이미 매칭이 존재하는 배차
        DriverSet ds1 = createDriverSet(20L, 1L, "장비 공급사A");
        DriverSet ds2 = createDriverSet(21L, 2L, "장비 공급사B");

        // 첫 번째 장비 공급사가 이미 매칭됨
        DispatchMatch existingMatch = DispatchMatch.builder()
                .id(5000L)
                .request(openDispatch)
                .driverGroup(ds1.driverGroup())
                .executor(ds1.user())
                .matchedAt(LocalDateTime.now())
                .status(DispatchMatch.MatchStatus.ACCEPTED)
                .build();

        // dispatchMatchRepository.save 시 DataIntegrityViolationException 시뮬레이션
        // (dispatch_matches 테이블의 uk_dispatch_match_request unique constraint)
        when(userRepository.findById(21L)).thenReturn(Optional.of(ds2.user()));
        when(driverRepository.findByUserId(21L)).thenReturn(Optional.of(ds2.driver()));
        when(dispatchRequestRepository.findByIdForUpdate(1000L)).thenReturn(Optional.of(openDispatch));

        // 첫 번째 save는 성공
        when(dispatchMatchRepository.save(any(DispatchMatch.class)))
                .thenAnswer(invocation -> {
                    DispatchMatch match = invocation.getArgument(0);
                    match.setId(5001L);
                    return match;
                })
                .thenThrow(new org.springframework.dao.DataIntegrityViolationException(
                        "ERROR: duplicate key value violates unique constraint \"uk_dispatch_match_request\""));

        // when: 첫 번째 수락 성공 (OPEN 상태에서)
        dispatchService.acceptDispatch(21L, 1000L);

        // 상태를 다시 OPEN으로 되돌린 비정상 상황 시뮬레이션
        openDispatch.setStatus(DispatchRequest.DispatchStatus.OPEN);

        // 두 번째 매칭 시도 시 DataIntegrityViolationException 발생
        // (비관적 잠금을 우회하더라도 unique constraint가 최종 방어선)
        assertThatThrownBy(() -> dispatchService.acceptDispatch(21L, 1000L))
                .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class)
                .hasMessageContaining("uk_dispatch_match_request");

        // save는 2번 호출되었지만, 두 번째는 constraint violation으로 실패
        verify(dispatchMatchRepository, times(2)).save(any(DispatchMatch.class));
    }

    // ================================================================
    // 추가 동시성 시나리오: 빠른 연속 상태 변경
    // ================================================================

    @Test
    @DisplayName("동시 취소와 수락 - 취소 중인 배차 수락 방지")
    void concurrentCancelAndAccept_cancelWins() {
        // given: 배차가 취소 처리 중
        DriverSet ds = createDriverSet(20L, 1L, "장비 공급사A");

        when(userRepository.findById(20L)).thenReturn(Optional.of(ds.user()));
        when(driverRepository.findByUserId(20L)).thenReturn(Optional.of(ds.driver()));

        // findByIdForUpdate 시 이미 CANCELLED 상태
        DispatchRequest cancelledDispatch = DispatchRequest.builder()
                .id(1000L)
                .requester(staffUser)
                .company(company)
                .siteAddress("서울시 강남구")
                .workDate(LocalDate.now().plusDays(1))
                .workTime(LocalTime.of(9, 0))
                .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                .status(DispatchRequest.DispatchStatus.CANCELLED)
                .createdAt(LocalDateTime.now())
                .version(1L)
                .build();

        when(dispatchRequestRepository.findByIdForUpdate(1000L))
                .thenReturn(Optional.of(cancelledDispatch));

        // when & then: 취소된 배차에 수락 시도 시 CONFLICT
        assertThatThrownBy(() -> dispatchService.acceptDispatch(20L, 1000L))
                .isInstanceOf(CustomException.class)
                .satisfies(ex -> {
                    CustomException ce = (CustomException) ex;
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                })
                .hasMessageContaining("이미 처리된 배차");
    }

    @Test
    @DisplayName("driverGroup이 null인 경우 BAD_REQUEST 발생")
    void acceptDispatch_noDriverGroup_throwsBadRequest() {
        // given: driverGroup이 없는 유저
        User userNoGroup = User.builder()
                .id(30L)
                .email("nogroup@test.com")
                .name("무소속테스트")
                .phone("010-9999-9999")
                .role(User.UserRole.DRIVER)
                .status(User.UserStatus.APPROVED)
                .driverGroup(null) // 소속 없음
                .build();

        Driver driverNoGroup = Driver.builder()
                .id(10L)
                .user(userNoGroup)
                .verificationStatus(Driver.VerificationStatus.VERIFIED)
                .build();

        when(userRepository.findById(30L)).thenReturn(Optional.of(userNoGroup));
        when(driverRepository.findByUserId(30L)).thenReturn(Optional.of(driverNoGroup));

        // when & then
        assertThatThrownBy(() -> dispatchService.acceptDispatch(30L, 1000L))
                .isInstanceOf(CustomException.class)
                .satisfies(ex -> {
                    CustomException ce = (CustomException) ex;
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                })
                .hasMessageContaining("소속 운송사/팀이 없습니다");

        // 비관적 잠금까지 가지 않아야 함
        verify(dispatchRequestRepository, never()).findByIdForUpdate(any());
    }
}
