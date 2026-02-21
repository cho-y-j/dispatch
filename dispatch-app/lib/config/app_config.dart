import 'package:flutter/material.dart';

// 앱 설정
class AppConfig {
  // Flavor (빌드 시 --dart-define=FLAVOR=sk)
  static const String flavor = String.fromEnvironment(
    'FLAVOR',
    defaultValue: 'default',
  );

  static bool get isSk => flavor == 'sk';

  // Kakao Map JavaScript App Key
  static const String kakaoAppKey = String.fromEnvironment(
    'KAKAO_APP_KEY',
    defaultValue: 'b256aadcae01d73437bd117f8162382f',
  );

  // API Server URL
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://sk.on1.kr/api',
  );

  // 앱 이름
  static String get appName => isSk ? '리프트온-SK쉴더스 배차' : '리프트온-배차';

  // 테마 색상
  static Color get primaryColor => isSk ? const Color(0xFFE4002B) : Colors.blue;
  static Color get primaryColorDark => isSk ? const Color(0xFFB3001E) : Colors.blue.shade700;

  // 로고/브랜딩
  static String get logoText => isSk ? '리프트온-SK쉴더스 배차' : '리프트온-배차';
}
