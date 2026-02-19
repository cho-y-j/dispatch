import 'package:flutter_test/flutter_test.dart';
import 'package:dispatch_app/models/user.dart';

void main() {
  group('User.fromJson', () {
    test('정상 JSON 파싱', () {
      final json = {
        'id': 1,
        'email': 'test@test.com',
        'name': '홍길동',
        'phone': '010-1234-5678',
        'role': 'DRIVER',
        'status': 'APPROVED',
        'profileImageUrl': 'https://example.com/img.jpg',
      };

      final user = User.fromJson(json);

      expect(user.id, 1);
      expect(user.email, 'test@test.com');
      expect(user.name, '홍길동');
      expect(user.phone, '010-1234-5678');
      expect(user.role, UserRole.DRIVER);
      expect(user.status, UserStatus.APPROVED);
      expect(user.profileImageUrl, 'https://example.com/img.jpg');
    });

    test('모든 UserRole 파싱', () {
      for (final role in UserRole.values) {
        final json = {
          'id': 1, 'email': 'a@b.com', 'name': 'A', 'phone': '010',
          'role': role.name, 'status': 'PENDING',
        };
        expect(User.fromJson(json).role, role);
      }
    });

    test('모든 UserStatus 파싱', () {
      for (final status in UserStatus.values) {
        final json = {
          'id': 1, 'email': 'a@b.com', 'name': 'A', 'phone': '010',
          'role': 'DRIVER', 'status': status.name,
        };
        expect(User.fromJson(json).status, status);
      }
    });

    test('알 수 없는 role → DRIVER 기본값', () {
      final json = {
        'id': 1, 'email': 'a@b.com', 'name': 'A', 'phone': '010',
        'role': 'UNKNOWN_ROLE', 'status': 'PENDING',
      };
      expect(User.fromJson(json).role, UserRole.DRIVER);
    });

    test('알 수 없는 status → PENDING 기본값', () {
      final json = {
        'id': 1, 'email': 'a@b.com', 'name': 'A', 'phone': '010',
        'role': 'DRIVER', 'status': 'UNKNOWN_STATUS',
      };
      expect(User.fromJson(json).status, UserStatus.PENDING);
    });

    test('profileImageUrl null 허용', () {
      final json = {
        'id': 1, 'email': 'a@b.com', 'name': 'A', 'phone': '010',
        'role': 'DRIVER', 'status': 'PENDING',
      };
      expect(User.fromJson(json).profileImageUrl, isNull);
    });
  });

  group('User getters', () {
    User makeUser({UserRole role = UserRole.DRIVER, UserStatus status = UserStatus.PENDING}) {
      return User(id: 1, email: 'a@b.com', name: 'A', phone: '010', role: role, status: status);
    }

    test('isApproved', () {
      expect(makeUser(status: UserStatus.APPROVED).isApproved, true);
      expect(makeUser(status: UserStatus.PENDING).isApproved, false);
      expect(makeUser(status: UserStatus.REJECTED).isApproved, false);
      expect(makeUser(status: UserStatus.SUSPENDED).isApproved, false);
    });

    test('isPending', () {
      expect(makeUser(status: UserStatus.PENDING).isPending, true);
      expect(makeUser(status: UserStatus.APPROVED).isPending, false);
    });

    test('isDriver', () {
      expect(makeUser(role: UserRole.DRIVER).isDriver, true);
      expect(makeUser(role: UserRole.COMPANY).isDriver, false);
    });

    test('isCompany', () {
      expect(makeUser(role: UserRole.COMPANY).isCompany, true);
      expect(makeUser(role: UserRole.DRIVER).isCompany, false);
    });

    test('isAdmin', () {
      expect(makeUser(role: UserRole.ADMIN).isAdmin, true);
      expect(makeUser(role: UserRole.STAFF).isAdmin, false);
    });
  });

  group('User.copyWith', () {
    test('profileImageUrl 변경', () {
      final user = User(id: 1, email: 'a@b.com', name: 'A', phone: '010',
          role: UserRole.DRIVER, status: UserStatus.APPROVED, profileImageUrl: 'old.jpg');
      final copied = user.copyWith(profileImageUrl: 'new.jpg');

      expect(copied.profileImageUrl, 'new.jpg');
      expect(copied.id, user.id);
      expect(copied.name, user.name);
      expect(user.profileImageUrl, 'old.jpg'); // 원본 불변
    });

    test('null 전달 시 기존 값 유지', () {
      final user = User(id: 1, email: 'a@b.com', name: 'A', phone: '010',
          role: UserRole.DRIVER, status: UserStatus.APPROVED, profileImageUrl: 'keep.jpg');
      final copied = user.copyWith();
      expect(copied.profileImageUrl, 'keep.jpg');
    });
  });
}
