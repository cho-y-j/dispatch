import 'package:flutter/material.dart';
import '../../services/api_service.dart';
import '../../models/chat_message.dart';
import '../chat_screen.dart';

class CompanyDispatchDetailScreen extends StatefulWidget {
  final int dispatchId;

  const CompanyDispatchDetailScreen({
    super.key,
    required this.dispatchId,
  });

  @override
  State<CompanyDispatchDetailScreen> createState() => _CompanyDispatchDetailScreenState();
}

class _CompanyDispatchDetailScreenState extends State<CompanyDispatchDetailScreen> {
  final ApiService _apiService = ApiService();
  Map<String, dynamic>? _dispatch;
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadDispatch();
  }

  Future<void> _loadDispatch() async {
    try {
      final response = await _apiService.getDispatchDetail(widget.dispatchId);
      if (response.data['success']) {
        setState(() {
          _dispatch = response.data['data'];
          _isLoading = false;
        });
      } else {
        setState(() {
          _error = response.data['message'];
          _isLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _error = '배차 정보를 불러오지 못했습니다';
        _isLoading = false;
      });
    }
  }

  Future<void> _cancelDispatch() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('배차 취소'),
        content: const Text('정말 이 배차를 취소하시겠습니까?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('아니오'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('취소'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      try {
        final response = await _apiService.cancelDispatch(widget.dispatchId);
        if (response.data['success'] && mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('배차가 취소되었습니다')),
          );
          Navigator.pop(context);
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('취소에 실패했습니다')),
          );
        }
      }
    }
  }

  void _showDriverDocuments(int driverId, String driverName) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => _DriverDocumentsSheet(
        driverId: driverId,
        driverName: driverName,
        apiService: _apiService,
      ),
    );
  }

  Future<void> _rateDriver() async {
    final rating = await showDialog<int>(
      context: context,
      builder: (context) => _RatingDialog(),
    );

    if (rating != null) {
      try {
        final response = await _apiService.rateDriver(
          widget.dispatchId,
          rating,
          '',
        );
        if (response.data['success'] && mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('평가가 완료되었습니다')),
          );
          _loadDispatch();
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('평가에 실패했습니다')),
          );
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasMatch = _dispatch != null && _dispatch!['driverName'] != null;

    return Scaffold(
      appBar: AppBar(
        title: Text('배차 #${widget.dispatchId}'),
        actions: [
          if (hasMatch)
            IconButton(
              icon: const Icon(Icons.chat_bubble_outline),
              tooltip: '채팅',
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => ChatScreen(
                      dispatchId: widget.dispatchId,
                      currentUserType: SenderType.COMPANY,
                    ),
                  ),
                );
              },
            ),
        ],
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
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
              onPressed: _loadDispatch,
              child: const Text('다시 시도'),
            ),
          ],
        ),
      );
    }

    if (_dispatch == null) {
      return const Center(child: Text('배차 정보가 없습니다'));
    }

    final status = _dispatch!['status'] ?? 'OPEN';
    final matchStatus = _dispatch!['matchStatus'];

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // 상태 카드
          _StatusCard(status: status, matchStatus: matchStatus),
          const SizedBox(height: 16),

          // 현장 정보
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    '현장 정보',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const Divider(),
                  _InfoRow(icon: Icons.location_on, label: '주소', value: _dispatch!['siteAddress'] ?? '-'),
                  if (_dispatch!['siteDetail'] != null)
                    _InfoRow(icon: Icons.apartment, label: '상세', value: _dispatch!['siteDetail']),
                  _InfoRow(
                    icon: Icons.calendar_today,
                    label: '일시',
                    value: '${_dispatch!['workDate'] ?? '-'} ${_dispatch!['workTime'] ?? ''}',
                  ),
                  _InfoRow(icon: Icons.construction, label: '장비', value: _dispatch!['equipmentType'] ?? '-'),
                  if (_dispatch!['workDescription'] != null)
                    _InfoRow(icon: Icons.description, label: '작업내용', value: _dispatch!['workDescription']),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),

          // 담당자 정보
          if (_dispatch!['contactName'] != null || _dispatch!['contactPhone'] != null)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      '현장 담당자',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const Divider(),
                    if (_dispatch!['contactName'] != null)
                      _InfoRow(icon: Icons.person, label: '이름', value: _dispatch!['contactName']),
                    if (_dispatch!['contactPhone'] != null)
                      _InfoRow(icon: Icons.phone, label: '연락처', value: _dispatch!['contactPhone']),
                  ],
                ),
              ),
            ),

          // 기사 정보 (매칭된 경우)
          if (_dispatch!['driverName'] != null) ...[
            const SizedBox(height: 16),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          '배정된 기사',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        if (_dispatch!['match']?['driverId'] != null)
                          TextButton.icon(
                            onPressed: () => _showDriverDocuments(
                              _dispatch!['match']['driverId'],
                              _dispatch!['driverName'],
                            ),
                            icon: const Icon(Icons.folder_shared, size: 18),
                            label: const Text('서류 확인'),
                            style: TextButton.styleFrom(
                              foregroundColor: Colors.blue,
                              padding: const EdgeInsets.symmetric(horizontal: 8),
                            ),
                          ),
                      ],
                    ),
                    const Divider(),
                    _InfoRow(icon: Icons.person, label: '기사명', value: _dispatch!['driverName']),
                    if (_dispatch!['driverPhone'] != null)
                      _InfoRow(icon: Icons.phone, label: '연락처', value: _dispatch!['driverPhone']),
                    if (_dispatch!['driverRating'] != null)
                      Row(
                        children: [
                          const Icon(Icons.star, size: 20, color: Colors.amber),
                          const SizedBox(width: 8),
                          Text(
                            '${_dispatch!['driverRating']}',
                            style: const TextStyle(fontWeight: FontWeight.w500),
                          ),
                        ],
                      ),
                    if (_dispatch!['match']?['equipmentTypeName'] != null)
                      _InfoRow(
                        icon: Icons.local_shipping,
                        label: '차량',
                        value: _dispatch!['match']['equipmentTypeName'],
                      ),
                    if (_dispatch!['match']?['vehicleNumber'] != null)
                      _InfoRow(
                        icon: Icons.pin,
                        label: '차량번호',
                        value: _dispatch!['match']['vehicleNumber'],
                      ),
                  ],
                ),
              ),
            ),
          ],

          const SizedBox(height: 24),

          // 액션 버튼
          if (status == 'OPEN')
            ElevatedButton(
              onPressed: _cancelDispatch,
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.red,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
              ),
              child: const Text('배차 취소'),
            ),

          if (status == 'COMPLETED' && matchStatus == 'SIGNED' && _dispatch!['rated'] != true)
            ElevatedButton(
              onPressed: _rateDriver,
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.orange[600],
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
              ),
              child: const Text('기사 평가하기'),
            ),
        ],
      ),
    );
  }
}

class _StatusCard extends StatelessWidget {
  final String status;
  final String? matchStatus;

  const _StatusCard({required this.status, this.matchStatus});

  @override
  Widget build(BuildContext context) {
    Color color;
    IconData icon;
    String text;
    String description;

    switch (status) {
      case 'OPEN':
        color = Colors.blue;
        icon = Icons.hourglass_empty;
        text = '대기 중';
        description = '기사 배정을 기다리고 있습니다';
        break;
      case 'MATCHED':
        color = Colors.orange;
        icon = Icons.person_add;
        text = '매칭됨';
        description = _getMatchStatusDescription(matchStatus);
        break;
      case 'IN_PROGRESS':
        color = Colors.green;
        icon = Icons.construction;
        text = '진행 중';
        description = _getMatchStatusDescription(matchStatus);
        break;
      case 'COMPLETED':
        color = Colors.grey;
        icon = Icons.check_circle;
        text = '완료';
        description = '작업이 완료되었습니다';
        break;
      case 'CANCELLED':
        color = Colors.red;
        icon = Icons.cancel;
        text = '취소됨';
        description = '배차가 취소되었습니다';
        break;
      default:
        color = Colors.grey;
        icon = Icons.help;
        text = status;
        description = '';
    }

    return Card(
      color: color.withOpacity(0.1),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Row(
          children: [
            Icon(icon, size: 48, color: color),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    text,
                    style: TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                      color: color,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    description,
                    style: TextStyle(color: color.withOpacity(0.8)),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _getMatchStatusDescription(String? matchStatus) {
    switch (matchStatus) {
      case 'ACCEPTED':
        return '기사가 배차를 수락했습니다';
      case 'EN_ROUTE':
        return '기사가 현장으로 이동 중입니다';
      case 'ARRIVED':
        return '기사가 현장에 도착했습니다';
      case 'WORKING':
        return '작업이 진행 중입니다';
      case 'COMPLETED':
        return '작업이 완료되었습니다';
      case 'SIGNED':
        return '서명이 완료되었습니다';
      default:
        return '';
    }
  }
}

class _InfoRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;

  const _InfoRow({
    required this.icon,
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 20, color: Colors.grey),
          const SizedBox(width: 12),
          SizedBox(
            width: 60,
            child: Text(
              label,
              style: TextStyle(color: Colors.grey[600], fontSize: 14),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(fontSize: 14),
            ),
          ),
        ],
      ),
    );
  }
}

class _RatingDialog extends StatefulWidget {
  @override
  State<_RatingDialog> createState() => _RatingDialogState();
}

class _RatingDialogState extends State<_RatingDialog> {
  int _rating = 5;

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('기사 평가'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Text('기사의 서비스를 평가해주세요'),
          const SizedBox(height: 20),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(5, (index) {
              return IconButton(
                icon: Icon(
                  index < _rating ? Icons.star : Icons.star_border,
                  color: Colors.amber,
                  size: 36,
                ),
                onPressed: () {
                  setState(() {
                    _rating = index + 1;
                  });
                },
              );
            }),
          ),
          Text(
            '$_rating점',
            style: const TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
            ),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('취소'),
        ),
        ElevatedButton(
          onPressed: () => Navigator.pop(context, _rating),
          style: ElevatedButton.styleFrom(
            backgroundColor: Colors.orange[600],
          ),
          child: const Text('평가하기'),
        ),
      ],
    );
  }
}

class _DriverDocumentsSheet extends StatefulWidget {
  final int driverId;
  final String driverName;
  final ApiService apiService;

  const _DriverDocumentsSheet({
    required this.driverId,
    required this.driverName,
    required this.apiService,
  });

  @override
  State<_DriverDocumentsSheet> createState() => _DriverDocumentsSheetState();
}

class _DriverDocumentsSheetState extends State<_DriverDocumentsSheet> {
  bool _loading = true;
  Map<String, dynamic> _verifications = {};
  String? _error;

  static const _docTypes = {
    'LICENSE': {'label': '운전면허', 'icon': Icons.drive_eta},
    'BUSINESS': {'label': '사업자등록', 'icon': Icons.business},
    'CARGO': {'label': '화물운송자격', 'icon': Icons.local_shipping},
    'KOSHA': {'label': 'KOSHA 이수증', 'icon': Icons.health_and_safety},
    'HEALTH_CHECK': {'label': '건강검진', 'icon': Icons.medical_services},
    'EQUIPMENT_REGISTRATION': {'label': '자동차 등록증', 'icon': Icons.directions_car},
    'EQUIPMENT_INSURANCE': {'label': '보험', 'icon': Icons.security},
    'EQUIPMENT_NDT': {'label': '비파괴 검사', 'icon': Icons.science},
    'EQUIPMENT_SAFETY': {'label': '안전점검', 'icon': Icons.verified_user},
  };

  @override
  void initState() {
    super.initState();
    _loadVerifications();
  }

  Future<void> _loadVerifications() async {
    try {
      final response = await widget.apiService.getDriverVerificationSummary(widget.driverId);
      if (mounted) {
        if (response.data?['success'] == true && response.data?['data'] != null) {
          setState(() {
            _verifications = Map<String, dynamic>.from(response.data!['data']['verifications'] ?? {});
            _loading = false;
          });
        } else {
          setState(() {
            _error = response.data?['message'] ?? '서류 정보를 불러오지 못했습니다';
            _loading = false;
          });
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = '서류 정보를 불러오지 못했습니다';
          _loading = false;
        });
      }
    }
  }

  String _resolveFileUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http')) return url;
    final baseUrl = ApiService.baseUrl.replaceAll('/api', '');
    return '$baseUrl$url';
  }

  Color _getResultColor(String? result) {
    switch (result) {
      case 'VALID':
        return Colors.green;
      case 'INVALID':
        return Colors.red;
      default:
        return Colors.orange;
    }
  }

  String _getResultText(String? result) {
    switch (result) {
      case 'VALID':
        return '유효';
      case 'INVALID':
        return '무효';
      case 'UNKNOWN':
        return '확인 대기';
      default:
        return '미제출';
    }
  }

  IconData _getResultIcon(String? result) {
    switch (result) {
      case 'VALID':
        return Icons.check_circle;
      case 'INVALID':
        return Icons.cancel;
      case 'UNKNOWN':
        return Icons.hourglass_empty;
      default:
        return Icons.radio_button_unchecked;
    }
  }

  void _showImagePreview(String url, String title) {
    showDialog(
      context: context,
      builder: (context) => Dialog(
        backgroundColor: Colors.transparent,
        insetPadding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              decoration: const BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.vertical(top: Radius.circular(12)),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(title, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                  IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.pop(context),
                  ),
                ],
              ),
            ),
            Container(
              constraints: BoxConstraints(
                maxHeight: MediaQuery.of(context).size.height * 0.6,
              ),
              decoration: const BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.vertical(bottom: Radius.circular(12)),
              ),
              child: ClipRRect(
                borderRadius: const BorderRadius.vertical(bottom: Radius.circular(12)),
                child: InteractiveViewer(
                  minScale: 0.5,
                  maxScale: 4.0,
                  child: Image.network(
                    url,
                    fit: BoxFit.contain,
                    loadingBuilder: (context, child, progress) {
                      if (progress == null) return child;
                      return SizedBox(
                        height: 200,
                        child: Center(
                          child: CircularProgressIndicator(
                            value: progress.expectedTotalBytes != null
                                ? progress.cumulativeBytesLoaded / progress.expectedTotalBytes!
                                : null,
                          ),
                        ),
                      );
                    },
                    errorBuilder: (context, error, stack) => const SizedBox(
                      height: 200,
                      child: Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.broken_image, size: 48, color: Colors.grey),
                            SizedBox(height: 8),
                            Text('이미지를 불러올 수 없습니다', style: TextStyle(color: Colors.grey)),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return DraggableScrollableSheet(
      initialChildSize: 0.6,
      minChildSize: 0.3,
      maxChildSize: 0.9,
      builder: (context, scrollController) => Container(
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        child: Column(
          children: [
            // 핸들바
            Container(
              margin: const EdgeInsets.only(top: 12),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: Colors.grey[300],
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            // 헤더
            Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  const Icon(Icons.folder_shared, color: Colors.blue),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${widget.driverName} 기사 서류',
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const Text(
                          '검증 현황 및 첨부 서류',
                          style: TextStyle(fontSize: 12, color: Colors.grey),
                        ),
                      ],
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
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _error != null
                      ? Center(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.error_outline, size: 48, color: Colors.grey),
                              const SizedBox(height: 8),
                              Text(_error!, style: const TextStyle(color: Colors.grey)),
                            ],
                          ),
                        )
                      : ListView(
                          controller: scrollController,
                          padding: const EdgeInsets.all(16),
                          children: _docTypes.entries.map((entry) {
                            final type = entry.key;
                            final info = entry.value;
                            final verification = _verifications[type] as Map<String, dynamic>?;
                            final result = verification?['result'] as String?;
                            final message = verification?['message'] as String?;
                            final fileUrl = verification?['documentFileUrl'] as String?;
                            final verifiedAt = verification?['verifiedAt'] as String?;
                            final resolvedUrl = _resolveFileUrl(fileUrl);

                            return Card(
                              margin: const EdgeInsets.only(bottom: 8),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                                side: BorderSide(
                                  color: _getResultColor(result).withOpacity(0.3),
                                ),
                              ),
                              child: InkWell(
                                onTap: resolvedUrl.isNotEmpty
                                    ? () => _showImagePreview(resolvedUrl, info['label'] as String)
                                    : null,
                                borderRadius: BorderRadius.circular(12),
                                child: Padding(
                                  padding: const EdgeInsets.all(16),
                                  child: Row(
                                    children: [
                                      Icon(
                                        info['icon'] as IconData,
                                        size: 28,
                                        color: Theme.of(context).primaryColor,
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              info['label'] as String,
                                              style: const TextStyle(
                                                fontWeight: FontWeight.w600,
                                                fontSize: 14,
                                              ),
                                            ),
                                            const SizedBox(height: 4),
                                            Row(
                                              children: [
                                                Icon(
                                                  _getResultIcon(result),
                                                  size: 14,
                                                  color: _getResultColor(result),
                                                ),
                                                const SizedBox(width: 4),
                                                Text(
                                                  _getResultText(result),
                                                  style: TextStyle(
                                                    color: _getResultColor(result),
                                                    fontSize: 12,
                                                    fontWeight: FontWeight.w500,
                                                  ),
                                                ),
                                              ],
                                            ),
                                            if (message != null && message.isNotEmpty)
                                              Padding(
                                                padding: const EdgeInsets.only(top: 2),
                                                child: Text(
                                                  message,
                                                  style: const TextStyle(fontSize: 11, color: Colors.grey),
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                ),
                                              ),
                                            if (verifiedAt != null)
                                              Padding(
                                                padding: const EdgeInsets.only(top: 2),
                                                child: Text(
                                                  '검증일: ${verifiedAt.substring(0, 10)}',
                                                  style: const TextStyle(fontSize: 10, color: Colors.grey),
                                                ),
                                              ),
                                          ],
                                        ),
                                      ),
                                      if (resolvedUrl.isNotEmpty)
                                        const Icon(Icons.visibility, color: Colors.blue, size: 20)
                                      else
                                        const Icon(Icons.do_not_disturb_alt, color: Colors.grey, size: 20),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          }).toList(),
                        ),
            ),
          ],
        ),
      ),
    );
  }
}
