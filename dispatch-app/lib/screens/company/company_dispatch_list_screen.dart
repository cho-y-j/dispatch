import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../providers/auth_provider.dart';
import '../../services/api_service.dart';
import 'company_dispatch_detail_screen.dart';

class CompanyDispatchListScreen extends StatefulWidget {
  const CompanyDispatchListScreen({super.key});

  @override
  State<CompanyDispatchListScreen> createState() => _CompanyDispatchListScreenState();
}

class _CompanyDispatchListScreenState extends State<CompanyDispatchListScreen> with WidgetsBindingObserver {
  final ApiService _apiService = ApiService();
  List<dynamic> _dispatches = [];
  bool _isLoading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _loadDispatches();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _loadDispatches();
    }
  }

  Future<void> _loadDispatches() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final response = await _apiService.getCompanyDispatches();
      if (response.data['success']) {
        setState(() {
          _dispatches = response.data['data'] ?? [];
        });
      } else {
        setState(() {
          _error = response.data['message'];
        });
      }
    } catch (e) {
      setState(() {
        _error = '배차 목록을 불러오지 못했습니다';
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;

    if (user != null && user.isPending) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.hourglass_empty, size: 80, color: Colors.orange[300]),
              const SizedBox(height: 16),
              const Text(
                '승인 대기 중',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                '관리자 승인 후 배차 서비스를\n이용하실 수 있습니다.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: Colors.grey[600],
                ),
              ),
            ],
          ),
        ),
      );
    }

    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(_error!, style: const TextStyle(color: Colors.red)),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: _loadDispatches,
              child: const Text('다시 시도'),
            ),
          ],
        ),
      );
    }

    if (_dispatches.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.inbox, size: 80, color: Colors.grey[300]),
            const SizedBox(height: 16),
            const Text(
              '등록된 배차가 없습니다',
              style: TextStyle(
                fontSize: 18,
                color: Colors.grey,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              '새 배차를 등록해보세요',
              style: TextStyle(color: Colors.grey),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadDispatches,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _dispatches.length,
        itemBuilder: (context, index) {
          final dispatch = _dispatches[index];
          return _DispatchCard(
            dispatch: dispatch,
            onTap: () async {
              await Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => CompanyDispatchDetailScreen(
                    dispatchId: dispatch['id'],
                  ),
                ),
              );
              _loadDispatches();
            },
          );
        },
      ),
    );
  }
}

class _DispatchCard extends StatelessWidget {
  final dynamic dispatch;
  final VoidCallback onTap;

  const _DispatchCard({
    required this.dispatch,
    required this.onTap,
  });

  Color _getStatusColor(String status, String? matchStatus) {
    // matchStatus가 있으면 더 상세한 상태 표시
    if (matchStatus != null) {
      switch (matchStatus) {
        case 'COMPLETED':
          return Colors.orange; // 서명 대기
        case 'SIGNED':
          return Colors.green; // 완료
        case 'WORKING':
          return Colors.blue; // 작업중
        case 'ARRIVED':
          return Colors.teal; // 도착
        case 'EN_ROUTE':
          return Colors.indigo; // 이동중
        case 'ACCEPTED':
          return Colors.purple; // 수락됨
      }
    }

    switch (status) {
      case 'OPEN':
        return Colors.blue;
      case 'MATCHED':
        return Colors.orange;
      case 'IN_PROGRESS':
        return Colors.green;
      case 'COMPLETED':
        return Colors.grey;
      case 'CANCELLED':
        return Colors.red;
      default:
        return Colors.grey;
    }
  }

  String _getStatusText(String status, String? matchStatus) {
    // matchStatus가 있으면 더 상세한 상태 표시
    if (matchStatus != null) {
      switch (matchStatus) {
        case 'COMPLETED':
          return '서명 대기'; // 기사 작업 완료, 발주처 서명 필요
        case 'SIGNED':
          return '서명 완료';
        case 'WORKING':
          return '작업중';
        case 'ARRIVED':
          return '현장 도착';
        case 'EN_ROUTE':
          return '이동중';
        case 'ACCEPTED':
          return '수락됨';
      }
    }

    switch (status) {
      case 'OPEN':
        return '대기중';
      case 'MATCHED':
        return '매칭됨';
      case 'IN_PROGRESS':
        return '진행중';
      case 'COMPLETED':
        return '완료';
      case 'CANCELLED':
        return '취소됨';
      default:
        return status;
    }
  }

  @override
  Widget build(BuildContext context) {
    final status = dispatch['status'] ?? 'OPEN';
    // API에서 match 객체 안에 status가 있음
    final match = dispatch['match'];
    final matchStatus = match != null ? match['status'] as String? : null;
    final dateStr = dispatch['workDate'] ?? '';
    final timeStr = dispatch['workTime'] ?? '';
    final address = dispatch['siteAddress'] ?? '';
    final equipmentType = dispatch['equipmentType'] ?? '';
    final needsSignature = matchStatus == 'COMPLETED'; // 서명 필요 여부

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      // 서명 필요시 테두리 강조
      shape: needsSignature
          ? RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(color: Colors.orange, width: 2),
            )
          : null,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: _getStatusColor(status, matchStatus).withOpacity(0.1),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      _getStatusText(status, matchStatus),
                      style: TextStyle(
                        color: _getStatusColor(status, matchStatus),
                        fontWeight: FontWeight.w600,
                        fontSize: 12,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.grey[100],
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      equipmentType,
                      style: TextStyle(
                        color: Colors.grey[700],
                        fontSize: 12,
                      ),
                    ),
                  ),
                  const Spacer(),
                  Text(
                    '#${dispatch['id']}',
                    style: TextStyle(
                      color: Colors.grey[400],
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  const Icon(Icons.location_on, size: 16, color: Colors.grey),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(
                      address,
                      style: const TextStyle(fontSize: 14),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  const Icon(Icons.calendar_today, size: 16, color: Colors.grey),
                  const SizedBox(width: 4),
                  Text(
                    '$dateStr $timeStr',
                    style: TextStyle(
                      color: Colors.grey[600],
                      fontSize: 14,
                    ),
                  ),
                ],
              ),
              if (dispatch['driverName'] != null) ...[
                const SizedBox(height: 8),
                Row(
                  children: [
                    const Icon(Icons.person, size: 16, color: Colors.grey),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        '기사: ${dispatch['driverName']}',
                        style: TextStyle(
                          color: Colors.grey[600],
                          fontSize: 14,
                        ),
                      ),
                    ),
                    // 평가 완료 표시
                    if (status == 'COMPLETED' && dispatch['rating'] != null)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.green[50],
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(color: Colors.green[200]!),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.check_circle, size: 14, color: Colors.green[600]),
                            const SizedBox(width: 4),
                            Text(
                              '평가완료',
                              style: TextStyle(
                                color: Colors.green[700],
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      )
                    // 평가 필요 표시
                    else if (status == 'COMPLETED' && matchStatus == 'SIGNED' && dispatch['rating'] == null)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.amber[50],
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(color: Colors.amber[200]!),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.star_border, size: 14, color: Colors.amber[700]),
                            const SizedBox(width: 4),
                            Text(
                              '평가하기',
                              style: TextStyle(
                                color: Colors.amber[800],
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ],
              // 서명 필요시 안내 표시
              if (needsSignature) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.orange[50],
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: Colors.orange[200]!),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.edit, size: 18, color: Colors.orange[700]),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          '작업 완료! 터치하여 서명해주세요',
                          style: TextStyle(
                            color: Colors.orange[800],
                            fontWeight: FontWeight.w500,
                            fontSize: 13,
                          ),
                        ),
                      ),
                      Icon(Icons.arrow_forward_ios, size: 14, color: Colors.orange[400]),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
