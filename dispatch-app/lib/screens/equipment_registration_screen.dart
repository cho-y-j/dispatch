import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:file_picker/file_picker.dart';
import 'package:image_cropper/image_cropper.dart';
import '../services/api_service.dart';

class EquipmentRegistrationScreen extends StatefulWidget {
  const EquipmentRegistrationScreen({super.key});

  @override
  State<EquipmentRegistrationScreen> createState() => _EquipmentRegistrationScreenState();
}

class _EquipmentRegistrationScreenState extends State<EquipmentRegistrationScreen> {
  final ApiService _apiService = ApiService();
  bool _isLoading = false;
  String? _errorMessage;

  // 장비 정보
  String _selectedEquipmentType = 'HIGH_LIFT_TRUCK';
  final _equipmentModelController = TextEditingController();
  final _equipmentTonnageController = TextEditingController();
  final _vehicleNumberController = TextEditingController();
  final _serialNumberController = TextEditingController();

  // 고소작업차 전용
  File? _vehicleRegistrationFile;
  String? _vehicleRegistrationFileKey;
  final _productionYearController = TextEditingController();
  final _registrationDateController = TextEditingController();
  File? _insuranceFile;
  String? _insuranceFileKey;
  File? _ndtFile;
  String? _ndtFileKey;
  File? _safetyInspectionFile;
  String? _safetyInspectionFileKey;
  bool _isVehicleRegOcrLoading = false;

  // 장비 사진
  final List<File> _equipmentImages = [];

  final Map<String, String> _equipmentTypes = {
    'HIGH_LIFT_TRUCK': '고소작업차',
    'AERIAL_PLATFORM': '고소작업대',
  };

  @override
  void dispose() {
    _equipmentModelController.dispose();
    _equipmentTonnageController.dispose();
    _vehicleNumberController.dispose();
    _serialNumberController.dispose();
    _productionYearController.dispose();
    _registrationDateController.dispose();
    super.dispose();
  }

  // ========== 제출 ==========

  Future<void> _submit() async {
    final isHighLiftTruck = _selectedEquipmentType == 'HIGH_LIFT_TRUCK';
    final vehicleOrSerialNumber = isHighLiftTruck
        ? _vehicleNumberController.text
        : _serialNumberController.text;

    if (vehicleOrSerialNumber.isEmpty && _equipmentModelController.text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('장비 정보를 입력해주세요'), backgroundColor: Colors.orange),
      );
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final equipmentResponse = await _apiService.registerEquipment(
        type: _selectedEquipmentType,
        model: _equipmentModelController.text,
        tonnage: double.tryParse(_equipmentTonnageController.text),
        vehicleNumber: vehicleOrSerialNumber,
        productionYear: int.tryParse(_productionYearController.text),
        registrationDate: _registrationDateController.text.isNotEmpty ? _registrationDateController.text : null,
      );

      if (equipmentResponse.data['success'] == true) {
        final equipmentId = equipmentResponse.data['data']['id'];

        // 장비 사진 업로드
        for (final image in _equipmentImages) {
          try { await _apiService.uploadEquipmentImage(equipmentId, image); } catch (e) {}
        }

        // 서류 검증 제출
        if (_vehicleRegistrationFileKey != null) {
          try { await _apiService.submitVerification('EQUIPMENT_REGISTRATION', {}, _vehicleRegistrationFileKey); } catch (e) {}
        }
        if (_insuranceFileKey != null) {
          try { await _apiService.submitVerification('EQUIPMENT_INSURANCE', {}, _insuranceFileKey); } catch (e) {}
        }
        if (_ndtFileKey != null) {
          try { await _apiService.submitVerification('EQUIPMENT_NDT', {}, _ndtFileKey); } catch (e) {}
        }
        if (_safetyInspectionFileKey != null) {
          try { await _apiService.submitVerification('EQUIPMENT_SAFETY', {}, _safetyInspectionFileKey); } catch (e) {}
        }
      }

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('장비 등록이 완료되었습니다'), backgroundColor: Colors.green),
        );
        Navigator.pop(context);
      }
    } catch (e) {
      setState(() => _errorMessage = e.toString().replaceAll('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  // ========== 서류 업로드 ==========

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
      debugPrint('[EquipmentRegistration] Document upload failed: $e');
    } finally {
      if (docType == 'REGISTRATION') {
        setState(() => _isVehicleRegOcrLoading = false);
      }
    }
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

  Future<void> _pickFile(Function(File) onPicked) async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['jpg', 'jpeg', 'png', 'pdf', 'heic'],
    );
    if (result != null && result.files.single.path != null) {
      onPicked(File(result.files.single.path!));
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
                  child: Center(child: Image.file(file, fit: BoxFit.contain)),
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
                  child: Center(child: Image.file(file, fit: BoxFit.contain)),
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
          ),
          IOSUiSettings(title: '이미지 자르기'),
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

  void _showFilePickerOptions(Function(File) onPicked) {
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
                _pickImage(ImageSource.camera, onPicked);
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

  // ========== UI ==========

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('장비 등록')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // 장비 정보 섹션
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('장비 정보', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 16),
                    _buildEquipmentForm(),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),

            // 장비 사진 섹션
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('장비 사진 (선택)', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 8),
                    _buildEquipmentPhotoSection(),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),

            if (_errorMessage != null)
              Container(
                margin: const EdgeInsets.only(bottom: 16),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: Colors.red.shade50, borderRadius: BorderRadius.circular(8)),
                child: Text(_errorMessage!, style: TextStyle(color: Colors.red.shade900)),
              ),

            // 등록 버튼
            ElevatedButton(
              onPressed: _isLoading ? null : _submit,
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 16),
                backgroundColor: Theme.of(context).primaryColor,
                foregroundColor: Colors.white,
              ),
              child: _isLoading
                  ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : const Text('장비 등록', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            ),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  Widget _buildEquipmentForm() {
    final isHighLiftTruck = _selectedEquipmentType == 'HIGH_LIFT_TRUCK';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DropdownButtonFormField<String>(
          value: _selectedEquipmentType,
          decoration: const InputDecoration(labelText: '장비 종류 *', border: OutlineInputBorder()),
          items: _equipmentTypes.entries.map((e) => DropdownMenuItem(value: e.key, child: Text(e.value))).toList(),
          onChanged: (value) {
            if (value != null) setState(() => _selectedEquipmentType = value);
          },
        ),
        const SizedBox(height: 16),

        // 고소작업차: 자동차 등록증
        if (isHighLiftTruck) ...[
          _buildDocUploader(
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

        TextFormField(
          controller: _equipmentModelController,
          decoration: const InputDecoration(labelText: '모델명', hintText: '예: JLG 1930ES', border: OutlineInputBorder()),
        ),
        const SizedBox(height: 16),

        TextFormField(
          controller: _equipmentTonnageController,
          decoration: const InputDecoration(labelText: '톤수 / 작업높이', hintText: '예: 15 (톤 또는 미터)', border: OutlineInputBorder()),
          keyboardType: TextInputType.number,
        ),
        const SizedBox(height: 16),

        if (isHighLiftTruck) ...[
          TextFormField(
            controller: _vehicleNumberController,
            decoration: const InputDecoration(labelText: '차량번호', hintText: '예: 12가 3456', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 16),

          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _productionYearController,
                  decoration: const InputDecoration(labelText: '차량 연식', hintText: '예: 2023', border: OutlineInputBorder()),
                  keyboardType: TextInputType.number,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: TextFormField(
                  controller: _registrationDateController,
                  decoration: const InputDecoration(labelText: '최초 등록일', hintText: '예: 2023-04-20', border: OutlineInputBorder()),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),

          const Divider(),
          const SizedBox(height: 8),
          const Text('고소작업차 관련 서류', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          const SizedBox(height: 4),
          Text('사진 또는 파일로 업로드할 수 있습니다.', style: TextStyle(fontSize: 12, color: Colors.grey.shade600)),
          const SizedBox(height: 16),

          _buildDocUploader(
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

          _buildDocUploader(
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

          _buildDocUploader(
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

        if (!isHighLiftTruck) ...[
          TextFormField(
            controller: _serialNumberController,
            decoration: const InputDecoration(labelText: '일련번호', hintText: '장비 일련번호를 입력하세요', border: OutlineInputBorder()),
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
                  child: Text('고소작업대는 별도 서류가 필요하지 않습니다.', style: TextStyle(fontSize: 13, color: Colors.blue.shade800)),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildDocUploader({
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
            const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2)),
            const SizedBox(width: 12),
            Text('분석 중...', style: TextStyle(color: Colors.blue.shade700)),
          ],
        ),
      );
    }

    final isImage = hasFile && (file.path.endsWith('.jpg') || file.path.endsWith('.jpeg') || file.path.endsWith('.png') || file.path.endsWith('.heic'));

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
                        child: const Text('탭하여 크게 보기', style: TextStyle(color: Colors.white, fontSize: 11), textAlign: TextAlign.center),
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
                  Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                  const SizedBox(height: 2),
                  if (hasFile)
                    Text(file.path.split('/').last, style: TextStyle(fontSize: 12, color: Colors.grey.shade600), overflow: TextOverflow.ellipsis)
                  else
                    Text('탭하여 업로드', style: TextStyle(fontSize: 12, color: Colors.grey.shade500)),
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

  Widget _buildEquipmentPhotoSection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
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
                child: Text('내 장비 사진을 자유롭게 등록하세요. (최대 5장)', style: TextStyle(fontSize: 13, color: Colors.blue.shade800)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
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
              return InkWell(
                onTap: _showImagePickerOptions,
                borderRadius: BorderRadius.circular(8),
                child: Container(
                  decoration: BoxDecoration(
                    border: Border.all(color: Colors.grey.shade400),
                    borderRadius: BorderRadius.circular(8),
                    color: Colors.grey.shade50,
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.add_photo_alternate, size: 32, color: Colors.grey.shade600),
                      const SizedBox(height: 4),
                      Text('사진 추가', style: TextStyle(fontSize: 12, color: Colors.grey.shade600)),
                    ],
                  ),
                ),
              );
            }
            return Stack(
              fit: StackFit.expand,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: Image.file(_equipmentImages[index], fit: BoxFit.cover),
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
          },
        ),
      ],
    );
  }
}
