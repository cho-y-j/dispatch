import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:image_picker/image_picker.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';

class MyVehicleScreen extends StatefulWidget {
  const MyVehicleScreen({super.key});

  @override
  State<MyVehicleScreen> createState() => _MyVehicleScreenState();
}

class _MyVehicleScreenState extends State<MyVehicleScreen> {
  final ApiService _apiService = ApiService();
  List<Map<String, dynamic>> _equipments = [];
  List<Map<String, dynamic>> _members = [];
  bool _isLoading = true;
  String? _error;

  static const Map<String, String> equipmentTypes = {
    'HIGH_LIFT_TRUCK': '고소작업차',
    'AERIAL_PLATFORM': '고소작업대',
  };

  static const List<String> truckTonnageOptions = [
    '1톤 (12미터)',
    '2.5톤 (18미터)',
    '3.5톤 (23미터)',
    '5톤 (40미터)',
    '16톤이상',
  ];

  static const List<int> platformHeightOptions = [8, 10, 12, 14];

  bool get _isMaster {
    final user = context.read<AuthProvider>().user;
    return user?.orgRole == 'MASTER';
  }

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final isMaster = _isMaster;
      final results = await Future.wait([
        isMaster ? _apiService.getGroupEquipments() : _apiService.getMyEquipments(),
        if (isMaster) _apiService.getMyTeam(),
      ]);

      if (!mounted) return;
      final eqRes = results[0];
      if (eqRes.data['success']) {
        _equipments = List<Map<String, dynamic>>.from(eqRes.data['data'] ?? []);
      } else {
        _error = eqRes.data['message'] ?? '장비 목록을 불러오지 못했습니다';
      }

      if (isMaster && results.length > 1) {
        final teamRes = results[1];
        if (teamRes.data['success'] && teamRes.data['data'] != null) {
          final teamData = teamRes.data['data'];
          final membersList = teamData['members'] as List<dynamic>? ?? [];
          _members = List<Map<String, dynamic>>.from(membersList);
        }
      }

      setState(() => _isLoading = false);
    } catch (e) {
      setState(() {
        if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
          _error = e.response!.data['message'];
        } else {
          _error = '장비 목록을 불러오지 못했습니다';
        }
        _isLoading = false;
      });
    }
  }

  Future<void> _assignDriver(int equipmentId, int driverId) async {
    try {
      await _apiService.assignDriverToEquipment(equipmentId, driverId);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('배정이 변경되었습니다')),
        );
        _loadData();
      }
    } catch (e) {
      if (mounted) {
        String msg = '배정 변경에 실패했습니다';
        if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
          msg = e.response!.data['message'];
        }
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: Colors.red),
        );
      }
    }
  }

  Future<void> _unassignDriver(int equipmentId) async {
    try {
      await _apiService.unassignDriverFromEquipment(equipmentId);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('배정이 해제되었습니다')),
        );
        _loadData();
      }
    } catch (e) {
      if (mounted) {
        String msg = '배정 해제에 실패했습니다';
        if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
          msg = e.response!.data['message'];
        }
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: Colors.red),
        );
      }
    }
  }

  Future<void> _uploadEquipmentDoc(int equipmentId, String docType) async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(source: ImageSource.gallery, imageQuality: 85, maxWidth: 1600);
    if (picked == null || !mounted) return;

    try {
      final response = await _apiService.uploadEquipmentDocumentAsMaster(equipmentId, docType, picked.path);
      if (mounted && response.data?['success'] == true) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('서류가 업로드되었습니다')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('업로드에 실패했습니다'), backgroundColor: Colors.red),
        );
      }
    }
  }

  void _showEquipmentDocsSheet(Map<String, dynamic> equipment) {
    final eqId = equipment['id'] as int;
    final eqName = '${equipmentTypes[equipment['type']] ?? equipment['type']} ${equipment['vehicleNumber'] ?? ''}';
    final docTypes = [
      {'type': 'EQUIPMENT_REGISTRATION', 'label': '자동차등록증'},
      {'type': 'EQUIPMENT_INSURANCE', 'label': '보험증서'},
      {'type': 'EQUIPMENT_NDT', 'label': '비파괴검사'},
      {'type': 'EQUIPMENT_SAFETY', 'label': '안전점검'},
    ];

    showModalBottomSheet(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text('$eqName 서류', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            ),
            const Divider(height: 1),
            ...docTypes.map((doc) => ListTile(
              leading: const Icon(Icons.upload_file, color: Colors.blue),
              title: Text(doc['label']!),
              trailing: const Icon(Icons.chevron_right),
              onTap: () {
                Navigator.pop(ctx);
                _uploadEquipmentDoc(eqId, doc['type']!);
              },
            )),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  Future<void> _showEquipmentDialog({Map<String, dynamic>? equipment}) async {
    final isEdit = equipment != null;
    String selectedType = equipment?['type'] ?? 'HIGH_LIFT_TRUCK';
    final vehicleNumberController = TextEditingController(text: equipment?['vehicleNumber'] ?? '');
    final modelController = TextEditingController(text: equipment?['model'] ?? '');
    String? selectedTonnage = equipment?['tonnage'];
    String? selectedHeight = equipment?['maxHeight']?.toString();

    final result = await showDialog<bool>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text(isEdit ? '장비 수정' : '장비 추가'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  value: selectedType,
                  decoration: const InputDecoration(labelText: '장비 유형 *', border: OutlineInputBorder()),
                  items: equipmentTypes.entries.map((e) {
                    return DropdownMenuItem(value: e.key, child: Text(e.value));
                  }).toList(),
                  onChanged: (value) {
                    if (value != null) {
                      setDialogState(() {
                        selectedType = value;
                        selectedTonnage = null;
                        selectedHeight = null;
                      });
                    }
                  },
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: vehicleNumberController,
                  decoration: const InputDecoration(labelText: '차량 번호', hintText: '예: 12가 3456', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: modelController,
                  decoration: const InputDecoration(labelText: '모델명', hintText: '예: S-1930E', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 12),
                if (selectedType == 'HIGH_LIFT_TRUCK')
                  DropdownButtonFormField<String>(
                    value: truckTonnageOptions.contains(selectedTonnage) ? selectedTonnage : null,
                    decoration: const InputDecoration(labelText: '톤수 *', border: OutlineInputBorder()),
                    items: truckTonnageOptions.map((t) => DropdownMenuItem(value: t, child: Text(t))).toList(),
                    onChanged: (value) => setDialogState(() => selectedTonnage = value),
                  ),
                if (selectedType == 'AERIAL_PLATFORM')
                  DropdownButtonFormField<String>(
                    value: platformHeightOptions.map((h) => h.toString()).contains(selectedHeight) ? selectedHeight : null,
                    decoration: const InputDecoration(labelText: '작업 높이 *', border: OutlineInputBorder()),
                    items: platformHeightOptions.map((h) => DropdownMenuItem(value: h.toString(), child: Text('${h}m'))).toList(),
                    onChanged: (value) => setDialogState(() => selectedHeight = value),
                  ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('취소')),
            ElevatedButton(
              onPressed: () async {
                final data = {
                  'type': selectedType,
                  'model': modelController.text,
                  'vehicleNumber': vehicleNumberController.text,
                  if (selectedType == 'HIGH_LIFT_TRUCK' && selectedTonnage != null) 'tonnage': selectedTonnage,
                  if (selectedType == 'AERIAL_PLATFORM' && selectedHeight != null) 'maxHeight': double.tryParse(selectedHeight!),
                };
                try {
                  if (isEdit) {
                    await _apiService.updateEquipment(equipment['id'], data);
                  } else {
                    await _apiService.registerEquipment(
                      type: selectedType,
                      model: modelController.text,
                      vehicleNumber: vehicleNumberController.text,
                      tonnage: selectedType == 'AERIAL_PLATFORM' && selectedHeight != null
                          ? double.tryParse(selectedHeight!)
                          : null,
                    );
                  }
                  if (context.mounted) Navigator.pop(context, true);
                } catch (e) {
                  if (context.mounted) {
                    String msg = isEdit ? '수정에 실패했습니다' : '등록에 실패했습니다';
                    if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
                      msg = e.response!.data['message'];
                    }
                    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg), backgroundColor: Colors.red));
                  }
                }
              },
              style: ElevatedButton.styleFrom(backgroundColor: Colors.blue, foregroundColor: Colors.white),
              child: Text(isEdit ? '수정' : '등록'),
            ),
          ],
        ),
      ),
    );
    if (result == true) _loadData();
  }

  Future<void> _deleteEquipment(Map<String, dynamic> equipment) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('장비 삭제'),
        content: Text('${equipmentTypes[equipment['type']] ?? equipment['type']} 장비를 삭제하시겠습니까?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('취소')),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('삭제'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      try {
        await _apiService.deleteEquipment(equipment['id']);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('장비가 삭제되었습니다')));
          _loadData();
        }
      } catch (e) {
        if (mounted) {
          String msg = '삭제에 실패했습니다';
          if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
            msg = e.response!.data['message'];
          }
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg), backgroundColor: Colors.red));
        }
      }
    }
  }

  IconData _getEquipmentIcon(String? type) {
    switch (type) {
      case 'CRANE':
        return Icons.precision_manufacturing;
      case 'FORKLIFT':
        return Icons.forklift;
      case 'LADDER_TRUCK':
        return Icons.stairs;
      default:
        return Icons.local_shipping;
    }
  }

  @override
  Widget build(BuildContext context) {
    final isMaster = _isMaster;
    return Scaffold(
      appBar: AppBar(
        title: Text(isMaster ? '장비/장비 공급사 관리' : '내 장비 관리'),
      ),
      body: _buildBody(),
      floatingActionButton: FloatingActionButton(
        onPressed: () => _showEquipmentDialog(),
        child: const Icon(Icons.add),
      ),
    );
  }

  Widget _buildBody() {
    if (_isLoading) return const Center(child: CircularProgressIndicator());

    if (_error != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(_error!, style: const TextStyle(color: Colors.red)),
            const SizedBox(height: 16),
            ElevatedButton(onPressed: _loadData, child: const Text('다시 시도')),
          ],
        ),
      );
    }

    if (_equipments.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.local_shipping, size: 80, color: Colors.grey[300]),
            const SizedBox(height: 16),
            Text('등록된 장비가 없습니다', style: TextStyle(fontSize: 18, color: Colors.grey[600])),
            const SizedBox(height: 8),
            Text('장비를 등록해주세요', style: TextStyle(color: Colors.grey[400])),
            const SizedBox(height: 24),
            ElevatedButton.icon(
              onPressed: () => _showEquipmentDialog(),
              icon: const Icon(Icons.add),
              label: const Text('장비 등록'),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.blue,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              ),
            ),
          ],
        ),
      );
    }

    final isMaster = _isMaster;
    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _equipments.length,
        itemBuilder: (context, index) {
          final equipment = _equipments[index];
          return _buildEquipmentCard(equipment, isMaster);
        },
      ),
    );
  }

  Widget _buildEquipmentCard(Map<String, dynamic> equipment, bool isMaster) {
    final typeName = equipment['typeName'] ?? equipmentTypes[equipment['type']] ?? '기타';
    final vehicleNumber = equipment['vehicleNumber'] ?? '-';
    final model = equipment['model'] ?? '';
    final status = equipment['status'] ?? 'ACTIVE';
    final inUse = equipment['inUse'] == true;
    final assignedDriverId = equipment['assignedDriverId'];
    final assignedDriverName = equipment['assignedDriverName'] as String?;
    final icon = _getEquipmentIcon(equipment['type']);

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: () => _showEquipmentDialog(equipment: equipment),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Stack(
                    children: [
                      Container(
                        width: 56, height: 56,
                        decoration: BoxDecoration(
                          color: Colors.blue.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Icon(icon, color: Colors.blue, size: 28),
                      ),
                      if (inUse)
                        Positioned(
                          top: -2, right: -2,
                          child: Container(
                            width: 12, height: 12,
                            decoration: BoxDecoration(
                              color: Colors.orange,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2),
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(typeName, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                            const SizedBox(width: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                              decoration: BoxDecoration(
                                color: status == 'ACTIVE' ? Colors.green.withValues(alpha: 0.1) : Colors.grey.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Text(
                                status == 'ACTIVE' ? '활성' : status == 'MAINTENANCE' ? '정비중' : '비활성',
                                style: TextStyle(fontSize: 11, color: status == 'ACTIVE' ? Colors.green : Colors.grey),
                              ),
                            ),
                            if (inUse) ...[
                              const SizedBox(width: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(
                                  color: Colors.orange.shade100,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: const Text('사용 중', style: TextStyle(fontSize: 10, color: Colors.orange, fontWeight: FontWeight.w600)),
                              ),
                            ],
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(vehicleNumber, style: TextStyle(fontSize: 14, color: Colors.grey[700])),
                        if (model.isNotEmpty)
                          Text(model, style: TextStyle(fontSize: 13, color: Colors.grey[500])),
                      ],
                    ),
                  ),
                  Column(
                    children: [
                      if (isMaster)
                        IconButton(
                          icon: const Icon(Icons.description, color: Colors.blue, size: 20),
                          tooltip: '장비 서류',
                          onPressed: () => _showEquipmentDocsSheet(equipment),
                        ),
                      IconButton(
                        icon: const Icon(Icons.delete_outline, color: Colors.red, size: 20),
                        onPressed: () => _deleteEquipment(equipment),
                      ),
                    ],
                  ),
                ],
              ),
              // MASTER: 팀원 배정 드롭다운
              if (isMaster && _members.isNotEmpty) ...[
                const Divider(height: 16),
                Row(
                  children: [
                    const Icon(Icons.person, size: 16, color: Colors.grey),
                    const SizedBox(width: 8),
                    const Text('배정: ', style: TextStyle(fontSize: 13, color: Colors.grey)),
                    Expanded(
                      child: DropdownButton<String>(
                        value: assignedDriverId?.toString(),
                        isExpanded: true,
                        underline: const SizedBox.shrink(),
                        hint: const Text('미배정', style: TextStyle(fontSize: 13)),
                        style: const TextStyle(fontSize: 13, color: Colors.black87),
                        items: [
                          const DropdownMenuItem(value: null, child: Text('미배정')),
                          ..._members.where((m) => m['orgRole'] != null).map((m) {
                            final name = m['name'] ?? '';
                            final role = m['orgRole'] == 'MASTER' ? ' (대표)' : '';
                            return DropdownMenuItem(
                              value: m['id'].toString(),
                              child: Text('$name$role'),
                            );
                          }),
                        ],
                        onChanged: (value) {
                          final eqId = equipment['id'] as int;
                          if (value == null) {
                            _unassignDriver(eqId);
                          } else {
                            _assignDriver(eqId, int.parse(value));
                          }
                        },
                      ),
                    ),
                  ],
                ),
              ] else if (!isMaster && assignedDriverName != null) ...[
                const Divider(height: 16),
                Row(
                  children: [
                    const Icon(Icons.person, size: 16, color: Colors.grey),
                    const SizedBox(width: 8),
                    Text('배정: $assignedDriverName', style: const TextStyle(fontSize: 13, color: Colors.grey)),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
