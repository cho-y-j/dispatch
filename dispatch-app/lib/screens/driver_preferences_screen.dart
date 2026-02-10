import 'package:flutter/material.dart';
import '../services/api_service.dart';

class DriverPreferencesScreen extends StatefulWidget {
  const DriverPreferencesScreen({super.key});

  @override
  State<DriverPreferencesScreen> createState() => _DriverPreferencesScreenState();
}

class _DriverPreferencesScreenState extends State<DriverPreferencesScreen> {
  final ApiService _api = ApiService();
  bool _isLoading = true;
  bool _isSaving = false;

  // 설정 값들
  List<String> _preferredEquipmentTypes = [];
  List<String> _preferredRegions = [];

  // 내가 등록한 장비 타입들
  List<String> _myEquipmentTypes = [];

  // 장비 타입 목록 (고소작업대, 고소작업차만)
  final List<Map<String, String>> _equipmentTypes = [
    {'value': 'AERIAL_PLATFORM', 'label': '고소작업대'},
    {'value': 'HIGH_LIFT_TRUCK', 'label': '고소작업차'},
  ];

  // 지역 목록
  final List<String> _regions = [
    '서울', '경기', '인천', '강원',
    '충북', '충남', '대전', '세종',
    '전북', '전남', '광주',
    '경북', '경남', '대구', '울산', '부산',
    '제주',
  ];

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    await _loadMyEquipments();
    await _loadPreferences();
  }

  Future<void> _loadMyEquipments() async {
    try {
      final response = await _api.getMyEquipments();
      if (response.data['success'] == true) {
        final List<dynamic> equipments = response.data['data'] ?? [];
        _myEquipmentTypes = equipments
            .map((e) => e['type']?.toString() ?? '')
            .where((t) => t.isNotEmpty)
            .toSet()
            .toList();
      }
    } catch (e) {
      debugPrint('장비 목록 로드 오류: $e');
    }
  }

  Future<void> _loadPreferences() async {
    debugPrint('[필터설정] 설정 로드 시작');
    try {
      final response = await _api.getDriverPreferences();
      debugPrint('[필터설정] 로드 응답: ${response.data}');

      if (response.data['success'] == true) {
        final data = response.data['data'];
        setState(() {
          _preferredEquipmentTypes = List<String>.from(data['preferredEquipmentTypes'] ?? []);
          _preferredRegions = List<String>.from(data['preferredRegions'] ?? []);

          debugPrint('[필터설정] 로드된 장비타입: $_preferredEquipmentTypes');
          debugPrint('[필터설정] 로드된 지역: $_preferredRegions');

          // 기존 설정이 없으면 내 장비 타입 자동 선택
          if (_preferredEquipmentTypes.isEmpty && _myEquipmentTypes.isNotEmpty) {
            _preferredEquipmentTypes = List.from(_myEquipmentTypes);
          }

          _isLoading = false;
        });
      } else {
        debugPrint('[필터설정] 로드 실패: ${response.data['message']}');
        setState(() {
          if (_myEquipmentTypes.isNotEmpty) {
            _preferredEquipmentTypes = List.from(_myEquipmentTypes);
          }
          _isLoading = false;
        });
      }
    } catch (e, stackTrace) {
      debugPrint('[필터설정] 로드 에러: $e');
      debugPrint('[필터설정] 스택트레이스: $stackTrace');
      setState(() {
        if (_myEquipmentTypes.isNotEmpty) {
          _preferredEquipmentTypes = List.from(_myEquipmentTypes);
        }
        _isLoading = false;
      });
    }
  }

  Future<void> _savePreferences() async {
    setState(() => _isSaving = true);

    debugPrint('[필터설정] 저장 시작');
    debugPrint('[필터설정] 장비타입: $_preferredEquipmentTypes');
    debugPrint('[필터설정] 지역: $_preferredRegions');

    try {
      final response = await _api.updateDriverPreferences(
        preferredEquipmentTypes: _preferredEquipmentTypes,
        preferredRegions: _preferredRegions,
      );

      debugPrint('[필터설정] 응답: ${response.data}');

      if (response.data['success'] == true) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('설정이 저장되었습니다'), backgroundColor: Colors.green),
          );
          Navigator.pop(context, true);
        }
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('저장 실패: ${response.data['message']}'), backgroundColor: Colors.red),
          );
        }
      }
    } catch (e, stackTrace) {
      debugPrint('[필터설정] 에러: $e');
      debugPrint('[필터설정] 스택트레이스: $stackTrace');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('저장 실패: $e'), backgroundColor: Colors.red),
        );
      }
    } finally {
      setState(() => _isSaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('필터 설정'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: TextButton(
              onPressed: _isSaving ? null : _savePreferences,
              style: TextButton.styleFrom(
                backgroundColor: Colors.blue,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 16),
              ),
              child: _isSaving
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Text('저장', style: TextStyle(fontWeight: FontWeight.bold)),
            ),
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // 장비 타입 선택
                  _buildSectionTitle('선호 장비 타입'),
                  const SizedBox(height: 8),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // 내 등록 장비 안내
                          if (_myEquipmentTypes.isNotEmpty) ...[
                            Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: Colors.blue.shade50,
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Row(
                                children: [
                                  Icon(Icons.info_outline, size: 16, color: Colors.blue.shade700),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      '내 등록 장비: ${_myEquipmentTypes.map((t) => _getEquipmentLabel(t)).join(", ")}',
                                      style: TextStyle(fontSize: 12, color: Colors.blue.shade700),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 12),
                          ],
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: _equipmentTypes.map((type) {
                              final typeValue = type['value']!;
                              final isSelected = _preferredEquipmentTypes.contains(typeValue);
                              final isMyEquipment = _myEquipmentTypes.contains(typeValue);
                              return FilterChip(
                                label: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(type['label']!),
                                    if (isMyEquipment) ...[
                                      const SizedBox(width: 4),
                                      Icon(Icons.check_circle, size: 14, color: Colors.green.shade600),
                                    ],
                                  ],
                                ),
                                selected: isSelected,
                                onSelected: (selected) {
                                  setState(() {
                                    if (selected) {
                                      _preferredEquipmentTypes.add(typeValue);
                                    } else {
                                      _preferredEquipmentTypes.remove(typeValue);
                                    }
                                  });
                                },
                              );
                            }).toList(),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const Padding(
                    padding: EdgeInsets.only(left: 4, top: 4),
                    child: Text(
                      '선택하지 않으면 모든 장비 타입이 표시됩니다',
                      style: TextStyle(fontSize: 12, color: Colors.grey),
                    ),
                  ),
                  const SizedBox(height: 24),

                  // 선호 지역 선택
                  _buildSectionTitle('선호 지역'),
                  const SizedBox(height: 8),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: _regions.map((region) {
                          final isSelected = _preferredRegions.contains(region);
                          return FilterChip(
                            label: Text(region),
                            selected: isSelected,
                            onSelected: (selected) {
                              setState(() {
                                if (selected) {
                                  _preferredRegions.add(region);
                                } else {
                                  _preferredRegions.remove(region);
                                }
                              });
                            },
                          );
                        }).toList(),
                      ),
                    ),
                  ),
                  const Padding(
                    padding: EdgeInsets.only(left: 4, top: 4),
                    child: Text(
                      '선택하지 않으면 모든 지역이 표시됩니다',
                      style: TextStyle(fontSize: 12, color: Colors.grey),
                    ),
                  ),
                  const SizedBox(height: 32),
                ],
              ),
            ),
    );
  }

  String _getEquipmentLabel(String value) {
    switch (value) {
      case 'AERIAL_PLATFORM':
        return '고소작업대';
      case 'HIGH_LIFT_TRUCK':
        return '고소작업차';
      default:
        return value;
    }
  }

  Widget _buildSectionTitle(String title) {
    return Text(
      title,
      style: const TextStyle(
        fontSize: 16,
        fontWeight: FontWeight.bold,
        color: Colors.black87,
      ),
    );
  }
}
