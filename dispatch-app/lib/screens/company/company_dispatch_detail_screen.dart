import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:image_picker/image_picker.dart';
import '../../services/api_service.dart';
import '../../models/chat_message.dart';
import '../../providers/auth_provider.dart';
import '../../providers/dispatch_provider.dart';
import '../chat_screen.dart';
import '../driver_ratings_screen.dart';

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

  // ETA
  int? _etaMinutes;
  double? _etaDistanceKm;
  DateTime? _etaUpdatedAt;
  double? _driverLatitude;
  bool _etaLoading = false;
  bool _etaRequesting = false;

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
        // EN_ROUTE 상태면 ETA 자동 로드
        final match = _dispatch?['match'];
        if (match != null && match['status'] == 'EN_ROUTE') {
          _fetchEta();
        }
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

  Future<void> _fetchEta({bool requestFresh = false}) async {
    setState(() {
      _etaLoading = true;
      _etaRequesting = requestFresh;
    });
    try {
      if (requestFresh) {
        // 장비 공급사에게 위치 요청 FCM 전송 후 5초 대기
        await _apiService.requestEta(widget.dispatchId);
        if (mounted) setState(() => _etaRequesting = false);
        await Future.delayed(const Duration(seconds: 5));
      }
      if (!mounted) return;
      final response = await _apiService.getEta(widget.dispatchId);
      if (response.data['success'] == true && mounted) {
        final data = response.data['data'];
        setState(() {
          _etaMinutes = data['durationMinutes'];
          _etaDistanceKm = data['distanceKm']?.toDouble();
          _driverLatitude = data['driverLatitude']?.toDouble();
          _etaUpdatedAt = data['updatedAt'] != null
              ? DateTime.tryParse(data['updatedAt'])
              : null;
          _etaLoading = false;
        });
      } else {
        if (mounted) setState(() => _etaLoading = false);
      }
    } catch (_) {
      if (mounted) setState(() => _etaLoading = false);
    }
  }

  bool get _isAdminDispatch {
    final staff = _dispatch?['staff'];
    if (staff == null) return false;
    return staff['role'] == 'ADMIN';
  }

  Widget _buildEtaCard() {
    return Column(
      children: [
        Card(
          color: Colors.blue.shade50,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                Row(
                  children: [
                    Icon(Icons.directions_car, color: Colors.blue.shade700, size: 24),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _etaLoading
                          ? Text(
                              _etaRequesting ? '장비 공급사에게 위치 요청 중...' : '도착 예정 시간 계산 중...',
                              style: const TextStyle(fontSize: 15, color: Colors.grey),
                            )
                          : _etaMinutes != null
                              ? Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '약 $_etaMinutes분 후 도착',
                                      style: TextStyle(
                                        fontSize: 18,
                                        fontWeight: FontWeight.bold,
                                        color: Colors.blue.shade700,
                                      ),
                                    ),
                                    if (_etaDistanceKm != null)
                                      Text(
                                        '${_etaDistanceKm!.toStringAsFixed(1)}km 남음',
                                        style: TextStyle(
                                          fontSize: 14,
                                          color: Colors.blue.shade600,
                                        ),
                                      ),
                                    if (_etaUpdatedAt != null)
                                      Padding(
                                        padding: const EdgeInsets.only(top: 4),
                                        child: Text(
                                          _getTimeSinceUpdate(),
                                          style: TextStyle(
                                            fontSize: 12,
                                            color: Colors.grey.shade600,
                                          ),
                                        ),
                                      ),
                                  ],
                                )
                              : _driverLatitude != null
                                ? Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        '장비 공급사 위치 확인됨',
                                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Colors.blue.shade700),
                                      ),
                                      if (_etaUpdatedAt != null)
                                        Padding(
                                          padding: const EdgeInsets.only(top: 4),
                                          child: Text(
                                            _getTimeSinceUpdate(),
                                            style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
                                          ),
                                        ),
                                    ],
                                  )
                                : Text(
                                    '위치 정보 없음',
                                    style: TextStyle(fontSize: 15, color: Colors.grey.shade600),
                                  ),
                    ),
                    SizedBox(
                      width: 40,
                      height: 40,
                      child: _etaLoading
                          ? const Padding(
                              padding: EdgeInsets.all(8),
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : IconButton(
                              onPressed: () => _fetchEta(requestFresh: true),
                              icon: const Icon(Icons.refresh),
                              color: Colors.blue.shade700,
                              tooltip: '갱신',
                            ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
      ],
    );
  }

  String _getTimeSinceUpdate() {
    if (_etaUpdatedAt == null) return '';
    final diff = DateTime.now().difference(_etaUpdatedAt!);
    if (diff.inSeconds < 60) return '방금 갱신됨';
    if (diff.inMinutes < 60) return '${diff.inMinutes}분 전 갱신';
    return '${diff.inHours}시간 전 갱신';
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

  Future<void> _rateDriver({Map<String, dynamic>? existingRating}) async {
    final result = await showDialog<Map<String, dynamic>?>(
      context: context,
      builder: (context) => _RatingDialog(
        existingRating: existingRating,
        onDelete: existingRating != null ? () async {
          try {
            final response = await _apiService.deleteRating(widget.dispatchId);
            if (response.data['success']) {
              return true;
            }
          } catch (e) {
            // ignore
          }
          return false;
        } : null,
      ),
    );

    if (result != null) {
      if (result['deleted'] == true) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('평가가 삭제되었습니다')),
          );
          _loadDispatch();
        }
        return;
      }

      final rating = result['rating'] as int;
      final comment = result['comment'] as String?;
      final isEdit = existingRating != null;

      try {
        final response = isEdit
            ? await _apiService.updateRating(widget.dispatchId, rating, comment)
            : await _apiService.rateDriver(widget.dispatchId, rating, comment);
        if (response.data['success'] && mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(isEdit ? '평가가 수정되었습니다' : '평가가 완료되었습니다')),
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

  Future<void> _showSignDialog() async {
    final result = await showDialog<bool>(
      context: context,
      builder: (context) => _CompanySignDialog(
        dispatchId: widget.dispatchId,
        dispatch: _dispatch!,
        apiService: _apiService,
      ),
    );

    if (result == true) {
      _loadDispatch();
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasMatch = _dispatch != null && _dispatch!['driverName'] != null;
    final status = _dispatch?['status'] ?? 'OPEN';
    final canChat = hasMatch && status != 'COMPLETED';

    return Scaffold(
      appBar: AppBar(
        title: Text('배차 #${widget.dispatchId}'),
        actions: [
          if (canChat)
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
    // API에서 match 객체 안에 status가 있음
    final match = _dispatch!['match'];
    final matchStatus = match != null ? match['status'] as String? : null;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // 상태 카드
          _StatusCard(status: status, matchStatus: matchStatus),
          const SizedBox(height: 16),

          // ETA 카드 (EN_ROUTE + 어드민 배차 아님)
          if (matchStatus == 'EN_ROUTE' && !_isAdminDispatch)
            _buildEtaCard(),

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
                  _InfoRow(icon: Icons.construction, label: '장비', value: _dispatch!['equipmentTypeName'] ?? {'HIGH_LIFT_TRUCK': '고소작업차', 'AERIAL_PLATFORM': '고소작업대'}[_dispatch!['equipmentType']] ?? '-'),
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

          // 장비 공급사 정보 (매칭된 경우)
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
                          '배정된 장비 공급사',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        if (_dispatch!['match']?['driverId'] != null) ...[
                          TextButton.icon(
                            onPressed: () => _showDriverDocuments(
                              _dispatch!['match']['driverId'],
                              _dispatch!['driverName'],
                            ),
                            icon: const Icon(Icons.folder_shared, size: 18),
                            label: const Text('서류'),
                            style: TextButton.styleFrom(
                              foregroundColor: Colors.blue,
                              padding: const EdgeInsets.symmetric(horizontal: 4),
                            ),
                          ),
                          TextButton.icon(
                            onPressed: () {
                              Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => DriverRatingsScreen(
                                    driverId: _dispatch!['match']['driverId'],
                                    driverName: _dispatch!['driverName'],
                                  ),
                                ),
                              );
                            },
                            icon: const Icon(Icons.star, size: 18),
                            label: const Text('평가'),
                            style: TextButton.styleFrom(
                              foregroundColor: Colors.amber[700],
                              padding: const EdgeInsets.symmetric(horizontal: 4),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const Divider(),
                    _InfoRow(icon: Icons.person, label: '장비 공급사명', value: _dispatch!['driverName']),
                    if (_dispatch!['driverPhone'] != null)
                      _InfoRow(icon: Icons.phone, label: '연락처', value: _dispatch!['driverPhone']),
                    if (_dispatch!['driverRating'] != null)
                      InkWell(
                        onTap: _dispatch!['match']?['driverId'] != null
                            ? () {
                                Navigator.of(context).push(
                                  MaterialPageRoute(
                                    builder: (_) => DriverRatingsScreen(
                                      driverId: _dispatch!['match']['driverId'],
                                      driverName: _dispatch!['driverName'],
                                    ),
                                  ),
                                );
                              }
                            : null,
                        child: Row(
                          children: [
                            const Icon(Icons.star, size: 20, color: Colors.amber),
                            const SizedBox(width: 8),
                            Text(
                              '${_dispatch!['driverRating']}',
                              style: const TextStyle(fontWeight: FontWeight.w500),
                            ),
                            const SizedBox(width: 4),
                            Icon(Icons.chevron_right, size: 16, color: Colors.grey[400]),
                          ],
                        ),
                      )
                    else
                      const SizedBox.shrink(),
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

          // 현장 사진 + 서명 버튼 (작업 완료 후, 설치 협력사 서명 전)
          if (matchStatus == 'COMPLETED') ...[
            _CompanyPhotoSection(
              dispatch: _dispatch!,
              onRefresh: _loadDispatch,
            ),
            const SizedBox(height: 12),
            ElevatedButton.icon(
              onPressed: _showSignDialog,
              icon: const Icon(Icons.edit),
              label: const Text('설치 협력사 확인/서명'),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.orange[600],
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
              ),
            ),
          ],

          // 완료 후 평가 버튼 또는 기존 평가 표시
          if (status == 'COMPLETED' && matchStatus == 'SIGNED') ...[
            if (_dispatch!['rating'] != null) ...[
              // 기존 평가 표시
              _ExistingRatingCard(
                rating: _dispatch!['rating'],
                onEdit: () => _rateDriver(existingRating: _dispatch!['rating']),
              ),
            ] else ...[
              // 평가하기 버튼
              ElevatedButton(
                onPressed: () => _rateDriver(),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.orange[600],
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                child: const Text('장비 공급사 평가하기'),
              ),
            ],
          ],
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
        description = '장비 공급사 배정을 기다리고 있습니다';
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
        color = Colors.green;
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

  static String? _equipmentTypeName(String? type) {
    const map = {'HIGH_LIFT_TRUCK': '고소작업차', 'AERIAL_PLATFORM': '고소작업대'};
    return type == null ? null : map[type];
  }

  String _getMatchStatusDescription(String? matchStatus) {
    switch (matchStatus) {
      case 'ACCEPTED':
        return '장비 공급사가 배차를 수락했습니다';
      case 'EN_ROUTE':
        return '장비 공급사가 현장으로 이동 중입니다';
      case 'ARRIVED':
        return '장비 공급사가 현장에 도착했습니다';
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
  final Map<String, dynamic>? existingRating;
  final Future<bool> Function()? onDelete;

  const _RatingDialog({this.existingRating, this.onDelete});

  @override
  State<_RatingDialog> createState() => _RatingDialogState();
}

class _RatingDialogState extends State<_RatingDialog> {
  late int _rating;
  late TextEditingController _commentController;
  bool _isDeleting = false;

  bool get _isEdit => widget.existingRating != null;

  @override
  void initState() {
    super.initState();
    _rating = widget.existingRating?['rating'] ?? 5;
    _commentController = TextEditingController(
      text: widget.existingRating?['comment'] ?? '',
    );
  }

  @override
  void dispose() {
    _commentController.dispose();
    super.dispose();
  }

  Future<void> _handleDelete() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('평가 삭제'),
        content: const Text('이 평가를 삭제하시겠습니까?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('취소'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('삭제'),
          ),
        ],
      ),
    );

    if (confirm == true && widget.onDelete != null) {
      setState(() => _isDeleting = true);
      final success = await widget.onDelete!();
      if (success && mounted) {
        Navigator.pop(context, {'deleted': true});
      } else {
        setState(() => _isDeleting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(_isEdit ? '평가 수정' : '장비 공급사 평가'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('장비 공급사의 서비스를 평가해주세요'),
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
            const SizedBox(height: 16),
            TextField(
              controller: _commentController,
              decoration: const InputDecoration(
                labelText: '코멘트 (선택)',
                hintText: '작업에 대한 평가를 남겨주세요',
                border: OutlineInputBorder(),
              ),
              maxLines: 3,
            ),
          ],
        ),
      ),
      actions: [
        if (_isEdit)
          TextButton(
            onPressed: _isDeleting ? null : _handleDelete,
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: _isDeleting
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Text('삭제'),
          ),
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('취소'),
        ),
        ElevatedButton(
          onPressed: () => Navigator.pop(context, {
            'rating': _rating,
            'comment': _commentController.text.trim().isEmpty
                ? null
                : _commentController.text.trim(),
          }),
          style: ElevatedButton.styleFrom(
            backgroundColor: Colors.orange[600],
          ),
          child: Text(_isEdit ? '수정하기' : '평가하기'),
        ),
      ],
    );
  }
}

class _ExistingRatingCard extends StatelessWidget {
  final Map<String, dynamic> rating;
  final VoidCallback onEdit;

  const _ExistingRatingCard({
    required this.rating,
    required this.onEdit,
  });

  @override
  Widget build(BuildContext context) {
    final ratingValue = rating['rating'] ?? 0;
    final comment = rating['comment'] as String?;

    return Card(
      color: Colors.green[50],
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.check_circle, color: Colors.green, size: 20),
                const SizedBox(width: 8),
                const Text(
                  '평가완료',
                  style: TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                    color: Colors.green,
                  ),
                ),
                const Spacer(),
                TextButton.icon(
                  onPressed: onEdit,
                  icon: const Icon(Icons.edit, size: 16),
                  label: const Text('수정'),
                  style: TextButton.styleFrom(
                    padding: EdgeInsets.zero,
                    minimumSize: const Size(0, 0),
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            // 별점
            Row(
              children: [
                ...List.generate(5, (index) {
                  return Icon(
                    index < ratingValue ? Icons.star : Icons.star_border,
                    color: Colors.amber,
                    size: 28,
                  );
                }),
                const SizedBox(width: 8),
                Text(
                  '$ratingValue점',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 18,
                  ),
                ),
              ],
            ),
            // 코멘트
            if (comment != null && comment.isNotEmpty) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.format_quote, size: 16, color: Colors.grey[400]),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        comment,
                        style: TextStyle(
                          color: Colors.grey[800],
                          fontSize: 14,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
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
    'BUSINESS': {'label': '사업자등록증', 'icon': Icons.business},
    'CARGO': {'label': '화물운송자격', 'icon': Icons.local_shipping},
    'KOSHA': {'label': 'KOSHA 이수증', 'icon': Icons.health_and_safety},
    'HEALTH_CHECK': {'label': '건강검진', 'icon': Icons.medical_services},
    'EQUIPMENT_REGISTRATION': {'label': '자동차등록증', 'icon': Icons.directions_car},
    'EQUIPMENT_INSURANCE': {'label': '보험증서', 'icon': Icons.security},
    'EQUIPMENT_NDT': {'label': '비파괴검사', 'icon': Icons.science},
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
                          '${widget.driverName} 장비 공급사 서류',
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

class _CompanySignDialog extends StatefulWidget {
  final int dispatchId;
  final Map<String, dynamic> dispatch;
  final ApiService apiService;

  const _CompanySignDialog({
    required this.dispatchId,
    required this.dispatch,
    required this.apiService,
  });

  @override
  State<_CompanySignDialog> createState() => _CompanySignDialogState();
}

class _CompanySignDialogState extends State<_CompanySignDialog> {
  late final TextEditingController _nameController;
  late final TextEditingController _priceController;
  late final TextEditingController _notesController;
  TimeOfDay? _workStartTime;
  TimeOfDay? _workEndTime;
  List<Offset?> _points = [];
  bool _isLoading = false;
  bool get _hasSignature => _points.isNotEmpty && _points.any((p) => p != null);

  String get _totalWorkTime {
    if (_workStartTime == null || _workEndTime == null) return '-';
    final startMin = _workStartTime!.hour * 60 + _workStartTime!.minute;
    final endMin = _workEndTime!.hour * 60 + _workEndTime!.minute;
    final diff = endMin - startMin;
    if (diff <= 0) return '-';
    final hours = diff ~/ 60;
    final mins = diff % 60;
    if (mins == 0) return '${hours}시간';
    return '${hours}시간 ${mins}분';
  }

  @override
  void initState() {
    super.initState();
    // 로그인 사용자 이름 자동 입력
    final authProvider = context.read<AuthProvider>();
    _nameController = TextEditingController(text: authProvider.user?.name ?? '');

    // 기존 금액/메모 가져오기
    final match = widget.dispatch['match'];
    final price = match?['finalPrice'] ?? widget.dispatch['price'];
    _priceController = TextEditingController(
      text: price != null ? price.toString().replaceAll('.0', '') : '',
    );
    _notesController = TextEditingController(
      text: match?['workNotes'] ?? '',
    );

    // 작업 시간 가져오기
    if (match?['workStartedAt'] != null) {
      try {
        final dt = DateTime.parse(match['workStartedAt']);
        _workStartTime = TimeOfDay(hour: dt.hour, minute: dt.minute);
      } catch (_) {}
    }
    if (match?['completedAt'] != null) {
      try {
        final dt = DateTime.parse(match['completedAt']);
        _workEndTime = TimeOfDay(hour: dt.hour, minute: dt.minute);
      } catch (_) {}
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _priceController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('설치 협력사 최종 서명'),
      content: SizedBox(
        width: MediaQuery.of(context).size.width * 0.9,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 작업 요약
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.grey[100],
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${widget.dispatch['workDate'] ?? ''} ${widget.dispatch['workTime'] ?? ''}',
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      widget.dispatch['siteAddress'] ?? '',
                      style: TextStyle(fontSize: 13, color: Colors.grey[600]),
                    ),
                    if (widget.dispatch['driverName'] != null) ...[
                      const SizedBox(height: 4),
                      Text(
                        '장비 공급사: ${widget.dispatch['driverName']}',
                        style: TextStyle(fontSize: 13, color: Colors.grey[600]),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 16),

              // 작업 내용 수정
              const Text('작업 내용', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
              const SizedBox(height: 8),
              TextField(
                controller: _priceController,
                decoration: const InputDecoration(
                  labelText: '최종 금액 (원)',
                  border: OutlineInputBorder(),
                  prefixIcon: Icon(Icons.attach_money),
                  isDense: true,
                ),
                keyboardType: TextInputType.number,
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _notesController,
                decoration: const InputDecoration(
                  labelText: '작업 메모',
                  border: OutlineInputBorder(),
                  prefixIcon: Icon(Icons.note),
                  isDense: true,
                ),
                maxLines: 2,
              ),
              const SizedBox(height: 16),

              // 작업 시간
              const Text('작업 시간', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: InkWell(
                      onTap: () async {
                        final picked = await showTimePicker(
                          context: context,
                          initialTime: _workStartTime ?? TimeOfDay.now(),
                          initialEntryMode: TimePickerEntryMode.input,
                        );
                        if (picked != null) setState(() => _workStartTime = picked);
                      },
                      child: InputDecorator(
                        decoration: const InputDecoration(
                          labelText: '시작 시간',
                          border: OutlineInputBorder(),
                          isDense: true,
                          prefixIcon: Icon(Icons.play_arrow, size: 20),
                        ),
                        child: Text(
                          _workStartTime != null
                              ? '${_workStartTime!.hour.toString().padLeft(2, '0')}:${_workStartTime!.minute.toString().padLeft(2, '0')}'
                              : '선택',
                          style: TextStyle(
                            color: _workStartTime != null ? Colors.black : Colors.grey,
                          ),
                        ),
                      ),
                    ),
                  ),
                  const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 8),
                    child: Text('~'),
                  ),
                  Expanded(
                    child: InkWell(
                      onTap: () async {
                        final picked = await showTimePicker(
                          context: context,
                          initialTime: _workEndTime ?? TimeOfDay.now(),
                          initialEntryMode: TimePickerEntryMode.input,
                        );
                        if (picked != null) setState(() => _workEndTime = picked);
                      },
                      child: InputDecorator(
                        decoration: const InputDecoration(
                          labelText: '종료 시간',
                          border: OutlineInputBorder(),
                          isDense: true,
                          prefixIcon: Icon(Icons.stop, size: 20),
                        ),
                        child: Text(
                          _workEndTime != null
                              ? '${_workEndTime!.hour.toString().padLeft(2, '0')}:${_workEndTime!.minute.toString().padLeft(2, '0')}'
                              : '선택',
                          style: TextStyle(
                            color: _workEndTime != null ? Colors.black : Colors.grey,
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              if (_workStartTime != null && _workEndTime != null) ...[
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.blue[50],
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.timer, size: 16, color: Colors.blue[700]),
                      const SizedBox(width: 6),
                      Text(
                        '총 작업 시간: $_totalWorkTime',
                        style: TextStyle(fontWeight: FontWeight.bold, color: Colors.blue[700]),
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 20),

              // 서명자 이름
              TextField(
                controller: _nameController,
                decoration: const InputDecoration(
                  labelText: '서명자 이름 *',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
              ),
              const SizedBox(height: 16),

              // 서명 캔버스
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    '서명 *',
                    style: TextStyle(fontWeight: FontWeight.w500),
                  ),
                  TextButton(
                    onPressed: () => setState(() => _points = []),
                    child: const Text('지우기'),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Container(
                height: 120,
                decoration: BoxDecoration(
                  border: Border.all(
                    color: _hasSignature ? Colors.grey[300]! : Colors.orange[300]!,
                    width: _hasSignature ? 1 : 2,
                  ),
                  borderRadius: BorderRadius.circular(8),
                  color: Colors.white,
                ),
                child: Stack(
                  children: [
                    GestureDetector(
                      onPanStart: (details) {
                        setState(() => _points.add(details.localPosition));
                      },
                      onPanUpdate: (details) {
                        setState(() => _points.add(details.localPosition));
                      },
                      onPanEnd: (details) {
                        setState(() => _points.add(null));
                      },
                      child: CustomPaint(
                        size: const Size(double.infinity, 120),
                        painter: _SignaturePainter(points: _points),
                      ),
                    ),
                    if (!_hasSignature)
                      const Center(
                        child: Text(
                          '여기에 서명해주세요',
                          style: TextStyle(color: Colors.grey, fontSize: 14),
                        ),
                      ),
                  ],
                ),
              ),
              if (!_hasSignature)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                    '서명은 필수입니다.',
                    style: TextStyle(fontSize: 12, color: Colors.red[400]),
                  ),
                ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _isLoading ? null : () => Navigator.pop(context, false),
          child: const Text('취소'),
        ),
        OutlinedButton(
          onPressed: _isLoading ? null : () => _submit(skipSignature: true),
          style: OutlinedButton.styleFrom(
            foregroundColor: Colors.orange,
            side: const BorderSide(color: Colors.orange),
          ),
          child: const Text('서명 생략'),
        ),
        ElevatedButton(
          onPressed: (_isLoading || !_hasSignature) ? null : () => _submit(),
          style: ElevatedButton.styleFrom(
            backgroundColor: Colors.blue[600],
            foregroundColor: Colors.white,
          ),
          child: _isLoading
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                  ),
                )
              : const Text('서명 완료'),
        ),
      ],
    );
  }

  Future<void> _submit({bool skipSignature = false}) async {
    final name = _nameController.text.trim();
    if (name.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('서명자 이름을 입력해주세요.')),
      );
      return;
    }

    if (!skipSignature && !_hasSignature) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('서명을 해주세요.')),
      );
      return;
    }

    setState(() => _isLoading = true);

    try {
      String signatureData = '';
      if (!skipSignature) {
        final sig = await _getSignatureDataUrl();
        if (sig == null) {
          throw Exception('서명 이미지 생성 실패');
        }
        signatureData = sig;
      }

      final price = double.tryParse(_priceController.text.trim());
      final notes = _notesController.text.trim();

      String? startTime;
      String? endTime;
      if (_workStartTime != null) {
        startTime = '${_workStartTime!.hour.toString().padLeft(2, '0')}:${_workStartTime!.minute.toString().padLeft(2, '0')}';
      }
      if (_workEndTime != null) {
        endTime = '${_workEndTime!.hour.toString().padLeft(2, '0')}:${_workEndTime!.minute.toString().padLeft(2, '0')}';
      }

      await widget.apiService.signByCompany(
        widget.dispatchId,
        signerName: name,
        signature: signatureData,
        finalPrice: price,
        workNotes: notes.isNotEmpty ? notes : null,
        actualWorkStart: startTime,
        actualWorkEnd: endTime,
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('서명이 완료되었습니다. 작업 확인서가 생성됩니다.')),
        );
        Navigator.pop(context, true);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('서명 실패: $e')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<String?> _getSignatureDataUrl() async {
    try {
      final recorder = ui.PictureRecorder();
      final canvas = Canvas(recorder);
      const size = Size(300, 120);

      // Draw white background
      canvas.drawRect(
        Rect.fromLTWH(0, 0, size.width, size.height),
        Paint()..color = Colors.white,
      );

      // Draw signature
      final paint = Paint()
        ..color = Colors.black
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 2.0;

      for (int i = 0; i < _points.length - 1; i++) {
        if (_points[i] != null && _points[i + 1] != null) {
          canvas.drawLine(_points[i]!, _points[i + 1]!, paint);
        }
      }

      final picture = recorder.endRecording();
      final img = await picture.toImage(size.width.toInt(), size.height.toInt());
      final byteData = await img.toByteData(format: ui.ImageByteFormat.png);

      if (byteData == null) return null;

      final bytes = byteData.buffer.asUint8List();
      final base64 = Uri.dataFromBytes(bytes, mimeType: 'image/png').toString();

      return base64;
    } catch (e) {
      debugPrint('Error generating signature: $e');
      return null;
    }
  }
}

class _SignaturePainter extends CustomPainter {
  final List<Offset?> points;

  _SignaturePainter({required this.points});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = Colors.black
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2.0;

    for (int i = 0; i < points.length - 1; i++) {
      if (points[i] != null && points[i + 1] != null) {
        canvas.drawLine(points[i]!, points[i + 1]!, paint);
      }
    }
  }

  @override
  bool shouldRepaint(_SignaturePainter oldDelegate) => true;
}

// 현장 사진 섹션 (설치 협력사 COMPLETED 상태)
class _CompanyPhotoSection extends StatefulWidget {
  final Map<String, dynamic> dispatch;
  final VoidCallback onRefresh;
  const _CompanyPhotoSection({required this.dispatch, required this.onRefresh});

  @override
  State<_CompanyPhotoSection> createState() => _CompanyPhotoSectionState();
}

class _CompanyPhotoSectionState extends State<_CompanyPhotoSection> {
  bool _uploading = false;
  static const _baseUrl = 'https://duckfac.store';

  List<String> get _photos {
    final match = widget.dispatch['match'];
    if (match == null) return [];
    final photos = match['workPhotos'];
    if (photos == null) return [];
    return List<String>.from(photos);
  }

  int get _dispatchId => widget.dispatch['id'];

  Future<void> _pickAndUpload(ImageSource source) async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(source: source, imageQuality: 80, maxWidth: 1200);
    if (picked == null) return;

    setState(() => _uploading = true);
    try {
      final provider = context.read<DispatchProvider>();
      final success = await provider.uploadWorkPhoto(_dispatchId, picked.path);
      if (mounted) {
        if (success) {
          widget.onRefresh();
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(provider.error ?? '업로드 실패')),
          );
        }
      }
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _deletePhoto(String url) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('사진 삭제'),
        content: const Text('이 사진을 삭제하시겠습니까?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('취소')),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('삭제', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    final provider = context.read<DispatchProvider>();
    final success = await provider.deleteWorkPhoto(_dispatchId, url);
    if (mounted && success) widget.onRefresh();
  }

  @override
  Widget build(BuildContext context) {
    final photos = _photos;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.grey.shade50,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.grey.shade300),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.camera_alt, size: 18),
              const SizedBox(width: 6),
              const Text('현장 사진', style: TextStyle(fontWeight: FontWeight.bold)),
              const Spacer(),
              Text('${photos.length}/5', style: TextStyle(color: Colors.grey.shade600, fontSize: 12)),
            ],
          ),
          const SizedBox(height: 8),
          if (photos.isNotEmpty)
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: photos.map((url) => ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: SizedBox(
                  width: 80, height: 80,
                  child: Stack(
                    children: [
                      Image.network(
                        '$_baseUrl$url',
                        width: 80, height: 80, fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => Container(
                          width: 80, height: 80, color: Colors.grey.shade300,
                          child: const Icon(Icons.broken_image),
                        ),
                      ),
                      Positioned(
                        top: 2, right: 2,
                        child: GestureDetector(
                          onTap: () => _deletePhoto(url),
                          child: Container(
                            padding: const EdgeInsets.all(2),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.5),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.close, size: 14, color: Colors.white),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              )).toList(),
            ),
          if (photos.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Text('사진을 등록해주세요', style: TextStyle(color: Colors.grey.shade500, fontSize: 13)),
            ),
          const SizedBox(height: 8),
          if (photos.length < 5)
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _uploading ? null : () => _pickAndUpload(ImageSource.camera),
                    icon: const Icon(Icons.camera_alt, size: 18),
                    label: const Text('촬영'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _uploading ? null : () => _pickAndUpload(ImageSource.gallery),
                    icon: const Icon(Icons.photo_library, size: 18),
                    label: const Text('앨범'),
                  ),
                ),
              ],
            ),
          if (_uploading)
            const Padding(
              padding: EdgeInsets.only(top: 8),
              child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
            ),
        ],
      ),
    );
  }
}
