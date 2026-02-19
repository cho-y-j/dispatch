import 'package:flutter_test/flutter_test.dart';
import 'package:dispatch_app/models/dispatch.dart';

void main() {
  // ===== 헬퍼 =====
  Map<String, dynamic> makeDispatchJson({
    String status = 'OPEN',
    Map<String, dynamic>? match,
  }) {
    return {
      'id': 1,
      'staff': {'id': 10, 'name': '김직원', 'phone': '010-0000-0000'},
      'siteAddress': '서울시 강남구 테헤란로 123',
      'siteDetail': '5층',
      'latitude': 37.5,
      'longitude': 127.0,
      'contactName': '현장담당',
      'contactPhone': '010-1111-2222',
      'workDate': '2026-02-20',
      'workTime': '09:00',
      'estimatedHours': 4,
      'workDescription': '외벽 작업',
      'equipmentType': 'HIGH_LIFT_TRUCK',
      'equipmentTypeName': '고소작업차',
      'minHeight': 15.0,
      'price': 350000.0,
      'priceNegotiable': false,
      'status': status,
      'match': match,
      'createdAt': '2026-02-19T10:00:00',
      'canAccept': true,
    };
  }

  Map<String, dynamic> makeMatchJson({String status = 'ACCEPTED'}) {
    return {
      'id': 100,
      'driverId': 5,
      'driverName': '이기사',
      'driverPhone': '010-3333-4444',
      'status': status,
      'matchedAt': '2026-02-19T11:00:00',
      'departedAt': null,
      'arrivedAt': null,
      'workStartedAt': null,
      'completedAt': null,
      'finalPrice': null,
      'workNotes': null,
      'workPhotos': ['photo1.jpg', 'photo2.jpg'],
    };
  }

  // ===== Dispatch.fromJson =====

  group('Dispatch.fromJson', () {
    test('정상 파싱 (match 없음)', () {
      final d = Dispatch.fromJson(makeDispatchJson());

      expect(d.id, 1);
      expect(d.staff.name, '김직원');
      expect(d.siteAddress, '서울시 강남구 테헤란로 123');
      expect(d.latitude, 37.5);
      expect(d.workDate, DateTime(2026, 2, 20));
      expect(d.equipmentType, EquipmentType.HIGH_LIFT_TRUCK);
      expect(d.price, 350000.0);
      expect(d.status, DispatchStatus.OPEN);
      expect(d.match, isNull);
      expect(d.canAccept, true);
    });

    test('match 포함 파싱', () {
      final d = Dispatch.fromJson(makeDispatchJson(
        status: 'MATCHED',
        match: makeMatchJson(),
      ));

      expect(d.status, DispatchStatus.MATCHED);
      expect(d.match, isNotNull);
      expect(d.match!.driverName, '이기사');
      expect(d.match!.status, MatchStatus.ACCEPTED);
      expect(d.match!.workPhotos, ['photo1.jpg', 'photo2.jpg']);
    });

    test('알 수 없는 equipmentType → OTHER', () {
      final json = makeDispatchJson();
      json['equipmentType'] = 'UNKNOWN_EQUIPMENT';
      final d = Dispatch.fromJson(json);
      expect(d.equipmentType, EquipmentType.OTHER);
    });

    test('알 수 없는 status → OPEN', () {
      final json = makeDispatchJson(status: 'UNKNOWN_STATUS');
      final d = Dispatch.fromJson(json);
      expect(d.status, DispatchStatus.OPEN);
    });

    test('nullable 필드 null 처리', () {
      final json = makeDispatchJson();
      json['siteDetail'] = null;
      json['latitude'] = null;
      json['longitude'] = null;
      json['price'] = null;
      json['minHeight'] = null;
      final d = Dispatch.fromJson(json);
      expect(d.siteDetail, isNull);
      expect(d.latitude, isNull);
      expect(d.price, isNull);
    });
  });

  // ===== Dispatch.statusText =====

  group('Dispatch.statusText', () {
    test('모든 상태 텍스트 매핑', () {
      final cases = {
        'OPEN': '배차 대기',
        'MATCHED': '매칭 완료',
        'DEPARTED': '출발함',
        'IN_PROGRESS': '작업 중',
        'COMPLETED': '완료',
        'CANCELLED': '취소됨',
      };

      for (final entry in cases.entries) {
        final d = Dispatch.fromJson(makeDispatchJson(status: entry.key));
        expect(d.statusText, entry.value, reason: 'Status ${entry.key}');
      }
    });
  });

  // ===== Dispatch.matchStatusText =====

  group('Dispatch.matchStatusText', () {
    test('match 없으면 빈 문자열', () {
      final d = Dispatch.fromJson(makeDispatchJson());
      expect(d.matchStatusText, '');
    });

    test('모든 매치 상태 텍스트 매핑', () {
      final cases = {
        'ACCEPTED': '수락됨',
        'EN_ROUTE': '이동 중',
        'ARRIVED': '현장 도착',
        'WORKING': '작업 중',
        'COMPLETED': '작업 완료',
        'SIGNED': '서명 완료',
        'CANCELLED': '취소됨',
      };

      for (final entry in cases.entries) {
        final d = Dispatch.fromJson(makeDispatchJson(
          status: 'MATCHED',
          match: makeMatchJson(status: entry.key),
        ));
        expect(d.matchStatusText, entry.value, reason: 'MatchStatus ${entry.key}');
      }
    });
  });

  // ===== StaffInfo.fromJson =====

  group('StaffInfo.fromJson', () {
    test('정상 파싱', () {
      final staff = StaffInfo.fromJson({'id': 10, 'name': '김직원', 'phone': '010-0000-0000'});
      expect(staff.id, 10);
      expect(staff.name, '김직원');
    });
  });

  // ===== MatchInfo.fromJson =====

  group('MatchInfo.fromJson', () {
    test('모든 시간 필드 파싱', () {
      final json = {
        'id': 100,
        'driverId': 5,
        'driverName': '이기사',
        'driverPhone': '010-3333-4444',
        'status': 'COMPLETED',
        'matchedAt': '2026-02-19T11:00:00',
        'departedAt': '2026-02-19T12:00:00',
        'arrivedAt': '2026-02-19T13:00:00',
        'workStartedAt': '2026-02-19T13:30:00',
        'completedAt': '2026-02-19T17:00:00',
        'finalPrice': 400000.0,
        'workNotes': '작업 완료',
        'workReportUrl': '/reports/100.pdf',
        'workPhotos': ['a.jpg'],
      };

      final m = MatchInfo.fromJson(json);
      expect(m.matchedAt, DateTime(2026, 2, 19, 11, 0));
      expect(m.completedAt, DateTime(2026, 2, 19, 17, 0));
      expect(m.finalPrice, 400000.0);
      expect(m.workPhotos, ['a.jpg']);
    });

    test('시간 필드 전부 null', () {
      final json = {
        'id': 100,
        'driverId': 5,
        'driverName': '이기사',
        'driverPhone': '010-3333-4444',
        'status': 'ACCEPTED',
      };

      final m = MatchInfo.fromJson(json);
      expect(m.matchedAt, isNull);
      expect(m.departedAt, isNull);
      expect(m.workPhotos, isEmpty);
    });

    test('알 수 없는 status → ACCEPTED', () {
      final json = {
        'id': 100, 'driverId': 5, 'driverName': 'A', 'driverPhone': '010',
        'status': 'UNKNOWN',
      };
      expect(MatchInfo.fromJson(json).status, MatchStatus.ACCEPTED);
    });
  });
}
