import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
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

  Future<void> _showCompanySignDialog() async {
    final result = await showDialog<bool>(
      context: context,
      builder: (context) => _CompanyDispatchSignDialog(
        dispatchId: widget.dispatchId,
        dispatch: _dispatch!,
        apiService: _apiService,
      ),
    );

    if (result == true && mounted) {
      _loadDispatch();
    }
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
                    const Text(
                      '배정된 기사',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                      ),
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
                  ],
                ),
              ),
            ),
          ],

          const SizedBox(height: 24),

          // 액션 버튼 (OPEN, MATCHED 상태에서만 취소 가능. DEPARTED 이후 불가)
          if (status == 'OPEN' || status == 'MATCHED')
            ElevatedButton(
              onPressed: _cancelDispatch,
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.red,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
              ),
              child: const Text('배차 취소'),
            ),
          if (status == 'DEPARTED' || status == 'IN_PROGRESS')
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.orange.shade50,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.orange.shade200),
              ),
              child: Row(
                children: [
                  Icon(Icons.info_outline, color: Colors.orange.shade700, size: 20),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      '기사가 출발한 이후에는 취소할 수 없습니다',
                      style: TextStyle(color: Colors.orange.shade700, fontSize: 13),
                    ),
                  ),
                ],
              ),
            ),

          // 작업 완료 → 발주처 서명 버튼
          if (status == 'COMPLETED' && matchStatus == 'COMPLETED')
            ElevatedButton.icon(
              onPressed: () => _showCompanySignDialog(),
              icon: const Icon(Icons.draw),
              label: const Text('서명하기', style: TextStyle(fontSize: 16)),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.orange[600],
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
              ),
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
      case 'DEPARTED':
        color = Colors.deepOrange;
        icon = Icons.directions_car;
        text = '이동 중';
        description = '기사가 현장으로 이동 중입니다';
        break;
      case 'IN_PROGRESS':
        color = Colors.green;
        icon = Icons.construction;
        text = '진행 중';
        description = _getMatchStatusDescription(matchStatus);
        break;
      case 'COMPLETED':
        color = matchStatus == 'SIGNED' ? Colors.grey : Colors.orange;
        icon = matchStatus == 'SIGNED' ? Icons.check_circle : Icons.draw;
        text = matchStatus == 'SIGNED' ? '서명 완료' : '서명 대기';
        description = matchStatus == 'SIGNED'
            ? '서명이 완료되었습니다'
            : '작업이 완료되었습니다. 서명해주세요.';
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

class _CompanyDispatchSignDialog extends StatefulWidget {
  final int dispatchId;
  final Map<String, dynamic> dispatch;
  final ApiService apiService;

  const _CompanyDispatchSignDialog({
    required this.dispatchId,
    required this.dispatch,
    required this.apiService,
  });

  @override
  State<_CompanyDispatchSignDialog> createState() => _CompanyDispatchSignDialogState();
}

class _CompanyDispatchSignDialogState extends State<_CompanyDispatchSignDialog> {
  final TextEditingController _nameController = TextEditingController();
  List<Offset?> _points = [];
  bool _isLoading = false;

  @override
  void dispose() {
    _nameController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('발주처 확인/서명'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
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
                    '${widget.dispatch['workDate'] ?? '-'} ${widget.dispatch['workTime'] ?? ''}',
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    widget.dispatch['siteAddress'] ?? '-',
                    style: TextStyle(fontSize: 13, color: Colors.grey[600]),
                  ),
                  if (widget.dispatch['driverName'] != null) ...[
                    const SizedBox(height: 4),
                    Text(
                      '기사: ${widget.dispatch['driverName']}',
                      style: TextStyle(fontSize: 13, color: Colors.grey[600]),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _nameController,
              decoration: const InputDecoration(
                labelText: '확인자 이름 *',
                hintText: '이름을 입력하세요',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('서명 (선택)', style: TextStyle(fontWeight: FontWeight.w500)),
                TextButton(
                  onPressed: () => setState(() => _points = []),
                  child: const Text('지우기'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Container(
              height: 120,
              decoration: BoxDecoration(
                border: Border.all(color: Colors.grey[300]!),
                borderRadius: BorderRadius.circular(8),
              ),
              child: GestureDetector(
                onPanStart: (d) => setState(() => _points.add(d.localPosition)),
                onPanUpdate: (d) => setState(() => _points.add(d.localPosition)),
                onPanEnd: (_) => setState(() => _points.add(null)),
                child: CustomPaint(
                  size: const Size(double.infinity, 120),
                  painter: _DispatchSignPainter(points: _points),
                ),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              '서명은 선택사항입니다. 이름만 입력해도 확인 처리됩니다.',
              style: TextStyle(fontSize: 12, color: Colors.grey[600]),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _isLoading ? null : () => Navigator.pop(context, false),
          child: const Text('취소'),
        ),
        ElevatedButton(
          onPressed: _isLoading ? null : _submit,
          style: ElevatedButton.styleFrom(
            backgroundColor: Colors.orange[600],
            foregroundColor: Colors.white,
          ),
          child: _isLoading
              ? const SizedBox(
                  width: 20, height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2, valueColor: AlwaysStoppedAnimation<Color>(Colors.white)),
                )
              : const Text('확인 완료'),
        ),
      ],
    );
  }

  Future<void> _submit() async {
    final name = _nameController.text.trim();
    if (name.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('확인자 이름을 입력해주세요.')),
      );
      return;
    }

    setState(() => _isLoading = true);

    try {
      String? signatureData;
      if (_points.isNotEmpty && _points.any((p) => p != null)) {
        signatureData = await _getSignatureDataUrl();
      }

      await widget.apiService.signByCompany(
        widget.dispatchId,
        name,
        signature: signatureData,
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('발주처 확인이 완료되었습니다.')),
        );
        Navigator.pop(context, true);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('확인 처리 실패: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<String?> _getSignatureDataUrl() async {
    try {
      final recorder = ui.PictureRecorder();
      final canvas = Canvas(recorder);
      final size = const Size(300, 120);

      canvas.drawRect(
        Rect.fromLTWH(0, 0, size.width, size.height),
        Paint()..color = Colors.white,
      );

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
      return Uri.dataFromBytes(bytes, mimeType: 'image/png').toString();
    } catch (e) {
      debugPrint('Error generating signature: $e');
      return null;
    }
  }
}

class _DispatchSignPainter extends CustomPainter {
  final List<Offset?> points;
  _DispatchSignPainter({required this.points});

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
  bool shouldRepaint(_DispatchSignPainter oldDelegate) => true;
}
