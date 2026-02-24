import 'package:flutter/material.dart';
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
  List<dynamic> _history = [];

  static const _docTypes = {
    'LICENSE': {'label': '운전면허', 'icon': Icons.drive_eta, 'category': '장비 공급사 서류'},
    'BUSINESS': {'label': '사업자등록', 'icon': Icons.business, 'category': '장비 공급사 서류'},
    'CARGO': {'label': '화물운송자격', 'icon': Icons.local_shipping, 'category': '장비 공급사 서류'},
    'KOSHA': {'label': 'KOSHA 이수증', 'icon': Icons.health_and_safety, 'category': '장비 공급사 서류'},
    'HEALTH_CHECK': {'label': '건강검진', 'icon': Icons.medical_services, 'category': '장비 공급사 서류'},
    'EQUIPMENT_REGISTRATION': {'label': '자동차 등록증', 'icon': Icons.directions_car, 'category': '장비 서류'},
    'EQUIPMENT_INSURANCE': {'label': '보험', 'icon': Icons.security, 'category': '장비 서류'},
    'EQUIPMENT_NDT': {'label': '비파괴 검사', 'icon': Icons.science, 'category': '장비 서류'},
    'EQUIPMENT_SAFETY': {'label': '안전점검', 'icon': Icons.verified_user, 'category': '장비 서류'},
  };

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final summaryRes = await _api.getMyVerificationSummary();
      final historyRes = await _api.getMyVerificationHistory();

      if (mounted) {
        setState(() {
          if (summaryRes.data?['success'] == true &&
              summaryRes.data?['data'] != null) {
            _verifications =
                Map<String, dynamic>.from(summaryRes.data!['data']['verifications'] ?? {});
          }
          if (historyRes.data?['success'] == true &&
              historyRes.data?['data'] != null) {
            _history = List<dynamic>.from(historyRes.data!['data']);
          }
        });
      }
    } catch (e) {
      debugPrint('Failed to load documents: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _resolveFileUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http')) return url;
    // baseUrl ends with /api, so strip /api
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
        return '확인 대기';
      case 'PENDING':
        return '제출 완료 (검토 중)';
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
    return Scaffold(
      appBar: AppBar(
        title: const Text('내 서류'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _loadData,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  // 검증 현황 요약
                  const Text(
                    '서류 검증 현황',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 12),
                  ..._docTypes.entries.map((entry) {
                    final type = entry.key;
                    final info = entry.value;
                    final verification = _verifications[type] as Map<String, dynamic>?;
                    final result = verification?['result'] as String?;
                    final message = verification?['message'] as String?;
                    final fileUrl = verification?['documentFileUrl'] as String?;
                    final verifiedAt = verification?['verifiedAt'] as String?;
                    final resolvedUrl = _resolveFileUrl(fileUrl);
                    final hasFile = fileUrl != null && fileUrl.isNotEmpty;

                    return Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                        side: BorderSide(
                          color: _getResultColor(result, hasFile: hasFile).withOpacity(0.3),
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
                                size: 32,
                                color: Theme.of(context).primaryColor,
                              ),
                              const SizedBox(width: 16),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      info['label'] as String,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w600,
                                        fontSize: 15,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Row(
                                      children: [
                                        Icon(
                                          _getResultIcon(result),
                                          size: 16,
                                          color: _getResultColor(result, hasFile: hasFile),
                                        ),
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
                                      Text(
                                        message,
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: Colors.grey,
                                        ),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ],
                                    if (verifiedAt != null) ...[
                                      const SizedBox(height: 2),
                                      Text(
                                        '검증일: ${verifiedAt.substring(0, 10)}',
                                        style: const TextStyle(
                                          fontSize: 11,
                                          color: Colors.grey,
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                              if (resolvedUrl.isNotEmpty) ...[
                                const Icon(
                                  Icons.visibility,
                                  color: Colors.blue,
                                  size: 20,
                                ),
                              ] else ...[
                                const Icon(
                                  Icons.upload_file,
                                  color: Colors.grey,
                                  size: 20,
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    );
                  }),

                  const SizedBox(height: 24),

                  // 검증 이력
                  if (_history.isNotEmpty) ...[
                    const Text(
                      '검증 이력',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 12),
                    ..._history.map((item) {
                      final vType = item['verificationType'] as String? ?? '';
                      final result = item['result'] as String?;
                      final message = item['message'] as String? ?? '';
                      final createdAt = item['createdAt'] as String? ?? '';
                      final fileUrl = item['documentFileUrl'] as String?;
                      final resolvedUrl = _resolveFileUrl(fileUrl);
                      final typeLabel = (_docTypes[vType]?['label'] as String?) ?? vType;

                      return Card(
                        margin: const EdgeInsets.only(bottom: 6),
                        child: ListTile(
                          dense: true,
                          leading: Icon(
                            _getResultIcon(result),
                            color: _getResultColor(result),
                          ),
                          title: Text(
                            typeLabel,
                            style: const TextStyle(fontWeight: FontWeight.w500),
                          ),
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
}
