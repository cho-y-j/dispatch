import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../services/api_service.dart';

class MyVehicleScreen extends StatefulWidget {
  const MyVehicleScreen({super.key});

  @override
  State<MyVehicleScreen> createState() => _MyVehicleScreenState();
}

class _MyVehicleScreenState extends State<MyVehicleScreen> {
  final ApiService _apiService = ApiService();
  List<Map<String, dynamic>> _equipments = [];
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

  static const List<int> platformHeightOptions = [7, 10, 12, 15];

  @override
  void initState() {
    super.initState();
    _loadEquipments();
  }

  Future<void> _loadEquipments() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final response = await _apiService.getMyEquipments();
      if (!mounted) return;
      if (response.data['success']) {
        setState(() {
          _equipments = List<Map<String, dynamic>>.from(response.data['data'] ?? []);
          _isLoading = false;
        });
      } else {
        setState(() {
          _error = response.data['message'] ?? '장비 목록을 불러오지 못했습니다';
          _isLoading = false;
        });
      }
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
                  decoration: const InputDecoration(
                    labelText: '장비 유형 *',
                    border: OutlineInputBorder(),
                  ),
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
                  decoration: const InputDecoration(
                    labelText: '차량 번호',
                    hintText: '예: 12가 3456',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: modelController,
                  decoration: const InputDecoration(
                    labelText: '모델명',
                    hintText: '예: S-1930E',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                // 고소작업차: 톤수 드롭다운
                if (selectedType == 'HIGH_LIFT_TRUCK')
                  DropdownButtonFormField<String>(
                    value: truckTonnageOptions.contains(selectedTonnage) ? selectedTonnage : null,
                    decoration: const InputDecoration(
                      labelText: '톤수 *',
                      border: OutlineInputBorder(),
                    ),
                    items: truckTonnageOptions.map((t) {
                      return DropdownMenuItem(value: t, child: Text(t));
                    }).toList(),
                    onChanged: (value) {
                      setDialogState(() => selectedTonnage = value);
                    },
                  ),
                // 고소작업대: 높이 드롭다운
                if (selectedType == 'AERIAL_PLATFORM')
                  DropdownButtonFormField<String>(
                    value: platformHeightOptions.map((h) => h.toString()).contains(selectedHeight) ? selectedHeight : null,
                    decoration: const InputDecoration(
                      labelText: '작업 높이 *',
                      border: OutlineInputBorder(),
                    ),
                    items: platformHeightOptions.map((h) {
                      return DropdownMenuItem(value: h.toString(), child: Text('${h}m'));
                    }).toList(),
                    onChanged: (value) {
                      setDialogState(() => selectedHeight = value);
                    },
                  ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('취소'),
            ),
            ElevatedButton(
              onPressed: () async {
                final data = {
                  'type': selectedType,
                  'model': modelController.text,
                  'vehicleNumber': vehicleNumberController.text,
                  if (selectedType == 'HIGH_LIFT_TRUCK' && selectedTonnage != null)
                    'tonnage': selectedTonnage,
                  if (selectedType == 'AERIAL_PLATFORM' && selectedHeight != null)
                    'maxHeight': double.tryParse(selectedHeight!),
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
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text(msg), backgroundColor: Colors.red),
                    );
                  }
                }
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.blue,
                foregroundColor: Colors.white,
              ),
              child: Text(isEdit ? '수정' : '등록'),
            ),
          ],
        ),
      ),
    );

    if (result == true) {
      _loadEquipments();
    }
  }

  Future<void> _deleteEquipment(Map<String, dynamic> equipment) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('장비 삭제'),
        content: Text('${equipmentTypes[equipment['type']] ?? equipment['type']} 장비를 삭제하시겠습니까?'),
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

    if (confirmed == true) {
      try {
        await _apiService.deleteEquipment(equipment['id']);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('장비가 삭제되었습니다')),
          );
          _loadEquipments();
        }
      } catch (e) {
        if (mounted) {
          String msg = '삭제에 실패했습니다';
          if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
            msg = e.response!.data['message'];
          }
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(msg), backgroundColor: Colors.red),
          );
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
    return Scaffold(
      appBar: AppBar(title: const Text('내 차량')),
      body: _buildBody(),
      floatingActionButton: FloatingActionButton(
        onPressed: () => _showEquipmentDialog(),
        child: const Icon(Icons.add),
      ),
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
              onPressed: _loadEquipments,
              child: const Text('다시 시도'),
            ),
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
            Text(
              '등록된 차량이 없습니다',
              style: TextStyle(fontSize: 18, color: Colors.grey[600]),
            ),
            const SizedBox(height: 8),
            Text(
              '차량을 등록해주세요',
              style: TextStyle(color: Colors.grey[400]),
            ),
            const SizedBox(height: 24),
            ElevatedButton.icon(
              onPressed: () => _showEquipmentDialog(),
              icon: const Icon(Icons.add),
              label: const Text('차량 등록'),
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

    return RefreshIndicator(
      onRefresh: _loadEquipments,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _equipments.length,
        itemBuilder: (context, index) {
          final equipment = _equipments[index];
          return _EquipmentCard(
            equipment: equipment,
            equipmentTypes: equipmentTypes,
            icon: _getEquipmentIcon(equipment['type']),
            onTap: () => _showEquipmentDialog(equipment: equipment),
            onDelete: () => _deleteEquipment(equipment),
          );
        },
      ),
    );
  }
}

class _EquipmentCard extends StatelessWidget {
  final Map<String, dynamic> equipment;
  final Map<String, String> equipmentTypes;
  final IconData icon;
  final VoidCallback onTap;
  final VoidCallback onDelete;

  const _EquipmentCard({
    required this.equipment,
    required this.equipmentTypes,
    required this.icon,
    required this.onTap,
    required this.onDelete,
  });

  @override
  Widget build(BuildContext context) {
    final typeName = equipment['typeName'] ?? equipmentTypes[equipment['type']] ?? '기타';
    final vehicleNumber = equipment['vehicleNumber'] ?? '-';
    final model = equipment['model'] ?? '';
    final status = equipment['status'] ?? 'ACTIVE';

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  color: Colors.blue.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: Colors.blue, size: 28),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(
                          typeName,
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: status == 'ACTIVE'
                                ? Colors.green.withOpacity(0.1)
                                : Colors.grey.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            status == 'ACTIVE' ? '활성' : status == 'MAINTENANCE' ? '정비중' : '비활성',
                            style: TextStyle(
                              fontSize: 11,
                              color: status == 'ACTIVE' ? Colors.green : Colors.grey,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      vehicleNumber,
                      style: TextStyle(fontSize: 14, color: Colors.grey[700]),
                    ),
                    if (model.isNotEmpty)
                      Text(
                        model,
                        style: TextStyle(fontSize: 13, color: Colors.grey[500]),
                      ),
                  ],
                ),
              ),
              IconButton(
                icon: const Icon(Icons.delete_outline, color: Colors.red),
                onPressed: onDelete,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
