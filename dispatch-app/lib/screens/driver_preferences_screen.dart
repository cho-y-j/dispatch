import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';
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
  bool _filterEnabled = true;
  int _maxDistanceKm = 50;
  double? _baseLatitude;
  double? _baseLongitude;
  String? _baseAddress;

  // 내가 등록한 장비 타입들
  List<String> _myEquipmentTypes = [];

  // 행정구역 데이터
  List<Map<String, dynamic>> _regionsData = [];

  // 시도 확장 상태
  final Set<String> _expandedProvinces = {};

  // 장비 타입 목록
  final List<Map<String, String>> _equipmentTypes = [
    {'value': 'AERIAL_PLATFORM', 'label': '고소작업대'},
    {'value': 'HIGH_LIFT_TRUCK', 'label': '고소작업차'},
  ];

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    await Future.wait([
      _loadRegionsData(),
      _loadMyEquipments(),
    ]);
    await _loadPreferences();
  }

  Future<void> _loadRegionsData() async {
    try {
      final jsonStr = await rootBundle.loadString('assets/regions.json');
      final List<dynamic> data = jsonDecode(jsonStr);
      _regionsData = data.cast<Map<String, dynamic>>();
    } catch (e) {
      debugPrint('행정구역 데이터 로드 오류: $e');
    }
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
    try {
      final response = await _api.getDriverPreferences();
      if (!mounted) return;
      if (response.data['success'] == true) {
        final data = response.data['data'];
        setState(() {
          _preferredEquipmentTypes = List<String>.from(data['preferredEquipmentTypes'] ?? []);
          _preferredRegions = List<String>.from(data['preferredRegions'] ?? []);
          _filterEnabled = data['filterEnabled'] ?? true;
          _maxDistanceKm = data['maxDistanceKm'] ?? 50;
          _baseLatitude = data['baseLatitude']?.toDouble();
          _baseLongitude = data['baseLongitude']?.toDouble();
          _baseAddress = data['baseAddress'];

          if (_preferredEquipmentTypes.isEmpty && _myEquipmentTypes.isNotEmpty) {
            _preferredEquipmentTypes = List.from(_myEquipmentTypes);
          }

          // 선택된 시도 자동 확장
          for (final region in _preferredRegions) {
            if (region.contains('>')) {
              _expandedProvinces.add(region.split('>')[0]);
            } else {
              _expandedProvinces.add(region);
            }
          }

          _isLoading = false;
        });
      } else {
        setState(() {
          if (_myEquipmentTypes.isNotEmpty) {
            _preferredEquipmentTypes = List.from(_myEquipmentTypes);
          }
          _isLoading = false;
        });
      }
    } catch (e) {
      debugPrint('설정 로드 에러: $e');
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
    try {
      final response = await _api.updateDriverPreferences(
        preferredEquipmentTypes: _preferredEquipmentTypes,
        preferredRegions: _preferredRegions,
        filterEnabled: _filterEnabled,
        maxDistanceKm: _maxDistanceKm,
        baseLatitude: _baseLatitude,
        baseLongitude: _baseLongitude,
        baseAddress: _baseAddress,
      );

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
    } catch (e) {
      if (mounted) {
        String msg = '저장에 실패했습니다';
        if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
          msg = e.response!.data['message'];
        }
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: Colors.red),
        );
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Future<void> _setCurrentLocation() async {
    try {
      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('위치 권한이 필요합니다'), backgroundColor: Colors.red),
          );
        }
        return;
      }

      final position = await Geolocator.getCurrentPosition(desiredAccuracy: LocationAccuracy.high);
      if (!mounted) return;
      setState(() {
        _baseLatitude = position.latitude;
        _baseLongitude = position.longitude;
        _baseAddress = '현재 위치 (${position.latitude.toStringAsFixed(4)}, ${position.longitude.toStringAsFixed(4)})';
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('위치 가져오기 실패: $e'), backgroundColor: Colors.red),
        );
      }
    }
  }

  bool _isProvinceSelected(String provinceName) {
    return _preferredRegions.contains(provinceName);
  }

  bool _isDistrictSelected(String provinceName, String districtName) {
    return _preferredRegions.contains('$provinceName>$districtName');
  }

  void _toggleProvince(String provinceName) {
    setState(() {
      if (_isProvinceSelected(provinceName)) {
        // 시도 해제 → 해당 시도 + 모든 시군구 제거
        _preferredRegions.remove(provinceName);
        _preferredRegions.removeWhere((r) => r.startsWith('$provinceName>'));
        _expandedProvinces.remove(provinceName);
      } else {
        // 시도 선택 → 시도 전체 선택 (개별 시군구 제거)
        _preferredRegions.removeWhere((r) => r.startsWith('$provinceName>'));
        _preferredRegions.add(provinceName);
        _expandedProvinces.add(provinceName);
      }
    });
  }

  void _toggleDistrict(String provinceName, String districtName) {
    setState(() {
      final key = '$provinceName>$districtName';
      if (_isDistrictSelected(provinceName, districtName)) {
        _preferredRegions.remove(key);
      } else {
        // 시도 전체 선택 해제하고 개별 시군구로 전환
        if (_isProvinceSelected(provinceName)) {
          _preferredRegions.remove(provinceName);
          // 해당 시도의 모든 시군구 추가 (방금 클릭한 것 제외)
          final province = _regionsData.firstWhere((r) => r['name'] == provinceName, orElse: () => {});
          final districts = List<String>.from(province['districts'] ?? []);
          for (final d in districts) {
            if (d != districtName) {
              _preferredRegions.add('$provinceName>$d');
            }
          }
        } else {
          _preferredRegions.add(key);
        }
      }
    });
  }

  int _getSelectedDistrictCount(String provinceName) {
    if (_isProvinceSelected(provinceName)) return -1; // 전체
    return _preferredRegions.where((r) => r.startsWith('$provinceName>')).length;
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
                      width: 20, height: 20,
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
                  // 필터 활성화
                  Card(
                    child: SwitchListTile(
                      title: const Text('필터 사용', style: TextStyle(fontWeight: FontWeight.bold)),
                      subtitle: Text(_filterEnabled ? '설정한 조건에 맞는 배차만 표시' : '모든 배차 표시'),
                      value: _filterEnabled,
                      onChanged: (v) => setState(() => _filterEnabled = v),
                    ),
                  ),
                  const SizedBox(height: 16),

                  // 반경 거리 필터
                  _buildSectionTitle('반경 거리'),
                  const SizedBox(height: 8),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Text('최대 거리'),
                              Text(
                                '$_maxDistanceKm km',
                                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16, color: Colors.blue),
                              ),
                            ],
                          ),
                          Slider(
                            value: _maxDistanceKm.toDouble(),
                            min: 10,
                            max: 200,
                            divisions: 19,
                            label: '$_maxDistanceKm km',
                            onChanged: (v) => setState(() => _maxDistanceKm = v.round()),
                          ),
                          const Divider(),
                          const SizedBox(height: 4),
                          const Text('기준 위치', style: TextStyle(fontWeight: FontWeight.w500)),
                          const SizedBox(height: 8),
                          if (_baseAddress != null)
                            Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: Colors.green.shade50,
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Row(
                                children: [
                                  Icon(Icons.location_on, size: 16, color: Colors.green.shade700),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      _baseAddress!,
                                      style: TextStyle(fontSize: 13, color: Colors.green.shade700),
                                    ),
                                  ),
                                  InkWell(
                                    onTap: () => setState(() {
                                      _baseLatitude = null;
                                      _baseLongitude = null;
                                      _baseAddress = null;
                                    }),
                                    child: Icon(Icons.close, size: 16, color: Colors.grey.shade600),
                                  ),
                                ],
                              ),
                            ),
                          const SizedBox(height: 8),
                          SizedBox(
                            width: double.infinity,
                            child: OutlinedButton.icon(
                              onPressed: _setCurrentLocation,
                              icon: const Icon(Icons.my_location, size: 18),
                              label: const Text('현재 위치로 설정'),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const Padding(
                    padding: EdgeInsets.only(left: 4, top: 4),
                    child: Text(
                      '기준 위치 미설정 시 거리 필터가 적용되지 않습니다',
                      style: TextStyle(fontSize: 12, color: Colors.grey),
                    ),
                  ),
                  const SizedBox(height: 24),

                  // 장비 타입 선택
                  _buildSectionTitle('선호 장비 타입'),
                  const SizedBox(height: 8),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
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

                  // 선호 지역 선택 (시도 > 시군구)
                  _buildSectionTitle('선호 지역'),
                  const SizedBox(height: 8),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Column(
                        children: _regionsData.map((province) {
                          final name = province['name'] as String;
                          final shortName = province['short'] as String;
                          final districts = List<String>.from(province['districts'] ?? []);
                          final isExpanded = _expandedProvinces.contains(name);
                          final isProvinceOn = _isProvinceSelected(name);
                          final selectedCount = _getSelectedDistrictCount(name);

                          return Column(
                            children: [
                              ListTile(
                                dense: true,
                                leading: Checkbox(
                                  value: isProvinceOn || selectedCount > 0,
                                  tristate: true,
                                  onChanged: (_) => _toggleProvince(name),
                                ),
                                title: Row(
                                  children: [
                                    Text(shortName, style: const TextStyle(fontWeight: FontWeight.bold)),
                                    if (isProvinceOn)
                                      const Padding(
                                        padding: EdgeInsets.only(left: 8),
                                        child: Text('전체', style: TextStyle(fontSize: 12, color: Colors.blue)),
                                      )
                                    else if (selectedCount > 0)
                                      Padding(
                                        padding: const EdgeInsets.only(left: 8),
                                        child: Text('$selectedCount개', style: const TextStyle(fontSize: 12, color: Colors.orange)),
                                      ),
                                  ],
                                ),
                                trailing: districts.isNotEmpty
                                    ? Icon(isExpanded ? Icons.expand_less : Icons.expand_more, size: 20)
                                    : null,
                                onTap: districts.isNotEmpty
                                    ? () => setState(() {
                                        if (isExpanded) {
                                          _expandedProvinces.remove(name);
                                        } else {
                                          _expandedProvinces.add(name);
                                        }
                                      })
                                    : null,
                              ),
                              if (isExpanded && districts.isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(left: 24, right: 12, bottom: 8),
                                  child: Wrap(
                                    spacing: 6,
                                    runSpacing: 4,
                                    children: districts.map((district) {
                                      final isOn = isProvinceOn || _isDistrictSelected(name, district);
                                      return FilterChip(
                                        label: Text(district, style: const TextStyle(fontSize: 12)),
                                        selected: isOn,
                                        materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                        visualDensity: VisualDensity.compact,
                                        onSelected: isProvinceOn ? null : (_) => _toggleDistrict(name, district),
                                      );
                                    }).toList(),
                                  ),
                                ),
                            ],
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
