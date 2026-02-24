export default function Footer() {
  return (
    <footer className="bg-gray-800 text-gray-400 text-xs">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-gray-500">&copy; {new Date().getFullYear()} 주식회사 다인온 <a href="tel:070-4131-0610" className="text-gray-400 hover:text-white transition-colors ml-2">문의 : 070-4131-0610</a></span>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <a href="/terms.html" className="text-gray-400 hover:text-white transition-colors">이용약관</a>
          <span className="text-gray-600">·</span>
          <a href="/privacy-policy.html" className="text-gray-400 font-semibold hover:text-white transition-colors">개인정보처리방침</a>
          <span className="text-gray-600">·</span>
          <a href="/location-terms.html" className="text-gray-400 hover:text-white transition-colors">위치기반서비스</a>
          <span className="text-gray-600">·</span>
          <a href="/account-deletion.html" className="text-gray-400 hover:text-white transition-colors">계정삭제</a>
        </div>
      </div>
    </footer>
  );
}
