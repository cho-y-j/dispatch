import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:image_cropper/image_cropper.dart';
import 'package:file_picker/file_picker.dart';
import '../services/api_service.dart';
import '../widgets/document_camera_screen.dart';

class VerificationFlowScreen extends StatefulWidget {
  final String type;
  final String label;

  const VerificationFlowScreen({
    super.key,
    required this.type,
    required this.label,
  });

  @override
  State<VerificationFlowScreen> createState() => _VerificationFlowScreenState();
}

class _VerificationFlowScreenState extends State<VerificationFlowScreen> {
  final ApiService _apiService = ApiService();
  bool _isStep2 = false;
  bool _isLoading = false;
  bool _isOcrLoading = false;
  String? _error;

  // Step 1
  File? _imageFile;
  bool _isPdf = false; // PDF 파일 여부
  String? _fileKey; // OCR 추출 시 받은 S3 파일 키
  final Map<String, TextEditingController> _fieldControllers = {};

  // Step 2 result
  String? _resultStatus;
  String? _resultMessage;

  static const Map<String, List<_FieldDef>> _fieldDefs = {
    'LICENSE': [
      _FieldDef('licenseNumber', '면허번호', TextInputType.text),
      _FieldDef('name', '성명', TextInputType.text),
      _FieldDef('licenseTypeCode', '면허종별코드', TextInputType.text),
    ],
    'BUSINESS': [
      _FieldDef('businessNumber', '사업자번호', TextInputType.number),
    ],
    'CARGO': [
      _FieldDef('lcnsNo', '자격증번호', TextInputType.text),
      _FieldDef('name', '성명', TextInputType.text),
      _FieldDef('birth', '생년월일 (YYYYMMDD)', TextInputType.text),
    ],
    'KOSHA': [],
    'EQUIPMENT_REGISTRATION': [], // 자동차등록증 - 파일만 업로드 (관리자 확인)
  };

  bool get _isKosha => widget.type == 'KOSHA';

  // 수동 검토 필요한 타입 (OCR/자동 검증 없음)
  bool get _isManualReviewType => const [
    'KOSHA',
    'EQUIPMENT_REGISTRATION',
    'EQUIPMENT_INSURANCE',
    'EQUIPMENT_NDT',
    'EQUIPMENT_SAFETY',
    'HEALTH_CHECK',
  ].contains(widget.type);

  @override
  void initState() {
    super.initState();
    final defs = _fieldDefs[widget.type] ?? [];
    for (final def in defs) {
      _fieldControllers[def.key] = TextEditingController();
    }
  }

  @override
  void dispose() {
    for (final c in _fieldControllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  // 가이드 카메라를 사용하는 타입 (운전면허증, 화물운송자격증)
  bool get _useDocumentCamera => const ['LICENSE', 'CARGO'].contains(widget.type);

  // ---------- Image picking + cropping ----------
  Future<void> _pickImage(ImageSource source) async {
    if (source == ImageSource.camera && _useDocumentCamera) {
      // 운전면허증/화물운송자격증은 가이드 카메라 사용
      final File? result = await Navigator.push<File>(
        context,
        MaterialPageRoute(
          builder: (_) => DocumentCameraScreen(
            documentType: widget.type,
            label: widget.label,
          ),
        ),
      );
      if (result != null) {
        // 크롭 UI 표시
        final cropped = await ImageCropper().cropImage(
          sourcePath: result.path,
          uiSettings: [
            AndroidUiSettings(
              toolbarTitle: '${widget.label} 영역 선택',
              toolbarColor: Theme.of(context).primaryColor,
              toolbarWidgetColor: Colors.white,
              activeControlsWidgetColor: Theme.of(context).primaryColor,
              initAspectRatio: CropAspectRatioPreset.original,
              lockAspectRatio: false,
            ),
            IOSUiSettings(
              title: '${widget.label} 영역 선택',
            ),
          ],
        );
        if (cropped != null) {
          setState(() {
            _imageFile = File(cropped.path);
            _isPdf = false;
            _error = null;
          });
          if (!_isManualReviewType) {
            _tryOcrAutoFill();
          }
        }
      }
      return;
    }

    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: source,
      maxWidth: 1920,
      maxHeight: 1920,
      imageQuality: 85,
    );
    if (picked != null) {
      // 크롭 UI 표시
      final cropped = await ImageCropper().cropImage(
        sourcePath: picked.path,
        uiSettings: [
          AndroidUiSettings(
            toolbarTitle: '${widget.label} 영역 선택',
            toolbarColor: Theme.of(context).primaryColor,
            toolbarWidgetColor: Colors.white,
            activeControlsWidgetColor: Theme.of(context).primaryColor,
            initAspectRatio: CropAspectRatioPreset.original,
            lockAspectRatio: false,
          ),
          IOSUiSettings(
            title: '${widget.label} 영역 선택',
          ),
        ],
      );
      if (cropped != null) {
        setState(() {
          _imageFile = File(cropped.path);
          _isPdf = false;
          _error = null;
        });
        // 이미지 선택 직후 자동 OCR 실행 (수동 검토 타입 제외)
        if (!_isManualReviewType) {
          _tryOcrAutoFill();
        }
      }
    }
  }

  void _showImagePickerOptions() {
    showModalBottomSheet(
      context: context,
      builder: (context) => SafeArea(
        child: Wrap(
          children: [
            ListTile(
              leading: const Icon(Icons.photo_camera),
              title: const Text('카메라로 촬영'),
              onTap: () {
                Navigator.pop(context);
                _pickImage(ImageSource.camera);
              },
            ),
            ListTile(
              leading: const Icon(Icons.photo_library),
              title: const Text('갤러리에서 이미지 선택'),
              onTap: () {
                Navigator.pop(context);
                _pickImageFromGallery();
              },
            ),
            ListTile(
              leading: const Icon(Icons.picture_as_pdf),
              title: const Text('PDF 파일 선택'),
              onTap: () {
                Navigator.pop(context);
                _pickPdfFile();
              },
            ),
          ],
        ),
      ),
    );
  }

  // ---------- Gallery image picking with FilePicker + Cropping ----------
  Future<void> _pickImageFromGallery() async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['jpg', 'jpeg', 'png', 'heic'],
    );
    if (result != null && result.files.single.path != null) {
      final pickedPath = result.files.single.path!;
      // 크롭 UI 표시
      final cropped = await ImageCropper().cropImage(
        sourcePath: pickedPath,
        uiSettings: [
          AndroidUiSettings(
            toolbarTitle: '${widget.label} 영역 선택',
            toolbarColor: Theme.of(context).primaryColor,
            toolbarWidgetColor: Colors.white,
            activeControlsWidgetColor: Theme.of(context).primaryColor,
            initAspectRatio: CropAspectRatioPreset.original,
            lockAspectRatio: false,
          ),
          IOSUiSettings(
            title: '${widget.label} 영역 선택',
          ),
        ],
      );
      if (cropped != null) {
        setState(() {
          _imageFile = File(cropped.path);
          _isPdf = false;
          _error = null;
        });
        // 이미지 선택 직후 자동 OCR 실행 (수동 검토 타입 제외)
        if (!_isManualReviewType) {
          _tryOcrAutoFill();
        }
      }
    }
  }

  // ---------- PDF file picking ----------
  Future<void> _pickPdfFile() async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
    );
    if (result != null && result.files.single.path != null) {
      setState(() {
        _imageFile = File(result.files.single.path!);
        _isPdf = true;
        _error = null;
      });
      // PDF는 OCR 지원 안 함 - 직접 입력 필요
      if (!_isManualReviewType) {
        setState(() => _error = 'PDF 파일은 OCR이 지원되지 않습니다. 직접 입력해주세요.');
      }
    }
  }

  // ---------- OCR extract (optional auto-fill) ----------
  Future<void> _tryOcrAutoFill() async {
    if (_imageFile == null) {
      return;
    }

    // PDF 파일은 OCR 지원 안 함
    if (_isPdf) {
      setState(() => _error = 'PDF 파일은 OCR이 지원되지 않습니다. 직접 입력해주세요.');
      return;
    }

    setState(() {
      _isOcrLoading = true;
      _error = null;
    });

    try {
      debugPrint('[OCR] Sending extract request: type=${widget.type}, path=${_imageFile!.path}');
      final response = await _apiService.extractVerification(
        widget.type,
        _imageFile!.path,
      );
      debugPrint('[OCR] Response received: ${response.statusCode}, data=${response.data}');

      final respData = response.data is Map<String, dynamic>
          ? response.data as Map<String, dynamic>
          : <String, dynamic>{};

      if (respData['success'] == true) {
        final data = respData['data'] as Map<String, dynamic>? ?? {};
        final fields = data['extractedFields'] as Map<String, dynamic>? ?? {};
        final receivedFileKey = data['fileKey']?.toString();
        debugPrint('[OCR] Extracted fields: $fields, fileKey: $receivedFileKey');

        // fileKey 저장
        if (receivedFileKey != null && receivedFileKey.isNotEmpty) {
          _fileKey = receivedFileKey;
        }

        int filled = 0;

        for (final entry in _fieldControllers.entries) {
          final value = fields[entry.key]?.toString() ?? '';
          if (value.isNotEmpty) {
            entry.value.text = value;
            filled++;
          }
        }

        if (filled > 0) {
          setState(() => _error = null);
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('$filled개 항목이 자동 입력되었습니다'), duration: const Duration(seconds: 2)),
            );
          }
        } else {
          setState(() => _error = 'OCR로 인식된 내용이 없습니다. 직접 입력해주세요.');
        }
      } else {
        setState(() => _error = respData['message']?.toString() ?? 'OCR 인식 실패. 직접 입력해주세요.');
      }
    } catch (e) {
      debugPrint('[OCR] extract error: $e');
      String msg = 'OCR 인식 실패. 직접 입력해주세요.';
      if (e is DioException) {
        if (e.type == DioExceptionType.connectionTimeout ||
            e.type == DioExceptionType.sendTimeout ||
            e.type == DioExceptionType.receiveTimeout) {
          msg = 'OCR 서버 응답 시간 초과. 직접 입력해주세요.';
        } else if (e.response != null) {
          final body = e.response!.data;
          if (body is Map) {
            msg = body['message']?.toString() ?? msg;
          }
          debugPrint('[OCR] Response status: ${e.response!.statusCode}, body: $body');
        } else {
          debugPrint('[OCR] DioException type: ${e.type}, message: ${e.message}');
        }
      }
      setState(() => _error = msg);
    } finally {
      if (mounted) setState(() => _isOcrLoading = false);
    }
  }

  // ---------- Verify ----------
  Future<void> _submitVerification() async {
    // Validate required fields for non-KOSHA
    if (!_isKosha) {
      for (final def in (_fieldDefs[widget.type] ?? <_FieldDef>[])) {
        if (def.isRequired && (_fieldControllers[def.key]?.text.trim().isEmpty ?? true)) {
          setState(() => _error = '${def.label}을(를) 입력해주세요.');
          return;
        }
      }
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final response = await _callVerifyApi();

      final data = response.data is Map<String, dynamic>
          ? response.data as Map<String, dynamic>
          : <String, dynamic>{};

      final innerData = data['data'] as Map<String, dynamic>? ?? data;
      final status = innerData['status']?.toString() ??
          innerData['result']?.toString() ??
          (data['success'] == true ? 'VALID' : 'UNKNOWN');
      final message = innerData['message']?.toString() ??
          data['message']?.toString();

      setState(() {
        _resultStatus = status;
        _resultMessage = message;
        _isStep2 = true;
      });
    } catch (e) {
      String errorMsg = '검증 요청 중 오류가 발생했습니다';
      if (e is DioException && e.response != null) {
        final body = e.response!.data;
        if (body is Map) {
          errorMsg = body['message']?.toString() ?? errorMsg;
        }
      }
      setState(() => _error = errorMsg);
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<dynamic> _callVerifyApi() {
    switch (widget.type) {
      case 'LICENSE':
        return _apiService.verifyDriverLicense(
          licenseNumber: _fieldControllers['licenseNumber']!.text.trim(),
          name: _fieldControllers['name']!.text.trim(),
          licenseTypeCode: _fieldControllers['licenseTypeCode']?.text.trim().isNotEmpty == true
              ? _fieldControllers['licenseTypeCode']!.text.trim()
              : '12',
          fileKey: _fileKey,
        );
      case 'BUSINESS':
        return _apiService.verifyBusinessRegistration(
          businessNumber: _fieldControllers['businessNumber']!.text.trim(),
          fileKey: _fileKey,
        );
      case 'CARGO':
        return _apiService.verifyCargo(
          name: _fieldControllers['name']!.text.trim(),
          birth: _fieldControllers['birth']!.text.trim(),
          lcnsNo: _fieldControllers['lcnsNo']!.text.trim(),
          fileKey: _fileKey,
        );
      case 'KOSHA':
        return _apiService.verifyKosha(_imageFile!.path);
      case 'EQUIPMENT_REGISTRATION':
      case 'EQUIPMENT_INSURANCE':
      case 'EQUIPMENT_NDT':
      case 'EQUIPMENT_SAFETY':
      case 'HEALTH_CHECK':
        // 파일만 업로드하고 관리자 확인 대기
        return _apiService.submitDocumentForReview(
          type: widget.type,
          filePath: _imageFile!.path,
        );
      default:
        throw Exception('Unknown type: ${widget.type}');
    }
  }

  // ---------- Build ----------
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('${widget.label} 검증'),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: _isStep2 ? _buildResultStep() : _buildInputStep(),
            ),
    );
  }

  // ---------- Step 1: photo + fields ----------
  Widget _buildInputStep() {
    final defs = _fieldDefs[widget.type] ?? [];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // ---- Photo section ----
        Text(
          '${widget.label} 사진을 촬영하거나 선택해주세요',
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 16),
        GestureDetector(
          onTap: _showImagePickerOptions,
          child: Container(
            height: 200,
            decoration: BoxDecoration(
              border: Border.all(color: Colors.grey.shade400),
              borderRadius: BorderRadius.circular(12),
              color: Colors.grey.shade50,
            ),
            child: _imageFile != null
                ? _isPdf
                    ? Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(Icons.picture_as_pdf, size: 64, color: Colors.red),
                          const SizedBox(height: 8),
                          Text(
                            _imageFile!.path.split('/').last,
                            style: const TextStyle(color: Colors.grey, fontSize: 14),
                            textAlign: TextAlign.center,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      )
                    : ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: Image.file(_imageFile!, fit: BoxFit.cover, width: double.infinity),
                      )
                : const Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.add_a_photo, size: 48, color: Colors.grey),
                      SizedBox(height: 12),
                      Text('사진/PDF 선택', style: TextStyle(color: Colors.grey, fontSize: 16)),
                    ],
                  ),
          ),
        ),
        if (_imageFile != null) ...[
          const SizedBox(height: 4),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton.icon(
              onPressed: _showImagePickerOptions,
              icon: const Icon(Icons.refresh, size: 18),
              label: const Text('다시 선택'),
            ),
          ),
        ],

        // ---- Input fields (non-KOSHA) ----
        if (!_isKosha && _imageFile != null) ...[
          const Divider(height: 32),
          Row(
            children: [
              const Expanded(
                child: Text(
                  '검증 정보 입력',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                ),
              ),
              _isOcrLoading
                  ? const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      child: SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                    )
                  : TextButton.icon(
                      onPressed: _tryOcrAutoFill,
                      icon: const Icon(Icons.auto_fix_high, size: 18),
                      label: const Text('자동 입력'),
                    ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '서류 정보를 입력해주세요. 자동 입력 버튼으로 사진에서 인식할 수 있습니다.',
            style: TextStyle(color: Colors.grey.shade600, fontSize: 13),
          ),
          const SizedBox(height: 16),
          ...defs.map((def) {
            final controller = _fieldControllers[def.key];
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: TextFormField(
                controller: controller,
                keyboardType: def.inputType,
                decoration: InputDecoration(
                  labelText: def.isRequired ? def.label : '${def.label} (선택)',
                  border: const OutlineInputBorder(),
                ),
              ),
            );
          }),
        ],

        // ---- Error ----
        if (_error != null) ...[
          const SizedBox(height: 8),
          Text(_error!, style: const TextStyle(color: Colors.red)),
        ],

        // ---- Submit button ----
        if (_imageFile != null) ...[
          const SizedBox(height: 20),
          ElevatedButton(
            onPressed: _submitVerification,
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
            child: const Text('검증 요청', style: TextStyle(fontSize: 16)),
          ),
        ],
      ],
    );
  }

  // ---------- Step 2: result ----------
  Widget _buildResultStep() {
    IconData icon;
    Color color;
    String statusText;

    switch (_resultStatus) {
      case 'VALID':
        icon = Icons.check_circle;
        color = Colors.green;
        statusText = '검증 완료';
        break;
      case 'INVALID':
        icon = Icons.cancel;
        color = Colors.red;
        statusText = '검증 실패';
        break;
      case 'UNKNOWN':
        icon = Icons.hourglass_empty;
        color = Colors.orange;
        statusText = _isManualReviewType ? '서류 제출 완료' : '확인 대기';
        break;
      default:
        icon = Icons.help;
        color = Colors.grey;
        statusText = '알 수 없음';
    }

    return Center(
      child: Column(
        children: [
          const SizedBox(height: 40),
          Icon(icon, size: 80, color: color),
          const SizedBox(height: 16),
          Text(
            statusText,
            style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: color),
          ),
          if (_resultMessage != null) ...[
            const SizedBox(height: 12),
            Text(
              _resultMessage!,
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 14, color: Colors.grey.shade700),
            ),
          ],
          const SizedBox(height: 40),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: () => Navigator.pop(context, _resultStatus),
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              child: const Text('완료', style: TextStyle(fontSize: 16)),
            ),
          ),
        ],
      ),
    );
  }
}

class _FieldDef {
  final String key;
  final String label;
  final TextInputType inputType;
  final bool isRequired;

  const _FieldDef(this.key, this.label, this.inputType, {this.isRequired = true});
}
