// Admin Statistics Page
// 이 페이지는 리팩토링되어 StatsDashboard 공통 컴포넌트를 사용합니다.

import { StatsDashboard } from '../features/statistics';

export default function StatisticsPage() {
  return <StatsDashboard userType="ADMIN" />;
}
