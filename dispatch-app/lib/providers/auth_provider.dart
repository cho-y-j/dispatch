import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../models/user.dart';
import '../models/auth_response.dart';
import '../services/api_service.dart';
import '../services/fcm_service.dart';

class AuthProvider with ChangeNotifier {
  final ApiService _apiService = ApiService();
  final FcmService _fcmService = FcmService();
  User? _user;
  bool _isLoading = false;
  String? _error;
  String? _token;
  bool _passwordChangeRequired = false;

  User? get user => _user;
  bool get isLoading => _isLoading;
  bool get isLoggedIn => _user != null;
  bool get isAuthenticated => _user != null;
  String? get error => _error;
  String? get token => _token;
  bool get passwordChangeRequired => _passwordChangeRequired;

  static const _secureStorage = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
  );
  static const _cachedUserKey = 'cached_user';

  /// 유저 정보를 SecureStorage에 암호화 캐시
  Future<void> _saveUserToLocal(User user) async {
    await _secureStorage.write(key: _cachedUserKey, value: jsonEncode({
      'id': user.id,
      'email': user.email,
      'name': user.name,
      'phone': user.phone,
      'role': user.role.name,
      'status': user.status.name,
      'profileImageUrl': user.profileImageUrl,
      'orgRole': user.orgRole,
      'accountType': user.accountType,
    }));
  }

  /// SecureStorage에서 캐시된 유저 복원
  Future<User?> _loadUserFromLocal() async {
    final cached = await _secureStorage.read(key: _cachedUserKey);
    if (cached == null) return null;
    try {
      final data = jsonDecode(cached) as Map<String, dynamic>;
      return User(
        id: data['id'],
        email: data['email'],
        name: data['name'],
        phone: data['phone'],
        role: UserRole.values.firstWhere(
          (r) => r.name == data['role'],
          orElse: () => UserRole.DRIVER,
        ),
        status: UserStatus.values.firstWhere(
          (s) => s.name == data['status'],
          orElse: () => UserStatus.PENDING,
        ),
        profileImageUrl: data['profileImageUrl'],
        orgRole: data['orgRole'],
        accountType: data['accountType'],
      );
    } catch (e) {
      debugPrint('캐시된 유저 복원 실패: $e');
      return null;
    }
  }

  /// 캐시된 유저 삭제
  Future<void> _clearLocalUser() async {
    await _secureStorage.delete(key: _cachedUserKey);
  }

  Future<bool> register({
    required String email,
    required String password,
    required String name,
    required String phone,
    String? accountType,
    bool termsConsent = false,
    bool privacyConsent = false,
    bool locationConsent = false,
    bool thirdPartyConsent = false,
    bool marketingConsent = false,
  }) async {
    return registerWithRole(
      email: email,
      password: password,
      name: name,
      phone: phone,
      role: 'DRIVER',
      accountType: accountType,
      termsConsent: termsConsent,
      privacyConsent: privacyConsent,
      locationConsent: locationConsent,
      thirdPartyConsent: thirdPartyConsent,
      marketingConsent: marketingConsent,
    );
  }

  Future<bool> registerWithRole({
    required String email,
    required String password,
    required String name,
    required String phone,
    required String role,
    String? accountType,
    bool termsConsent = false,
    bool privacyConsent = false,
    bool locationConsent = false,
    bool thirdPartyConsent = false,
    bool marketingConsent = false,
  }) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final response = await _apiService.register(
        email: email,
        password: password,
        name: name,
        phone: phone,
        role: role,
        accountType: accountType,
        termsConsent: termsConsent,
        privacyConsent: privacyConsent,
        locationConsent: locationConsent,
        thirdPartyConsent: thirdPartyConsent,
        marketingConsent: marketingConsent,
      );

      if (response.data['success']) {
        final authResponse = AuthResponse.fromJson(response.data['data']);
        await _apiService.saveTokens(
          authResponse.accessToken,
          authResponse.refreshToken,
        );
        _token = authResponse.accessToken;
        _user = authResponse.user;
        await _saveUserToLocal(authResponse.user);
        _isLoading = false;
        notifyListeners();
        return true;
      } else {
        _error = response.data['message'];
      }
    } on DioException catch (e) {
      debugPrint('회원가입 에러: $e');
      final data = e.response?.data;
      if (data is Map && data['message'] != null) {
        _error = data['message'];
      } else {
        _error = '회원가입에 실패했습니다';
      }
    } catch (e) {
      debugPrint('회원가입 에러: $e');
      _error = '회원가입에 실패했습니다';
    }

    _isLoading = false;
    notifyListeners();
    return false;
  }

  Future<bool> login({required String email, required String password}) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final response = await _apiService.login(
        email: email,
        password: password,
      );

      if (response.data['success']) {
        final authResponse = AuthResponse.fromJson(response.data['data']);
        await _apiService.saveTokens(
          authResponse.accessToken,
          authResponse.refreshToken,
        );
        _token = authResponse.accessToken;
        _user = authResponse.user;
        _passwordChangeRequired = authResponse.passwordChangeRequired;
        await _saveUserToLocal(authResponse.user);

        // FCM 토큰 등록 (실패해도 무시)
        try {
          await _fcmService.registerToken();
        } catch (e) {
          // FCM 미설정 시 무시
        }

        _isLoading = false;
        notifyListeners();
        return true;
      } else {
        _error = response.data['message'];
      }
    } on DioException catch (e) {
      final data = e.response?.data;
      if (data is Map && data['message'] != null) {
        _error = data['message'];
      } else {
        _error = '로그인에 실패했습니다';
      }
    } catch (e) {
      _error = '로그인에 실패했습니다';
    }

    _isLoading = false;
    notifyListeners();
    return false;
  }

  Future<bool> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    try {
      final response = await _apiService.changePassword(
        currentPassword: currentPassword,
        newPassword: newPassword,
      );
      if (response.data['success']) {
        _passwordChangeRequired = false;
        notifyListeners();
        return true;
      }
    } on DioException catch (e) {
      final data = e.response?.data;
      if (data is Map && data['message'] != null) {
        _error = data['message'];
      } else {
        _error = '비밀번호 변경에 실패했습니다';
      }
      notifyListeners();
    }
    return false;
  }

  Future<void> logout() async {
    // FCM 토큰 삭제 (실패해도 무시)
    try {
      await _fcmService.unregisterToken();
    } catch (e) {
      // FCM 미설정 시 무시
    }

    await _apiService.clearTokens();
    await _clearLocalUser();
    _user = null;
    _token = null;
    notifyListeners();
  }

  Future<bool> checkLoginStatus() async {
    return checkAuthStatus();
  }

  Future<bool> checkAuthStatus() async {
    _isLoading = true;
    notifyListeners();

    final accessToken = await _apiService.getAccessToken();
    if (accessToken != null) {
      // 먼저 캐시된 유저 복원 시도
      final cachedUser = await _loadUserFromLocal();

      try {
        final response = await _apiService.getProfile();
        if (response.data['success']) {
          _token = accessToken;
          final data = response.data['data'];
          _user = User(
            id: data['userId'],
            email: data['email'],
            name: data['name'],
            phone: data['phone'],
            role: UserRole.DRIVER,
            status: _parseUserStatus(data['verificationStatus']),
            orgRole: data['orgRole'],
            accountType: data['accountType'],
          );
          await _saveUserToLocal(_user!);
          _isLoading = false;
          notifyListeners();
          return true;
        }
      } catch (e) {
        debugPrint('checkAuthStatus error: $e');
        // 네트워크 오류 또는 COMPANY 사용자(drivers/profile 없음) →
        // 캐시된 유저가 있으면 그대로 유지
        if (cachedUser != null) {
          _token = accessToken;
          _user = cachedUser;
          _isLoading = false;
          notifyListeners();
          return true;
        }
      }
    }
    _token = null;
    _isLoading = false;
    notifyListeners();
    return false;
  }

  UserStatus _parseUserStatus(String? verificationStatus) {
    switch (verificationStatus) {
      case 'VERIFIED':
        return UserStatus.APPROVED;
      case 'REJECTED':
        return UserStatus.REJECTED;
      case 'PENDING':
      case 'VERIFYING':
      default:
        return UserStatus.PENDING;
    }
  }

  void updateUser(User updatedUser) {
    _user = updatedUser;
    _saveUserToLocal(updatedUser);
    notifyListeners();
  }

  void clearError() {
    _error = null;
    notifyListeners();
  }
}
