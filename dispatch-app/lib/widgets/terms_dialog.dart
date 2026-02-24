import 'package:flutter/material.dart';

/// 약관 종류
enum TermsType {
  terms,        // 서비스 이용약관
  privacy,      // 개인정보 수집 및 이용
  location,     // 위치기반서비스 이용약관
  thirdParty,   // 개인정보 제3자 제공
  marketing,    // 마케팅 정보 수신
}

class TermsDialog {
  static void show(BuildContext context, TermsType type) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (context) => DraggableScrollableSheet(
        initialChildSize: 0.85,
        minChildSize: 0.5,
        maxChildSize: 0.95,
        expand: false,
        builder: (context, scrollController) => Column(
          children: [
            // 핸들
            Container(
              margin: const EdgeInsets.only(top: 12, bottom: 8),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: Colors.grey.shade300,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            // 제목
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      _getTitle(type),
                      style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.pop(context),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            // 내용
            Expanded(
              child: SingleChildScrollView(
                controller: scrollController,
                padding: const EdgeInsets.all(20),
                child: Text(
                  _getContent(type),
                  style: const TextStyle(fontSize: 14, height: 1.6, color: Color(0xFF333333)),
                ),
              ),
            ),
            // 확인 버튼
            SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () => Navigator.pop(context),
                    style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                    child: const Text('확인', style: TextStyle(fontSize: 16)),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  static String _getTitle(TermsType type) {
    switch (type) {
      case TermsType.terms:
        return '서비스 이용약관';
      case TermsType.privacy:
        return '개인정보 수집 및 이용 동의';
      case TermsType.location:
        return '위치기반서비스 이용약관';
      case TermsType.thirdParty:
        return '개인정보 제3자 제공 동의';
      case TermsType.marketing:
        return '마케팅 정보 수신 동의';
    }
  }

  static String _getContent(TermsType type) {
    switch (type) {
      case TermsType.terms:
        return _termsContent;
      case TermsType.privacy:
        return _privacyContent;
      case TermsType.location:
        return _locationContent;
      case TermsType.thirdParty:
        return _thirdPartyContent;
      case TermsType.marketing:
        return _marketingContent;
    }
  }

  static const String _termsContent = '''
제1조 (목적)
본 약관은 주식회사(이하 "회사")가 제공하는 배차 관리 서비스(이하 "서비스")의 이용에 관한 기본적인 사항을 규정함을 목적으로 합니다.

제2조 (정의)
1. "서비스"란 회사가 제공하는 장비 배차 관리, 작업 매칭, 전자서명, 작업확인서 발급 등 관련 제반 서비스를 의미합니다.
2. "회원"이란 본 약관에 동의하고 회원가입을 완료하여 서비스를 이용하는 자를 의미합니다.
3. "장비 공급사"란 장비를 보유하고 배차 요청을 수락하여 작업을 수행하는 회원을 의미합니다.
4. "설치 협력사"란 장비가 필요한 작업 현장에 배차를 요청하는 회원을 의미합니다.

제3조 (약관의 효력 및 변경)
1. 본 약관은 서비스를 이용하고자 하는 모든 회원에게 적용됩니다.
2. 회사는 관련 법령에 위배되지 않는 범위에서 약관을 변경할 수 있으며, 변경 시 7일 전에 공지합니다.
3. 회원이 변경된 약관에 동의하지 않을 경우 서비스 이용을 중단하고 탈퇴할 수 있습니다.

제4조 (회원가입 및 이용계약)
1. 회원가입은 이용자가 약관에 동의하고 가입 신청을 한 후, 회사가 이를 승인함으로써 체결됩니다.
2. 회사는 다음 각 호에 해당하는 경우 가입을 거부할 수 있습니다.
  가. 실명이 아닌 경우
  나. 등록 내용에 허위, 기재누락, 오기가 있는 경우
  다. 기타 회원으로 등록하는 것이 서비스 운영에 현저히 지장이 있는 경우

제5조 (서비스의 제공)
1. 회사는 다음과 같은 서비스를 제공합니다.
  가. 장비 배차 요청 및 매칭 서비스
  나. 실시간 작업 진행 상태 관리
  다. 전자서명 및 작업확인서 발급
  라. 장비 공급사/설치 협력사 간 채팅 서비스
  마. 기타 회사가 정하는 서비스

제6조 (회원의 의무)
1. 회원은 서비스 이용 시 관련 법령, 본 약관, 이용안내 등을 준수하여야 합니다.
2. 회원은 타인의 정보를 도용하거나 허위 정보를 등록해서는 안 됩니다.
3. 회원은 서비스를 통해 얻은 정보를 회사의 사전 승인 없이 상업적으로 이용할 수 없습니다.

제7조 (서비스 이용 제한)
회사는 회원이 다음 각 호에 해당하는 행위를 한 경우, 서비스 이용을 제한하거나 회원 자격을 정지 또는 상실시킬 수 있습니다.
1. 무단 취소, 지각, 미출근 등 배차 질서를 저해하는 행위
2. 안전 규정을 위반하는 행위
3. 타인에게 불쾌감을 주는 행위
4. 기타 관련 법령에 위반되는 행위

제8조 (책임 제한)
1. 회사는 천재지변, 전쟁, 기간통신사업자의 서비스 중지 등 불가항력적인 사유로 서비스를 제공할 수 없는 경우 책임이 면제됩니다.
2. 회사는 회원의 귀책사유로 인한 서비스 이용 장애에 대해 책임을 지지 않습니다.

제9조 (분쟁 해결)
본 약관과 관련하여 발생한 분쟁에 대해서는 대한민국 법령을 적용하며, 관할 법원은 민사소송법에 따릅니다.

부칙
본 약관은 2026년 1월 1일부터 시행됩니다.
''';

  static const String _privacyContent = '''
1. 수집하는 개인정보 항목

회사는 서비스 제공을 위해 다음과 같은 개인정보를 수집합니다.

[필수 수집 항목]
• 이름, 이메일 주소, 비밀번호, 전화번호
• 장비 공급사: 운전면허 정보, 화물운송 자격증 정보, 차량/장비 정보, 사업자등록번호
• 설치 협력사: 회사명, 사업자등록번호, 대표자명, 회사 주소, 담당자 정보

[선택 수집 항목]
• 프로필 사진
• 마케팅 수신 동의 여부

[자동 수집 항목]
• 서비스 이용 기록, 접속 로그, 기기 정보(OS, 앱 버전)

2. 개인정보의 수집 및 이용 목적

• 회원 가입 및 본인 확인
• 배차 서비스 제공 및 매칭
• 장비 공급사 자격 검증 (운전면허, 화물운송 자격)
• 작업확인서 생성 및 정산
• 서비스 이용 관련 공지사항 및 알림 전달
• 고객 문의 및 불만 처리
• 서비스 개선 및 통계 분석

3. 개인정보의 보유 및 이용 기간

• 회원 탈퇴 시까지 (탈퇴 후 즉시 파기)
• 단, 관련 법령에 따라 보존이 필요한 경우:
  - 계약 또는 청약철회 등에 관한 기록: 5년 (전자상거래법)
  - 대금결제 및 재화 등의 공급에 관한 기록: 5년 (전자상거래법)
  - 소비자의 불만 또는 분쟁처리에 관한 기록: 3년 (전자상거래법)
  - 접속에 관한 기록: 3개월 (통신비밀보호법)

4. 개인정보의 파기 절차 및 방법

• 파기 절차: 보유 기간이 경과하거나 처리 목적이 달성된 경우 지체없이 파기
• 파기 방법: 전자적 파일 형태는 복구 불가능한 방법으로 삭제, 종이 문서는 분쇄 또는 소각

5. 이용자의 권리와 행사 방법

• 회원은 언제든지 자신의 개인정보를 조회하거나 수정할 수 있습니다.
• 회원은 개인정보 수집 및 이용 동의를 철회(회원 탈퇴)할 수 있습니다.
• 개인정보 관련 문의: pcon1613@gmail.com

6. 개인정보의 안전성 확보 조치

• 개인정보의 암호화 (비밀번호 단방향 암호화)
• 해킹 등에 대비한 기술적 대책 (SSL/TLS 암호화 통신)
• 개인정보 접근 권한 최소화
• 개인정보 처리 시스템 접근 기록 보관

시행일: 2026년 1월 1일
''';

  static const String _locationContent = '''
제1조 (목적)
본 약관은 회사가 제공하는 위치기반서비스에 대해 회사와 개인위치정보주체와의 권리, 의무 및 책임사항, 기타 필요한 사항을 규정함을 목적으로 합니다.

제2조 (약관 외 준칙)
이 약관에 명시되지 않은 사항은 위치정보의 보호 및 이용 등에 관한 법률, 개인정보보호법, 정보통신망 이용촉진 및 정보보호 등에 관한 법률 등 관계 법령과 회사의 이용약관에 따릅니다.

제3조 (서비스 내용 및 요금)
1. 회사는 위치정보를 이용한 다음과 같은 위치기반서비스를 제공합니다.
  가. 장비 공급사의 현재 위치 확인 및 배차 매칭
  나. 작업 현장까지의 경로 안내 및 예상 도착 시간(ETA) 계산
  다. 장비 공급사의 출발, 도착 등 작업 진행 상태 확인
  라. 작업 현장 지도 표시

2. 위치기반서비스는 무료로 제공됩니다.

제4조 (개인위치정보의 이용 또는 제공)
1. 회사는 개인위치정보를 이용하여 서비스를 제공하고자 하는 경우 이용약관에 고지하고 동의를 받습니다.
2. 회사는 개인위치정보주체의 동의 없이 개인위치정보를 제3자에게 제공하지 않으며, 제3자에게 제공하는 경우 제공받는 자 및 제공 목적을 사전에 개인위치정보주체에게 고지하고 동의를 받습니다.
3. 회사는 개인위치정보를 회원이 지정하는 제3자에게 제공하는 경우 매회 개인위치정보주체에게 제공받는 자, 제공 일시 및 제공 목적을 즉시 통지합니다.

제5조 (개인위치정보의 보유 목적 및 보유 기간)
1. 회사는 위치기반서비스 제공을 위해 아래와 같이 개인위치정보를 보유합니다.
  • 보유 정보: 위치정보 이용·제공 사실 확인자료
  • 보유 기간: 6개월
2. 위 보유 기간이 경과한 경우 즉시 파기합니다.

제6조 (개인위치정보주체의 권리)
1. 개인위치정보주체는 개인위치정보의 수집, 이용, 제공에 대한 동의를 전부 또는 일부 철회할 수 있습니다.
2. 개인위치정보주체는 언제든지 개인위치정보의 이용 또는 제공의 일시적 중지를 요구할 수 있습니다.
3. 개인위치정보주체는 회사에 대하여 다음 각 호의 자료를 열람 또는 고지를 요구할 수 있습니다.
  가. 개인위치정보 이용·제공 사실 확인자료
  나. 개인위치정보가 위치정보의 보호 및 이용 등에 관한 법률 또는 다른 법령에 의해 제3자에게 제공된 이유 및 내용

제7조 (위치정보관리책임자)
회사는 위치정보를 적절히 관리·보호하고 개인위치정보주체의 불만을 원활히 처리할 수 있도록 위치정보관리책임자를 지정합니다.
• 연락처: pcon1613@gmail.com

부칙
본 약관은 2026년 1월 1일부터 시행됩니다.
''';

  static const String _thirdPartyContent = '''
회사는 원활한 서비스 제공을 위해 아래와 같이 개인정보를 제3자에게 제공합니다.

1. 개인정보 제공 대상 및 목적

[배차 매칭 시]
• 제공받는 자: 배차 요청 설치 협력사 또는 매칭된 장비 공급사
• 제공 목적: 배차 매칭, 작업 진행, 연락
• 제공 항목: 이름, 전화번호, 장비 정보(장비 공급사), 회사명(설치 협력사)
• 보유 기간: 배차 완료 후 1년

[자격 검증 시]
• 제공받는 자: 국토교통부, 경찰청 등 공공기관 (검증 API)
• 제공 목적: 운전면허, 화물운송 자격 진위 확인
• 제공 항목: 운전면허번호, 생년월일, 이름
• 보유 기간: 검증 완료 후 즉시 파기

[작업확인서 발급 시]
• 제공받는 자: 배차 관련 설치 협력사 및 장비 공급사
• 제공 목적: 작업 내역 확인 및 정산
• 제공 항목: 이름, 전자서명, 장비 정보, 작업 내역
• 보유 기간: 5년 (전자상거래법)

2. 동의 거부 권리 및 불이익

이용자는 개인정보 제3자 제공 동의를 거부할 수 있습니다.
다만, 동의를 거부할 경우 배차 매칭 및 작업 진행이 불가능하여 서비스 이용이 제한될 수 있습니다.

시행일: 2026년 1월 1일
''';

  static const String _marketingContent = '''
1. 마케팅 정보 수신 동의 안내

회사는 회원에게 다양한 혜택과 정보를 제공하기 위해 마케팅 정보를 발송할 수 있습니다.

2. 수집 및 이용 목적
• 신규 서비스 및 기능 안내
• 이벤트, 프로모션 정보 제공
• 서비스 관련 유용한 정보 및 팁 제공

3. 수신 방법
• 앱 푸시 알림
• 이메일
• SMS/LMS

4. 동의 철회
• 마케팅 정보 수신 동의는 언제든지 앱 설정 또는 고객센터를 통해 철회할 수 있습니다.
• 동의 철회 후에도 서비스 이용에 필요한 필수 안내(배차 알림, 시스템 공지 등)는 발송될 수 있습니다.

5. 기타
• 마케팅 정보 수신 동의는 선택사항이며, 동의하지 않아도 서비스 이용에 제한이 없습니다.

시행일: 2026년 1월 1일
''';
}
