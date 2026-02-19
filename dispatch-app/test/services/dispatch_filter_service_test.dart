import 'package:flutter_test/flutter_test.dart';
import 'package:dispatch_app/services/dispatch_filter_service.dart';
import 'package:dispatch_app/models/dispatch.dart';

void main() {
  // ===== 헬퍼 =====
  Dispatch makeDispatch({
    int id = 1,
    String equipmentType = 'HIGH_LIFT_TRUCK',
    String siteAddress = '서울특별시 강남구 테헤란로 123',
    double? latitude = 37.5665,
    double? longitude = 126.9780,
  }) {
    return Dispatch.fromJson({
      'id': id,
      'staff': {'id': 1, 'name': 'A', 'phone': '010'},
      'siteAddress': siteAddress,
      'latitude': latitude,
      'longitude': longitude,
      'workDate': '2026-02-20',
      'workTime': '09:00',
      'equipmentType': equipmentType,
      'equipmentTypeName': '',
      'status': 'OPEN',
      'createdAt': '2026-02-19T10:00:00',
    });
  }

  // ===== applyFilters =====

  group('DispatchFilterService.applyFilters', () {
    test('filterEnabled=false → 전체 반환', () {
      final dispatches = [makeDispatch(id: 1), makeDispatch(id: 2)];
      final result = DispatchFilterService.applyFilters(
        dispatches: dispatches,
        filterEnabled: false,
      );
      expect(result, hasLength(2));
    });

    test('필터 활성화 but 조건 없음 → 전체 반환', () {
      final dispatches = [makeDispatch(id: 1)];
      final result = DispatchFilterService.applyFilters(
        dispatches: dispatches,
        filterEnabled: true,
        // 모든 필터 조건 비어있음
      );
      expect(result, hasLength(1));
    });

    test('장비 타입 필터', () {
      final dispatches = [
        makeDispatch(id: 1, equipmentType: 'HIGH_LIFT_TRUCK'),
        makeDispatch(id: 2, equipmentType: 'AERIAL_PLATFORM'),
        makeDispatch(id: 3, equipmentType: 'CRANE'),
      ];

      final result = DispatchFilterService.applyFilters(
        dispatches: dispatches,
        filterEnabled: true,
        preferredEquipmentTypes: ['HIGH_LIFT_TRUCK', 'AERIAL_PLATFORM'],
      );

      expect(result, hasLength(2));
      expect(result.map((d) => d.id), containsAll([1, 2]));
    });

    test('거리 필터 - 가까운 배차만 통과', () {
      final dispatches = [
        makeDispatch(id: 1, latitude: 37.5665, longitude: 126.9780), // 서울시청
        makeDispatch(id: 2, latitude: 35.1796, longitude: 129.0756), // 부산 (멀리)
      ];

      final result = DispatchFilterService.applyFilters(
        dispatches: dispatches,
        filterEnabled: true,
        baseLatitude: 37.5665,
        baseLongitude: 126.9780,
        maxDistanceKm: 10,
      );

      expect(result, hasLength(1));
      expect(result[0].id, 1);
    });

    test('거리 필터 - 좌표 없는 배차는 통과', () {
      final dispatches = [
        makeDispatch(id: 1, latitude: null, longitude: null),
      ];

      final result = DispatchFilterService.applyFilters(
        dispatches: dispatches,
        filterEnabled: true,
        baseLatitude: 37.5665,
        baseLongitude: 126.9780,
        maxDistanceKm: 10,
      );

      expect(result, hasLength(1)); // 좌표 없으면 스킵
    });

    test('지역 필터 - 주소 포함 매칭', () {
      final dispatches = [
        makeDispatch(id: 1, siteAddress: '서울특별시 강남구 테헤란로 123'),
        makeDispatch(id: 2, siteAddress: '부산광역시 해운대구 해운대로 456'),
        makeDispatch(id: 3, siteAddress: '서울특별시 서초구 반포대로 789'),
      ];

      final result = DispatchFilterService.applyFilters(
        dispatches: dispatches,
        filterEnabled: true,
        preferredRegions: ['서울특별시'],
      );

      expect(result, hasLength(2));
      expect(result.map((d) => d.id), containsAll([1, 3]));
    });

    test('지역 필터 - "시/도 > 구/군" 형식 매칭', () {
      final dispatches = [
        makeDispatch(id: 1, siteAddress: '서울특별시 강남구 역삼동'),
        makeDispatch(id: 2, siteAddress: '서울특별시 서초구 서초동'),
      ];

      final result = DispatchFilterService.applyFilters(
        dispatches: dispatches,
        filterEnabled: true,
        preferredRegions: ['서울특별시 > 강남구'],
      );

      expect(result, hasLength(1));
      expect(result[0].id, 1);
    });

    test('복합 필터 (장비 + 지역) - AND 조건', () {
      final dispatches = [
        makeDispatch(id: 1, equipmentType: 'HIGH_LIFT_TRUCK', siteAddress: '서울 강남구'),
        makeDispatch(id: 2, equipmentType: 'CRANE', siteAddress: '서울 강남구'),
        makeDispatch(id: 3, equipmentType: 'HIGH_LIFT_TRUCK', siteAddress: '부산 해운대구'),
      ];

      final result = DispatchFilterService.applyFilters(
        dispatches: dispatches,
        filterEnabled: true,
        preferredEquipmentTypes: ['HIGH_LIFT_TRUCK'],
        preferredRegions: ['서울'],
      );

      expect(result, hasLength(1));
      expect(result[0].id, 1);
    });
  });

  // ===== getShortName =====

  group('DispatchFilterService.getShortName', () {
    test('주요 시/도 축약명 변환', () {
      expect(DispatchFilterService.getShortName('서울특별시'), '서울');
      expect(DispatchFilterService.getShortName('부산광역시'), '부산');
      expect(DispatchFilterService.getShortName('경기도'), '경기');
      expect(DispatchFilterService.getShortName('충청남도'), '충남');
      expect(DispatchFilterService.getShortName('제주특별자치도'), '제주');
      expect(DispatchFilterService.getShortName('강원특별자치도'), '강원');
      expect(DispatchFilterService.getShortName('세종특별자치시'), '세종');
    });

    test('매핑에 없는 값 → 그대로 반환', () {
      expect(DispatchFilterService.getShortName('알 수 없는 지역'), '알 수 없는 지역');
      expect(DispatchFilterService.getShortName('서울'), '서울');
    });
  });

  // ===== parsePreferences =====

  group('DispatchFilterService.parsePreferences', () {
    test('문자열 형식 파싱 (콤마 구분)', () {
      final params = DispatchFilterService.parsePreferences({
        'filterEnabled': true,
        'preferredRegions': '서울특별시,부산광역시',
        'preferredEquipmentTypes': 'HIGH_LIFT_TRUCK,CRANE',
        'baseLatitude': 37.5,
        'baseLongitude': 127.0,
        'maxDistanceKm': 20,
      });

      expect(params.filterEnabled, true);
      expect(params.preferredRegions, ['서울특별시', '부산광역시']);
      expect(params.preferredEquipmentTypes, ['HIGH_LIFT_TRUCK', 'CRANE']);
      expect(params.baseLatitude, 37.5);
      expect(params.maxDistanceKm, 20);
    });

    test('리스트 형식 파싱', () {
      final params = DispatchFilterService.parsePreferences({
        'filterEnabled': true,
        'preferredRegions': ['서울', '경기'],
        'preferredEquipmentTypes': ['CRANE'],
      });

      expect(params.preferredRegions, ['서울', '경기']);
      expect(params.preferredEquipmentTypes, ['CRANE']);
    });

    test('빈 값 처리', () {
      final params = DispatchFilterService.parsePreferences({
        'filterEnabled': false,
        'preferredRegions': '',
        'preferredEquipmentTypes': null,
      });

      expect(params.filterEnabled, false);
      expect(params.preferredRegions, isEmpty);
      expect(params.preferredEquipmentTypes, isEmpty);
    });

    test('기본값 처리', () {
      final params = DispatchFilterService.parsePreferences({});
      expect(params.filterEnabled, false);
      expect(params.baseLatitude, isNull);
      expect(params.maxDistanceKm, 50);
    });
  });
}
