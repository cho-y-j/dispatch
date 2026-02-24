import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:signature/signature.dart';
import 'package:intl/intl.dart';
import '../providers/dispatch_provider.dart';
import '../providers/auth_provider.dart';
import '../models/dispatch.dart';
import '../services/api_service.dart';

class WorkConfirmationScreen extends StatefulWidget {
  final Dispatch dispatch;

  const WorkConfirmationScreen({super.key, required this.dispatch});

  @override
  State<WorkConfirmationScreen> createState() => _WorkConfirmationScreenState();
}

class _WorkConfirmationScreenState extends State<WorkConfirmationScreen> {
  final _formKey = GlobalKey<FormState>();
  final _apiService = ApiService();

  // 기본 정보
  late TextEditingController _companyNameController;
  late TextEditingController _driverNameController;
  late TextEditingController _vehicleNumberController;
  late TextEditingController _workContentController;
  late TextEditingController _remarksController;

  // 작업 시간
  final _morningTimeController = TextEditingController();
  final _morningHoursController = TextEditingController();
  final _afternoonTimeController = TextEditingController();
  final _afternoonHoursController = TextEditingController();
  final _overtimeController = TextEditingController();
  final _overtimeHoursController = TextEditingController();
  final _nightTimeController = TextEditingController();
  final _nightHoursController = TextEditingController();

  // 현장확인자
  final _siteManagerNameController = TextEditingController();
  final SignatureController _signatureController = SignatureController(
    penStrokeWidth: 3,
    penColor: Colors.black,
  );

  bool _isLoading = false;
  bool _isSaving = false;
  int _currentStep = 0; // 0: 정보입력, 1: 서명

  @override
  void initState() {
    super.initState();
    _initControllers();
    _loadExistingData();
  }

  void _initControllers() {
    final auth = context.read<AuthProvider>();
    final dispatch = widget.dispatch;

    _companyNameController = TextEditingController(
      text: dispatch.companyName ?? '',
    );
    _driverNameController = TextEditingController(
      text: dispatch.match?.driverName ?? auth.user?.name ?? '',
    );
    _vehicleNumberController = TextEditingController(
      text: dispatch.match?.vehicleNumber ?? '',
    );
    _workContentController = TextEditingController(
      text: dispatch.workDescription ?? '',
    );
    _remarksController = TextEditingController();
  }

  Future<void> _loadExistingData() async {
    setState(() => _isLoading = true);
    try {
      final response = await _apiService.workConfirmationExists(widget.dispatch.id);
      if (response.data['exists'] == true) {
        final detailResponse = await _apiService.getWorkConfirmation(widget.dispatch.id);
        if (detailResponse.data['success'] == true) {
          final data = detailResponse.data['data'];
          setState(() {
            _companyNameController.text = data['companyName'] ?? '';
            _driverNameController.text = data['driverName'] ?? '';
            _vehicleNumberController.text = data['vehicleNumber'] ?? '';
            _workContentController.text = data['workContent'] ?? '';
            _remarksController.text = data['remarks'] ?? '';
            _morningTimeController.text = data['morningTime'] ?? '';
            _morningHoursController.text = data['morningHours']?.toString() ?? '';
            _afternoonTimeController.text = data['afternoonTime'] ?? '';
            _afternoonHoursController.text = data['afternoonHours']?.toString() ?? '';
            _overtimeController.text = data['overtime'] ?? '';
            _overtimeHoursController.text = data['overtimeHours']?.toString() ?? '';
            _nightTimeController.text = data['nightTime'] ?? '';
            _nightHoursController.text = data['nightHours']?.toString() ?? '';
            _siteManagerNameController.text = data['siteManagerName'] ?? '';
          });
        }
      }
    } catch (e) {
      // 기존 데이터 없음 - 무시
    }
    setState(() => _isLoading = false);
  }

  @override
  void dispose() {
    _companyNameController.dispose();
    _driverNameController.dispose();
    _vehicleNumberController.dispose();
    _workContentController.dispose();
    _remarksController.dispose();
    _morningTimeController.dispose();
    _morningHoursController.dispose();
    _afternoonTimeController.dispose();
    _afternoonHoursController.dispose();
    _overtimeController.dispose();
    _overtimeHoursController.dispose();
    _nightTimeController.dispose();
    _nightHoursController.dispose();
    _siteManagerNameController.dispose();
    _signatureController.dispose();
    super.dispose();
  }

  double _calculateTotalHours() {
    double total = 0;
    total += double.tryParse(_morningHoursController.text) ?? 0;
    total += double.tryParse(_afternoonHoursController.text) ?? 0;
    total += double.tryParse(_overtimeHoursController.text) ?? 0;
    total += double.tryParse(_nightHoursController.text) ?? 0;
    return total;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('작업 확인서'),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : Form(
              key: _formKey,
              child: Stepper(
                currentStep: _currentStep,
                onStepContinue: _onStepContinue,
                onStepCancel: _onStepCancel,
                controlsBuilder: (context, details) {
                  return Padding(
                    padding: const EdgeInsets.only(top: 16),
                    child: Row(
                      children: [
                        ElevatedButton(
                          onPressed: _isSaving ? null : details.onStepContinue,
                          child: _isSaving
                              ? const SizedBox(
                                  width: 20,
                                  height: 20,
                                  child: CircularProgressIndicator(strokeWidth: 2),
                                )
                              : Text(_currentStep == 1 ? '서명 완료' : '다음'),
                        ),
                        const SizedBox(width: 12),
                        if (_currentStep > 0)
                          TextButton(
                            onPressed: details.onStepCancel,
                            child: const Text('이전'),
                          ),
                      ],
                    ),
                  );
                },
                steps: [
                  Step(
                    title: const Text('작업 정보 입력'),
                    content: _buildInfoStep(),
                    isActive: _currentStep >= 0,
                    state: _currentStep > 0 ? StepState.complete : StepState.indexed,
                  ),
                  Step(
                    title: const Text('현장확인자 서명'),
                    content: _buildSignatureStep(),
                    isActive: _currentStep >= 1,
                    state: _currentStep > 1 ? StepState.complete : StepState.indexed,
                  ),
                ],
              ),
            ),
    );
  }

  Widget _buildInfoStep() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 기본 정보
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('기본 정보', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _companyNameController,
                  decoration: const InputDecoration(
                    labelText: '설치 협력사명 *',
                    border: OutlineInputBorder(),
                  ),
                  validator: (v) => v?.isEmpty == true ? '필수 입력' : null,
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _driverNameController,
                        decoration: const InputDecoration(
                          labelText: '장비 공급사명 *',
                          border: OutlineInputBorder(),
                        ),
                        validator: (v) => v?.isEmpty == true ? '필수 입력' : null,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: TextFormField(
                        controller: _vehicleNumberController,
                        decoration: const InputDecoration(
                          labelText: '차량번호 *',
                          border: OutlineInputBorder(),
                        ),
                        validator: (v) => v?.isEmpty == true ? '필수 입력' : null,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // 작업 내용
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('작업 내용', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _workContentController,
                  decoration: const InputDecoration(
                    labelText: '작업 내용',
                    border: OutlineInputBorder(),
                    hintText: '수행한 작업 내용을 입력하세요',
                  ),
                  maxLines: 3,
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // 작업 시간
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('작업 시간', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                const SizedBox(height: 16),
                _buildTimeRow('주간(오전)', _morningTimeController, _morningHoursController, '09:00 ~ 12:00'),
                const SizedBox(height: 12),
                _buildTimeRow('주간(오후)', _afternoonTimeController, _afternoonHoursController, '13:00 ~ 18:00'),
                const SizedBox(height: 12),
                _buildTimeRow('연장', _overtimeController, _overtimeHoursController, '18:00 ~ 22:00'),
                const SizedBox(height: 12),
                _buildTimeRow('철야', _nightTimeController, _nightHoursController, '22:00 ~ 06:00'),
                const Divider(height: 24),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('총 작업 시간', style: TextStyle(fontWeight: FontWeight.bold)),
                    Text(
                      '${_calculateTotalHours()} 시간',
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18, color: Colors.blue),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // 비고
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('비고', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _remarksController,
                  decoration: const InputDecoration(
                    labelText: '비고',
                    border: OutlineInputBorder(),
                    hintText: '추가 메모사항',
                  ),
                  maxLines: 2,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildTimeRow(String label, TextEditingController timeController, TextEditingController hoursController, String hint) {
    return Row(
      children: [
        SizedBox(
          width: 80,
          child: Text(label, style: const TextStyle(fontWeight: FontWeight.w500)),
        ),
        Expanded(
          flex: 2,
          child: TextFormField(
            controller: timeController,
            decoration: InputDecoration(
              hintText: hint,
              border: const OutlineInputBorder(),
              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            ),
          ),
        ),
        const SizedBox(width: 8),
        SizedBox(
          width: 80,
          child: TextFormField(
            controller: hoursController,
            decoration: const InputDecoration(
              hintText: 'H',
              border: OutlineInputBorder(),
              contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            ),
            keyboardType: TextInputType.number,
            onChanged: (_) => setState(() {}),
          ),
        ),
      ],
    );
  }

  Widget _buildSignatureStep() {
    final dateFormat = DateFormat('yyyy년 MM월 dd일');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 요약 정보
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('작업 확인서 요약', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                const Divider(),
                _buildSummaryRow('설치 협력사', _companyNameController.text),
                _buildSummaryRow('장비 공급사명 / 차량번호', '${_driverNameController.text} / ${_vehicleNumberController.text}'),
                _buildSummaryRow('작업일', dateFormat.format(widget.dispatch.workDate)),
                _buildSummaryRow('총 작업시간', '${_calculateTotalHours()} 시간'),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // 현장확인자 서명
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('현장 확인자 서명', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _siteManagerNameController,
                  decoration: const InputDecoration(
                    labelText: '현장확인자 성함 *',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 16),
                Container(
                  height: 200,
                  decoration: BoxDecoration(
                    border: Border.all(color: Colors.grey),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Signature(
                    controller: _signatureController,
                    backgroundColor: Colors.white,
                  ),
                ),
                const SizedBox(height: 8),
                TextButton.icon(
                  onPressed: () => _signatureController.clear(),
                  icon: const Icon(Icons.refresh),
                  label: const Text('다시 서명'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildSummaryRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: Colors.grey)),
          Flexible(child: Text(value, style: const TextStyle(fontWeight: FontWeight.w500), textAlign: TextAlign.right)),
        ],
      ),
    );
  }

  void _onStepContinue() {
    if (_currentStep == 0) {
      if (_formKey.currentState?.validate() == true) {
        _saveWorkConfirmation();
      }
    } else if (_currentStep == 1) {
      _submitSignature();
    }
  }

  void _onStepCancel() {
    if (_currentStep > 0) {
      setState(() => _currentStep--);
    }
  }

  Future<void> _saveWorkConfirmation() async {
    setState(() => _isSaving = true);
    try {
      final dateFormat = DateFormat('yyyy-MM-dd');
      await _apiService.createOrUpdateWorkConfirmation(
        widget.dispatch.id,
        workDate: dateFormat.format(widget.dispatch.workDate),
        companyName: _companyNameController.text,
        driverName: _driverNameController.text,
        vehicleNumber: _vehicleNumberController.text,
        workContent: _workContentController.text,
        morningTime: _morningTimeController.text.isNotEmpty ? _morningTimeController.text : null,
        morningHours: double.tryParse(_morningHoursController.text),
        afternoonTime: _afternoonTimeController.text.isNotEmpty ? _afternoonTimeController.text : null,
        afternoonHours: double.tryParse(_afternoonHoursController.text),
        overtime: _overtimeController.text.isNotEmpty ? _overtimeController.text : null,
        overtimeHours: double.tryParse(_overtimeHoursController.text),
        nightTime: _nightTimeController.text.isNotEmpty ? _nightTimeController.text : null,
        nightHours: double.tryParse(_nightHoursController.text),
        totalHours: _calculateTotalHours(),
        remarks: _remarksController.text.isNotEmpty ? _remarksController.text : null,
      );

      setState(() => _currentStep = 1);

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('작업 정보가 저장되었습니다')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('저장 실패: $e')),
        );
      }
    }
    setState(() => _isSaving = false);
  }

  Future<void> _submitSignature() async {
    if (_signatureController.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('서명을 해주세요')),
      );
      return;
    }

    if (_siteManagerNameController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('현장확인자 성함을 입력해주세요')),
      );
      return;
    }

    setState(() => _isSaving = true);
    try {
      final Uint8List? signatureData = await _signatureController.toPngBytes();
      if (signatureData == null) return;

      final base64Signature = 'data:image/png;base64,${base64Encode(signatureData)}';

      await _apiService.signWorkConfirmation(
        widget.dispatch.id,
        _siteManagerNameController.text.trim(),
        base64Signature,
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('작업 확인서가 완료되었습니다. PDF가 생성됩니다.')),
        );
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('서명 실패: $e')),
        );
      }
    }
    setState(() => _isSaving = false);
  }
}
