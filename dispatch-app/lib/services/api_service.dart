import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../config/app_config.dart';

class ApiService {
  static String get baseUrl => AppConfig.apiBaseUrl;

  late final Dio _dio;
  final FlutterSecureStorage _storage = const FlutterSecureStorage(
    aOptions: AndroidOptions(
      encryptedSharedPreferences: true,
      resetOnError: true, // Android 15+ 암호화 키 변경 시 자동 초기화
    ),
  );

  ApiService() {
    _dio = Dio(BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 10),
      headers: {'Content-Type': 'application/json'},
    ));

    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await _storage.read(key: 'accessToken');
        if (token != null) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        return handler.next(options);
      },
      onError: (error, handler) async {
        if (error.response?.statusCode == 401) {
          // 토큰 만료 시 리프레시 시도
          final refreshed = await _refreshToken();
          if (refreshed) {
            // 원래 요청 재시도
            final opts = error.requestOptions;
            final token = await _storage.read(key: 'accessToken');
            opts.headers['Authorization'] = 'Bearer $token';
            final response = await _dio.fetch(opts);
            return handler.resolve(response);
          }
        }
        return handler.next(error);
      },
    ));
  }

  Future<bool> _refreshToken() async {
    try {
      final refreshToken = await _storage.read(key: 'refreshToken');
      if (refreshToken == null) return false;

      final response = await _dio.post(
        '/auth/refresh',
        options: Options(headers: {'X-Refresh-Token': refreshToken}),
      );

      if (response.data['success']) {
        await _storage.write(
          key: 'accessToken',
          value: response.data['data']['accessToken'],
        );
        await _storage.write(
          key: 'refreshToken',
          value: response.data['data']['refreshToken'],
        );
        return true;
      }
    } catch (e) {
      // 리프레시 실패
    }
    return false;
  }

  // 인증
  Future<Response> register({
    required String email,
    required String password,
    required String name,
    required String phone,
    String role = 'DRIVER',
    String? accountType,
    bool termsConsent = false,
    bool privacyConsent = false,
    bool locationConsent = false,
    bool thirdPartyConsent = false,
    bool marketingConsent = false,
  }) {
    final data = {
      'email': email,
      'password': password,
      'name': name,
      'phone': phone,
      'role': role,
      'termsConsent': termsConsent,
      'privacyConsent': privacyConsent,
      'locationConsent': locationConsent,
      'thirdPartyConsent': thirdPartyConsent,
      'marketingConsent': marketingConsent,
    };
    if (accountType != null) {
      data['accountType'] = accountType;
    }
    return _dio.post('/auth/register', data: data);
  }

  // 설치 협력사 등록
  Future<Response> registerCompany({
    required String name,
    required String businessNumber,
    required String representative,
    String? address,
    String? phone,
    required String contactName,
    required String contactEmail,
    required String contactPhone,
    required String password,
    bool termsConsent = false,
    bool privacyConsent = false,
    bool thirdPartyConsent = false,
    bool marketingConsent = false,
  }) {
    return _dio.post('/companies/register', data: {
      'name': name,
      'businessNumber': businessNumber,
      'representative': representative,
      if (address != null) 'address': address,
      if (phone != null) 'phone': phone,
      'contactName': contactName,
      'contactEmail': contactEmail,
      'contactPhone': contactPhone,
      'password': password,
      'termsConsent': termsConsent,
      'privacyConsent': privacyConsent,
      'thirdPartyConsent': thirdPartyConsent,
      'marketingConsent': marketingConsent,
    });
  }

  // 회원 탈퇴
  Future<Response> withdraw() {
    return _dio.post('/users/withdraw');
  }

  Future<Response> login({required String email, required String password}) {
    return _dio.post('/auth/login', data: {
      'email': email,
      'password': password,
    });
  }

  // 장비 공급사
  Future<Response> registerDriver({
    required String businessRegNumber,
    required String driverLicenseNumber,
  }) {
    return _dio.post('/drivers/register', data: {
      'businessRegistrationNumber': businessRegNumber,
      'driverLicenseNumber': driverLicenseNumber,
    });
  }

  Future<Response> uploadDocument(String type, dynamic file) {
    final endpoint = type == 'business_registration'
        ? '/drivers/documents/business-registration'
        : '/drivers/documents/driver-license';

    return _dio.post(
      endpoint,
      data: FormData.fromMap({
        'file': MultipartFile.fromFileSync(file.path),
      }),
    );
  }

  Future<Response> uploadBusinessRegistration(String filePath) {
    return _dio.post(
      '/drivers/documents/business-registration',
      data: FormData.fromMap({
        'file': MultipartFile.fromFileSync(filePath),
      }),
    );
  }

  Future<Response> uploadDriverLicense(String filePath) {
    return _dio.post(
      '/drivers/documents/driver-license',
      data: FormData.fromMap({
        'file': MultipartFile.fromFileSync(filePath),
      }),
    );
  }

  // 장비
  Future<Response> registerEquipment({
    required String type,
    String? model,
    double? tonnage,
    String? vehicleNumber,
    int? productionYear,
    String? registrationDate,
  }) {
    return _dio.post('/equipments', data: {
      'type': type,
      'model': model,
      'tonnage': tonnage,
      'vehicleNumber': vehicleNumber,
      if (productionYear != null) 'productionYear': productionYear,
      if (registrationDate != null) 'registrationDate': registrationDate,
    });
  }

  Future<Response> getMyEquipments() {
    return _dio.get('/equipments/my');
  }

  Future<Response> updateEquipment(int id, Map<String, dynamic> data) {
    return _dio.put('/equipments/$id', data: data);
  }

  Future<Response> deleteEquipment(int id) {
    return _dio.delete('/equipments/$id');
  }

  Future<Response> uploadEquipmentImage(int equipmentId, dynamic file) {
    return _dio.post(
      '/equipments/$equipmentId/images',
      data: FormData.fromMap({
        'file': MultipartFile.fromFileSync(file.path),
      }),
    );
  }

  Future<Response> getProfile() {
    return _dio.get('/drivers/profile');
  }

  Future<Response> updateLocation(double latitude, double longitude) {
    return _dio.put('/drivers/location', data: {
      'latitude': latitude,
      'longitude': longitude,
    });
  }

  Future<Response> setActive(bool active) {
    return _dio.put('/drivers/active', queryParameters: {'active': active});
  }

  // 배차
  Future<Response> getAvailableDispatches({
    double? latitude,
    double? longitude,
    double radiusKm = 50,
  }) {
    return _dio.get('/dispatches/available', queryParameters: {
      if (latitude != null) 'latitude': latitude,
      if (longitude != null) 'longitude': longitude,
      'radiusKm': radiusKm,
    });
  }

  Future<Response> getDispatchDetail(int id) {
    return _dio.get('/dispatches/$id');
  }

  Future<Response> acceptDispatch(int id) {
    return _dio.post('/dispatches/$id/accept');
  }

  Future<Response> acceptDispatchAsSupplier(int id, {required int equipmentId, required int executorId}) {
    return _dio.post('/dispatches/$id/accept-as-supplier', data: {
      'equipmentId': equipmentId,
      'executorId': executorId,
    });
  }

  Future<Response> rejectPreferredDispatch(int id) {
    return _dio.post('/dispatches/$id/reject-preferred');
  }

  Future<Response> departForSite(int id) {
    return _dio.post('/dispatches/$id/depart');
  }

  Future<Response> updateEta(int dispatchId, double latitude, double longitude) {
    return _dio.post('/dispatches/$dispatchId/eta', data: {
      'latitude': latitude,
      'longitude': longitude,
    });
  }

  Future<Response> getEta(int dispatchId) {
    return _dio.get('/dispatches/$dispatchId/eta');
  }

  Future<Response> requestEta(int dispatchId) {
    return _dio.post('/dispatches/$dispatchId/eta/request');
  }

  Future<Response> arriveAtSite(int id) {
    return _dio.post('/dispatches/$id/arrive');
  }

  Future<Response> startWork(int id) {
    return _dio.post('/dispatches/$id/start-work');
  }

  Future<Response> completeWork(int id) {
    return _dio.post('/dispatches/$id/complete');
  }

  Future<Response> signByDriver(int id, String signature, {double? finalPrice, String? workNotes}) {
    return _dio.post('/dispatches/$id/sign/driver', data: {
      'signature': signature,
      if (finalPrice != null) 'finalPrice': finalPrice,
      if (workNotes != null) 'workNotes': workNotes,
    });
  }

  Future<Response> signByClient(int id, String signature, String clientName) {
    return _dio.post('/dispatches/$id/sign/client', data: {
      'signature': signature,
      'clientName': clientName,
    });
  }

  Future<Response> getDriverDispatches() {
    return _dio.get('/dispatches/driver/history');
  }

  // 전체 배차 목록 (지도용)
  Future<Response> getAllDispatches() {
    return _dio.get('/dispatches');
  }

  // 작업 코드 조회
  Future<Response> lookupWorkCode(String code) {
    return _dio.get('/work-codes/lookup/$code');
  }

  // 설치 협력사용 배차 등록
  Future<Response> createDispatch({
    required String siteAddress,
    String? siteDetail,
    String? contactName,
    String? contactPhone,
    required String workDate,
    required String workTime,
    required String equipmentType,
    String? workDescription,
    int? estimatedHours,
    double? minHeight,
    double? price,
    bool isUrgent = false,
    int? minDriverRating,
    int? preferredDriverId,
    String? workCode,
  }) {
    return _dio.post('/dispatches', data: {
      'siteAddress': siteAddress,
      if (siteDetail != null && siteDetail.isNotEmpty) 'siteDetail': siteDetail,
      if (contactName != null && contactName.isNotEmpty) 'contactName': contactName,
      if (contactPhone != null && contactPhone.isNotEmpty) 'contactPhone': contactPhone,
      'workDate': workDate,
      'workTime': workTime,
      'equipmentType': equipmentType,
      if (workDescription != null && workDescription.isNotEmpty) 'workDescription': workDescription,
      if (estimatedHours != null) 'estimatedHours': estimatedHours,
      if (minHeight != null) 'minHeight': minHeight,
      if (price != null) 'price': price,
      'isUrgent': isUrgent,
      if (minDriverRating != null) 'minDriverRating': minDriverRating,
      if (preferredDriverId != null) 'preferredDriverId': preferredDriverId,
      if (workCode != null && workCode.isNotEmpty) 'workCode': workCode,
    });
  }

  // 지정 배차용 장비 공급사 목록 조회
  Future<Response> getAvailableDrivers() {
    return _dio.get('/drivers/available');
  }

  // 지정배차용 승인된 장비 공급사 목록 (웹과 동일)
  Future<Response> getApprovedDriversForDispatch() {
    return _dio.get('/dispatches/approved-drivers');
  }

  // 설치 협력사용 배차 목록
  Future<Response> getCompanyDispatches() {
    return _dio.get('/dispatches/company/history');
  }

  // 배차 취소
  Future<Response> cancelDispatch(int id) {
    return _dio.post('/dispatches/$id/cancel');
  }

  // 장비 공급사 평가
  Future<Response> rateDriver(int dispatchId, int rating, String? comment) {
    return _dio.post('/dispatches/$dispatchId/rating', data: {
      'rating': rating,
      if (comment != null && comment.isNotEmpty) 'comment': comment,
    });
  }

  // 평가 수정
  Future<Response> updateRating(int dispatchId, int rating, String? comment) {
    return _dio.put('/dispatches/$dispatchId/rating', data: {
      'rating': rating,
      if (comment != null && comment.isNotEmpty) 'comment': comment,
    });
  }

  // 평가 삭제
  Future<Response> deleteRating(int dispatchId) {
    return _dio.delete('/dispatches/$dispatchId/rating');
  }

  // 배차별 평가 조회
  Future<Response> getRatingByDispatch(int dispatchId) {
    return _dio.get('/dispatches/$dispatchId/rating');
  }

  // 장비 공급사 평가 목록
  Future<Response> getDriverRatings(int driverId) {
    return _dio.get('/drivers/$driverId/ratings');
  }

  // 장비 공급사 평가 요약
  Future<Response> getDriverRatingSummary(int driverId, {int? companyId}) {
    return _dio.get('/drivers/$driverId/rating-summary', queryParameters: {
      if (companyId != null) 'companyId': companyId,
    });
  }

  // 내가 준 평가 목록
  Future<Response> getMyGivenRatings() {
    return _dio.get('/ratings/my-given');
  }

  // 내 평가 목록 (장비 공급사 본인)
  Future<Response> getMyRatings() {
    return _dio.get('/drivers/me/ratings');
  }

  // 내 평가 요약 (장비 공급사 본인)
  Future<Response> getMyRatingSummary() {
    return _dio.get('/drivers/me/rating-summary');
  }

  // 채팅
  Future<Response> getChatMessages(int dispatchId) {
    return _dio.get('/dispatches/$dispatchId/chat/messages');
  }

  Future<Response> sendChatMessage(int dispatchId, String message, {String? imageUrl}) {
    return _dio.post('/dispatches/$dispatchId/chat/messages', data: {
      'message': message,
      if (imageUrl != null) 'imageUrl': imageUrl,
    });
  }

  Future<Response> markChatAsRead(int dispatchId) {
    return _dio.put('/dispatches/$dispatchId/chat/messages/read');
  }

  Future<Response> getUnreadChatCount(int dispatchId) {
    return _dio.get('/dispatches/$dispatchId/chat/unread-count');
  }

  // 통계
  Future<Response> getDriverStatistics() {
    return _dio.get('/drivers/statistics');
  }

  // 설치 협력사 통계
  Future<Response> getCompanyStatistics() {
    return _dio.get('/companies/statistics');
  }

  Future<Response> uploadProfileImage(String filePath) {
    final formData = FormData.fromMap({
      'file': MultipartFile.fromFileSync(filePath),
    });
    return _dio.post('/users/profile-image', data: formData);
  }

  // 디바이스 토큰 (FCM)
  Future<Response> registerDeviceToken(String token, String deviceType) {
    return _dio.post('/devices/token', data: {
      'token': token,
      'deviceType': deviceType,
    });
  }

  Future<Response> deleteDeviceToken(String token) {
    return _dio.delete('/devices/token', queryParameters: {'token': token});
  }

  // 단가 조회
  Future<Response> lookupPrice({
    required String equipmentType,
    int? meter,
    String? tonnage,
    required String durationType,
    required int durationValue,
  }) {
    return _dio.get('/prices', queryParameters: {
      'equipmentType': equipmentType,
      if (meter != null) 'meter': meter,
      if (tonnage != null) 'tonnage': tonnage,
      'durationType': durationType,
      'durationValue': durationValue,
    });
  }

  Future<Response> getPriceOptions() {
    return _dio.get('/prices/options');
  }

  // 작업 확인서
  Future<Response> getCompanyWorkReports() {
    return _dio.get('/dispatches/company/work-reports');
  }

  Future<Response> getWorkReport(int dispatchId) {
    return _dio.get('/dispatches/$dispatchId/work-report');
  }

  Future<Response> signByCompany(int dispatchId, {
    required String signerName,
    required String signature,
    double? finalPrice,
    String? workNotes,
    String? actualWorkStart,
    String? actualWorkEnd,
  }) {
    return _dio.post('/dispatches/$dispatchId/sign/company', data: {
      'clientName': signerName,
      'signature': signature,
      if (finalPrice != null) 'finalPrice': finalPrice,
      if (workNotes != null) 'workNotes': workNotes,
      if (actualWorkStart != null) 'actualWorkStart': actualWorkStart,
      if (actualWorkEnd != null) 'actualWorkEnd': actualWorkEnd,
    });
  }

  Future<Response> updateWorkDetails(int dispatchId, {
    double? finalPrice,
    String? workNotes,
  }) {
    return _dio.put('/dispatches/$dispatchId/work-details', data: {
      if (finalPrice != null) 'finalPrice': finalPrice,
      if (workNotes != null) 'workNotes': workNotes,
    });
  }

  // 서류 검증 - OCR 추출 (이미지 업로드)
  Future<Response> extractVerification(String type, String filePath) {
    return _dio.post(
      '/verify/extract/$type',
      data: FormData.fromMap({
        'image': MultipartFile.fromFileSync(filePath),
      }),
      options: Options(
        sendTimeout: const Duration(seconds: 30),
        receiveTimeout: const Duration(seconds: 60),
      ),
    );
  }

  // 서류 검증 - 운전면허 검증 (RIMS API)
  Future<Response> verifyDriverLicense({
    required String licenseNumber,
    required String name,
    String licenseTypeCode = '12',
    String? fileKey,
  }) {
    return _dio.post('/verify/driver-license', queryParameters: {
      'licenseNumber': licenseNumber,
      'name': name,
      'licenseTypeCode': licenseTypeCode,
      if (fileKey != null) 'fileKey': fileKey,
    });
  }

  // 서류 검증 - 사업자등록 검증
  Future<Response> verifyBusinessRegistration({
    required String businessNumber,
    String? startDate,
    String? representativeName,
    String? fileKey,
  }) {
    return _dio.post('/verify/business-registration', queryParameters: {
      'businessNumber': businessNumber,
      if (startDate != null) 'startDate': startDate,
      if (representativeName != null) 'representativeName': representativeName,
      if (fileKey != null) 'fileKey': fileKey,
    });
  }

  // 서류 검증 - 화물운송자격 검증
  Future<Response> verifyCargo({
    required String name,
    required String birth,
    required String lcnsNo,
    String? area,
    String? fileKey,
  }) {
    return _dio.post('/verify/cargo', data: {
      'name': name,
      'birth': birth,
      'lcnsNo': lcnsNo,
      if (area != null) 'area': area,
      if (fileKey != null) 'fileKey': fileKey,
    });
  }

  // 서류 검증 - KOSHA 이수증 검증
  Future<Response> verifyKosha(String filePath) {
    return _dio.post(
      '/verify/kosha',
      data: FormData.fromMap({
        'image': MultipartFile.fromFileSync(filePath),
      }),
    );
  }

  // 토큰 저장
  Future<void> saveTokens(String accessToken, String refreshToken) async {
    await _storage.write(key: 'accessToken', value: accessToken);
    await _storage.write(key: 'refreshToken', value: refreshToken);
  }

  Future<void> clearTokens() async {
    try {
      await _storage.delete(key: 'accessToken');
      await _storage.delete(key: 'refreshToken');
    } catch (e) {
      // 삭제 실패 시 전체 스토리지 초기화
      debugPrint('토큰 삭제 실패, 스토리지 초기화: $e');
      try {
        await _storage.deleteAll();
      } catch (_) {}
    }
  }

  Future<String?> getAccessToken() async {
    try {
      return await _storage.read(key: 'accessToken');
    } catch (e) {
      // Android 15+ 암호화 키 변경으로 인한 복호화 실패 시 토큰 삭제
      debugPrint('토큰 읽기 실패 (암호화 오류), 토큰 삭제: $e');
      await clearTokens();
      return null;
    }
  }

  Future<String?> getRefreshToken() async {
    try {
      return await _storage.read(key: 'refreshToken');
    } catch (e) {
      debugPrint('리프레시 토큰 읽기 실패: $e');
      await clearTokens();
      return null;
    }
  }


  // ==================== OCR / 검증 API ====================

  // OCR 추출 (이미지 업로드 → 필드 추출)
  Future<Response> extractOcr(String type, String filePath) {
    return _dio.post(
      '/verify/extract/$type',
      data: FormData.fromMap({
        'image': MultipartFile.fromFileSync(filePath),
      }),
      options: Options(
        contentType: 'multipart/form-data',
      ),
    );
  }

  // 장비 공급사 정보 업데이트 (사업자 정보 포함)
  Future<Response> updateDriverInfo({
    String? businessRegistrationNumber,
    String? businessName,
    String? driverLicenseNumber,
  }) {
    return _dio.put('/drivers/profile', data: {
      if (businessRegistrationNumber != null) 'businessRegistrationNumber': businessRegistrationNumber,
      if (businessName != null) 'businessName': businessName,
      if (driverLicenseNumber != null) 'driverLicenseNumber': driverLicenseNumber,
    });
  }

  // 검증 서류 업로드 및 저장 (OCR 추출 + 서버 저장)
  Future<Response> uploadAndExtractDocument(String type, String filePath) {
    return _dio.post(
      '/drivers/verifications/extract/$type',
      data: FormData.fromMap({
        'image': MultipartFile.fromFileSync(filePath),
      }),
      options: Options(
        contentType: 'multipart/form-data',
      ),
    );
  }

  // 검증 제출 (추출된 데이터로 검증 요청)
  Future<Response> submitVerification(String type, Map<String, String> fields, String? fileKey, {bool nameMismatch = false}) {
    return _dio.post('/drivers/verifications/verify/$type', data: {
      'fields': fields,
      if (fileKey != null) 'fileKey': fileKey,
      'nameMismatch': nameMismatch,
    });
  }

  // 내 검증 요약 조회
  Future<Response> getMyVerificationSummary() {
    return _dio.get('/drivers/verifications/summary');
  }

  // 내 검증 이력 조회
  Future<Response> getMyVerificationHistory() {
    return _dio.get('/drivers/verifications');
  }

  // 설치 협력사용: 특정 장비 공급사의 검증 요약 조회
  Future<Response> getDriverVerificationSummary(int driverId) {
    return _dio.get('/admin/verifications/drivers/$driverId');
  }

  // 설치 협력사용: 특정 장비 공급사의 검증 이력 조회
  Future<Response> getDriverVerificationHistory(int driverId) {
    return _dio.get('/admin/verifications/drivers/$driverId/history');
  }

  // ==================== 작업 확인서 API ====================

  // 작업확인서 생성/수정
  Future<Response> createOrUpdateWorkConfirmation(int dispatchId, {
    required String workDate,
    required String companyName,
    required String driverName,
    required String vehicleNumber,
    String? workContent,
    String? morningTime,
    double? morningHours,
    String? afternoonTime,
    double? afternoonHours,
    String? overtime,
    double? overtimeHours,
    String? nightTime,
    double? nightHours,
    double? totalHours,
    String? remarks,
    String? siteManagerName,
    String? siteManagerSignature,
  }) {
    return _dio.post('/dispatches/$dispatchId/work-confirmation', data: {
      'workDate': workDate,
      'companyName': companyName,
      'driverName': driverName,
      'vehicleNumber': vehicleNumber,
      if (workContent != null) 'workContent': workContent,
      if (morningTime != null) 'morningTime': morningTime,
      if (morningHours != null) 'morningHours': morningHours,
      if (afternoonTime != null) 'afternoonTime': afternoonTime,
      if (afternoonHours != null) 'afternoonHours': afternoonHours,
      if (overtime != null) 'overtime': overtime,
      if (overtimeHours != null) 'overtimeHours': overtimeHours,
      if (nightTime != null) 'nightTime': nightTime,
      if (nightHours != null) 'nightHours': nightHours,
      if (totalHours != null) 'totalHours': totalHours,
      if (remarks != null) 'remarks': remarks,
      if (siteManagerName != null) 'siteManagerName': siteManagerName,
      if (siteManagerSignature != null) 'siteManagerSignature': siteManagerSignature,
    });
  }

  // 작업확인서 조회
  Future<Response> getWorkConfirmation(int dispatchId) {
    return _dio.get('/dispatches/$dispatchId/work-confirmation');
  }

  // 작업확인서 존재 여부
  Future<Response> workConfirmationExists(int dispatchId) {
    return _dio.get('/dispatches/$dispatchId/work-confirmation/exists');
  }

  // 작업확인서 서명 (PDF 자동 생성)
  Future<Response> signWorkConfirmation(int dispatchId, String siteManagerName, String signature) {
    return _dio.post('/dispatches/$dispatchId/work-confirmation/sign', data: {
      'siteManagerName': siteManagerName,
      'signature': signature,
    });
  }

  // PDF 재생성
  Future<Response> regenerateWorkConfirmationPdf(int dispatchId) {
    return _dio.post('/dispatches/$dispatchId/work-confirmation/regenerate-pdf');
  }

  // ==================== 알림 설정 API ====================

  // 알림 설정 조회
  Future<Response> getNotificationSettings() {
    return _dio.get('/users/notification-settings');
  }

  // 알림 설정 업데이트
  Future<Response> updateNotificationSettings({
    bool? pushEnabled,
    bool? newDispatchAlert,
    bool? dispatchStatusAlert,
    bool? chatAlert,
    bool? marketingAlert,
  }) {
    return _dio.put('/users/notification-settings', data: {
      if (pushEnabled != null) 'pushEnabled': pushEnabled,
      if (newDispatchAlert != null) 'newDispatchAlert': newDispatchAlert,
      if (dispatchStatusAlert != null) 'dispatchStatusAlert': dispatchStatusAlert,
      if (chatAlert != null) 'chatAlert': chatAlert,
      if (marketingAlert != null) 'marketingAlert': marketingAlert,
    });
  }

  // 서류 검증 제출 (OCR 없이 파일만 업로드 후 검증 요청)
  Future<Response> submitDocumentForReview({
    required String type,
    required String filePath,
  }) async {
    // 1. 파일 업로드 (extract 엔드포인트 사용)
    final uploadResponse = await _dio.post(
      '/drivers/verifications/extract/$type',
      data: FormData.fromMap({
        'image': MultipartFile.fromFileSync(filePath),
      }),
      options: Options(
        contentType: 'multipart/form-data',
        sendTimeout: const Duration(seconds: 30),
        receiveTimeout: const Duration(seconds: 60),
      ),
    );

    // fileKey 추출
    String? fileKey;
    if (uploadResponse.data?['success'] == true) {
      fileKey = uploadResponse.data?['data']?['fileKey']?.toString();
    }

    // 2. 검증 요청 (빈 fields로 제출 - 관리자 확인 대기)
    return _dio.post(
      '/drivers/verifications/verify/$type',
      data: {
        'fields': <String, String>{},
        'fileKey': fileKey,
      },
    );
  }

  // ==================== 배차 선호 설정 API ====================

  // 내 배차 선호 설정 조회
  Future<Response> getDriverPreferences() {
    return _dio.get('/drivers/preferences');
  }

  // 내 배차 선호 설정 업데이트
  Future<Response> updateDriverPreferences({
    List<String>? preferredEquipmentTypes,
    int? maxDistanceKm,
    double? baseLatitude,
    double? baseLongitude,
    String? baseAddress,
    List<String>? preferredRegions,
    bool? filterEnabled,
    bool? notifyOnlyMatching,
    bool? notifyUrgent,
    bool? notifyPreferred,
  }) {
    final data = <String, dynamic>{};
    if (preferredEquipmentTypes != null) data['preferredEquipmentTypes'] = preferredEquipmentTypes;
    if (maxDistanceKm != null) data['maxDistanceKm'] = maxDistanceKm;
    if (baseLatitude != null) data['baseLatitude'] = baseLatitude;
    if (baseLongitude != null) data['baseLongitude'] = baseLongitude;
    if (baseAddress != null) data['baseAddress'] = baseAddress;
    if (preferredRegions != null) data['preferredRegions'] = preferredRegions;
    if (filterEnabled != null) data['filterEnabled'] = filterEnabled;
    if (notifyOnlyMatching != null) data['notifyOnlyMatching'] = notifyOnlyMatching;
    if (notifyUrgent != null) data['notifyUrgent'] = notifyUrgent;
    if (notifyPreferred != null) data['notifyPreferred'] = notifyPreferred;

    debugPrint('[API] updateDriverPreferences 요청 데이터: $data');
    return _dio.put('/drivers/preferences', data: data);
  }

  // ========== 비밀번호 변경 ==========
  Future<Response> changePassword({
    required String currentPassword,
    required String newPassword,
  }) {
    return _dio.post('/auth/change-password', data: {
      'currentPassword': currentPassword,
      'newPassword': newPassword,
    });
  }

  // ========== 팀 관리 ==========
  Future<Response> getTeams() {
    return _dio.get('/teams');
  }

  Future<Response> getTeam(int id) {
    return _dio.get('/teams/$id');
  }

  Future<Response> createTeam({required String name, String? description}) {
    return _dio.post('/teams', data: {
      'name': name,
      if (description != null) 'description': description,
    });
  }

  Future<Response> updateTeam(int id, {required String name, String? description}) {
    return _dio.put('/teams/$id', data: {
      'name': name,
      if (description != null) 'description': description,
    });
  }

  Future<Response> deleteTeam(int id) {
    return _dio.delete('/teams/$id');
  }

  Future<Response> createTeamMember(int teamId, {
    required String name,
    required String email,
    required String phone,
    required String password,
    String orgRole = 'SUB',
  }) {
    return _dio.post('/teams/$teamId/members', data: {
      'name': name,
      'email': email,
      'phone': phone,
      'password': password,
      'orgRole': orgRole,
    });
  }

  Future<Response> removeTeamMember(int teamId, int userId) {
    return _dio.delete('/teams/$teamId/members/$userId');
  }

  Future<Response> transferMember(int userId, int toTeamId) {
    return _dio.put('/teams/members/$userId/transfer', data: {
      'toTeamId': toTeamId,
    });
  }

  // ========== 장비 공급사 내 팀원 ==========
  Future<Response> getMyTeam() {
    return _dio.get('/drivers/my-team');
  }

  // ========== 현장 사진 ==========
  Future<Response> uploadWorkPhoto(int dispatchId, String filePath) {
    final formData = FormData.fromMap({
      'file': MultipartFile.fromFileSync(filePath),
    });
    return _dio.post('/dispatches/$dispatchId/photos', data: formData);
  }

  Future<Response> deleteWorkPhoto(int dispatchId, String photoUrl) {
    return _dio.delete('/dispatches/$dispatchId/photos', queryParameters: {'photoUrl': photoUrl});
  }

  // ========== MASTER 팀원 계정 관리 ==========

  // MASTER 팀원 계정 생성
  Future<Response> createTeamMemberAccount({
    required String name,
    required String phone,
    String? password,
  }) {
    return _dio.post('/drivers/my-team/create', data: {
      'name': name,
      'phone': phone,
      if (password != null && password.isNotEmpty) 'password': password,
    });
  }

  // 기존 계정을 팀에 추가
  Future<Response> addTeamMemberByPhone(String phone) {
    return _dio.post('/drivers/my-team/add', data: {'phone': phone});
  }

  // 팀원 제거
  Future<Response> removeTeamMemberFromGroup(int userId) {
    return _dio.delete('/drivers/my-team/$userId');
  }

  // MASTER 팀원 서류 대리 업로드
  Future<Response> uploadTeamMemberDocument(int userId, String type, String filePath) {
    final formData = FormData.fromMap({
      'file': MultipartFile.fromFileSync(filePath),
    });
    return _dio.post('/drivers/my-team/$userId/documents/$type', data: formData);
  }

  // MASTER 장비 서류 업로드
  Future<Response> uploadEquipmentDocumentAsMaster(int equipmentId, String type, String filePath) {
    final formData = FormData.fromMap({
      'file': MultipartFile.fromFileSync(filePath),
    });
    return _dio.post('/drivers/equipment/$equipmentId/documents/$type', data: formData);
  }

  // 장비 서류 업로드 (본인)
  Future<Response> uploadEquipmentDocument(int equipmentId, String type, String filePath) {
    final formData = FormData.fromMap({
      'file': MultipartFile.fromFileSync(filePath),
    });
    return _dio.post('/drivers/verifications/equipment/$equipmentId/$type', data: formData);
  }

  // ========== MASTER 장비 배정 ==========

  // 조직 장비 목록 (배정 정보 포함)
  Future<Response> getGroupEquipments() {
    return _dio.get('/equipments/group');
  }

  // 장비에 장비 공급사 배정
  Future<Response> assignDriverToEquipment(int equipmentId, int driverId) {
    return _dio.put('/equipments/$equipmentId/assign-driver', data: {
      'driverId': driverId,
    });
  }

  // 장비 배정 해제
  Future<Response> unassignDriverFromEquipment(int equipmentId) {
    return _dio.delete('/equipments/$equipmentId/assign-driver');
  }

  // ========== 장비 회수 ==========

  // 장비 회수 (고소작업대 전용)
  Future<Response> retrieveEquipment(int dispatchId) {
    return _dio.post('/dispatches/$dispatchId/retrieve');
  }

  // ========== 계정 찾기 / 비밀번호 재설정 ==========

  // 아이디 찾기 (전화번호로)
  Future<Response> findId(String phone) {
    return _dio.post('/auth/find-id', data: {'phone': phone});
  }

  // 비밀번호 재설정 요청
  Future<Response> forgotPassword(String email) {
    return _dio.post('/auth/forgot-password', data: {'email': email});
  }

  // 비밀번호 재설정
  Future<Response> resetPassword(String token, String newPassword) {
    return _dio.post('/auth/reset-password', data: {
      'token': token,
      'newPassword': newPassword,
    });
  }
}
