import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../providers/auth_provider.dart';
import '../../models/user.dart';
import '../../services/api_service.dart';

class CompanyProfileScreen extends StatefulWidget {
  const CompanyProfileScreen({super.key});

  @override
  State<CompanyProfileScreen> createState() => _CompanyProfileScreenState();
}

class _CompanyProfileScreenState extends State<CompanyProfileScreen> {
  final ApiService _apiService = ApiService();
  Map<String, dynamic>? _statistics;
  bool _loadingStats = true;

  @override
  void initState() {
    super.initState();
    _loadStatistics();
  }

  Future<void> _loadStatistics() async {
    try {
      final response = await _apiService.getCompanyStatistics();
      if (response.data['success']) {
        setState(() {
          _statistics = response.data['data'];
          _loadingStats = false;
        });
      }
    } catch (e) {
      setState(() => _loadingStats = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;

    if (user == null) {
      return const Center(child: Text('사용자 정보를 불러올 수 없습니다'));
    }

    return RefreshIndicator(
      onRefresh: _loadStatistics,
      child: SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          // 프로필 카드
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                children: [
                  CircleAvatar(
                    radius: 50,
                    backgroundColor: Colors.orange[100],
                    child: Icon(
                      Icons.business,
                      size: 50,
                      color: Colors.orange[600],
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    user.name,
                    style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    user.email,
                    style: TextStyle(
                      color: Colors.grey[600],
                    ),
                  ),
                  const SizedBox(height: 12),
                  _StatusBadge(status: user.status),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),

          // 통계 카드
          if (!user.isPending) _buildStatisticsCard(),

          // 정보 카드
          Card(
            child: Column(
              children: [
                _InfoTile(
                  icon: Icons.email,
                  title: '이메일',
                  value: user.email,
                ),
                const Divider(height: 1),
                _InfoTile(
                  icon: Icons.phone,
                  title: '연락처',
                  value: user.phone,
                ),
                const Divider(height: 1),
                _InfoTile(
                  icon: Icons.badge,
                  title: '계정 유형',
                  value: '발주처 (업체)',
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // 안내 사항
          if (user.isPending)
            Card(
              color: Colors.orange[50],
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    Icon(Icons.info_outline, color: Colors.orange[700]),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '승인 대기 중',
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              color: Colors.orange[800],
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '관리자 승인 후 배차 서비스를 이용하실 수 있습니다.',
                            style: TextStyle(
                              fontSize: 13,
                              color: Colors.orange[700],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),

          // 로그아웃 버튼
          const SizedBox(height: 16),
          Card(
            child: ListTile(
              leading: const Icon(Icons.logout, color: Colors.red),
              title: const Text('로그아웃', style: TextStyle(color: Colors.red)),
              onTap: () async {
                final confirm = await showDialog<bool>(
                  context: context,
                  builder: (context) => AlertDialog(
                    title: const Text('로그아웃'),
                    content: const Text('로그아웃 하시겠습니까?'),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(context, false),
                        child: const Text('취소'),
                      ),
                      TextButton(
                        onPressed: () => Navigator.pop(context, true),
                        child: const Text('로그아웃', style: TextStyle(color: Colors.red)),
                      ),
                    ],
                  ),
                );
                if (confirm == true) {
                  await context.read<AuthProvider>().logout();
                }
              },
            ),
          ),

          // 앱 버전
          const SizedBox(height: 24),
          Text(
            '앱 버전 1.0.0',
            style: TextStyle(
              color: Colors.grey[400],
              fontSize: 12,
            ),
          ),
        ],
      ),
    ),
    );
  }

  Widget _buildStatisticsCard() {
    final currencyFormat = NumberFormat('#,###');

    if (_loadingStats) {
      return Card(
        margin: const EdgeInsets.only(bottom: 16),
        child: Container(
          padding: const EdgeInsets.all(20),
          child: const Center(child: CircularProgressIndicator()),
        ),
      );
    }

    if (_statistics == null) {
      return const SizedBox.shrink();
    }

    final totalDispatches = _statistics!['totalDispatches'] ?? 0;
    final completedDispatches = _statistics!['completedDispatches'] ?? 0;
    final cancelledDispatches = _statistics!['cancelledDispatches'] ?? 0;
    final totalSpent = (_statistics!['totalSpent'] ?? 0).toDouble();
    final thisMonthDispatches = _statistics!['thisMonthDispatches'] ?? 0;
    final thisMonthSpent = (_statistics!['thisMonthSpent'] ?? 0).toDouble();

    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.bar_chart, color: Colors.orange[600]),
                const SizedBox(width: 8),
                const Text(
                  '이용 통계',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
            const Divider(height: 24),
            // 이번 달 통계
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.orange[50],
                borderRadius: BorderRadius.circular(8),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '이번 달',
                    style: TextStyle(
                      color: Colors.orange[800],
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: _StatItem(
                          label: '배차',
                          value: '$thisMonthDispatches건',
                          icon: Icons.local_shipping,
                        ),
                      ),
                      Expanded(
                        child: _StatItem(
                          label: '이용금액',
                          value: '${currencyFormat.format(thisMonthSpent)}원',
                          icon: Icons.payments,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            // 전체 통계
            Text(
              '전체 통계',
              style: TextStyle(
                color: Colors.grey[700],
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _StatItem(
                    label: '총 배차',
                    value: '$totalDispatches건',
                    icon: Icons.assignment,
                  ),
                ),
                Expanded(
                  child: _StatItem(
                    label: '완료',
                    value: '$completedDispatches건',
                    icon: Icons.check_circle_outline,
                    color: Colors.green,
                  ),
                ),
                Expanded(
                  child: _StatItem(
                    label: '취소',
                    value: '$cancelledDispatches건',
                    icon: Icons.cancel_outlined,
                    color: Colors.red,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.blue[50],
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.account_balance_wallet, color: Colors.blue[700], size: 20),
                  const SizedBox(width: 8),
                  Text(
                    '총 이용금액: ${currencyFormat.format(totalSpent)}원',
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      color: Colors.blue[700],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  final UserStatus status;

  const _StatusBadge({required this.status});

  @override
  Widget build(BuildContext context) {
    Color color;
    String text;

    switch (status) {
      case UserStatus.APPROVED:
        color = Colors.green;
        text = '승인됨';
        break;
      case UserStatus.PENDING:
        color = Colors.orange;
        text = '승인 대기';
        break;
      case UserStatus.REJECTED:
        color = Colors.red;
        text = '거절됨';
        break;
      case UserStatus.SUSPENDED:
        color = Colors.grey;
        text = '정지됨';
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: color,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _InfoTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String value;

  const _InfoTile({
    required this.icon,
    required this.title,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return ListTile(
      leading: Icon(icon, color: Colors.orange[600]),
      title: Text(
        title,
        style: TextStyle(
          color: Colors.grey[600],
          fontSize: 12,
        ),
      ),
      subtitle: Text(
        value,
        style: const TextStyle(
          fontSize: 16,
          color: Colors.black87,
        ),
      ),
    );
  }
}

class _StatItem extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color? color;

  const _StatItem({
    required this.label,
    required this.value,
    required this.icon,
    this.color,
  });

  @override
  Widget build(BuildContext context) {
    final displayColor = color ?? Colors.grey[700];
    return Column(
      children: [
        Icon(icon, size: 24, color: displayColor),
        const SizedBox(height: 4),
        Text(
          value,
          style: TextStyle(
            fontWeight: FontWeight.bold,
            fontSize: 14,
            color: displayColor,
          ),
        ),
        Text(
          label,
          style: TextStyle(
            fontSize: 11,
            color: Colors.grey[600],
          ),
        ),
      ],
    );
  }
}
