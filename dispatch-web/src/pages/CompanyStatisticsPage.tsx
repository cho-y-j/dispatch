// Company Statistics Page
// 이 페이지는 리팩토링되어 StatsDashboard 공통 컴포넌트를 사용합니다.
// Admin의 '설치 협력사 상세'와 동일한 UI를 제공합니다.

import { StatsDashboard } from '../features/statistics';

export default function CompanyStatisticsPage() {
  return <StatsDashboard userType="COMPANY" />;
}
