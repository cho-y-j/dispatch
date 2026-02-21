import 'dart:convert';
import 'dart:io';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:geolocator/geolocator.dart';
import 'api_service.dart';

class FcmService {
  static FcmService? _instance;
  static FcmService get instance {
    _instance ??= FcmService._internal();
    return _instance!;
  }
  factory FcmService() => instance;
  FcmService._internal();

  FirebaseMessaging? _messaging;
  FlutterLocalNotificationsPlugin? _localNotifications;

  String? _fcmToken;
  bool _isInitialized = false;
  bool _firebaseAvailable = false;

  String? get fcmToken => _fcmToken;
  bool get isAvailable => _firebaseAvailable;

  FirebaseMessaging? get messaging => _messaging;

  FlutterLocalNotificationsPlugin get localNotifications {
    _localNotifications ??= FlutterLocalNotificationsPlugin();
    return _localNotifications!;
  }

  /// FCM 초기화
  Future<void> initialize() async {
    if (_isInitialized) return;

    try {
      // Firebase가 이미 초기화되었는지 확인 (main.dart에서 초기화됨)
      if (Firebase.apps.isEmpty) {
        await Firebase.initializeApp();
      }

      // Firebase 초기화 성공 후 Messaging 인스턴스 생성
      _messaging = FirebaseMessaging.instance;
      _firebaseAvailable = true;

      // 백그라운드 핸들러는 main.dart에서 등록됨 (중복 등록 방지)

      // 권한 요청
      await _requestPermission();

      // 로컬 알림 초기화
      await _initializeLocalNotifications();

      // 토큰 가져오기 (타임아웃 30초 - 권한 다이얼로그 대기 포함)
      try {
        _fcmToken = await _messaging!.getToken().timeout(const Duration(seconds: 30));
        debugPrint('FCM Token: $_fcmToken');
      } catch (e) {
        debugPrint('FCM 토큰 가져오기 실패/타임아웃: $e');
        _fcmToken = null;
      }

      // 토큰 갱신 리스너
      _messaging!.onTokenRefresh.listen((token) {
        _fcmToken = token;
        _registerTokenToServer(token);
      });

      // 포그라운드 메시지 리스너
      FirebaseMessaging.onMessage.listen(_handleForegroundMessage);

      // 알림 탭 리스너 (앱이 백그라운드일 때)
      FirebaseMessaging.onMessageOpenedApp.listen(_handleNotificationTap);

      // 종료 상태에서 알림으로 앱이 열린 경우
      final initialMessage = await _messaging!.getInitialMessage();
      if (initialMessage != null) {
        _handleNotificationTap(initialMessage);
      }

      _isInitialized = true;
      debugPrint('FCM 초기화 완료');
    } catch (e) {
      debugPrint('FCM 초기화 실패 (Firebase 설정 없음): $e');
      _firebaseAvailable = false;
    }
  }

  /// 권한 요청
  Future<void> _requestPermission() async {
    if (_messaging == null) return;
    final settings = await _messaging!.requestPermission(
      alert: true,
      announcement: false,
      badge: true,
      carPlay: false,
      criticalAlert: false,
      provisional: false,
      sound: true,
    );

    debugPrint('FCM 권한 상태: ${settings.authorizationStatus}');
  }

  /// 로컬 알림 초기화
  Future<void> _initializeLocalNotifications() async {
    const androidSettings =
        AndroidInitializationSettings('@mipmap/ic_launcher');
    const iosSettings = DarwinInitializationSettings(
      requestAlertPermission: true,
      requestBadgePermission: true,
      requestSoundPermission: true,
    );

    const initSettings = InitializationSettings(
      android: androidSettings,
      iOS: iosSettings,
    );

    await localNotifications.initialize(
      initSettings,
      onDidReceiveNotificationResponse: (response) {
        _handleLocalNotificationTap(response.payload);
      },
    );

    // Android 알림 채널 생성
    if (Platform.isAndroid) {
      const channel = AndroidNotificationChannel(
        'dispatch_channel',
        '배차 알림',
        description: '배차 관련 푸시 알림',
        importance: Importance.high,
      );

      await localNotifications
          .resolvePlatformSpecificImplementation<
              AndroidFlutterLocalNotificationsPlugin>()
          ?.createNotificationChannel(channel);
    }
  }

  /// 백그라운드에서 위치 요청 처리 (top-level handler에서 호출)
  Future<void> handleBackgroundLocationRequest(Map<String, dynamic> data) async {
    await _handleLocationRequest(data);
  }

  /// 위치 요청 처리 (LOCATION_REQUEST FCM)
  Future<void> _handleLocationRequest(Map<String, dynamic> data) async {
    final dispatchId = int.tryParse(data['dispatchId']?.toString() ?? '');
    if (dispatchId == null) return;

    debugPrint('위치 요청 수신: dispatchId=$dispatchId');
    try {
      final position = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
        timeLimit: const Duration(seconds: 10),
      );
      await ApiService().updateEta(dispatchId, position.latitude, position.longitude);
      debugPrint('위치 전송 완료: $dispatchId (${position.latitude}, ${position.longitude})');
    } catch (e) {
      debugPrint('위치 전송 실패: $e');
    }
  }

  /// 포그라운드 메시지 처리
  void _handleForegroundMessage(RemoteMessage message) {
    debugPrint('포그라운드 메시지: ${message.notification?.title}');

    // data-only 메시지: LOCATION_REQUEST 처리
    if (message.data['type'] == 'LOCATION_REQUEST') {
      _handleLocationRequest(message.data);
      return;
    }

    final notification = message.notification;
    final android = message.notification?.android;

    // Android에서 포그라운드 알림 표시
    if (notification != null && android != null) {
      localNotifications.show(
        notification.hashCode,
        notification.title,
        notification.body,
        NotificationDetails(
          android: AndroidNotificationDetails(
            'dispatch_channel',
            '배차 알림',
            channelDescription: '배차 관련 푸시 알림',
            importance: Importance.high,
            priority: Priority.high,
            icon: '@mipmap/ic_launcher',
          ),
          iOS: const DarwinNotificationDetails(
            presentAlert: true,
            presentBadge: true,
            presentSound: true,
          ),
        ),
        payload: jsonEncode(message.data),
      );
    }

    // 콜백 호출
    _onMessageCallback?.call(message);
  }

  /// 알림 탭 처리
  void _handleNotificationTap(RemoteMessage message) {
    debugPrint('알림 탭: ${message.data}');
    _onNotificationTapCallback?.call(message.data);
  }

  /// 로컬 알림 탭 처리
  void _handleLocalNotificationTap(String? payload) {
    if (payload != null) {
      try {
        final data = jsonDecode(payload) as Map<String, dynamic>;
        _onNotificationTapCallback?.call(data);
      } catch (e) {
        debugPrint('페이로드 파싱 실패: $e');
      }
    }
  }

  /// 서버에 토큰 등록
  Future<void> _registerTokenToServer(String token) async {
    try {
      final apiService = ApiService();
      final deviceType = Platform.isIOS ? 'IOS' : 'ANDROID';
      await apiService.registerDeviceToken(token, deviceType);
      debugPrint('FCM 토큰 서버 등록 완료');
    } catch (e) {
      debugPrint('FCM 토큰 서버 등록 실패: $e');
    }
  }

  /// 서버에 토큰 등록 (로그인 후 호출)
  Future<void> registerToken() async {
    if (_fcmToken != null) {
      await _registerTokenToServer(_fcmToken!);
    }
  }

  /// 서버에서 토큰 삭제 (로그아웃 시 호출)
  Future<void> unregisterToken() async {
    if (_fcmToken != null) {
      try {
        final apiService = ApiService();
        await apiService.deleteDeviceToken(_fcmToken!);
        debugPrint('FCM 토큰 서버 삭제 완료');
      } catch (e) {
        debugPrint('FCM 토큰 서버 삭제 실패: $e');
      }
    }
  }

  // 콜백
  void Function(RemoteMessage)? _onMessageCallback;
  void Function(Map<String, dynamic>)? _onNotificationTapCallback;

  /// 메시지 수신 콜백 설정
  void setOnMessageCallback(void Function(RemoteMessage) callback) {
    _onMessageCallback = callback;
  }

  /// 알림 탭 콜백 설정
  void setOnNotificationTapCallback(
      void Function(Map<String, dynamic>) callback) {
    _onNotificationTapCallback = callback;
  }

  /// 토픽 구독
  Future<void> subscribeToTopic(String topic) async {
    if (_messaging == null) return;
    await _messaging!.subscribeToTopic(topic);
    debugPrint('토픽 구독: $topic');
  }

  /// 토픽 구독 해제
  Future<void> unsubscribeFromTopic(String topic) async {
    if (_messaging == null) return;
    await _messaging!.unsubscribeFromTopic(topic);
    debugPrint('토픽 구독 해제: $topic');
  }
}
