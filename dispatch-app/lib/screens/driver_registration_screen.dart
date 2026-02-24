import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:image_picker/image_picker.dart';
import 'package:file_picker/file_picker.dart';
import 'package:image_cropper/image_cropper.dart';
import 'package:path_provider/path_provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../widgets/document_camera_screen.dart';

class DriverRegistrationScreen extends StatefulWidget {
  const DriverRegistrationScreen({super.key});

  @override
  State<DriverRegistrationScreen> createState() => _DriverRegistrationScreenState();
}

class _DriverRegistrationScreenState extends State<DriverRegistrationScreen> {
  final _formKey = GlobalKey<FormState>();
  final ApiService _apiService = ApiService();

  int _currentStep = 0;
  bool _isLoading = false;
  bool _isOcrLoading = false;
  String? _errorMessage;
  String? _warningMessage;

  // 사용자 정보 (회원가입 시 등록한 이름)
  String? _registeredUserName;

  // Step 1: 사업자 정보
  File? _businessRegImage;
  String? _businessRegFileKey;
  final _businessRegController = TextEditingController();
  final _businessNameController = TextEditingController();
  final _representativeNameController = TextEditingController();
  final _businessAddressController = TextEditingController();
  final _businessTypeController = TextEditingController();
  final _businessStartDateController = TextEditingController();
  bool _businessVerified = false;
  bool _businessNameMismatch = false;

  // Step 2: 운전면허
  File? _driverLicenseFile;
  String? _driverLicenseFileKey;
  final _driverLicenseController = TextEditingController();
  final _driverNameController = TextEditingController();
  final _driverBirthController = TextEditingController();
  String _selectedLicenseType = '12';
  bool _licenseVerified = false;
  bool _licenseNameMismatch = false;
  bool _isLicenseOcrLoading = false;

  // Step 2: 화물운송자격증
  File? _cargoFile;
  String? _cargoFileKey;
  final _cargoLcnsNoController = TextEditingController();
  final _cargoNameController = TextEditingController();
  final _cargoBirthController = TextEditingController();
  bool _cargoVerified = false;
  bool _isCargoOcrLoading = false;
  bool _cargoNameMismatch = false;

  // Step 2: KOSHA 이수증
  File? _koshaFile;
  String? _koshaFileKey;
  final _koshaNameController = TextEditingController();
  final _koshaBirthController = TextEditingController();
  final _koshaRegNumberController = TextEditingController();
  final _koshaCompletionDateController = TextEditingController();
  final _koshaInstitutionController = TextEditingController();
  bool _koshaVerified = false;
  bool _isKoshaOcrLoading = false;
  bool _koshaNameMismatch = false;

  // Step 2: 건강검진
  File? _healthCheckFile;
  String? _healthCheckFileKey;

  // Step 3: 장비 정보
  String _selectedEquipmentType = 'HIGH_LIFT_TRUCK';
  final _equipmentModelController = TextEditingController();
  final _equipmentTonnageController = TextEditingController();
  final _vehicleNumberController = TextEditingController();
  final _serialNumberController = TextEditingController(); // 고소작업대용 일련번호

  // 고소작업차 전용 서류
  File? _vehicleRegistrationFile;  // 자동차 등록증
  String? _vehicleRegistrationFileKey;
  final _productionYearController = TextEditingController(); // 차량 연식
  final _registrationDateController = TextEditingController(); // 최초 등록일
  File? _insuranceFile;            // 보험
  String? _insuranceFileKey;
  File? _ndtFile;                  // 비파괴 검사
  String? _ndtFileKey;
  File? _safetyInspectionFile;     // 안전점검
  String? _safetyInspectionFileKey;

  // Step 4: 장비 사진
  final List<File> _equipmentImages = [];

  final Map<String, String> _equipmentTypes = {
    'HIGH_LIFT_TRUCK': '고소작업차',
    'AERIAL_PLATFORM': '고소작업대',
  };

  final Map<String, String> _licenseTypes = {
    '11': '1종대형',
    '12': '1종보통',
    '13': '1종소형',
    '32': '2종보통',
    '33': '2종소형',
  };

  @override
  void initState() {
    super.initState();
    _loadUserInfo();
  }

  Future<void> _loadUserInfo() async {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    setState(() {
      _registeredUserName = authProvider.user?.name;
      _representativeNameController.text = _registeredUserName ?? '';
      _driverNameController.text = _registeredUserName ?? '';
      _cargoNameController.text = _registeredUserName ?? '';
      _koshaNameController.text = _registeredUserName ?? '';
    });
  }

  @override
  void dispose() {
    _businessRegController.dispose();
    _businessNameController.dispose();
    _representativeNameController.dispose();
    _businessAddressController.dispose();
    _businessTypeController.dispose();
    _businessStartDateController.dispose();
    _driverLicenseController.dispose();
    _driverNameController.dispose();
    _driverBirthController.dispose();
    _equipmentModelController.dispose();
    _equipmentTonnageController.dispose();
    _vehicleNumberController.dispose();
    _serialNumberController.dispose();
    _cargoLcnsNoController.dispose();
    _cargoNameController.dispose();
    _cargoBirthController.dispose();
    _koshaNameController.dispose();
    _koshaBirthController.dispose();
    _koshaRegNumberController.dispose();
    _koshaCompletionDateController.dispose();
    _koshaInstitutionController.dispose();
    _productionYearController.dispose();
    _registrationDateController.dispose();
    super.dispose();
  }

  // ========== 파일/이미지 선택 ==========

  Future<void> _pickImage(ImageSource source, Function(File) onPicked) async {
    final picker = ImagePicker();
    final pickedFile = await picker.pickImage(
      source: source,
      maxWidth: 1920,
      maxHeight: 1920,
      imageQuality: 85,
    );
    if (pickedFile != null) {
      final file = File(pickedFile.path);
      if (!mounted) return;
      _showImagePreview(file, onPicked);
    }
  }

  Future<void> _pickFile(Function(File) onPicked) async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['jpg', 'jpeg', 'png', 'pdf', 'heic'],
    );
    if (result != null && result.files.single.path != null) {
      onPicked(File(result.files.single.path!));
    }
  }

  Future<void> _pickImageFromGalleryWithCrop(Function(File) onPicked) async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['jpg', 'jpeg', 'png', 'heic'],
    );
    if (result != null && result.files.single.path != null) {
      final file = File(result.files.single.path!);
      if (!mounted) return;
      _showImagePreview(file, onPicked);
    }
  }

  void _showImagePreview(File file, Function(File) onPicked) {
    showDialog(
      context: context,
      useSafeArea: false,
      builder: (ctx) => Dialog.fullscreen(
        child: Scaffold(
          backgroundColor: Colors.black,
          appBar: AppBar(
            backgroundColor: Colors.black,
            foregroundColor: Colors.white,
            title: const Text('사진 확인'),
            leading: IconButton(
              icon: const Icon(Icons.close),
              onPressed: () => Navigator.pop(ctx),
            ),
          ),
          body: Column(
            children: [
              Expanded(
                child: InteractiveViewer(
                  minScale: 0.5,
                  maxScale: 4.0,
                  child: Center(
                    child: Image.file(file, fit: BoxFit.contain),
                  ),
                ),
              ),
              SafeArea(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          icon: const Icon(Icons.crop),
                          label: const Text('자르기'),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: Colors.white,
                            side: const BorderSide(color: Colors.white54),
                            padding: const EdgeInsets.symmetric(vertical: 14),
                          ),
                          onPressed: () {
                            Navigator.pop(ctx);
                            _cropAndReplace(file, onPicked);
                          },
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: ElevatedButton.icon(
                          icon: const Icon(Icons.check),
                          label: const Text('이대로 사용'),
                          style: ElevatedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 14),
                          ),
                          onPressed: () {
                            Navigator.pop(ctx);
                            onPicked(file);
                          },
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showDocumentImageViewer(File file, String title, VoidCallback onReplace) {
    showDialog(
      context: context,
      useSafeArea: false,
      builder: (ctx) => Dialog.fullscreen(
        child: Scaffold(
          backgroundColor: Colors.black,
          appBar: AppBar(
            backgroundColor: Colors.black,
            foregroundColor: Colors.white,
            title: Text(title),
            leading: IconButton(
              icon: const Icon(Icons.close),
              onPressed: () => Navigator.pop(ctx),
            ),
          ),
          body: Column(
            children: [
              Expanded(
                child: InteractiveViewer(
                  minScale: 0.5,
                  maxScale: 4.0,
                  child: Center(
                    child: Image.file(file, fit: BoxFit.contain),
                  ),
                ),
              ),
              SafeArea(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      icon: const Icon(Icons.refresh),
                      label: const Text('사진 교체'),
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                      onPressed: () {
                        Navigator.pop(ctx);
                        onReplace();
                      },
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _cropAndReplace(File file, Function(File) onResult) async {
    try {
      final croppedFile = await ImageCropper().cropImage(
        sourcePath: file.path,
        uiSettings: [
          AndroidUiSettings(
            toolbarTitle: '이미지 자르기',
            toolbarColor: Theme.of(context).primaryColor,
            toolbarWidgetColor: Colors.white,
            initAspectRatio: CropAspectRatioPreset.original,
            lockAspectRatio: false,
            aspectRatioPresets: [
              CropAspectRatioPreset.original,
              CropAspectRatioPreset.square,
              CropAspectRatioPreset.ratio3x2,
              CropAspectRatioPreset.ratio4x3,
            ],
          ),
          IOSUiSettings(
            title: '이미지 자르기',
            aspectRatioPresets: [
              CropAspectRatioPreset.original,
              CropAspectRatioPreset.square,
              CropAspectRatioPreset.ratio3x2,
              CropAspectRatioPreset.ratio4x3,
            ],
          ),
        ],
      );
      if (croppedFile != null) {
        onResult(File(croppedFile.path));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('이미지 처리 중 오류가 발생했습니다')),
        );
      }
    }
  }

  void _showFilePickerOptions(Function(File) onPicked, {bool ocrSupported = true, String? documentType}) {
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
                if (documentType != null && const ['LICENSE', 'CARGO'].contains(documentType)) {
                  _pickWithDocumentCamera(documentType!, onPicked);
                } else {
                  _pickImage(ImageSource.camera, onPicked);
                }
              },
            ),
            ListTile(
              leading: const Icon(Icons.photo_library),
              title: const Text('갤러리에서 선택'),
              onTap: () {
                Navigator.pop(context);
                _pickImageFromGalleryWithCrop(onPicked);
              },
            ),
            ListTile(
              leading: const Icon(Icons.attach_file),
              title: const Text('파일에서 선택'),
              subtitle: const Text('JPG, PNG, PDF'),
              onTap: () {
                Navigator.pop(context);
                _pickFile(onPicked);
              },
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _pickWithDocumentCamera(String docType, Function(File) onPicked) async {
    final label = docType == 'LICENSE' ? '운전면허증' : '화물운송자격증';
    final File? result = await Navigator.push<File>(
      context,
      MaterialPageRoute(
        builder: (_) => DocumentCameraScreen(
          documentType: docType,
          label: label,
        ),
      ),
    );
    if (result != null && mounted) {
      _showImagePreview(result, onPicked);
    }
  }

  // ========== Step 1: 사업자등록증 OCR/검증 ==========

  Future<void> _extractBusinessRegistration(File imageFile) async {
    setState(() {
      _isOcrLoading = true;
      _errorMessage = null;
      _warningMessage = null;
      _businessVerified = false;
      _businessNameMismatch = false;
    });

    try {
      final response = await _apiService.uploadAndExtractDocument('BUSINESS', imageFile.path);
      final data = response.data;

      if (data['success'] == true && data['data'] != null) {
        final extracted = data['data']['extractedFields'] as Map<String, dynamic>? ?? {};
        final fileKey = data['data']['fileKey'] as String?;

        setState(() {
          _businessRegFileKey = fileKey;
          if (extracted['businessNumber'] != null) {
            _businessRegController.text = extracted['businessNumber'];
          }
          if (extracted['businessName'] != null) {
            _businessNameController.text = extracted['businessName'];
          }
          if (extracted['representativeName'] != null) {
            _representativeNameController.text = extracted['representativeName'];
            _checkBusinessNameMatch(extracted['representativeName']);
          }
          if (extracted['startDate'] != null) {
            _businessStartDateController.text = extracted['startDate'];
          }
          if (extracted['address'] != null) {
            _businessAddressController.text = extracted['address'];
          }
          if (extracted['businessType'] != null) {
            _businessTypeController.text = extracted['businessType'];
          }
        });

        if (_businessRegController.text.isNotEmpty) {
          await _verifyBusinessNumber();
        }
      } else {
        setState(() => _warningMessage = 'OCR 추출에 실패했습니다. 직접 입력해주세요.');
      }
    } catch (e) {
      setState(() => _warningMessage = 'OCR 추출 중 오류가 발생했습니다. 직접 입력해주세요.');
    } finally {
      setState(() => _isOcrLoading = false);
    }
  }

  void _checkBusinessNameMatch(String extractedName) {
    if (_registeredUserName != null && extractedName.isNotEmpty) {
      setState(() {
        _businessNameMismatch = _registeredUserName != extractedName;
        _warningMessage = _businessNameMismatch
            ? '주의: 회원가입 시 등록한 이름($_registeredUserName)과 대표자명($extractedName)이 다릅니다.'
            : null;
      });
    }
  }

  // 모든 필수 필드가 입력되었을 때 자동으로 검증 시도
  void _tryAutoVerifyBusiness() {
    final bizNum = _businessRegController.text.replaceAll('-', '');
    final startDate = _businessStartDateController.text.replaceAll(RegExp(r'[.\-/년월일\s]'), '');
    final repName = _representativeNameController.text.trim();

    // 모든 필드가 채워지면 자동 검증
    if (bizNum.length == 10 && startDate.length == 8 && repName.isNotEmpty) {
      _verifyBusinessNumber();
    }
  }

  Future<void> _verifyBusinessNumber() async {
    if (_businessRegController.text.isEmpty) return;
    // 개업일자와 대표자명이 필수 (국세청 API 요구사항)
    if (_businessStartDateController.text.isEmpty || _representativeNameController.text.isEmpty) {
      setState(() => _warningMessage = '사업자 검증을 위해 개업일자와 대표자명이 필요합니다.');
      return;
    }

    // 입력값 정리 (하이픈/특수문자 제거)
    final cleanedBizNum = _businessRegController.text.replaceAll(RegExp(r'[^\d]'), '');
    final cleanedStartDate = _businessStartDateController.text.replaceAll(RegExp(r'[^\d]'), '');

    if (cleanedBizNum.length != 10) {
      setState(() => _warningMessage = '사업자등록번호는 10자리 숫자여야 합니다.');
      return;
    }
    if (cleanedStartDate.length != 8) {
      setState(() => _warningMessage = '개업일자는 8자리 숫자 (YYYYMMDD)로 입력해주세요.');
      return;
    }

    try {
      final response = await _apiService.verifyBusinessRegistration(
        businessNumber: cleanedBizNum,
        startDate: cleanedStartDate,
        representativeName: _representativeNameController.text.trim(),
      );
      final data = response.data;
      if (data['success'] == true && data['data'] != null) {
        final result = data['data']['result'];
        setState(() {
          _businessVerified = (result == 'VALID');
          if (result == 'INVALID') {
            _warningMessage = '사업자등록번호가 유효하지 않습니다: ${data['data']['message'] ?? ''}';
          } else if (result == 'VALID') {
            _warningMessage = null;
          } else {
            // UNKNOWN - API 문제일 수 있음
            _warningMessage = data['data']['message'] ?? '검증 결과를 알 수 없습니다.';
          }
        });
      }
    } catch (e) {
      setState(() => _warningMessage = '사업자번호 검증에 실패했습니다. 계속 진행할 수 있습니다.');
    }
  }

  // ========== Step 2: 운전면허 OCR/검증 ==========

  Future<void> _extractDriverLicense(File file) async {
    setState(() {
      _isLicenseOcrLoading = true;
      _errorMessage = null;
      _warningMessage = null;
      _licenseVerified = false;
      _licenseNameMismatch = false;
    });

    try {
      // 서버로 직접 전송 → 서버에서 OCR + 주민번호 마스킹 처리
      debugPrint('[DriverRegistration] 서버 OCR 요청 시작...');
      final response = await _apiService.uploadAndExtractDocument('LICENSE', file.path);
      final data = response.data;

      if (data['success'] == true && data['data'] != null) {
        final extracted = data['data']['extractedFields'] as Map<String, dynamic>? ?? {};
        final fileKey = data['data']['fileKey'] as String?;
        final maskedImageBase64 = data['data']['maskedImageBase64'] as String?;

        // 서버에서 마스킹된 이미지가 있으면 로컬 파일로 저장하여 표시
        if (maskedImageBase64 != null && maskedImageBase64.isNotEmpty) {
          try {
            final Uint8List bytes = base64Decode(maskedImageBase64);
            final tempDir = await getTemporaryDirectory();
            final maskedFile = File('${tempDir.path}/masked_license_${DateTime.now().millisecondsSinceEpoch}.jpg');
            await maskedFile.writeAsBytes(bytes);
            setState(() => _driverLicenseFile = maskedFile);
            debugPrint('[DriverRegistration] 서버 마스킹 이미지 저장 완료');
          } catch (e) {
            debugPrint('[DriverRegistration] 마스킹 이미지 저장 실패: $e');
          }
        }

        setState(() {
          _driverLicenseFileKey = fileKey;
          if (extracted['licenseNumber'] != null) {
            _driverLicenseController.text = extracted['licenseNumber'];
          }
          if (extracted['name'] != null) {
            _driverNameController.text = extracted['name'];
            _checkLicenseNameMatch(extracted['name']);
          }
          if (extracted['birth'] != null) {
            _driverBirthController.text = extracted['birth'];
          }
        });

        if (_driverLicenseController.text.isNotEmpty && _driverNameController.text.isNotEmpty) {
          await _verifyDriverLicense();
        }
      } else {
        setState(() => _warningMessage = 'OCR 추출에 실패했습니다. 직접 입력해주세요.');
      }
    } catch (e) {
      debugPrint('[DriverRegistration] 운전면허 처리 오류: $e');
      setState(() => _warningMessage = 'OCR 추출 중 오류가 발생했습니다. 직접 입력해주세요.');
    } finally {
      setState(() => _isLicenseOcrLoading = false);
    }
  }

  void _checkLicenseNameMatch(String extractedName) {
    if (_registeredUserName != null && extractedName.isNotEmpty) {
      setState(() {
        _licenseNameMismatch = _registeredUserName != extractedName;
        _warningMessage = _licenseNameMismatch
            ? '주의: 회원가입 시 등록한 이름($_registeredUserName)과 면허증 이름($extractedName)이 다릅니다.'
            : null;
      });
    }
  }

  Future<void> _verifyDriverLicense() async {
    if (_driverLicenseController.text.isEmpty || _driverNameController.text.isEmpty) return;
    try {
      final response = await _apiService.verifyDriverLicense(
        licenseNumber: _driverLicenseController.text,
        name: _driverNameController.text,
        licenseTypeCode: _selectedLicenseType,
      );
      final data = response.data;
      if (data['success'] == true && data['data'] != null) {
        final result = data['data']['result'];
        setState(() {
          _licenseVerified = (result == 'VALID');
          if (result == 'INVALID') {
            _warningMessage = '운전면허가 유효하지 않습니다: ${data['data']['message'] ?? ''}';
          } else if (result == 'VALID') {
            _warningMessage = null;
          }
        });
      }
    } catch (e) {
      setState(() => _warningMessage = '운전면허 검증에 실패했습니다. 계속 진행할 수 있습니다.');
    }
  }

  // ========== Step 2: 화물운송자격증 OCR/검증 ==========

  Future<void> _extractCargoLicense(File file) async {
    setState(() {
      _isCargoOcrLoading = true;
      _errorMessage = null;
      _cargoVerified = false;
      _cargoNameMismatch = false;
    });

    try {
      final response = await _apiService.uploadAndExtractDocument('CARGO', file.path);
      final data = response.data;

      if (data['success'] == true && data['data'] != null) {
        final extracted = data['data']['extractedFields'] as Map<String, dynamic>? ?? {};
        final fileKey = data['data']['fileKey'] as String?;

        setState(() {
          _cargoFileKey = fileKey;
          if (extracted['lcnsNo'] != null) _cargoLcnsNoController.text = extracted['lcnsNo'];
          if (extracted['name'] != null) {
            _cargoNameController.text = extracted['name'];
            _checkCargoNameMatch(extracted['name']);
          }
          if (extracted['birth'] != null) _cargoBirthController.text = extracted['birth'];
        });

        if (_cargoLcnsNoController.text.isNotEmpty && _cargoNameController.text.isNotEmpty && _cargoBirthController.text.isNotEmpty) {
          await _verifyCargoLicense();
        }
      } else {
        setState(() => _warningMessage = 'OCR 추출에 실패했습니다. 직접 입력해주세요.');
      }
    } catch (e) {
      setState(() => _warningMessage = 'OCR 추출 중 오류가 발생했습니다. 직접 입력해주세요.');
    } finally {
      setState(() => _isCargoOcrLoading = false);
    }
  }

  void _checkCargoNameMatch(String extractedName) {
    if (_registeredUserName != null && extractedName.isNotEmpty) {
      setState(() {
        _cargoNameMismatch = _registeredUserName != extractedName;
      });
    }
  }

  Future<void> _verifyCargoLicense() async {
    if (_cargoLcnsNoController.text.isEmpty || _cargoNameController.text.isEmpty || _cargoBirthController.text.isEmpty) return;
    try {
      final response = await _apiService.verifyCargo(
        name: _cargoNameController.text,
        birth: _cargoBirthController.text,
        lcnsNo: _cargoLcnsNoController.text,
      );
      final data = response.data;
      if (data['success'] == true && data['data'] != null) {
        final result = data['data']['result'];
        setState(() {
          _cargoVerified = (result == 'VALID');
          if (result == 'INVALID') {
            _warningMessage = '화물운송자격이 유효하지 않습니다: ${data['data']['message'] ?? ''}';
          } else if (result == 'VALID') {
            _warningMessage = null;
          }
        });
      }
    } catch (e) {
      setState(() => _warningMessage = '화물운송 검증에 실패했습니다. 계속 진행할 수 있습니다.');
    }
  }

  // ========== Step 2: KOSHA 이수증 OCR/검증 ==========

  Future<void> _extractKosha(File file) async {
    setState(() {
      _isKoshaOcrLoading = true;
      _errorMessage = null;
      _koshaVerified = false;
      _koshaNameMismatch = false;
    });

    try {
      final response = await _apiService.uploadAndExtractDocument('KOSHA', file.path);
      final data = response.data;

      if (data['success'] == true && data['data'] != null) {
        final extracted = data['data']['extractedFields'] as Map<String, dynamic>? ?? {};
        final fileKey = data['data']['fileKey'] as String?;

        setState(() {
          _koshaFileKey = fileKey;
          if (extracted['name'] != null) {
            _koshaNameController.text = extracted['name'];
            _checkKoshaNameMatch(extracted['name']);
          }
          if (extracted['birthDate'] != null) _koshaBirthController.text = extracted['birthDate'];
          if (extracted['registrationNumber'] != null) _koshaRegNumberController.text = extracted['registrationNumber'];
          if (extracted['completionDate'] != null) _koshaCompletionDateController.text = extracted['completionDate'];
          if (extracted['institution'] != null) _koshaInstitutionController.text = extracted['institution'];
          // OCR 완료 시 검증완료로 처리 (이름 불일치는 관리자가 나중에 확인)
          if (fileKey != null) _koshaVerified = true;
        });
      } else {
        setState(() => _warningMessage = 'OCR 추출에 실패했습니다. 직접 입력해주세요.');
      }
    } catch (e) {
      setState(() => _warningMessage = 'OCR 추출 중 오류가 발생했습니다. 직접 입력해주세요.');
    } finally {
      setState(() => _isKoshaOcrLoading = false);
    }
  }

  void _checkKoshaNameMatch(String extractedName) {
    if (_registeredUserName != null && extractedName.isNotEmpty) {
      setState(() {
        _koshaNameMismatch = _registeredUserName != extractedName;
      });
    }
  }

  Future<void> _verifyKosha() async {
    if (_koshaFile == null) return;
    try {
      final response = await _apiService.verifyKosha(_koshaFile!.path);
      final data = response.data;
      if (data['success'] == true && data['data'] != null) {
        setState(() {
          _koshaVerified = data['data']['isValid'] == true;
          if (!_koshaVerified) {
            _warningMessage = 'KOSHA 이수증 검증 실패: ${data['data']['message'] ?? ''}';
          } else {
            _warningMessage = null;
          }
        });
      }
    } catch (e) {
      setState(() => _warningMessage = 'KOSHA 검증에 실패했습니다. 계속 진행할 수 있습니다.');
    }
  }

  // ========== Step 2: 건강검진 업로드 ==========

  Future<void> _uploadHealthCheck(File file) async {
    setState(() => _isOcrLoading = true);
    try {
      final response = await _apiService.uploadAndExtractDocument('HEALTH_CHECK', file.path);
      final data = response.data;
      if (data['success'] == true && data['data'] != null) {
        setState(() {
          _healthCheckFileKey = data['data']['fileKey'] as String?;
        });
      }
    } catch (e) {
      // 업로드 실패해도 로컬 파일은 유지
    } finally {
      setState(() => _isOcrLoading = false);
    }
  }

  // ========== Step 3: 고소작업차 서류 업로드 ==========

  bool _isVehicleRegOcrLoading = false;

  Future<void> _uploadEquipmentDocument(String docType, File file) async {
    if (docType == 'REGISTRATION') {
      setState(() => _isVehicleRegOcrLoading = true);
    }
    try {
      final response = await _apiService.uploadAndExtractDocument('EQUIPMENT_$docType', file.path);
      final data = response.data;
      if (data['success'] == true && data['data'] != null) {
        final fileKey = data['data']['fileKey'] as String?;
        final extracted = data['data']['extractedFields'] as Map<String, dynamic>? ?? {};

        setState(() {
          switch (docType) {
            case 'REGISTRATION':
              _vehicleRegistrationFileKey = fileKey;
              // OCR 결과로 장비 정보 자동입력
              if (extracted['vehicleNumber'] != null && _vehicleNumberController.text.isEmpty) {
                _vehicleNumberController.text = extracted['vehicleNumber'];
              }
              if (extracted['modelName'] != null && _equipmentModelController.text.isEmpty) {
                _equipmentModelController.text = extracted['modelName'];
              }
              if (extracted['productionYear'] != null && _productionYearController.text.isEmpty) {
                _productionYearController.text = extracted['productionYear'].toString();
              }
              if (extracted['registrationDate'] != null && _registrationDateController.text.isEmpty) {
                _registrationDateController.text = extracted['registrationDate'];
              }
              break;
            case 'INSURANCE':
              _insuranceFileKey = fileKey;
              break;
            case 'NDT':
              _ndtFileKey = fileKey;
              break;
            case 'SAFETY':
              _safetyInspectionFileKey = fileKey;
              break;
          }
        });
      }
    } catch (e) {
      debugPrint('[DriverRegistration] Equipment document upload failed: $e');
    } finally {
      if (docType == 'REGISTRATION') {
        setState(() => _isVehicleRegOcrLoading = false);
      }
    }
  }

  // ========== 등록 제출 ==========

  Future<void> _submitRegistration() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      // 1. 장비 공급사 정보 등록 (사업자번호, 면허번호가 있을 때만)
      if (_businessRegController.text.isNotEmpty || _driverLicenseController.text.isNotEmpty) {
        try {
          final driverResponse = await _apiService.registerDriver(
            businessRegNumber: _businessRegController.text,
            driverLicenseNumber: _driverLicenseController.text,
          );
          if (driverResponse.data['success'] != true) {
            // 이미 등록된 경우 등은 무시
          }
        } catch (e) {
          // 장비 공급사 등록 실패해도 계속 진행
        }
      }

      // 2. 사업자 정보 업데이트 (입력된 항목만)
      if (_businessRegController.text.isNotEmpty || _businessNameController.text.isNotEmpty || _driverLicenseController.text.isNotEmpty) {
        try {
          await _apiService.updateDriverInfo(
            businessRegistrationNumber: _businessRegController.text.isNotEmpty ? _businessRegController.text : null,
            businessName: _businessNameController.text.isNotEmpty ? _businessNameController.text : null,
            driverLicenseNumber: _driverLicenseController.text.isNotEmpty ? _driverLicenseController.text : null,
          );
        } catch (e) {
          // 업데이트 실패해도 계속 진행
        }
      }

      // 3. 서류 업로드 (fileKey 없는 것만)
      if (_businessRegImage != null && _businessRegFileKey == null) {
        try { await _apiService.uploadDocument('business_registration', _businessRegImage!); } catch (e) {}
      }
      if (_driverLicenseFile != null && _driverLicenseFileKey == null) {
        try { await _apiService.uploadDocument('driver_license', _driverLicenseFile!); } catch (e) {}
      }

      // 4. 장비 등록
      final isHighLiftTruck = _selectedEquipmentType == 'HIGH_LIFT_TRUCK';
      final vehicleOrSerialNumber = isHighLiftTruck
          ? _vehicleNumberController.text
          : _serialNumberController.text;

      if (vehicleOrSerialNumber.isNotEmpty || _equipmentModelController.text.isNotEmpty) {
        try {
          final equipmentResponse = await _apiService.registerEquipment(
            type: _selectedEquipmentType,
            model: _equipmentModelController.text,
            tonnage: double.tryParse(_equipmentTonnageController.text),
            vehicleNumber: vehicleOrSerialNumber, // 고소작업차면 차량번호, 고소작업대면 일련번호
            productionYear: int.tryParse(_productionYearController.text),
            registrationDate: _registrationDateController.text.isNotEmpty ? _registrationDateController.text : null,
          );

          if (equipmentResponse.data['success'] == true) {
            // 5. 장비 사진 업로드
            final equipmentId = equipmentResponse.data['data']['id'];
            for (final image in _equipmentImages) {
              try { await _apiService.uploadEquipmentImage(equipmentId, image); } catch (e) {}
            }
          }
        } catch (e) {
          // 장비 등록 실패해도 계속 진행
        }
      }

      // 6. 검증 데이터 제출 (fileKey가 있는 서류들)
      await _submitVerificationData();

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('등록이 완료되었습니다.'),
            backgroundColor: Colors.green,
          ),
        );
        Navigator.pop(context);
      }
    } catch (e) {
      setState(() => _errorMessage = e.toString().replaceAll('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _submitVerificationData() async {
    // 사업자등록증 - 이름 불일치 시 nameMismatch 플래그 전달
    if (_businessRegFileKey != null) {
      try {
        await _apiService.submitVerification('BUSINESS', {
          'businessNumber': _businessRegController.text,
          'businessName': _businessNameController.text,
          'representativeName': _representativeNameController.text,
          'startDate': _businessStartDateController.text,
        }, _businessRegFileKey, nameMismatch: _businessNameMismatch);
      } catch (e) {}
    }
    // 운전면허 - 이름 불일치 시 nameMismatch 플래그 전달
    if (_driverLicenseFileKey != null) {
      try {
        await _apiService.submitVerification('LICENSE', {
          'licenseNumber': _driverLicenseController.text,
          'name': _driverNameController.text,
          'birth': _driverBirthController.text,
        }, _driverLicenseFileKey, nameMismatch: _licenseNameMismatch);
      } catch (e) {}
    }
    // 화물운송 - 이름 불일치 시 nameMismatch 플래그 전달
    if (_cargoFileKey != null) {
      try {
        await _apiService.submitVerification('CARGO', {
          'lcnsNo': _cargoLcnsNoController.text,
          'name': _cargoNameController.text,
          'birth': _cargoBirthController.text,
        }, _cargoFileKey, nameMismatch: _cargoNameMismatch);
      } catch (e) {}
    }
    // KOSHA - 이름 불일치 시 nameMismatch 플래그 전달
    if (_koshaFileKey != null) {
      try {
        await _apiService.submitVerification('KOSHA', {
          'name': _koshaNameController.text,
          'birthDate': _koshaBirthController.text,
          'registrationNumber': _koshaRegNumberController.text,
          'completionDate': _koshaCompletionDateController.text,
          'institution': _koshaInstitutionController.text,
        }, _koshaFileKey, nameMismatch: _koshaNameMismatch);
      } catch (e) {}
    }
    // 건강검진
    if (_healthCheckFileKey != null) {
      try {
        await _apiService.submitVerification('HEALTH_CHECK', {}, _healthCheckFileKey);
      } catch (e) {}
    }

    // 고소작업차 서류 (검증 없이 파일만 업로드)
    if (_vehicleRegistrationFileKey != null) {
      try {
        await _apiService.submitVerification('EQUIPMENT_REGISTRATION', {}, _vehicleRegistrationFileKey);
      } catch (e) {}
    }
    if (_insuranceFileKey != null) {
      try {
        await _apiService.submitVerification('EQUIPMENT_INSURANCE', {}, _insuranceFileKey);
      } catch (e) {}
    }
    if (_ndtFileKey != null) {
      try {
        await _apiService.submitVerification('EQUIPMENT_NDT', {}, _ndtFileKey);
      } catch (e) {}
    }
    if (_safetyInspectionFileKey != null) {
      try {
        await _apiService.submitVerification('EQUIPMENT_SAFETY', {}, _safetyInspectionFileKey);
      } catch (e) {}
    }
  }

  bool _canProceedStep(int step) {
    // 모든 단계에서 자유롭게 다음으로 넘어갈 수 있음
    // 검증 여부와 관계없이 관리자가 직접 확인 후 승인 가능
    return true;
  }

  // ========== UI ==========

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('장비 공급사 등록 / 서류 관리'),
      ),
      body: Form(
        key: _formKey,
        child: Stepper(
          currentStep: _currentStep,
          onStepTapped: (step) {
            setState(() => _currentStep = step);
          },
          onStepContinue: () {
            if (_currentStep < 3) {
              if (_canProceedStep(_currentStep)) {
                setState(() => _currentStep++);
              } else {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('필수 항목을 입력해주세요'), backgroundColor: Colors.orange),
                );
              }
            } else {
              _submitRegistration();
            }
          },
          onStepCancel: () {
            if (_currentStep > 0) setState(() => _currentStep--);
          },
          controlsBuilder: (context, details) {
            return Padding(
              padding: const EdgeInsets.only(top: 16),
              child: Row(
                children: [
                  if (_currentStep < 3)
                    ElevatedButton(
                      onPressed: details.onStepContinue,
                      child: const Text('다음'),
                    )
                  else
                    ElevatedButton(
                      onPressed: _isLoading ? null : details.onStepContinue,
                      child: _isLoading
                          ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Text('등록 완료'),
                    ),
                  const SizedBox(width: 8),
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
            // Step 1: 사업자 정보
            Step(
              title: const Text('사업자 정보'),
              subtitle: _businessVerified
                  ? const Text('검증 완료', style: TextStyle(color: Colors.green))
                  : (_businessNameMismatch ? const Text('이름 불일치', style: TextStyle(color: Colors.orange)) : null),
              content: _buildBusinessStep(),
              isActive: _currentStep >= 0,
              state: _currentStep > 0 ? StepState.complete : StepState.indexed,
            ),

            // Step 2: 장비 공급사 서류
            Step(
              title: const Text('장비 공급사 정보 (면허/자격증)'),
              subtitle: _buildStep2Subtitle(),
              content: _buildDriverDocsStep(),
              isActive: _currentStep >= 1,
              state: _currentStep > 1 ? StepState.complete : StepState.indexed,
            ),

            // Step 3: 장비 정보
            Step(
              title: const Text('장비 정보'),
              content: _buildEquipmentStep(),
              isActive: _currentStep >= 2,
              state: _currentStep > 2 ? StepState.complete : StepState.indexed,
            ),

            // Step 4: 장비 사진 (선택)
            Step(
              title: const Text('장비 사진 (선택)'),
              subtitle: _equipmentImages.isNotEmpty
                  ? Text('${_equipmentImages.length}장 등록됨', style: const TextStyle(color: Colors.green))
                  : null,
              content: _buildEquipmentPhotoStep(),
              isActive: _currentStep >= 3,
            ),
          ],
        ),
      ),
    );
  }

  Widget? _buildStep2Subtitle() {
    final verified = <String>[];
    if (_licenseVerified) verified.add('면허');
    if (_cargoVerified) verified.add('화물');
    if (_koshaVerified) verified.add('이수증');
    if (verified.isEmpty) return null;
    return Text('${verified.join(', ')} 검증완료', style: const TextStyle(color: Colors.green));
  }

  // ========== Step 1: 사업자 정보 UI ==========

  Widget _buildBusinessStep() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 이름 불일치 경고 (최상단 우선 표시)
        if (_businessNameMismatch && _businessVerified)
          Container(
            margin: const EdgeInsets.only(bottom: 16),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.orange.shade50,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.orange.shade300),
            ),
            child: Row(
              children: [
                Icon(Icons.warning_amber_rounded, color: Colors.orange.shade700, size: 24),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '대표자명 불일치',
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          color: Colors.orange.shade800,
                          fontSize: 14,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '회원가입 시 등록한 이름($_registeredUserName)과 사업자등록증의 대표자명이 다릅니다.\n관리자 확인 후 승인됩니다.',
                        style: TextStyle(
                          color: Colors.orange.shade700,
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

        _buildDocumentUploader(
          title: '사업자등록증',
          file: _businessRegImage,
          isLoading: _isOcrLoading && _currentStep == 0,
          verified: _businessVerified && !_businessNameMismatch,
          onTap: () => _showFilePickerOptions((file) async {
            setState(() => _businessRegImage = file);
            await _extractBusinessRegistration(file);
          }),
        ),
        const SizedBox(height: 16),

        if (_warningMessage != null && _currentStep == 0 && !_businessNameMismatch)
          _buildWarningBanner(_warningMessage!),

        TextFormField(
          controller: _businessRegController,
          decoration: InputDecoration(
            labelText: '사업자등록번호 *',
            hintText: '123-45-67890 (10자리)',
            border: const OutlineInputBorder(),
            suffixIcon: _businessVerified ? const Icon(Icons.check_circle, color: Colors.green) : null,
          ),
          keyboardType: TextInputType.number,
          onChanged: (value) {
            // 값이 변경되면 검증 상태 리셋
            if (_businessVerified) {
              setState(() => _businessVerified = false);
            }
            _tryAutoVerifyBusiness();
          },
        ),
        const SizedBox(height: 16),

        TextFormField(
          controller: _businessNameController,
          decoration: const InputDecoration(
            labelText: '상호 (법인명)',
            hintText: '예: (주)홍길동건설',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 16),

        TextFormField(
          controller: _representativeNameController,
          decoration: InputDecoration(
            labelText: '대표자 성명 *',
            hintText: '사업자등록증에 기재된 대표자명',
            border: const OutlineInputBorder(),
            suffixIcon: _businessNameMismatch
                ? const Icon(Icons.warning, color: Colors.orange)
                : (_representativeNameController.text == _registeredUserName && _registeredUserName != null
                    ? const Icon(Icons.check_circle, color: Colors.green)
                    : null),
          ),
          onChanged: (value) {
            _checkBusinessNameMatch(value);
            _tryAutoVerifyBusiness();
          },
        ),
        if (_businessNameMismatch)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text(
              '⚠️ 회원가입 시 입력한 이름과 다릅니다. 관리자 확인이 필요합니다.',
              style: TextStyle(fontSize: 12, color: Colors.orange.shade700),
            ),
          ),
        const SizedBox(height: 16),

        TextFormField(
          controller: _businessStartDateController,
          decoration: const InputDecoration(
            labelText: '개업일자 *',
            hintText: '20200101 (YYYYMMDD 8자리)',
            border: OutlineInputBorder(),
          ),
          keyboardType: TextInputType.number,
          onChanged: (_) => _tryAutoVerifyBusiness(),
        ),
        const SizedBox(height: 12),

        // 수동 검증 버튼 (자동검증이 안 될 때 사용)
        if (!_businessVerified)
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: _verifyBusinessNumber,
              icon: const Icon(Icons.verified_user),
              label: const Text('사업자등록번호 검증'),
              style: OutlinedButton.styleFrom(
                foregroundColor: Colors.blue,
                side: const BorderSide(color: Colors.blue),
              ),
            ),
          ),
        if (_businessVerified && !_businessNameMismatch)
          Container(
            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 12),
            decoration: BoxDecoration(
              color: Colors.green.shade50,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.green.shade200),
            ),
            child: Row(
              children: [
                Icon(Icons.check_circle, color: Colors.green.shade700, size: 20),
                const SizedBox(width: 8),
                Text('사업자등록번호 검증 완료', style: TextStyle(color: Colors.green.shade700)),
              ],
            ),
          ),
        if (_businessVerified && _businessNameMismatch)
          Container(
            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 12),
            decoration: BoxDecoration(
              color: Colors.orange.shade50,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.orange.shade300),
            ),
            child: Row(
              children: [
                Icon(Icons.warning_amber_rounded, color: Colors.orange.shade700, size: 20),
                const SizedBox(width: 8),
                Text('검증완료 (이름 불일치 - 관리자 확인 필요)', style: TextStyle(color: Colors.orange.shade700, fontSize: 13)),
              ],
            ),
          ),
        const SizedBox(height: 16),

        TextFormField(
          controller: _businessAddressController,
          decoration: const InputDecoration(
            labelText: '사업장 소재지',
            hintText: '예: 서울특별시 강남구 테헤란로 123',
            border: OutlineInputBorder(),
          ),
          maxLines: 2,
        ),
        const SizedBox(height: 16),

        TextFormField(
          controller: _businessTypeController,
          decoration: const InputDecoration(
            labelText: '업태 / 종목',
            hintText: '예: 건설업 / 일반건설업',
            border: OutlineInputBorder(),
          ),
        ),
      ],
    );
  }

  // ========== Step 2: 장비 공급사 서류 UI ==========

  Widget _buildDriverDocsStep() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (_warningMessage != null && _currentStep == 1)
          _buildWarningBanner(_warningMessage!),

        // --- 운전면허 ---
        _buildDocSection(
          icon: Icons.credit_card,
          title: '운전면허증',
          verified: _licenseVerified,
          child: Column(
            children: [
              _buildDocumentUploader(
                title: '운전면허증 사진/파일',
                file: _driverLicenseFile,
                isLoading: _isLicenseOcrLoading,
                verified: _licenseVerified,
                onTap: () => _showFilePickerOptions((file) async {
                  setState(() => _driverLicenseFile = file);
                  await _extractDriverLicense(file);
                }, documentType: 'LICENSE'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _driverLicenseController,
                decoration: InputDecoration(
                  labelText: '운전면허번호 *',
                  hintText: '00-00-000000-00',
                  border: const OutlineInputBorder(),
                  suffixIcon: _licenseVerified ? const Icon(Icons.check_circle, color: Colors.green) : null,
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _driverNameController,
                decoration: InputDecoration(
                  labelText: '성명 *',
                  border: const OutlineInputBorder(),
                  suffixIcon: _licenseNameMismatch
                      ? const Icon(Icons.warning, color: Colors.orange)
                      : (_driverNameController.text == _registeredUserName && _registeredUserName != null
                          ? const Icon(Icons.check_circle, color: Colors.green)
                          : null),
                ),
                onChanged: (value) => _checkLicenseNameMatch(value),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _driverBirthController,
                decoration: const InputDecoration(labelText: '생년월일', hintText: 'YYYYMMDD', border: OutlineInputBorder()),
                keyboardType: TextInputType.number,
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _selectedLicenseType,
                decoration: const InputDecoration(labelText: '면허 종별', border: OutlineInputBorder()),
                items: _licenseTypes.entries.map((e) => DropdownMenuItem(value: e.key, child: Text(e.value))).toList(),
                onChanged: (value) {
                  if (value != null) setState(() => _selectedLicenseType = value);
                },
              ),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: (_driverLicenseController.text.isNotEmpty && _driverNameController.text.isNotEmpty)
                      ? _verifyDriverLicense
                      : null,
                  icon: const Icon(Icons.verified_user, size: 18),
                  label: const Text('면허 재검증'),
                ),
              ),
            ],
          ),
        ),

        const SizedBox(height: 16),

        // --- 화물운송자격증 ---
        _buildDocSection(
          icon: Icons.local_shipping,
          title: '화물운송자격증',
          verified: _cargoVerified,
          child: Column(
            children: [
              _buildDocumentUploader(
                title: '화물운송자격증 사진/파일',
                file: _cargoFile,
                isLoading: _isCargoOcrLoading,
                verified: _cargoVerified,
                onTap: () => _showFilePickerOptions((file) async {
                  setState(() => _cargoFile = file);
                  await _extractCargoLicense(file);
                }, documentType: 'CARGO'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _cargoLcnsNoController,
                decoration: InputDecoration(
                  labelText: '자격증 번호',
                  border: const OutlineInputBorder(),
                  suffixIcon: _cargoVerified ? const Icon(Icons.check_circle, color: Colors.green) : null,
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _cargoNameController,
                decoration: InputDecoration(
                  labelText: '성명',
                  border: const OutlineInputBorder(),
                  suffixIcon: _cargoNameMismatch
                      ? const Icon(Icons.warning, color: Colors.orange)
                      : (_cargoNameController.text == _registeredUserName && _registeredUserName != null
                          ? const Icon(Icons.check_circle, color: Colors.green)
                          : null),
                ),
                onChanged: (value) => _checkCargoNameMatch(value),
              ),
              if (_cargoNameMismatch)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                    '⚠️ 회원가입 시 입력한 이름과 다릅니다. 관리자 확인이 필요합니다.',
                    style: TextStyle(fontSize: 12, color: Colors.orange.shade700),
                  ),
                ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _cargoBirthController,
                decoration: const InputDecoration(labelText: '생년월일', hintText: 'YYYYMMDD', border: OutlineInputBorder()),
                keyboardType: TextInputType.number,
              ),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: (_cargoLcnsNoController.text.isNotEmpty && _cargoNameController.text.isNotEmpty && _cargoBirthController.text.isNotEmpty)
                      ? _verifyCargoLicense
                      : null,
                  icon: const Icon(Icons.verified_user, size: 18),
                  label: const Text('화물운송 재검증'),
                ),
              ),
            ],
          ),
        ),

        const SizedBox(height: 16),

        // --- KOSHA 이수증 ---
        _buildDocSection(
          icon: Icons.school,
          title: '안전교육 이수증 (KOSHA)',
          verified: _koshaVerified,
          child: Column(
            children: [
              _buildDocumentUploader(
                title: '이수증 사진/파일',
                file: _koshaFile,
                isLoading: _isKoshaOcrLoading,
                verified: _koshaVerified,
                onTap: () => _showFilePickerOptions((file) async {
                  setState(() => _koshaFile = file);
                  await _extractKosha(file);
                }),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _koshaNameController,
                decoration: InputDecoration(
                  labelText: '성명',
                  border: const OutlineInputBorder(),
                  suffixIcon: _koshaNameMismatch
                      ? const Icon(Icons.warning, color: Colors.orange)
                      : (_koshaNameController.text == _registeredUserName && _registeredUserName != null
                          ? const Icon(Icons.check_circle, color: Colors.green)
                          : null),
                ),
                onChanged: (value) => _checkKoshaNameMatch(value),
              ),
              if (_koshaNameMismatch)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                    '⚠️ 회원가입 시 입력한 이름과 다릅니다. 관리자 확인이 필요합니다.',
                    style: TextStyle(fontSize: 12, color: Colors.orange.shade700),
                  ),
                ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _koshaBirthController,
                decoration: const InputDecoration(labelText: '생년월일', hintText: 'YYYY.MM.DD', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _koshaRegNumberController,
                decoration: const InputDecoration(labelText: '등록번호', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _koshaCompletionDateController,
                decoration: const InputDecoration(labelText: '이수일자', hintText: 'YYYY.MM.DD', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _koshaInstitutionController,
                decoration: const InputDecoration(labelText: '교육기관', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: _koshaFile != null ? _verifyKosha : null,
                  icon: const Icon(Icons.verified_user, size: 18),
                  label: const Text('이수증 재검증'),
                ),
              ),
            ],
          ),
        ),

        const SizedBox(height: 16),

        // --- 건강검진 ---
        _buildDocSection(
          icon: Icons.health_and_safety,
          title: '건강검진 결과서',
          verified: _healthCheckFileKey != null,
          child: _buildDocumentUploader(
            title: '건강검진 결과서 사진/파일',
            file: _healthCheckFile,
            isLoading: false,
            verified: _healthCheckFileKey != null,
            onTap: () => _showFilePickerOptions((file) async {
              setState(() => _healthCheckFile = file);
              await _uploadHealthCheck(file);
            }),
          ),
        ),
      ],
    );
  }

  // ========== Step 3: 장비 정보 UI ==========

  Widget _buildEquipmentStep() {
    final isHighLiftTruck = _selectedEquipmentType == 'HIGH_LIFT_TRUCK';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 장비 종류 선택
        DropdownButtonFormField<String>(
          value: _selectedEquipmentType,
          decoration: const InputDecoration(labelText: '장비 종류 *', border: OutlineInputBorder()),
          items: _equipmentTypes.entries.map((e) => DropdownMenuItem(value: e.key, child: Text(e.value))).toList(),
          onChanged: (value) {
            if (value != null) setState(() => _selectedEquipmentType = value);
          },
        ),
        const SizedBox(height: 16),

        // 고소작업차: 자동차 등록증 (장비 종류 바로 밑)
        if (isHighLiftTruck) ...[
          _buildEquipmentDocUploader(
            title: '자동차 등록증',
            icon: Icons.directions_car,
            file: _vehicleRegistrationFile,
            fileKey: _vehicleRegistrationFileKey,
            isLoading: _isVehicleRegOcrLoading,
            onTap: () => _showFilePickerOptions((file) {
              setState(() => _vehicleRegistrationFile = file);
              _uploadEquipmentDocument('REGISTRATION', file);
            }),
          ),
          if (_isVehicleRegOcrLoading)
            const Padding(
              padding: EdgeInsets.only(top: 8),
              child: Text('자동차 등록증 분석 중... 차량번호, 연식 등이 자동 입력됩니다.', style: TextStyle(fontSize: 12, color: Colors.blue)),
            ),
          const SizedBox(height: 16),
        ],

        // 모델명
        TextFormField(
          controller: _equipmentModelController,
          decoration: const InputDecoration(labelText: '모델명', hintText: '예: JLG 1930ES', border: OutlineInputBorder()),
        ),
        const SizedBox(height: 16),

        // 톤수/작업높이
        TextFormField(
          controller: _equipmentTonnageController,
          decoration: const InputDecoration(labelText: '톤수 / 작업높이', hintText: '예: 15 (톤 또는 미터)', border: OutlineInputBorder()),
          keyboardType: TextInputType.number,
        ),
        const SizedBox(height: 16),

        // 고소작업차: 차량번호 + 서류
        if (isHighLiftTruck) ...[
          TextFormField(
            controller: _vehicleNumberController,
            decoration: const InputDecoration(labelText: '차량번호', hintText: '예: 12가 3456', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 16),

          // 차량 연식과 등록일
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _productionYearController,
                  decoration: const InputDecoration(
                    labelText: '차량 연식',
                    hintText: '예: 2023',
                    border: OutlineInputBorder(),
                  ),
                  keyboardType: TextInputType.number,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: TextFormField(
                  controller: _registrationDateController,
                  decoration: const InputDecoration(
                    labelText: '최초 등록일',
                    hintText: '예: 2023-04-20',
                    border: OutlineInputBorder(),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),

          const Divider(),
          const SizedBox(height: 8),
          const Text(
            '고소작업차 관련 서류',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 4),
          Text(
            '사진 또는 파일로 업로드할 수 있습니다.',
            style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
          ),
          const SizedBox(height: 16),

          // 보험
          _buildEquipmentDocUploader(
            title: '보험 증서',
            icon: Icons.security,
            file: _insuranceFile,
            fileKey: _insuranceFileKey,
            onTap: () => _showFilePickerOptions((file) {
              setState(() => _insuranceFile = file);
              _uploadEquipmentDocument('INSURANCE', file);
            }),
          ),
          const SizedBox(height: 12),

          // 비파괴 검사
          _buildEquipmentDocUploader(
            title: '비파괴 검사 성적서',
            icon: Icons.science,
            file: _ndtFile,
            fileKey: _ndtFileKey,
            onTap: () => _showFilePickerOptions((file) {
              setState(() => _ndtFile = file);
              _uploadEquipmentDocument('NDT', file);
            }),
          ),
          const SizedBox(height: 12),

          // 안전점검
          _buildEquipmentDocUploader(
            title: '안전점검 확인서',
            icon: Icons.verified_user,
            file: _safetyInspectionFile,
            fileKey: _safetyInspectionFileKey,
            onTap: () => _showFilePickerOptions((file) {
              setState(() => _safetyInspectionFile = file);
              _uploadEquipmentDocument('SAFETY', file);
            }),
          ),
        ],

        // 고소작업대: 일련번호만
        if (!isHighLiftTruck) ...[
          TextFormField(
            controller: _serialNumberController,
            decoration: const InputDecoration(
              labelText: '일련번호',
              hintText: '장비 일련번호를 입력하세요',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.blue.shade50,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.blue.shade200),
            ),
            child: Row(
              children: [
                Icon(Icons.info_outline, color: Colors.blue.shade700, size: 20),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '고소작업대는 별도 서류가 필요하지 않습니다.',
                    style: TextStyle(fontSize: 13, color: Colors.blue.shade800),
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildEquipmentDocUploader({
    required String title,
    required IconData icon,
    required File? file,
    required String? fileKey,
    required VoidCallback onTap,
    bool isLoading = false,
  }) {
    final hasFile = file != null;
    final isUploaded = fileKey != null;

    if (isLoading) {
      return Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          border: Border.all(color: Colors.blue.shade300),
          borderRadius: BorderRadius.circular(12),
          color: Colors.blue.shade50,
        ),
        child: Row(
          children: [
            const SizedBox(
              width: 24,
              height: 24,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
            const SizedBox(width: 12),
            Text('분석 중...', style: TextStyle(color: Colors.blue.shade700)),
          ],
        ),
      );
    }

    final isImage = hasFile && (file.path.endsWith('.jpg') || file.path.endsWith('.jpeg') || file.path.endsWith('.png') || file.path.endsWith('.heic'));

    // 이미지가 있으면 미리보기 표시
    if (hasFile && isImage) {
      return GestureDetector(
        onTap: () => _showDocumentImageViewer(file, title, onTap),
        child: Container(
          decoration: BoxDecoration(
            border: Border.all(
              color: isUploaded ? Colors.green.shade400 : Colors.blue.shade300,
              width: isUploaded ? 2 : 1,
            ),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Column(
            children: [
              // 헤더
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                child: Row(
                  children: [
                    Icon(icon, color: isUploaded ? Colors.green : Colors.blue, size: 20),
                    const SizedBox(width: 8),
                    Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                    const Spacer(),
                    if (isUploaded)
                      const Icon(Icons.check_circle, color: Colors.green, size: 20)
                    else
                      Icon(Icons.cloud_upload, color: Colors.blue.shade400, size: 20),
                  ],
                ),
              ),
              // 이미지 미리보기
              ClipRRect(
                borderRadius: const BorderRadius.only(
                  bottomLeft: Radius.circular(12),
                  bottomRight: Radius.circular(12),
                ),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 200),
                  child: Stack(
                    alignment: Alignment.bottomCenter,
                    children: [
                      Image.file(file, fit: BoxFit.contain, width: double.infinity),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        color: Colors.black54,
                        child: const Text(
                          '탭하여 크게 보기',
                          style: TextStyle(color: Colors.white, fontSize: 11),
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      );
    }

    // PDF이거나 파일 없을 때 → 기존 스타일 (제목만)
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          border: Border.all(
            color: isUploaded ? Colors.green.shade400 : (hasFile ? Colors.blue.shade300 : Colors.grey.shade300),
            width: isUploaded ? 2 : 1,
          ),
          borderRadius: BorderRadius.circular(12),
          color: hasFile ? Colors.grey.shade50 : null,
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: isUploaded ? Colors.green.shade100 : Colors.grey.shade100,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(icon, color: isUploaded ? Colors.green : Colors.grey.shade600, size: 24),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                  const SizedBox(height: 2),
                  if (hasFile)
                    Text(
                      file.path.split('/').last,
                      style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
                      overflow: TextOverflow.ellipsis,
                    )
                  else
                    Text(
                      '탭하여 업로드',
                      style: TextStyle(fontSize: 12, color: Colors.grey.shade500),
                    ),
                ],
              ),
            ),
            if (isUploaded)
              const Icon(Icons.check_circle, color: Colors.green, size: 22)
            else if (hasFile)
              Icon(Icons.cloud_upload, color: Colors.blue.shade400, size: 22)
            else
              Icon(Icons.add_photo_alternate, color: Colors.grey.shade400, size: 22),
          ],
        ),
      ),
    );
  }

  // ========== Step 4: 장비 사진 UI ==========

  Widget _buildEquipmentPhotoStep() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 안내 문구
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.blue.shade50,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: Colors.blue.shade200),
          ),
          child: Row(
            children: [
              Icon(Icons.info_outline, color: Colors.blue.shade700, size: 20),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  '내 장비 사진을 자유롭게 등록하세요. (선택사항, 최대 5장)',
                  style: TextStyle(fontSize: 13, color: Colors.blue.shade800),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // 사진 그리드
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 3,
            crossAxisSpacing: 8,
            mainAxisSpacing: 8,
          ),
          itemCount: _equipmentImages.length + (_equipmentImages.length < 5 ? 1 : 0),
          itemBuilder: (context, index) {
            if (index == _equipmentImages.length) {
              return _buildAddPhotoButton();
            }
            return _buildPhotoTile(index);
          },
        ),

        if (_errorMessage != null) ...[
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: Colors.red.shade50, borderRadius: BorderRadius.circular(8)),
            child: Text(_errorMessage!, style: TextStyle(color: Colors.red.shade900)),
          ),
        ],
      ],
    );
  }

  Widget _buildPhotoTile(int index) {
    return Stack(
      fit: StackFit.expand,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: Image.file(
            _equipmentImages[index],
            fit: BoxFit.cover,
          ),
        ),
        Positioned(
          top: 4,
          right: 4,
          child: GestureDetector(
            onTap: () => setState(() => _equipmentImages.removeAt(index)),
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: Colors.black.withOpacity(0.6),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.close, size: 16, color: Colors.white),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildAddPhotoButton() {
    return InkWell(
      onTap: () => _showImagePickerOptions(),
      borderRadius: BorderRadius.circular(8),
      child: Container(
        decoration: BoxDecoration(
          border: Border.all(color: Colors.grey.shade400, style: BorderStyle.solid),
          borderRadius: BorderRadius.circular(8),
          color: Colors.grey.shade50,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.add_photo_alternate, size: 32, color: Colors.grey.shade600),
            const SizedBox(height: 4),
            Text(
              '사진 추가',
              style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
            ),
          ],
        ),
      ),
    );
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
                _pickImage(ImageSource.camera, (file) {
                  setState(() => _equipmentImages.add(file));
                });
              },
            ),
            ListTile(
              leading: const Icon(Icons.photo_library),
              title: const Text('갤러리에서 선택'),
              onTap: () {
                Navigator.pop(context);
                _pickImageFromGalleryWithCrop((file) {
                  setState(() => _equipmentImages.add(file));
                });
              },
            ),
          ],
        ),
      ),
    );
  }

  // ========== 공통 위젯 ==========

  Widget _buildDocSection({
    required IconData icon,
    required String title,
    required bool verified,
    required Widget child,
  }) {
    return Container(
      decoration: BoxDecoration(
        border: Border.all(color: verified ? Colors.green.shade300 : Colors.grey.shade300),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          initiallyExpanded: !verified,
          leading: Icon(icon, color: verified ? Colors.green : Colors.grey.shade600),
          title: Row(
            children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
              if (verified) ...[
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: Colors.green.shade100,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Text('검증완료', style: TextStyle(fontSize: 11, color: Colors.green)),
                ),
              ],
            ],
          ),
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
              child: child,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildWarningBanner(String message) {
    return Container(
      padding: const EdgeInsets.all(12),
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: Colors.orange.shade50,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.orange.shade200),
      ),
      child: Row(
        children: [
          Icon(Icons.warning_amber, color: Colors.orange.shade700),
          const SizedBox(width: 8),
          Expanded(
            child: Text(message, style: TextStyle(color: Colors.orange.shade900, fontSize: 13)),
          ),
        ],
      ),
    );
  }

  Widget _buildDocumentUploader({
    required String title,
    required File? file,
    required VoidCallback onTap,
    bool isLoading = false,
    bool verified = false,
  }) {
    final isImage = file != null && (file.path.endsWith('.jpg') || file.path.endsWith('.jpeg') || file.path.endsWith('.png') || file.path.endsWith('.heic'));
    final isPdf = file != null && file.path.endsWith('.pdf');
    final fileName = file?.path.split('/').last ?? '';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        GestureDetector(
          onTap: isLoading
              ? null
              : (file != null && isImage)
                  ? () => _showDocumentImageViewer(file, title, onTap)
                  : onTap,
          child: Container(
            constraints: (file != null && isImage)
                ? const BoxConstraints(minHeight: 100, maxHeight: 250)
                : BoxConstraints(
                    minHeight: file != null ? 80 : 120,
                    maxHeight: file != null ? 80 : 120,
                  ),
            width: double.infinity,
            decoration: BoxDecoration(
              border: Border.all(
                color: verified ? Colors.green : Colors.grey.shade400,
                width: verified ? 2 : 1,
              ),
              borderRadius: BorderRadius.circular(8),
              color: file != null ? Colors.grey.shade50 : null,
            ),
            child: isLoading
                ? const Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        CircularProgressIndicator(),
                        SizedBox(height: 8),
                        Text('OCR 분석 중...', style: TextStyle(color: Colors.grey, fontSize: 13)),
                      ],
                    ),
                  )
                : file != null
                    ? isImage
                        ? ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: Stack(
                              alignment: Alignment.bottomCenter,
                              children: [
                                Image.file(file, fit: BoxFit.contain, width: double.infinity),
                                Container(
                                  width: double.infinity,
                                  padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 8),
                                  decoration: const BoxDecoration(
                                    color: Colors.black54,
                                    borderRadius: BorderRadius.only(
                                      bottomLeft: Radius.circular(8),
                                      bottomRight: Radius.circular(8),
                                    ),
                                  ),
                                  child: const Text(
                                    '탭하여 크게 보기',
                                    style: TextStyle(color: Colors.white, fontSize: 11),
                                    textAlign: TextAlign.center,
                                  ),
                                ),
                              ],
                            ),
                          )
                        : Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(isPdf ? Icons.picture_as_pdf : Icons.insert_drive_file, size: 36, color: isPdf ? Colors.red : Colors.blue),
                              const SizedBox(width: 12),
                              Flexible(
                                child: Column(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(fileName, style: const TextStyle(fontSize: 13), overflow: TextOverflow.ellipsis),
                                    const Text('탭하여 다시 선택', style: TextStyle(color: Colors.grey, fontSize: 11)),
                                  ],
                                ),
                              ),
                            ],
                          )
                    : Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.upload_file, size: 36, color: Colors.grey.shade500),
                          const SizedBox(height: 6),
                          Text('사진 촬영 / 갤러리 / 파일', style: TextStyle(color: Colors.grey.shade600, fontSize: 13)),
                          const SizedBox(height: 2),
                          Text('탭하여 서류를 업로드하세요', style: TextStyle(color: Colors.grey.shade400, fontSize: 11)),
                        ],
                      ),
          ),
        ),
      ],
    );
  }
}
