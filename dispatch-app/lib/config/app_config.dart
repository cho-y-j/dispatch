// 앱 설정
class AppConfig {
  // Kakao Map JavaScript App Key
  static const String kakaoAppKey = String.fromEnvironment(
    'KAKAO_APP_KEY',
    defaultValue: '11e5a2a5e9faa5dd35df477919921004',
  );

  // API Server URL
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:8082/api',
  );
}
