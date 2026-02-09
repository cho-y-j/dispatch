import { useAuthStore } from '../store/authStore';
import { UserRole } from '../types';
import { DriverSettlementDetail } from '../features/statistics';

export default function DriverSettlementDetailPage() {
  const { user } = useAuthStore();
  const userType = user?.role === UserRole.ADMIN ? 'ADMIN' : 'COMPANY';

  return <DriverSettlementDetail userType={userType} />;
}
