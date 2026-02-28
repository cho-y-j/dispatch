import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:image_picker/image_picker.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';

class MyDocumentsScreen extends StatefulWidget {
  const MyDocumentsScreen({super.key});

  @override
  State<MyDocumentsScreen> createState() => _MyDocumentsScreenState();
}

class _MyDocumentsScreenState extends State<MyDocumentsScreen> {
  final ApiService _api = ApiService();
  bool _loading = true;
  Map<String, dynamic> _verifications = {};
  List<dynamic> _equipmentVerifications = [];
  List<dynamic> _equipments = [];
  List<dynamic> _history = [];

  // SKY 기사 서류
  static const _skyDriverDocs = [
    {'type': 'LICENSE', 'label': '운전면허', 'icon': Icons.drive_eta},
    {'type': 'BUSINESS', 'label': '사업자등록증', 'icon': Icons.business},
    {'type': 'CARGO', 'label': '화물운송자격', 'icon': Icons.local_shipping},
    {'type': 'KOSHA', 'label': 'KOSHA 이수증', 'icon': Icons.health_and_safety},
    {'type': 'HEALTH_CHECK', 'label': '건강검진', 'icon': Icons.medical_services},
  ];

  // RENTAL 기사 서류
  static const _rentalDriverDocs = [
    {'type': 'BUSINESS', 'label': '사업자등록증', 'icon': Icons.business},
  ];

  // SKY 장비 서류
  static const _skyEquipmentDocs = [
    {'type': 'EQUIPMENT_REGISTRATION', 'label': '자동차등록증', 'icon': Icons.directions_car},
    {'type': 'EQUIPMENT_INSURANCE', 'label': '보험증서', 'icon': Icons.security},
    {'type': 'EQUIPMENT_NDT', 'label': '비파괴검사', 'icon': Icons.science},
    {'type': 'EQUIPMENT_SAFETY', 'label': '안전점검', 'icon': Icons.verified_user},
  ];

  // RENTAL 장비 서류
  static const _rentalEquipmentDocs = [
    {'type': 'EQUIPMENT_INSURANCE', 'label': '보험증서', 'icon': Icons.security},
  ];

  static const _typeLabels = {
    'AERIAL_PLATFORM': '고소작업대',
    'HIGH_LIFT_TRUCK': '고소작업차',
    'SCISSOR_LIFT': '시저리프트',
    'BOOM_LIFT': '붐리프트',
    'LADDER_TRUCK': '사다리차',
    'CRANE': '크레인',
    'FORKLIFT': '지게차',
    'OTHER': '기타',
  };

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  bool get _isRental {
    final user = context.read<AuthProvider>().user;
    return user?.accountType == 'RENTAL';
  }

  bool get _isMaster {
    final user = context.read<AuthProvider>().user;
    return user?.orgRole == 'MASTER';
  }

  List<Map<String, dynamic>> get _driverDocs => _isRental ? _rentalDriverDocs : _skyDriverDocs;
  List<Map<String, dynamic>> get _equipmentDocs => _isRental ? _rentalEquipmentDocs : _skyEquipmentDocs;

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        _api.getMyVerificationSummary(),
        _api.getMyVerificationHistory(),
        _isMaster ? _api.getGroupEquipments() : _api.getMyEquipments(),
      ]);

      final summaryRes = results[0];
      final historyRes = results[1];
      final eqRes = results[2];

      if (mounted) {
        setState(() {
          if (summaryRes.data?['success'] == true && summaryRes.data?['data'] != null) {
            _verifications = Map<String, dynamic>.from(summaryRes.data!['data']['verifications'] ?? {});
            _equipmentVerifications = List<dynamic>.from(summaryRes.data!['data']['equipmentVerifications'] ?? []);
          }
          if (historyRes.data?['success'] == true && historyRes.data?['data'] != null) {
            _history = List<dynamic>.from(historyRes.data!['data']);
          }
          if (eqRes.data?['success'] == true && eqRes.data?['data'] != null) {
            final data = eqRes.data!['data'];
            _equipments = List<dynamic>.from(data is List ? data : []);
          }
        });
      }
    } catch (e) {
      debugPrint('Failed to load documents: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Map<String, dynamic>? _getEquipmentDocStatus(int equipmentId, String docType) {
    for (final eqGroup in _equipmentVerifications) {
      if (eqGroup['equipmentId'] == equipmentId) {
        final verifications = eqGroup['verifications'] as Map<String, dynamic>?;
        return verifications?[docType] as Map<String, dynamic>?;
      }
    }
    return null;
  }

  String _resolveFileUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http')) return url;
    final baseUrl = ApiService.baseUrl.replaceAll('/api', '');
    return '$baseUrl$url';
  }

  Color _getResultColor(String? result, {bool hasFile = false}) {
    switch (result) {
      case 'VALID':
        return Colors.green;
      case 'INVALID':
        return Colors.red;
      case 'PENDING':
      case 'UNKNOWN':
        return Colors.blue;
      default:
        return hasFile ? Colors.blue : Colors.orange;
    }
  }

  String _getResultText(String? result, {bool hasFile = false}) {
    switch (result) {
      case 'VALID':
        return '유효';
      case 'INVALID':
        return '무효';
      case 'UNKNOWN':
        return '확인 중';
      case 'PENDING':
        return '검토 대기';
      default:
        return hasFile ? '제출 완료' : '미제출';
    }
  }

  IconData _getResultIcon(String? result) {
    switch (result) {
      case 'VALID':
        return Icons.check_circle;
      case 'INVALID':
        return Icons.cancel;
      case 'UNKNOWN':
      case 'PENDING':
        return Icons.hourglass_empty;
      default:
        return Icons.radio_button_unchecked;
    }
  }

  // 요약 카운트 계산
  Map<String, int> _getSummaryCounts() {
    int valid = 0, pending = 0, notSubmitted = 0;

    for (final doc in _driverDocs) {
      final v = _verifications[doc['type']] as Map<String, dynamic>?;
      final result = v?['result'] as String?;
      if (result == 'VALID') {
        valid++;
      } else if (result == 'PENDING' || result == 'UNKNOWN') {
        pending++;
      } else {
        notSubmitted++;
      }
    }

    for (final eq in _equipments) {
      final eqId = eq['id'] as int?;
      if (eqId == null) continue;
      for (final doc in _equipmentDocs) {
        final v = _getEquipmentDocStatus(eqId, doc['type'] as String);
        final result = v?['result'] as String?;
        if (result == 'VALID') {
          valid++;
        } else if (result == 'PENDING' || result == 'UNKNOWN') {
          pending++;
        } else {
          notSubmitted++;
        }
      }
    }

    return {'valid': valid, 'pending': pending, 'notSubmitted': notSubmitted};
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
              constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.6),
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
                    errorBuilder: (_, __, ___) => const SizedBox(
                      height: 200,
                      child: Center(child: Icon(Icons.broken_image, size: 48, color: Colors.grey)),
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

  Future<void> _uploadEquipmentDoc(int equipmentId, String docType) async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(source: ImageSource.gallery, imageQuality: 85, maxWidth: 1600);
    if (picked == null || !mounted) return;

    try {
      final response = await _api.uploadEquipmentDocument(equipmentId, docType, picked.path);
      if (mounted && response.data?['success'] == true) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('서류가 업로드되었습니다')),
        );
        _loadData();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('업로드에 실패했습니다'), backgroundColor: Colors.red),
        );
      }
    }
  }

  Widget _buildDocCard(Map<String, dynamic> doc, Map<String, dynamic>? verification, {int? equipmentId}) {
    final type = doc['type'] as String;
    final label = doc['label'] as String;
    final icon = doc['icon'] as IconData;
    final result = verification?['result'] as String?;
    final message = verification?['message'] as String?;
    final fileUrl = verification?['documentFileUrl'] as String?;
    final resolvedUrl = _resolveFileUrl(fileUrl);
    final hasFile = fileUrl != null && fileUrl.isNotEmpty;

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: _getResultColor(result, hasFile: hasFile).withValues(alpha: 0.3)),
      ),
      child: InkWell(
        onTap: resolvedUrl.isNotEmpty ? () => _showImagePreview(resolvedUrl, label) : null,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Icon(icon, size: 32, color: Theme.of(context).primaryColor),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(label, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        Icon(_getResultIcon(result), size: 16, color: _getResultColor(result, hasFile: hasFile)),
                        const SizedBox(width: 4),
                        Flexible(
                          child: Text(
                            _getResultText(result, hasFile: hasFile),
                            style: TextStyle(
                              color: _getResultColor(result, hasFile: hasFile),
                              fontSize: 13,
                              fontWeight: FontWeight.w500,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                    if (message != null && message.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(message, style: const TextStyle(fontSize: 12, color: Colors.grey), maxLines: 1, overflow: TextOverflow.ellipsis),
                    ],
                  ],
                ),
              ),
              if (equipmentId != null)
                IconButton(
                  icon: const Icon(Icons.upload_file, color: Colors.blue, size: 20),
                  tooltip: '업로드',
                  onPressed: () => _uploadEquipmentDoc(equipmentId, type),
                )
              else if (resolvedUrl.isNotEmpty)
                const Icon(Icons.visibility, color: Colors.blue, size: 20)
              else
                const Icon(Icons.upload_file, color: Colors.grey, size: 20),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('내 서류')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _loadData,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  // 요약 카드
                  _buildSummaryCard(),
                  const SizedBox(height: 16),

                  // 기사 서류
                  const Text('장비 공급사 서류', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  ..._driverDocs.map((doc) {
                    final verification = _verifications[doc['type']] as Map<String, dynamic>?;
                    return _buildDocCard(doc, verification);
                  }),

                  const SizedBox(height: 20),

                  // 장비별 서류
                  if (_equipments.isNotEmpty)
                    ..._equipments.map((eq) {
                      final eqId = eq['id'] as int;
                      final vehicleNumber = eq['vehicleNumber'] as String? ?? '장비';
                      final eqType = eq['type'] as String? ?? '';
                      final typeLabel = _typeLabels[eqType] ?? eqType;
                      final tonnage = eq['tonnage'];
                      final maxHeight = eq['maxHeight'];

                      String subtitle = typeLabel;
                      if (tonnage != null) subtitle += ' ${tonnage}톤';
                      if (maxHeight != null) subtitle += ' ${maxHeight}m';

                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              const Icon(Icons.local_shipping, size: 18, color: Colors.green),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(
                                  '$vehicleNumber ($subtitle)',
                                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          ..._equipmentDocs.map((doc) {
                            final verification = _getEquipmentDocStatus(eqId, doc['type'] as String);
                            return _buildDocCard(doc, verification, equipmentId: eqId);
                          }),
                          const SizedBox(height: 16),
                        ],
                      );
                    })
                  else ...[
                    Row(
                      children: [
                        const Icon(Icons.local_shipping, size: 18, color: Colors.green),
                        const SizedBox(width: 6),
                        const Text('장비 서류', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Center(
                          child: Column(
                            children: [
                              Icon(Icons.local_shipping, size: 32, color: Colors.grey.shade300),
                              const SizedBox(height: 8),
                              const Text('등록된 장비가 없습니다.', style: TextStyle(color: Colors.grey)),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],

                  const SizedBox(height: 24),

                  // 검증 이력
                  if (_history.isNotEmpty) ...[
                    const Text('검증 이력', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 8),
                    ..._history.map((item) {
                      final vType = item['verificationType'] as String? ?? '';
                      final result = item['result'] as String?;
                      final message = item['message'] as String? ?? '';
                      final createdAt = item['createdAt'] as String? ?? '';
                      final fileUrl = item['documentFileUrl'] as String?;
                      final resolvedUrl = _resolveFileUrl(fileUrl);

                      // 모든 doc types에서 라벨 찾기
                      String typeLabel = vType;
                      for (final d in [..._skyDriverDocs, ..._skyEquipmentDocs]) {
                        if (d['type'] == vType) {
                          typeLabel = d['label'] as String;
                          break;
                        }
                      }

                      return Card(
                        margin: const EdgeInsets.only(bottom: 6),
                        child: ListTile(
                          dense: true,
                          leading: Icon(_getResultIcon(result), color: _getResultColor(result)),
                          title: Text(typeLabel, style: const TextStyle(fontWeight: FontWeight.w500)),
                          subtitle: Text(
                            '${_getResultText(result)} - $message\n${createdAt.length >= 16 ? createdAt.substring(0, 16).replaceAll('T', ' ') : createdAt}',
                            style: const TextStyle(fontSize: 12),
                          ),
                          isThreeLine: true,
                          trailing: resolvedUrl.isNotEmpty
                              ? IconButton(
                                  icon: const Icon(Icons.visibility, color: Colors.blue, size: 20),
                                  onPressed: () => _showImagePreview(resolvedUrl, typeLabel),
                                )
                              : null,
                        ),
                      );
                    }),
                  ],
                ],
              ),
            ),
    );
  }

  Widget _buildSummaryCard() {
    final counts = _getSummaryCounts();
    return Card(
      color: Colors.blue.shade50,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceAround,
          children: [
            _summaryItem('유효', counts['valid'] ?? 0, Colors.green),
            _summaryItem('대기', counts['pending'] ?? 0, Colors.orange),
            _summaryItem('미제출', counts['notSubmitted'] ?? 0, Colors.grey),
          ],
        ),
      ),
    );
  }

  Widget _summaryItem(String label, int count, Color color) {
    return Column(
      children: [
        Text('$count', style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: color)),
        const SizedBox(height: 4),
        Text(label, style: TextStyle(fontSize: 12, color: color)),
      ],
    );
  }
}
