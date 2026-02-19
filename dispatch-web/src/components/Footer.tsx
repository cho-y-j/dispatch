export default function Footer() {
  return (
    <footer className="bg-gray-800 text-gray-400 text-xs">
      <div className="max-w-6xl mx-auto px-6 py-6">
        {/* Links */}
        <div className="flex flex-wrap gap-3 mb-4">
          <a href="/terms.html" className="text-gray-300 hover:text-white transition-colors">이용약관</a>
          <span className="text-gray-600">|</span>
          <a href="/privacy-policy.html" className="text-gray-300 font-semibold hover:text-white transition-colors">개인정보처리방침</a>
          <span className="text-gray-600">|</span>
          <a href="/location-terms.html" className="text-gray-300 hover:text-white transition-colors">위치기반서비스 이용약관</a>
          <span className="text-gray-600">|</span>
          <a href="/account-deletion.html" className="text-gray-300 hover:text-white transition-colors">계정 삭제 요청</a>
        </div>

        {/* Two column layout */}
        <div className="flex flex-col sm:flex-row gap-4 sm:gap-8 mb-4">
          {/* Left - Business Info */}
          <div className="flex-1 space-y-0.5 leading-relaxed">
            <p className="text-gray-300 font-medium text-sm mb-1">주식회사 다인온</p>
            <p>대표자: 조수민 | 사업자등록번호: 889-88-03640</p>
            <p>충청북도 청주시 흥덕구 강내면 청주역로 213-89</p>
          </div>

          {/* Right - Contact */}
          <div className="sm:text-right space-y-0.5 leading-relaxed">
            <p className="text-gray-300 font-medium text-sm mb-1">고객센터</p>
            <p>
              <a href="tel:0437161042" className="hover:text-white">043-716-1042</a>
            </p>
            <p>
              <a href="mailto:pcon1613@gmail.com" className="hover:text-white">pcon1613@gmail.com</a>
            </p>
          </div>
        </div>

        {/* Disclaimer + Copyright */}
        <div className="border-t border-gray-700 pt-4">
          <p className="text-gray-500 leading-relaxed mb-2">
            주식회사 다인온은 통신판매중개자로서 통신판매의 당사자가 아니며, 배차 서비스의 이용 및 작업에 대한
            의무와 책임은 각 기사(운송인) 및 발주처에게 있습니다. 주식회사 다인온은 플랫폼 서비스 제공자로서
            기사와 발주처 간 배차 중개 서비스를 제공하며, 개별 거래에 대해 책임을 지지 않습니다.
          </p>
          <p className="text-gray-500">&copy; {new Date().getFullYear()} 주식회사 다인온. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
