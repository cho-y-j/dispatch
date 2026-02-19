package com.dispatch.service;

import com.dispatch.dto.price.PriceLookupRequest;
import com.dispatch.dto.price.PriceLookupResponse;
import com.dispatch.entity.Equipment;
import com.dispatch.entity.PriceTable;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.PriceTableRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * PriceTableService 요금 산정 로직 단위 테스트.
 *
 * 단가 기준:
 * - 고소작업대 (AERIAL_PLATFORM): 미터별 일단가 (7m/10m/12m/15m x 1~4일)
 * - 고소작업차 (HIGH_LIFT_TRUCK): 톤수별 시간단가 (1~3.5톤/5톤/16톤이상 x 1~8시간)
 *
 * 테스트 범위:
 * - 고소작업대 7m 1일 단가 조회
 * - 고소작업차 1톤 4시간 단가 조회
 * - 협의 가격 (단가표에 없는 경우)
 * - 엣지 케이스: 0원, 최대값
 */
@ExtendWith(MockitoExtension.class)
class PriceCalculationTest {

    @InjectMocks
    private PriceTableService priceTableService;

    @Mock
    private PriceTableRepository priceTableRepository;

    // ================================================================
    // 고소작업대 (AERIAL_PLATFORM) 단가 조회
    // ================================================================

    @Nested
    @DisplayName("고소작업대 (AERIAL_PLATFORM) 단가")
    class AerialPlatformPriceTests {

        @Test
        @DisplayName("고소작업대 7m 1일 단가 조회 - 성공")
        void aerialPlatform_7m_1day() {
            // given
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.AERIAL_PLATFORM)
                    .meter(7)
                    .durationType(PriceTable.DurationType.DAY)
                    .durationValue(1)
                    .build();

            PriceTable priceTable = PriceTable.builder()
                    .id(1L)
                    .equipmentType(Equipment.EquipmentType.AERIAL_PLATFORM)
                    .meter(7)
                    .durationType(PriceTable.DurationType.DAY)
                    .durationValue(1)
                    .basePrice(new BigDecimal("250000"))
                    .isActive(true)
                    .build();

            when(priceTableRepository
                    .findByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.AERIAL_PLATFORM, 7,
                            PriceTable.DurationType.DAY, 1))
                    .thenReturn(Optional.of(priceTable));

            // when
            PriceLookupResponse response = priceTableService.lookupPrice(request);

            // then
            assertThat(response).isNotNull();
            assertThat(response.getBasePrice()).isEqualByComparingTo(new BigDecimal("250000"));
            assertThat(response.getEquipmentTypeName()).isEqualTo("고소작업대");
            assertThat(response.getMeter()).isEqualTo(7);
            assertThat(response.getDurationType()).isEqualTo("DAY");
            assertThat(response.getDurationValue()).isEqualTo(1);
            assertThat(response.getTonnage()).isNull();

            verify(priceTableRepository)
                    .findByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.AERIAL_PLATFORM, 7,
                            PriceTable.DurationType.DAY, 1);
        }

        @Test
        @DisplayName("고소작업대 15m 4일 단가 조회 - 성공")
        void aerialPlatform_15m_4days() {
            // given
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.AERIAL_PLATFORM)
                    .meter(15)
                    .durationType(PriceTable.DurationType.DAY)
                    .durationValue(4)
                    .build();

            PriceTable priceTable = PriceTable.builder()
                    .id(2L)
                    .equipmentType(Equipment.EquipmentType.AERIAL_PLATFORM)
                    .meter(15)
                    .durationType(PriceTable.DurationType.DAY)
                    .durationValue(4)
                    .basePrice(new BigDecimal("1400000"))
                    .isActive(true)
                    .build();

            when(priceTableRepository
                    .findByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.AERIAL_PLATFORM, 15,
                            PriceTable.DurationType.DAY, 4))
                    .thenReturn(Optional.of(priceTable));

            // when
            PriceLookupResponse response = priceTableService.lookupPrice(request);

            // then
            assertThat(response.getBasePrice()).isEqualByComparingTo(new BigDecimal("1400000"));
            assertThat(response.getMeter()).isEqualTo(15);
            assertThat(response.getDurationValue()).isEqualTo(4);
        }

        @Test
        @DisplayName("고소작업대 meter 미입력 시 BAD_REQUEST")
        void aerialPlatform_noMeter_throwsBadRequest() {
            // given
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.AERIAL_PLATFORM)
                    .meter(null) // 미입력
                    .durationType(PriceTable.DurationType.DAY)
                    .durationValue(1)
                    .build();

            // when & then
            assertThatThrownBy(() -> priceTableService.lookupPrice(request))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    })
                    .hasMessageContaining("미터 값이 필요합니다");

            verify(priceTableRepository, never())
                    .findByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
                            any(), any(), any(), any());
        }
    }

    // ================================================================
    // 고소작업차 (HIGH_LIFT_TRUCK) 단가 조회
    // ================================================================

    @Nested
    @DisplayName("고소작업차 (HIGH_LIFT_TRUCK) 단가")
    class HighLiftTruckPriceTests {

        @Test
        @DisplayName("고소작업차 1~3.5톤 4시간 단가 조회 - 성공")
        void highLiftTruck_1ton_4hours() {
            // given
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .tonnage("1~3.5톤")
                    .durationType(PriceTable.DurationType.HOUR)
                    .durationValue(4)
                    .build();

            PriceTable priceTable = PriceTable.builder()
                    .id(10L)
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .tonnage("1~3.5톤")
                    .durationType(PriceTable.DurationType.HOUR)
                    .durationValue(4)
                    .basePrice(new BigDecimal("300000"))
                    .isActive(true)
                    .build();

            when(priceTableRepository
                    .findByEquipmentTypeAndTonnageAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.HIGH_LIFT_TRUCK, "1~3.5톤",
                            PriceTable.DurationType.HOUR, 4))
                    .thenReturn(Optional.of(priceTable));

            // when
            PriceLookupResponse response = priceTableService.lookupPrice(request);

            // then
            assertThat(response).isNotNull();
            assertThat(response.getBasePrice()).isEqualByComparingTo(new BigDecimal("300000"));
            assertThat(response.getEquipmentTypeName()).isEqualTo("고소작업차");
            assertThat(response.getTonnage()).isEqualTo("1~3.5톤");
            assertThat(response.getDurationType()).isEqualTo("HOUR");
            assertThat(response.getDurationValue()).isEqualTo(4);
            assertThat(response.getMeter()).isNull();

            verify(priceTableRepository)
                    .findByEquipmentTypeAndTonnageAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.HIGH_LIFT_TRUCK, "1~3.5톤",
                            PriceTable.DurationType.HOUR, 4);
        }

        @Test
        @DisplayName("고소작업차 5톤 8시간 단가 조회 - 성공")
        void highLiftTruck_5ton_8hours() {
            // given
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .tonnage("5톤")
                    .durationType(PriceTable.DurationType.HOUR)
                    .durationValue(8)
                    .build();

            PriceTable priceTable = PriceTable.builder()
                    .id(11L)
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .tonnage("5톤")
                    .durationType(PriceTable.DurationType.HOUR)
                    .durationValue(8)
                    .basePrice(new BigDecimal("800000"))
                    .isActive(true)
                    .build();

            when(priceTableRepository
                    .findByEquipmentTypeAndTonnageAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.HIGH_LIFT_TRUCK, "5톤",
                            PriceTable.DurationType.HOUR, 8))
                    .thenReturn(Optional.of(priceTable));

            // when
            PriceLookupResponse response = priceTableService.lookupPrice(request);

            // then
            assertThat(response.getBasePrice()).isEqualByComparingTo(new BigDecimal("800000"));
            assertThat(response.getTonnage()).isEqualTo("5톤");
        }

        @Test
        @DisplayName("고소작업차 tonnage 미입력 시 BAD_REQUEST")
        void highLiftTruck_noTonnage_throwsBadRequest() {
            // given
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .tonnage(null) // 미입력
                    .durationType(PriceTable.DurationType.HOUR)
                    .durationValue(4)
                    .build();

            // when & then
            assertThatThrownBy(() -> priceTableService.lookupPrice(request))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    })
                    .hasMessageContaining("톤수 값이 필요합니다");
        }
    }

    // ================================================================
    // 협의 가격 / 단가표에 없는 경우
    // ================================================================

    @Nested
    @DisplayName("협의 가격 및 예외 케이스")
    class NegotiablePriceTests {

        @Test
        @DisplayName("단가표에 없는 조건 조회 시 NOT_FOUND (협의 가격)")
        void priceNegotiable_noFixedPrice() {
            // given: DB에 해당 조건의 단가가 없음 (= 협의 필요)
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.AERIAL_PLATFORM)
                    .meter(20) // 20m는 표준 단가표에 없는 높이
                    .durationType(PriceTable.DurationType.DAY)
                    .durationValue(1)
                    .build();

            when(priceTableRepository
                    .findByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.AERIAL_PLATFORM, 20,
                            PriceTable.DurationType.DAY, 1))
                    .thenReturn(Optional.empty());

            // when & then: 단가 없으면 NOT_FOUND -> 프론트에서 "협의" 처리
            assertThatThrownBy(() -> priceTableService.lookupPrice(request))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    })
                    .hasMessageContaining("단가 정보를 찾을 수 없습니다");
        }

        @Test
        @DisplayName("지원하지 않는 장비 타입 조회 시 BAD_REQUEST")
        void unsupportedEquipmentType_throwsBadRequest() {
            // given: CRANE은 단가표 시스템 미지원
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.CRANE)
                    .durationType(PriceTable.DurationType.HOUR)
                    .durationValue(4)
                    .build();

            // when & then
            assertThatThrownBy(() -> priceTableService.lookupPrice(request))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    })
                    .hasMessageContaining("지원하지 않는 장비 타입");
        }
    }

    // ================================================================
    // 엣지 케이스
    // ================================================================

    @Nested
    @DisplayName("엣지 케이스 - 경계값 테스트")
    class EdgeCaseTests {

        @Test
        @DisplayName("0원 단가 조회 - 정상 반환")
        void edgeCase_zeroPrice() {
            // given: 프로모션/무료 배차 등 0원인 경우
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.AERIAL_PLATFORM)
                    .meter(7)
                    .durationType(PriceTable.DurationType.DAY)
                    .durationValue(1)
                    .build();

            PriceTable priceTable = PriceTable.builder()
                    .id(100L)
                    .equipmentType(Equipment.EquipmentType.AERIAL_PLATFORM)
                    .meter(7)
                    .durationType(PriceTable.DurationType.DAY)
                    .durationValue(1)
                    .basePrice(BigDecimal.ZERO)
                    .isActive(true)
                    .build();

            when(priceTableRepository
                    .findByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.AERIAL_PLATFORM, 7,
                            PriceTable.DurationType.DAY, 1))
                    .thenReturn(Optional.of(priceTable));

            // when
            PriceLookupResponse response = priceTableService.lookupPrice(request);

            // then: 0원도 정상적으로 반환됨
            assertThat(response).isNotNull();
            assertThat(response.getBasePrice()).isEqualByComparingTo(BigDecimal.ZERO);
            assertThat(response.getEquipmentTypeName()).isEqualTo("고소작업대");
        }

        @Test
        @DisplayName("최대값 단가 조회 - 정상 반환")
        void edgeCase_maxPrice() {
            // given: 대형 장비 장기 대여 등 고액 단가
            // PriceTable.basePrice: precision=15, scale=2 -> 최대 9999999999999.99
            BigDecimal maxPrice = new BigDecimal("9999999999999.99");

            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .tonnage("16톤이상")
                    .durationType(PriceTable.DurationType.HOUR)
                    .durationValue(8)
                    .build();

            PriceTable priceTable = PriceTable.builder()
                    .id(101L)
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .tonnage("16톤이상")
                    .durationType(PriceTable.DurationType.HOUR)
                    .durationValue(8)
                    .basePrice(maxPrice)
                    .isActive(true)
                    .build();

            when(priceTableRepository
                    .findByEquipmentTypeAndTonnageAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.HIGH_LIFT_TRUCK, "16톤이상",
                            PriceTable.DurationType.HOUR, 8))
                    .thenReturn(Optional.of(priceTable));

            // when
            PriceLookupResponse response = priceTableService.lookupPrice(request);

            // then: 최대값도 정상적으로 반환됨
            assertThat(response).isNotNull();
            assertThat(response.getBasePrice()).isEqualByComparingTo(maxPrice);
            assertThat(response.getTonnage()).isEqualTo("16톤이상");
        }

        @Test
        @DisplayName("비활성 단가는 조회되지 않음")
        void inactivePrice_notReturned() {
            // given: isActive=false인 단가는 조회 불가
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.AERIAL_PLATFORM)
                    .meter(10)
                    .durationType(PriceTable.DurationType.DAY)
                    .durationValue(2)
                    .build();

            // findBy...AndIsActiveTrue는 비활성 단가를 반환하지 않음
            when(priceTableRepository
                    .findByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.AERIAL_PLATFORM, 10,
                            PriceTable.DurationType.DAY, 2))
                    .thenReturn(Optional.empty());

            // when & then
            assertThatThrownBy(() -> priceTableService.lookupPrice(request))
                    .isInstanceOf(CustomException.class)
                    .satisfies(ex -> {
                        CustomException ce = (CustomException) ex;
                        assertThat(ce.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    });
        }

        @Test
        @DisplayName("소수점 가격 정밀도 유지")
        void decimalPricePrecision() {
            // given: 소수점이 있는 가격
            PriceLookupRequest request = PriceLookupRequest.builder()
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .tonnage("1~3.5톤")
                    .durationType(PriceTable.DurationType.HOUR)
                    .durationValue(1)
                    .build();

            PriceTable priceTable = PriceTable.builder()
                    .id(102L)
                    .equipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK)
                    .tonnage("1~3.5톤")
                    .durationType(PriceTable.DurationType.HOUR)
                    .durationValue(1)
                    .basePrice(new BigDecimal("123456.78"))
                    .isActive(true)
                    .build();

            when(priceTableRepository
                    .findByEquipmentTypeAndTonnageAndDurationTypeAndDurationValueAndIsActiveTrue(
                            Equipment.EquipmentType.HIGH_LIFT_TRUCK, "1~3.5톤",
                            PriceTable.DurationType.HOUR, 1))
                    .thenReturn(Optional.of(priceTable));

            // when
            PriceLookupResponse response = priceTableService.lookupPrice(request);

            // then: 소수점 정밀도 유지
            assertThat(response.getBasePrice()).isEqualByComparingTo(new BigDecimal("123456.78"));
            assertThat(response.getBasePrice().scale()).isGreaterThanOrEqualTo(2);
        }
    }
}
