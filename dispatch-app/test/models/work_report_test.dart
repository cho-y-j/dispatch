import 'package:flutter_test/flutter_test.dart';
import 'package:dispatch_app/models/work_report.dart';

void main() {
  Map<String, dynamic> makeWorkReportJson({
    double? originalPrice,
    double? finalPrice,
    String? driverSignature,
    String? clientSignature,
    bool? companyConfirmed,
  }) {
    return {
      'dispatchId': 1,
      'matchId': 100,
      'siteAddress': '서울시 강남구',
      'workDate': '2026-02-20',
      'staffName': '김직원',
      'staffPhone': '010-0000-0000',
      'driverId': 5,
      'driverName': '이기사',
      'driverPhone': '010-1111-2222',
      'originalPrice': originalPrice,
      'finalPrice': finalPrice,
      'driverSignature': driverSignature,
      'clientSignature': clientSignature,
      'companyConfirmed': companyConfirmed,
      'status': 'COMPLETED',
      'dispatchStatus': 'COMPLETED',
    };
  }

  group('WorkReport.fromJson', () {
    test('정상 파싱', () {
      final wr = WorkReport.fromJson(makeWorkReportJson(
        originalPrice: 300000,
        finalPrice: 350000,
      ));

      expect(wr.dispatchId, 1);
      expect(wr.matchId, 100);
      expect(wr.driverName, '이기사');
      expect(wr.originalPrice, 300000.0);
      expect(wr.finalPrice, 350000.0);
    });

    test('시간 필드 파싱', () {
      final json = makeWorkReportJson();
      json['matchedAt'] = '2026-02-19T11:00:00';
      json['completedAt'] = '2026-02-19T17:00:00';
      json['driverSignedAt'] = '2026-02-19T17:30:00';

      final wr = WorkReport.fromJson(json);
      expect(wr.matchedAt, DateTime(2026, 2, 19, 11, 0));
      expect(wr.completedAt, DateTime(2026, 2, 19, 17, 0));
      expect(wr.driverSignedAt, DateTime(2026, 2, 19, 17, 30));
    });

    test('모든 nullable 필드 null 처리', () {
      final wr = WorkReport.fromJson(makeWorkReportJson());
      expect(wr.originalPrice, isNull);
      expect(wr.finalPrice, isNull);
      expect(wr.driverSignature, isNull);
      expect(wr.clientSignature, isNull);
      expect(wr.companyConfirmed, isNull);
      expect(wr.matchedAt, isNull);
      expect(wr.departedAt, isNull);
    });
  });

  group('WorkReport getters', () {
    test('isSignedByDriver - 서명 있으면 true', () {
      expect(WorkReport.fromJson(makeWorkReportJson(driverSignature: 'sig')).isSignedByDriver, true);
      expect(WorkReport.fromJson(makeWorkReportJson(driverSignature: null)).isSignedByDriver, false);
    });

    test('isSignedByClient - 서명 있으면 true', () {
      expect(WorkReport.fromJson(makeWorkReportJson(clientSignature: 'sig')).isSignedByClient, true);
      expect(WorkReport.fromJson(makeWorkReportJson(clientSignature: null)).isSignedByClient, false);
    });

    test('isConfirmedByCompany - true일 때만 true', () {
      expect(WorkReport.fromJson(makeWorkReportJson(companyConfirmed: true)).isConfirmedByCompany, true);
      expect(WorkReport.fromJson(makeWorkReportJson(companyConfirmed: false)).isConfirmedByCompany, false);
      expect(WorkReport.fromJson(makeWorkReportJson(companyConfirmed: null)).isConfirmedByCompany, false);
    });

    test('displayPrice - finalPrice 우선, 없으면 originalPrice, 둘 다 없으면 0', () {
      expect(
        WorkReport.fromJson(makeWorkReportJson(finalPrice: 400000, originalPrice: 300000)).displayPrice,
        400000.0,
      );
      expect(
        WorkReport.fromJson(makeWorkReportJson(finalPrice: null, originalPrice: 300000)).displayPrice,
        300000.0,
      );
      expect(
        WorkReport.fromJson(makeWorkReportJson(finalPrice: null, originalPrice: null)).displayPrice,
        0,
      );
    });
  });
}
