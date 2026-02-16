import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'providers/auth_provider.dart';
import 'providers/dispatch_provider.dart';
import 'providers/websocket_provider.dart';
import 'providers/fcm_provider.dart';
import 'services/fcm_service.dart';
import 'screens/role_selection_screen.dart';
import 'screens/login_screen.dart';
import 'screens/home_screen.dart';
import 'screens/company/company_login_screen.dart';
import 'screens/company/company_home_screen.dart';
import 'screens/password_change_screen.dart';
import 'config/app_config.dart';

/// 백그라운드 메시지 핸들러 (반드시 top-level function이어야 함)
@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  debugPrint('백그라운드 메시지 수신: ${message.messageId}');
  debugPrint('백그라운드 메시지 제목: ${message.notification?.title}');
  debugPrint('백그라운드 메시지 내용: ${message.notification?.body}');
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('ko_KR', null);

  // Firebase 초기화 (백그라운드 알림을 위해 runApp 전에 필수)
  try {
    await Firebase.initializeApp();

    // 백그라운드 메시지 핸들러 등록
    FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);

    // Android 알림 채널 미리 생성 (백그라운드 알림 표시를 위해 필수)
    if (Platform.isAndroid) {
      final flutterLocalNotificationsPlugin = FlutterLocalNotificationsPlugin();
      const channel = AndroidNotificationChannel(
        'dispatch_channel',
        '배차 알림',
        description: '배차 관련 푸시 알림',
        importance: Importance.high,
        playSound: true,
        enableVibration: true,
      );
      await flutterLocalNotificationsPlugin
          .resolvePlatformSpecificImplementation<
              AndroidFlutterLocalNotificationsPlugin>()
          ?.createNotificationChannel(channel);
    }

    debugPrint('Firebase 초기화 완료 (main)');
  } catch (e) {
    debugPrint('Firebase 초기화 실패: $e');
  }

  runApp(const DispatchApp());
}

class DispatchApp extends StatelessWidget {
  const DispatchApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()),
        ChangeNotifierProvider(create: (_) => DispatchProvider()),
        ChangeNotifierProvider(create: (_) => WebSocketProvider()),
        ChangeNotifierProvider(create: (_) => FcmProvider()),
      ],
      child: MaterialApp(
        title: AppConfig.appName,
        debugShowCheckedModeBanner: false,
        locale: const Locale('ko', 'KR'),
        supportedLocales: const [Locale('ko', 'KR')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(
            seedColor: AppConfig.primaryColor,
            brightness: Brightness.light,
          ),
          useMaterial3: true,
          appBarTheme: const AppBarTheme(
            centerTitle: true,
            elevation: 0,
          ),
          cardTheme: CardThemeData(
            elevation: 2,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
          elevatedButtonTheme: ElevatedButtonThemeData(
            style: ElevatedButton.styleFrom(
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(8),
              ),
            ),
          ),
        ),
        home: const AuthWrapper(),
      ),
    );
  }
}

class AuthWrapper extends StatefulWidget {
  const AuthWrapper({super.key});

  @override
  State<AuthWrapper> createState() => _AuthWrapperState();
}

class _AuthWrapperState extends State<AuthWrapper> {
  bool _isInitializing = true;
  String? _selectedRole;

  @override
  void initState() {
    super.initState();
    _initialize();
  }

  Future<void> _initialize() async {
    try {
      // 저장된 역할 확인
      final prefs = await SharedPreferences.getInstance();
      _selectedRole = prefs.getString('selectedRole');

      // 인증 상태 확인
      await context.read<AuthProvider>().checkAuthStatus();
    } catch (e) {
      // 예상치 못한 에러 발생 시 로그인 화면으로 이동
      debugPrint('초기화 중 예상치 못한 에러: $e');
    } finally {
      // 에러가 나든 안 나든 로딩은 반드시 종료 (무한 로딩 방지)
      if (mounted) {
        setState(() {
          _isInitializing = false;
        });
      }

      // FCM 초기화 (앱 로드 후 백그라운드에서 진행 - 블로킹하지 않음)
      _initializeFcm();
    }
  }

  Future<void> _initializeFcm() async {
    try {
      await FcmService().initialize();
      debugPrint('FCM 초기화 완료');
    } catch (e) {
      debugPrint('FCM 초기화 실패: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isInitializing) {
      return const Scaffold(
        body: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              CircularProgressIndicator(),
              SizedBox(height: 16),
              Text('로딩 중...'),
            ],
          ),
        ),
      );
    }

    return Consumer<AuthProvider>(
      builder: (context, authProvider, child) {
        if (authProvider.isLoading) {
          return const Scaffold(
            body: Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  CircularProgressIndicator(),
                  SizedBox(height: 16),
                  Text('로딩 중...'),
                ],
              ),
            ),
          );
        }

        // 로그인된 경우
        if (authProvider.isAuthenticated) {
          final user = authProvider.user!;

          // 비밀번호 변경 필요 시 비밀번호 변경 화면으로 이동
          if (authProvider.passwordChangeRequired) {
            return const PasswordChangeScreen();
          }

          // WebSocket 연결
          final token = authProvider.token;
          if (token != null) {
            context.read<WebSocketProvider>().connect(token);
          }
          // FCM 토큰 등록
          context.read<FcmProvider>().registerToken();

          // 역할에 따라 홈 화면 분기
          if (user.isCompany) {
            return const CompanyHomeScreen();
          } else {
            return const HomeScreen();
          }
        }

        // 로그인되지 않은 경우
        context.read<WebSocketProvider>().disconnect();

        // 역할이 선택되지 않은 경우 역할 선택 화면
        if (_selectedRole == null) {
          return const RoleSelectionScreen();
        }

        // 역할에 따라 로그인 화면 분기
        if (_selectedRole == 'COMPANY') {
          return const CompanyLoginScreen();
        } else {
          return const LoginScreen();
        }
      },
    );
  }
}
