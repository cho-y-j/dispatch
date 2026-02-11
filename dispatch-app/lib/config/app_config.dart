// 앱 설정
class AppConfig {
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
}
