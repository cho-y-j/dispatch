import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../../models/work_report.dart';
import '../../services/api_service.dart';
import '../../providers/dispatch_provider.dart';

class CompanyWorkReportsScreen extends StatefulWidget {
  const CompanyWorkReportsScreen({super.key});

  @override
  State<CompanyWorkReportsScreen> createState() => _CompanyWorkReportsScreenState();
}

class _CompanyWorkReportsScreenState extends State<CompanyWorkReportsScreen> {
  final ApiService _apiService = ApiService();
  List<WorkReport> _reports = [];
  bool _isLoading = true;
  String _filter = 'ALL'; // ALL, CONFIRMED, PENDING
  String _searchQuery = '';
  String _sortBy = 'DATE_DESC'; // DATE_DESC, DATE_ASC

  @override
  void initState() {
    super.initState();
    _loadReports();
  }

  Future<void> _loadReports() async {
    setState(() => _isLoading = true);
    try {
      final response = await _apiService.getCompanyWorkReports();
      if (response.data['success']) {
        final List<dynamic> data = response.data['data'] ?? [];
        setState(() {
          _reports = data.map((json) => WorkReport.fromJson(json)).toList();
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('작업 확인서 로딩 실패: $e')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  List<WorkReport> get _filteredReports {
    var filtered = _reports.toList();

    // 상태 필터
    switch (_filter) {
      case 'CONFIRMED':
        filtered = filtered.where((r) => r.isConfirmedByCompany).toList();
        break;
      case 'PENDING':
        filtered = filtered.where((r) => !r.isConfirmedByCompany).toList();
        break;
    }

    // 검색 필터
    if (_searchQuery.isNotEmpty) {
      final q = _searchQuery.toLowerCase();
      filtered = filtered.where((r) {
        final addr = r.siteAddress.toLowerCase();
        final driver = r.driverName.toLowerCase();
        final eq = (r.equipmentTypeName ?? '').toLowerCase();
        return addr.contains(q) || driver.contains(q) || eq.contains(q);
      }).toList();
    }

    // 정렬
    filtered.sort((a, b) {
      final dateA = a.workDate ?? DateTime(2000);
      final dateB = b.workDate ?? DateTime(2000);
      return _sortBy == 'DATE_ASC' ? dateA.compareTo(dateB) : dateB.compareTo(dateA);
    });

    return filtered;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Column(
        children: [
          // 검색
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: TextField(
              onChanged: (v) => setState(() => _searchQuery = v),
              decoration: InputDecoration(
                hintText: '주소, 기사명 검색',
                prefixIcon: const Icon(Icons.search, size: 20),
                isDense: true,
                contentPadding: const EdgeInsets.symmetric(vertical: 10),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
              ),
            ),
          ),
          // Filter chips + sort
          Container(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: Row(
              children: [
                _buildFilterChip('전체', 'ALL'),
                const SizedBox(width: 8),
                _buildFilterChip('확인완료', 'CONFIRMED'),
                const SizedBox(width: 8),
                _buildFilterChip('대기중', 'PENDING'),
                const Spacer(),
                IconButton(
                  icon: Icon(
                    _sortBy == 'DATE_DESC' ? Icons.arrow_downward : Icons.arrow_upward,
                    size: 20,
                  ),
                  tooltip: _sortBy == 'DATE_DESC' ? '최신순' : '오래된순',
                  onPressed: () {
                    setState(() {
                      _sortBy = _sortBy == 'DATE_DESC' ? 'DATE_ASC' : 'DATE_DESC';
                    });
                  },
                ),
              ],
            ),
          ),
          // Stats
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                Text(
                  '총 ${_filteredReports.length}건',
                  style: const TextStyle(fontWeight: FontWeight.w500),
                ),
                const Spacer(),
                Text(
                  '확인: ${_reports.where((r) => r.isConfirmedByCompany).length}  ',
                  style: TextStyle(color: Colors.green[700], fontSize: 13),
                ),
                Text(
                  '대기: ${_reports.where((r) => !r.isConfirmedByCompany).length}',
                  style: TextStyle(color: Colors.orange[700], fontSize: 13),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          // List
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator())
                : _filteredReports.isEmpty
                    ? const Center(
                        child: Text(
                          '작업 확인서가 없습니다.',
                          style: TextStyle(color: Colors.grey),
                        ),
                      )
                    : RefreshIndicator(
                        onRefresh: _loadReports,
                        child: ListView.builder(
                          padding: const EdgeInsets.all(16),
                          itemCount: _filteredReports.length,
                          itemBuilder: (context, index) {
                            return _WorkReportCard(
                              report: _filteredReports[index],
                              onTap: () => _showReportDetail(_filteredReports[index]),
                              onSign: () => _showSignDialog(_filteredReports[index]),
                            );
                          },
                        ),
                      ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilterChip(String label, String value) {
    final isSelected = _filter == value;
    return FilterChip(
      label: Text(label),
      selected: isSelected,
      onSelected: (_) => setState(() => _filter = value),
      selectedColor: Colors.orange[100],
      checkmarkColor: Colors.orange[700],
    );
  }

  void _showReportDetail(WorkReport report) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => _WorkReportDetailSheet(report: report),
    );
  }

  Future<void> _showSignDialog(WorkReport report) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (context) => _CompanySignDialog(
        report: report,
        apiService: _apiService,
      ),
    );

    if (result == true) {
      _loadReports();
    }
  }
}

class _WorkReportCard extends StatelessWidget {
  final WorkReport report;
  final VoidCallback onTap;
  final VoidCallback onSign;

  const _WorkReportCard({
    required this.report,
    required this.onTap,
    required this.onSign,
  });

  @override
  Widget build(BuildContext context) {
    final dateFormat = DateFormat('yyyy-MM-dd');
    final currencyFormat = NumberFormat('#,###');

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Header
              Row(
                children: [
                  Text(
                    dateFormat.format(report.workDate),
                    style: const TextStyle(
                      fontWeight: FontWeight.bold,
                      fontSize: 16,
                    ),
                  ),
                  const Spacer(),
                  _buildConfirmBadge(),
                ],
              ),
              const SizedBox(height: 8),
              // Address
              Row(
                children: [
                  const Icon(Icons.location_on, size: 16, color: Colors.grey),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(
                      report.siteAddress,
                      style: const TextStyle(color: Colors.grey),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              // Equipment & Driver
              Row(
                children: [
                  if (report.equipmentTypeName != null) ...[
                    const Icon(Icons.construction, size: 16, color: Colors.grey),
                    const SizedBox(width: 4),
                    Text(
                      report.equipmentTypeName!,
                      style: const TextStyle(color: Colors.grey, fontSize: 13),
                    ),
                    const SizedBox(width: 16),
                  ],
                  const Icon(Icons.person, size: 16, color: Colors.grey),
                  const SizedBox(width: 4),
                  Text(
                    report.driverName,
                    style: const TextStyle(color: Colors.grey, fontSize: 13),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              // Price & Signatures
              Row(
                children: [
                  Text(
                    '${currencyFormat.format(report.displayPrice)}원',
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      color: Colors.blue[700],
                    ),
                  ),
                  const Spacer(),
                  _buildSignatureStatus('장비 공급사', report.isSignedByDriver),
                  const SizedBox(width: 4),
                  _buildSignatureStatus('현장', report.isSignedByClient),
                ],
              ),
              // Sign button (설치 협력사 확인 안 됐으면 서명 버튼 표시)
              if (!report.isConfirmedByCompany) ...[
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    onPressed: onSign,
                    icon: const Icon(Icons.check_circle_outline),
                    label: const Text('확인/서명'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.orange[600],
                      foregroundColor: Colors.white,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildConfirmBadge() {
    if (report.isConfirmedByCompany) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: Colors.green[100],
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.check_circle, size: 14, color: Colors.green[700]),
            const SizedBox(width: 4),
            Text(
              '확인완료',
              style: TextStyle(fontSize: 12, color: Colors.green[700]),
            ),
          ],
        ),
      );
    } else {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: Colors.orange[100],
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.hourglass_empty, size: 14, color: Colors.orange[700]),
            const SizedBox(width: 4),
            Text(
              '확인대기',
              style: TextStyle(fontSize: 12, color: Colors.orange[700]),
            ),
          ],
        ),
      );
    }
  }

  Widget _buildSignatureStatus(String label, bool signed) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: signed ? Colors.green[50] : Colors.grey[100],
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        '$label ${signed ? "완료" : "-"}',
        style: TextStyle(
          fontSize: 11,
          color: signed ? Colors.green[700] : Colors.grey,
        ),
      ),
    );
  }
}

class _WorkReportDetailSheet extends StatelessWidget {
  final WorkReport report;

  const _WorkReportDetailSheet({required this.report});

  Future<void> _openPdf(BuildContext context) async {
    if (report.workReportUrl == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('PDF 파일이 아직 생성되지 않았습니다')),
      );
      return;
    }

    final baseUrl = ApiService.baseUrl.replaceAll('/api', '');
    final pdfUrl = report.workReportUrl!.startsWith('http')
        ? report.workReportUrl!
        : '$baseUrl${report.workReportUrl}';

    final uri = Uri.parse(pdfUrl);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } else {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('PDF를 열 수 없습니다')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final dateFormat = DateFormat('yyyy-MM-dd');
    final dateTimeFormat = DateFormat('yyyy-MM-dd HH:mm');
    final currencyFormat = NumberFormat('#,###');

    return DraggableScrollableSheet(
      initialChildSize: 0.9,
      minChildSize: 0.5,
      maxChildSize: 0.95,
      builder: (context, scrollController) => Container(
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        child: Column(
          children: [
            // Handle
            Container(
              margin: const EdgeInsets.symmetric(vertical: 12),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: Colors.grey[300],
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            // Header
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Row(
                children: [
                  const Text(
                    '작업 확인서 상세',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
                  ),
                  const Spacer(),
                  if (report.workReportUrl != null)
                    TextButton.icon(
                      onPressed: () => _openPdf(context),
                      icon: const Icon(Icons.picture_as_pdf, color: Colors.red),
                      label: const Text('PDF 보기'),
                    ),
                  IconButton(
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
            const Divider(),
            // Content
            Expanded(
              child: ListView(
                controller: scrollController,
                padding: const EdgeInsets.all(20),
                children: [
                  // 배차 정보
                  _buildSection('배차 정보', [
                    _buildInfoRow('배차 번호', '#${report.dispatchId}'),
                    _buildInfoRow('작업일', dateFormat.format(report.workDate)),
                    if (report.workTime != null)
                      _buildInfoRow('작업 시간', report.workTime!),
                    if (report.equipmentTypeName != null)
                      _buildInfoRow('장비 종류', report.equipmentTypeName!),
                    _buildInfoRow('현장 주소', report.siteAddress),
                    if (report.siteDetail != null)
                      _buildInfoRow('상세 주소', report.siteDetail!),
                    if (report.workDescription != null)
                      _buildInfoRow('작업 내용', report.workDescription!),
                  ]),
                  const SizedBox(height: 20),
                  // 장비 공급사 정보
                  _buildSection('장비 공급사 정보', [
                    _buildInfoRow('이름', report.driverName),
                    _buildInfoRow('연락처', report.driverPhone),
                  ]),
                  const SizedBox(height: 20),
                  // 금액 정보
                  _buildSection('금액 정보', [
                    if (report.originalPrice != null)
                      _buildInfoRow('기본 금액', '${currencyFormat.format(report.originalPrice)}원'),
                    _buildInfoRow(
                      '최종 금액',
                      '${currencyFormat.format(report.displayPrice)}원',
                      highlight: true,
                    ),
                  ]),
                  const SizedBox(height: 20),
                  // 작업 시간 기록
                  _buildSection('작업 시간 기록', [
                    if (report.matchedAt != null)
                      _buildInfoRow('배차 수락', dateTimeFormat.format(report.matchedAt!)),
                    if (report.departedAt != null)
                      _buildInfoRow('현장 출발', dateTimeFormat.format(report.departedAt!)),
                    if (report.arrivedAt != null)
                      _buildInfoRow('현장 도착', dateTimeFormat.format(report.arrivedAt!)),
                    if (report.workStartedAt != null)
                      _buildInfoRow('작업 시작', dateTimeFormat.format(report.workStartedAt!)),
                    if (report.completedAt != null)
                      _buildInfoRow('작업 완료', dateTimeFormat.format(report.completedAt!)),
                  ]),
                  const SizedBox(height: 20),
                  // 서명 현황
                  _buildSection('서명 현황', [
                    _buildSignatureRow(
                      '장비 공급사 서명',
                      report.driverSignature,
                      report.driverSignedAt,
                      report.driverName,
                    ),
                    _buildSignatureRow(
                      '현장 담당자 서명',
                      report.clientSignature,
                      report.clientSignedAt,
                      report.clientName,
                    ),
                    _buildSignatureRow(
                      '설치 협력사 확인',
                      report.companySignature,
                      report.companySignedAt,
                      report.companySignedBy,
                      confirmed: report.companyConfirmed,
                    ),
                  ]),
                  if (report.workNotes != null) ...[
                    const SizedBox(height: 20),
                    _buildSection('작업 메모', [
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: Colors.yellow[50],
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(report.workNotes!),
                      ),
                    ]),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSection(String title, List<Widget> children) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.bold,
            color: Colors.black87,
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.grey[50],
            borderRadius: BorderRadius.circular(12),
          ),
          child: Column(children: children),
        ),
      ],
    );
  }

  Widget _buildInfoRow(String label, String value, {bool highlight = false}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 100,
            child: Text(
              label,
              style: TextStyle(color: Colors.grey[600], fontSize: 14),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: TextStyle(
                fontWeight: highlight ? FontWeight.bold : FontWeight.w500,
                color: highlight ? Colors.blue[700] : Colors.black87,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSignatureRow(
    String label,
    String? signature,
    DateTime? signedAt,
    String? signerName, {
    bool? confirmed,
  }) {
    final dateTimeFormat = DateFormat('yyyy-MM-dd HH:mm');
    final hasSignature = signature != null || confirmed == true;

    return Container(
      margin: const EdgeInsets.symmetric(vertical: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: hasSignature ? Colors.green[50] : Colors.grey[100],
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: hasSignature ? Colors.green[200]! : Colors.grey[300]!,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                hasSignature ? Icons.check_circle : Icons.radio_button_unchecked,
                size: 18,
                color: hasSignature ? Colors.green[700] : Colors.grey,
              ),
              const SizedBox(width: 8),
              Text(
                label,
                style: TextStyle(
                  fontWeight: FontWeight.w500,
                  color: hasSignature ? Colors.green[700] : Colors.grey,
                ),
              ),
            ],
          ),
          if (hasSignature) ...[
            const SizedBox(height: 8),
            if (signature != null && signature.startsWith('data:image'))
              Container(
                height: 60,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Center(
                  child: Image.memory(
                    Uri.parse(signature).data!.contentAsBytes(),
                    height: 50,
                  ),
                ),
              ),
            if (signerName != null)
              Text(
                '서명자: $signerName',
                style: TextStyle(fontSize: 13, color: Colors.grey[600]),
              ),
            if (signedAt != null)
              Text(
                '일시: ${dateTimeFormat.format(signedAt)}',
                style: TextStyle(fontSize: 13, color: Colors.grey[600]),
              ),
          ],
        ],
      ),
    );
  }
}

class _CompanySignDialog extends StatefulWidget {
  final WorkReport report;
  final ApiService apiService;

  const _CompanySignDialog({
    required this.report,
    required this.apiService,
  });

  @override
  State<_CompanySignDialog> createState() => _CompanySignDialogState();
}

class _CompanySignDialogState extends State<_CompanySignDialog> {
  late final TextEditingController _nameController;
  late final TextEditingController _priceController;
  late final TextEditingController _notesController;
  final GlobalKey _signatureKey = GlobalKey();
  TimeOfDay? _workStartTime;
  TimeOfDay? _workEndTime;
  List<Offset?> _points = [];
  List<String> _photos = [];
  bool _isLoading = false;
  bool _photoUploading = false;
  bool get _hasSignature => _points.isNotEmpty && _points.any((p) => p != null);
  static const _baseUrl = 'https://duckfac.store';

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
    _nameController = TextEditingController(text: widget.report.staffName);
    final price = widget.report.finalPrice ?? widget.report.originalPrice;
    _priceController = TextEditingController(
      text: price != null ? price.toStringAsFixed(0) : '',
    );
    _notesController = TextEditingController(text: widget.report.workNotes ?? '');
    // 사진 목록 초기화
    _photos = _parsePhotos(widget.report.workPhotos);
    if (widget.report.workStartedAt != null) {
      _workStartTime = TimeOfDay(
        hour: widget.report.workStartedAt!.hour,
        minute: widget.report.workStartedAt!.minute,
      );
    }
    if (widget.report.completedAt != null) {
      _workEndTime = TimeOfDay(
        hour: widget.report.completedAt!.hour,
        minute: widget.report.completedAt!.minute,
      );
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _priceController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  List<String> _parsePhotos(String? json) {
    if (json == null || json.isEmpty) return [];
    try {
      final trimmed = json.trim();
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        final inner = trimmed.substring(1, trimmed.length - 1).trim();
        if (inner.isEmpty) return [];
        return inner.split(',').map((s) => s.trim().replaceAll('"', '')).where((s) => s.isNotEmpty).toList();
      }
    } catch (_) {}
    return [];
  }

  Future<void> _pickAndUpload(ImageSource source) async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(source: source, imageQuality: 80, maxWidth: 1200);
    if (picked == null) return;

    setState(() => _photoUploading = true);
    try {
      final provider = context.read<DispatchProvider>();
      final success = await provider.uploadWorkPhoto(widget.report.dispatchId, picked.path);
      if (mounted && success) {
        final updated = provider.currentDispatch;
        if (updated != null) {
          setState(() {
            _photos = updated.match?.workPhotos ?? _photos;
          });
        }
      }
    } finally {
      if (mounted) setState(() => _photoUploading = false);
    }
  }

  Future<void> _deletePhoto(String url) async {
    final provider = context.read<DispatchProvider>();
    final success = await provider.deleteWorkPhoto(widget.report.dispatchId, url);
    if (mounted && success) {
      final updated = provider.currentDispatch;
      setState(() {
        _photos = updated?.match?.workPhotos ?? _photos;
        _photos.remove(url);
      });
    }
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
              // Summary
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
                      DateFormat('yyyy-MM-dd').format(widget.report.workDate),
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      widget.report.siteAddress,
                      style: TextStyle(fontSize: 13, color: Colors.grey[600]),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '장비 공급사: ${widget.report.driverName}',
                      style: TextStyle(fontSize: 13, color: Colors.grey[600]),
                    ),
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
              const SizedBox(height: 16),

              // 현장 사진
              const Text('현장 사진', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
              const SizedBox(height: 8),
              if (_photos.isNotEmpty)
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: _photos.map((url) => ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: SizedBox(
                      width: 70, height: 70,
                      child: Stack(
                        children: [
                          Image.network(
                            '$_baseUrl$url',
                            width: 70, height: 70, fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => Container(
                              width: 70, height: 70, color: Colors.grey.shade300,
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
              if (_photos.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Text('사진을 등록해주세요 (서명 전 필수)', style: TextStyle(color: Colors.red.shade400, fontSize: 12)),
                ),
              const SizedBox(height: 8),
              if (_photos.length < 5)
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: _photoUploading ? null : () => _pickAndUpload(ImageSource.camera),
                        icon: const Icon(Icons.camera_alt, size: 16),
                        label: const Text('촬영', style: TextStyle(fontSize: 12)),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: _photoUploading ? null : () => _pickAndUpload(ImageSource.gallery),
                        icon: const Icon(Icons.photo_library, size: 16),
                        label: const Text('앨범', style: TextStyle(fontSize: 12)),
                      ),
                    ),
                  ],
                ),
              if (_photoUploading)
                const Padding(
                  padding: EdgeInsets.only(top: 4),
                  child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                ),
              const SizedBox(height: 16),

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

              // Signature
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
                        key: _signatureKey,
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
        ElevatedButton(
          onPressed: (_isLoading || !_hasSignature || _photos.isEmpty) ? null : _submit,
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

  Future<void> _submit() async {
    final name = _nameController.text.trim();
    if (name.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('서명자 이름을 입력해주세요.')),
      );
      return;
    }

    if (!_hasSignature) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('서명을 해주세요.')),
      );
      return;
    }

    setState(() => _isLoading = true);

    try {
      final signatureData = await _getSignatureDataUrl();
      if (signatureData == null) {
        throw Exception('서명 이미지 생성 실패');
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
        widget.report.dispatchId,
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
      final size = const Size(300, 120);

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
