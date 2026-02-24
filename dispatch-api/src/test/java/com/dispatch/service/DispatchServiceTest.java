package com.dispatch.service;

import com.dispatch.dto.dispatch.DispatchCreateRequest;
import com.dispatch.dto.dispatch.DispatchResponse;
import com.dispatch.entity.*;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

/**
 * DispatchService 핵심 비즈니스 로직 단위 테스트.
 *
 * 테스트 범위:
 * - 배차 수락 (acceptDispatch) 정상/예외 케이스
 * - 배차 생성 (createDispatch) 정상/지정배차
 * - 배차 취소 (cancelDispatch) 상태별 검증
 * - 상태 전이 (status transition) 순서 검증
 */
@ExtendWith(MockitoExtension.class)
class DispatchServiceTest {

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

    // 테스트 공통 데이터
    private User staffUser;
    private User driverUser;
    private Driver driver;
    private DriverGroup driverGroup;
    private Equipment equipment;
    private DispatchRequest openDispatch;
    private Company company;

    @BeforeEach
    void setUp() {
        // 업로드 디렉토리 설정 (리플렉션)
        ReflectionTestUtils.setField(dispatchService, "uploadDir", "/tmp/test-uploads");

        // 설치 협력사
        company = Company.builder()
                .id(1L)
                .name("테스트 설치 협력사")
                .build();

        // 설치 협력사 직원 (배차 요청자)
        staffUser = User.builder()
                .id(10L)
                .email("staff@test.com")
                .name("김직원")
                .phone("010-1111-1111")
                .role(User.UserRole.STAFF)
                .status(User.UserStatus.APPROVED)
                .company(company)
                .build();

        // 운송사/팀
        driverGroup = DriverGroup.builder()
                .id(100L)
                .name("테스트 운송사")
                .status(DriverGroup.DriverGroupStatus.APPROVED)
                .equipments(new ArrayList<>())
                .members(new ArrayList<>())
                .build();

        // 장비
        equipment = Equipment.builder()
                .id(200L)
                .driverGroup(driverGroup)
                .type(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                .model("현대 고소작업차")
                .status(Equipment.EquipmentStatus.ACTIVE)
                .build();
        driverGroup.getEquipments().add(equipment);

        // 장비 공급사 유저
        driverUser = User.builder()
                .id(20L)
                .email("driver@test.com")
                .name("이테스트")
                .phone("010-2222-2222")
                .role(User.UserRole.DRIVER)
                .status(User.UserStatus.APPROVED)
                .driverGroup(driverGroup)
                .build();
        driverGroup.getMembers().add(driverUser);

        // 장비 공급사 엔티티
        driver = Driver.builder()
                .id(1L)
                .user(driverUser)
                .verificationStatus(Driver.VerificationStatus.VERIFIED)
                .grade(Driver.DriverGrade.GRADE_1)
                .isActive(true)
                .build();

        // OPEN 상태의 배차 요청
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

    // ================================================================
    // acceptDispatch 테스트
    // ================================================================

    @Nested
    @DisplayName("acceptDispatch - 배차 수락")
    class AcceptDispatchTests {

        @Test
        @DisplayName("정상 배차 수락 - 성공")
        void acceptDispatch_success() {
            // given
            when(userRepository.findById(20L)).thenReturn(Optional.of(driverUser));
            when(driverRepository.findByUserId(20L)).thenReturn(Optional.of(driver));
            when(dispatchRequestRepository.findByIdForUpdate(1000L)).thenReturn(Optional.of(openDispatch));
            when(dispatchMatchRepository.save(any(DispatchMatch.class))).thenAnswer(invocation -> {
                DispatchMatch match = invocation.getArgument(0);
                match.setId(5000L);
                return match;
            });

            // when
            DispatchResponse response = dispatchService.acceptDispatch(20L, 1000L);

            // then
            assertThat(response).isNotNull();
            assertThat(response.getStatus()).isEqualTo(DispatchRequest.DispatchStatus.MATCHED);
            assertThat(response.getMatch()).isNotNull();
            assertThat(response.getMatch().getDriverName()).isEqualTo("이테스트");
            assertThat(response.getMatch().getStatus()).isEqualTo(DispatchMatch.MatchStatus.ACCEPTED);

            // 비관적 잠금 findByIdForUpdate 호출 검증
            verify(dispatchRequestRepository).findByIdForUpdate(1000L);
            verify(dispatchMatchRepository).save(any(DispatchMatch.class));
            verify(notificationService).notifyDispatchAccepted(openDispatch);
        }

        @Test
        @DisplayName("이미 매칭된 배차 수락 시 CONFLICT 예외")
        void acceptDispatch_alreadyMatched_throwsConflict() {
            // given
            openDispatch.setStatus(DispatchRequest.DispatchStatus.MATCHED);

            when(userRepository.findById(20L)).thenReturn(Optional.of(driverUser));
            when(driverRepository.findByUserId(20L)).thenReturn(Optional.of(driver));
            when(dispatchRequestRepository.findByIdForUpdate(1000L)).thenReturn(Optional.of(openDispatch));

            // when & then
            assertThatThrownBy(() -> dispatchService.acceptDispatch(20L, 1000L))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    })
                    .hasMessageContaining("이미 처리된 배차");

            // 매칭 저장이 호출되지 않아야 함
            verify(dispatchMatchRepository, never()).save(any());
        }

        @Test
        @DisplayName("동시 수락 시 비관적 잠금으로 1명만 성공 - findByIdForUpdate 검증")
        void acceptDispatch_concurrentAccept_onlyOneSucceeds() {
            // given: 첫 번째 호출은 OPEN, 두 번째 호출 시에는 이미 MATCHED
            when(userRepository.findById(20L)).thenReturn(Optional.of(driverUser));
            when(driverRepository.findByUserId(20L)).thenReturn(Optional.of(driver));
            when(dispatchRequestRepository.findByIdForUpdate(1000L))
                    .thenReturn(Optional.of(openDispatch))  // 첫 번째: OPEN
                    .thenAnswer(invocation -> {
                        // 두 번째: 이미 MATCHED로 변경됨
                        openDispatch.setStatus(DispatchRequest.DispatchStatus.MATCHED);
                        return Optional.of(openDispatch);
                    });
            when(dispatchMatchRepository.save(any(DispatchMatch.class))).thenAnswer(invocation -> {
                DispatchMatch match = invocation.getArgument(0);
                match.setId(5000L);
                return match;
            });

            // when: 첫 번째 수락 성공
            DispatchResponse response = dispatchService.acceptDispatch(20L, 1000L);
            assertThat(response.getStatus()).isEqualTo(DispatchRequest.DispatchStatus.MATCHED);

            // when: 두 번째 수락 시도 - 이미 MATCHED이므로 실패
            assertThatThrownBy(() -> dispatchService.acceptDispatch(20L, 1000L))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    });

            // findByIdForUpdate가 2번 호출됨 (비관적 잠금)
            verify(dispatchRequestRepository, times(2)).findByIdForUpdate(1000L);
            // 매칭 저장은 1번만
            verify(dispatchMatchRepository, times(1)).save(any(DispatchMatch.class));
        }

        @Test
        @DisplayName("장비 미보유 시 BAD_REQUEST 예외")
        void acceptDispatch_noEquipment_throwsBadRequest() {
            // given: 장비 공급사의 소속 운송사에 해당 장비 타입이 없음
            DriverGroup emptyGroup = DriverGroup.builder()
                    .id(101L)
                    .name("장비없는 운송사")
                    .equipments(new ArrayList<>())
                    .build();

            // CRANE 장비만 보유 (요청은 HIGH_LIFT_TRUCK)
            Equipment craneEquipment = Equipment.builder()
                    .id(201L)
                    .type(Equipment.EquipmentType.CRANE)
                    .status(Equipment.EquipmentStatus.ACTIVE)
                    .driverGroup(emptyGroup)
                    .build();
            emptyGroup.getEquipments().add(craneEquipment);

            User driverUserNoEquip = User.builder()
                    .id(30L)
                    .email("noequip@test.com")
                    .name("박테스트")
                    .phone("010-3333-3333")
                    .role(User.UserRole.DRIVER)
                    .status(User.UserStatus.APPROVED)
                    .driverGroup(emptyGroup)
                    .build();

            Driver driverNoEquip = Driver.builder()
                    .id(2L)
                    .user(driverUserNoEquip)
                    .verificationStatus(Driver.VerificationStatus.VERIFIED)
                    .build();

            when(userRepository.findById(30L)).thenReturn(Optional.of(driverUserNoEquip));
            when(driverRepository.findByUserId(30L)).thenReturn(Optional.of(driverNoEquip));
            when(dispatchRequestRepository.findByIdForUpdate(1000L)).thenReturn(Optional.of(openDispatch));

            // when & then
            assertThatThrownBy(() -> dispatchService.acceptDispatch(30L, 1000L))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    })
                    .hasMessageContaining("장비 타입을 보유");

            verify(dispatchMatchRepository, never()).save(any());
        }

        @Test
        @DisplayName("미검증 장비 공급사 배차 수락 시 FORBIDDEN 예외")
        void acceptDispatch_unverifiedDriver_throwsForbidden() {
            // given
            Driver unverifiedDriver = Driver.builder()
                    .id(3L)
                    .user(driverUser)
                    .verificationStatus(Driver.VerificationStatus.PENDING)
                    .build();

            when(userRepository.findById(20L)).thenReturn(Optional.of(driverUser));
            when(driverRepository.findByUserId(20L)).thenReturn(Optional.of(unverifiedDriver));

            // when & then
            assertThatThrownBy(() -> dispatchService.acceptDispatch(20L, 1000L))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    })
                    .hasMessageContaining("검증이 완료되지 않아");

            // 비관적 잠금 호출도 하지 않아야 함
            verify(dispatchRequestRepository, never()).findByIdForUpdate(anyLong());
        }
    }

    // ================================================================
    // createDispatch 테스트
    // ================================================================

    @Nested
    @DisplayName("createDispatch - 배차 생성")
    class CreateDispatchTests {

        @Test
        @DisplayName("정상 배차 생성 - 성공")
        void createDispatch_success() {
            // given
            DispatchCreateRequest request = DispatchCreateRequest.builder()
                    .siteAddress("서울시 송파구 올림픽로 300")
                    .workDate(LocalDate.now().plusDays(2))
                    .workTime(LocalTime.of(10, 0))
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .price(new BigDecimal("350000"))
                    .contactName("김직원")
                    .contactPhone("010-1111-1111")
                    .build();

            when(userRepository.findById(10L)).thenReturn(Optional.of(staffUser));
            when(companyRepository.findByEmployeesUserId(10L)).thenReturn(Optional.of(company));
            when(dispatchRequestRepository.save(any(DispatchRequest.class))).thenAnswer(invocation -> {
                DispatchRequest saved = invocation.getArgument(0);
                saved.setId(1001L);
                saved.setCreatedAt(LocalDateTime.now());
                return saved;
            });

            // when
            DispatchResponse response = dispatchService.createDispatch(10L, request);

            // then
            assertThat(response).isNotNull();
            assertThat(response.getId()).isEqualTo(1001L);
            assertThat(response.getStatus()).isEqualTo(DispatchRequest.DispatchStatus.OPEN);
            assertThat(response.getSiteAddress()).isEqualTo("서울시 송파구 올림픽로 300");
            assertThat(response.getPrice()).isEqualByComparingTo(new BigDecimal("350000"));

            verify(dispatchRequestRepository).save(any(DispatchRequest.class));
            verify(dispatchNotificationService).sendNewDispatchNotification(any(DispatchRequest.class));
        }

        @Test
        @DisplayName("지정배차 생성 시 자동매칭 - 성공")
        void createDispatch_designatedDriver_autoMatch() {
            // given
            DispatchCreateRequest request = DispatchCreateRequest.builder()
                    .siteAddress("서울시 강남구 역삼동")
                    .workDate(LocalDate.now().plusDays(1))
                    .workTime(LocalTime.of(9, 0))
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .price(new BigDecimal("300000"))
                    .designatedDriverId(1L)
                    .build();

            when(userRepository.findById(10L)).thenReturn(Optional.of(staffUser));
            when(companyRepository.findByEmployeesUserId(10L)).thenReturn(Optional.of(company));
            when(dispatchRequestRepository.save(any(DispatchRequest.class))).thenAnswer(invocation -> {
                DispatchRequest saved = invocation.getArgument(0);
                saved.setId(1002L);
                saved.setCreatedAt(LocalDateTime.now());
                return saved;
            });
            when(driverRepository.findById(1L)).thenReturn(Optional.of(driver));
            when(dispatchMatchRepository.save(any(DispatchMatch.class))).thenAnswer(invocation -> {
                DispatchMatch match = invocation.getArgument(0);
                match.setId(5001L);
                return match;
            });

            // when
            DispatchResponse response = dispatchService.createDispatch(10L, request);

            // then
            assertThat(response).isNotNull();
            assertThat(response.getStatus()).isEqualTo(DispatchRequest.DispatchStatus.MATCHED);
            assertThat(response.getMatch()).isNotNull();
            assertThat(response.getMatch().getDriverName()).isEqualTo("이테스트");
            assertThat(response.getMatch().getStatus()).isEqualTo(DispatchMatch.MatchStatus.ACCEPTED);

            // 자동매칭이므로 알림 전송
            verify(notificationService).notifyDispatchAccepted(any(DispatchRequest.class));
            // 지정배차이므로 일반 알림은 전송하지 않음
            verify(dispatchNotificationService, never()).sendNewDispatchNotification(any());
        }
    }

    // ================================================================
    // cancelDispatch 테스트
    // ================================================================

    @Nested
    @DisplayName("cancelDispatch - 배차 취소")
    class CancelDispatchTests {

        @Test
        @DisplayName("출발 이후 배차 취소 시 BAD_REQUEST 예외")
        void cancelDispatch_afterDeparture_throwsBadRequest() {
            // given: DEPARTED 상태
            DispatchRequest departedDispatch = DispatchRequest.builder()
                    .id(1003L)
                    .requester(staffUser)
                    .status(DispatchRequest.DispatchStatus.DEPARTED)
                    .createdAt(LocalDateTime.now())
                    .build();

            when(dispatchRequestRepository.findById(1003L)).thenReturn(Optional.of(departedDispatch));

            // when & then
            assertThatThrownBy(() -> dispatchService.cancelDispatch(10L, 1003L))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    })
                    .hasMessageContaining("출발 이후에는 배차를 취소할 수 없습니다");
        }

        @Test
        @DisplayName("IN_PROGRESS 상태에서 취소 불가")
        void cancelDispatch_inProgress_throwsBadRequest() {
            // given
            DispatchRequest inProgressDispatch = DispatchRequest.builder()
                    .id(1004L)
                    .requester(staffUser)
                    .status(DispatchRequest.DispatchStatus.IN_PROGRESS)
                    .createdAt(LocalDateTime.now())
                    .build();

            when(dispatchRequestRepository.findById(1004L)).thenReturn(Optional.of(inProgressDispatch));

            // when & then
            assertThatThrownBy(() -> dispatchService.cancelDispatch(10L, 1004L))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    });
        }

        @Test
        @DisplayName("COMPLETED 상태에서 취소 불가")
        void cancelDispatch_completed_throwsBadRequest() {
            // given
            DispatchRequest completedDispatch = DispatchRequest.builder()
                    .id(1005L)
                    .requester(staffUser)
                    .status(DispatchRequest.DispatchStatus.COMPLETED)
                    .createdAt(LocalDateTime.now())
                    .build();

            when(dispatchRequestRepository.findById(1005L)).thenReturn(Optional.of(completedDispatch));

            // when & then
            assertThatThrownBy(() -> dispatchService.cancelDispatch(10L, 1005L))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    });
        }
    }

    // ================================================================
    // 상태 전이 테스트
    // ================================================================

    @Nested
    @DisplayName("Status Transition - 상태 전이")
    class StatusTransitionTests {

        private DispatchMatch createMatchWithStatus(DispatchMatch.MatchStatus matchStatus,
                                                     DispatchRequest.DispatchStatus dispatchStatus) {
            DispatchRequest dispatch = DispatchRequest.builder()
                    .id(2000L)
                    .requester(staffUser)
                    .company(company)
                    .siteAddress("서울시 강남구")
                    .workDate(LocalDate.now())
                    .workTime(LocalTime.of(9, 0))
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .status(dispatchStatus)
                    .createdAt(LocalDateTime.now())
                    .build();

            return DispatchMatch.builder()
                    .id(6000L)
                    .request(dispatch)
                    .driverGroup(driverGroup)
                    .executor(driverUser)
                    .equipment(equipment)
                    .matchedAt(LocalDateTime.now())
                    .status(matchStatus)
                    .build();
        }

        @Test
        @DisplayName("정상 상태 전이 시퀀스: ACCEPTED -> EN_ROUTE -> ARRIVED -> WORKING -> COMPLETED")
        void statusTransition_validSequence() {
            // ACCEPTED -> EN_ROUTE (출발)
            DispatchMatch acceptedMatch = createMatchWithStatus(
                    DispatchMatch.MatchStatus.ACCEPTED,
                    DispatchRequest.DispatchStatus.MATCHED);

            when(dispatchRequestRepository.findById(2000L))
                    .thenReturn(Optional.of(acceptedMatch.getRequest()));
            when(dispatchMatchRepository.findByRequest(any()))
                    .thenReturn(Optional.of(acceptedMatch));

            DispatchResponse departResponse = dispatchService.departForSite(20L, 2000L);
            assertThat(departResponse.getMatch().getStatus()).isEqualTo(DispatchMatch.MatchStatus.EN_ROUTE);

            // EN_ROUTE -> ARRIVED (도착)
            DispatchMatch enRouteMatch = createMatchWithStatus(
                    DispatchMatch.MatchStatus.EN_ROUTE,
                    DispatchRequest.DispatchStatus.DEPARTED);

            when(dispatchRequestRepository.findById(2000L))
                    .thenReturn(Optional.of(enRouteMatch.getRequest()));
            when(dispatchMatchRepository.findByRequest(any()))
                    .thenReturn(Optional.of(enRouteMatch));

            DispatchResponse arriveResponse = dispatchService.arriveAtSite(20L, 2000L);
            assertThat(arriveResponse.getMatch().getStatus()).isEqualTo(DispatchMatch.MatchStatus.ARRIVED);

            // ARRIVED -> WORKING (작업 시작)
            DispatchMatch arrivedMatch = createMatchWithStatus(
                    DispatchMatch.MatchStatus.ARRIVED,
                    DispatchRequest.DispatchStatus.IN_PROGRESS);

            when(dispatchRequestRepository.findById(2000L))
                    .thenReturn(Optional.of(arrivedMatch.getRequest()));
            when(dispatchMatchRepository.findByRequest(any()))
                    .thenReturn(Optional.of(arrivedMatch));

            DispatchResponse workResponse = dispatchService.startWork(20L, 2000L);
            assertThat(workResponse.getMatch().getStatus()).isEqualTo(DispatchMatch.MatchStatus.WORKING);

            // WORKING -> COMPLETED (작업 완료)
            DispatchMatch workingMatch = createMatchWithStatus(
                    DispatchMatch.MatchStatus.WORKING,
                    DispatchRequest.DispatchStatus.IN_PROGRESS);

            when(dispatchRequestRepository.findById(2000L))
                    .thenReturn(Optional.of(workingMatch.getRequest()));
            when(dispatchMatchRepository.findByRequest(any()))
                    .thenReturn(Optional.of(workingMatch));

            DispatchResponse completeResponse = dispatchService.completeWork(20L, 2000L);
            assertThat(completeResponse.getMatch().getStatus()).isEqualTo(DispatchMatch.MatchStatus.COMPLETED);
        }

        @Test
        @DisplayName("상태 건너뛰기 불가 - ACCEPTED에서 바로 ARRIVED 시도 시 BAD_REQUEST")
        void statusTransition_invalidSkip_throwsBadRequest() {
            // given: ACCEPTED 상태에서 바로 arrive 시도 (depart 건너뜀)
            DispatchMatch acceptedMatch = createMatchWithStatus(
                    DispatchMatch.MatchStatus.ACCEPTED,
                    DispatchRequest.DispatchStatus.MATCHED);

            when(dispatchRequestRepository.findById(2000L))
                    .thenReturn(Optional.of(acceptedMatch.getRequest()));
            when(dispatchMatchRepository.findByRequest(any()))
                    .thenReturn(Optional.of(acceptedMatch));

            // when & then: ACCEPTED -> ARRIVED 직접 전이 불가
            assertThatThrownBy(() -> dispatchService.arriveAtSite(20L, 2000L))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    })
                    .hasMessageContaining("도착 처리할 수 없는 상태");
        }

        @Test
        @DisplayName("상태 건너뛰기 불가 - EN_ROUTE에서 바로 WORKING 시도 시 BAD_REQUEST")
        void statusTransition_skipArrived_throwsBadRequest() {
            // given: EN_ROUTE 상태에서 바로 startWork 시도 (arrive 건너뜀)
            DispatchMatch enRouteMatch = createMatchWithStatus(
                    DispatchMatch.MatchStatus.EN_ROUTE,
                    DispatchRequest.DispatchStatus.DEPARTED);

            when(dispatchRequestRepository.findById(2000L))
                    .thenReturn(Optional.of(enRouteMatch.getRequest()));
            when(dispatchMatchRepository.findByRequest(any()))
                    .thenReturn(Optional.of(enRouteMatch));

            // when & then
            assertThatThrownBy(() -> dispatchService.startWork(20L, 2000L))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    })
                    .hasMessageContaining("작업 시작 처리할 수 없는 상태");
        }

        @Test
        @DisplayName("상태 건너뛰기 불가 - ACCEPTED에서 바로 COMPLETED 시도 시 BAD_REQUEST")
        void statusTransition_skipToComplete_throwsBadRequest() {
            // given: ACCEPTED 상태에서 바로 completeWork 시도
            DispatchMatch acceptedMatch = createMatchWithStatus(
                    DispatchMatch.MatchStatus.ACCEPTED,
                    DispatchRequest.DispatchStatus.MATCHED);

            when(dispatchRequestRepository.findById(2000L))
                    .thenReturn(Optional.of(acceptedMatch.getRequest()));
            when(dispatchMatchRepository.findByRequest(any()))
                    .thenReturn(Optional.of(acceptedMatch));

            // when & then
            assertThatThrownBy(() -> dispatchService.completeWork(20L, 2000L))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    })
                    .hasMessageContaining("작업 완료 처리할 수 없는 상태");
        }
    }
}
