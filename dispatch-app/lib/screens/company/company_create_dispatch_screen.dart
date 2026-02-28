import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../providers/auth_provider.dart';
import '../../services/api_service.dart';
import '../address_search_screen.dart';

class CompanyCreateDispatchScreen extends StatefulWidget {
  final VoidCallback? onCreated;
  const CompanyCreateDispatchScreen({super.key, this.onCreated});

  @override
  State<CompanyCreateDispatchScreen> createState() => _CompanyCreateDispatchScreenState();
}

class _CompanyCreateDispatchScreenState extends State<CompanyCreateDispatchScreen> {
  final _formKey = GlobalKey<FormState>();
  final _addressController = TextEditingController();
  final _detailController = TextEditingController();
  final _contactNameController = TextEditingController();
  final _contactPhoneController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _priceController = TextEditingController();
  final ApiService _apiService = ApiService();

  DateTime _selectedDate = DateTime.now().add(const Duration(days: 1));
  TimeOfDay _selectedTime = const TimeOfDay(hour: 9, minute: 0);
  String _selectedEquipmentType = 'AERIAL_PLATFORM';
  double? _minHeight;
  double? _minDriverRating;
  int? _maxEquipmentAge;
  bool _isUrgent = false;
  bool _isLoading = false;

  // 공사 관리 번호
  final _workCodeController = TextEditingController();

  // 지정 배차
  bool _isPreferredDispatch = false;
  final _driverSearchController = TextEditingController();
  List<Map<String, dynamic>> _allDrivers = [];
  List<Map<String, dynamic>> _filteredDrivers = [];
  Map<String, dynamic>? _selectedDriver;
  bool _isLoadingDrivers = false;

  final List<Map<String, String>> _equipmentTypes = [
    {'value': 'AERIAL_PLATFORM', 'label': '고소작업대'},
    {'value': 'HIGH_LIFT_TRUCK', 'label': '고소작업차'},
  ];

  // 하위 옵션 상태
  int? _selectedMeter; // 고소작업대: 8, 10, 12, 14m
  int? _selectedDays; // 고소작업대: 1~4일
  String? _selectedTonnage; // 고소작업차: "1톤 (12미터)", "2.5톤 (18미터)", "3.5톤 (23미터)", "5톤 (40미터)"
  int? _selectedHours; // 고소작업차: 1~8시간

  @override
  void initState() {
    super.initState();
    // 담당자 정보 자동 입력
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final user = context.read<AuthProvider>().user;
      if (user != null) {
        _contactNameController.text = user.name ?? '';
        _contactPhoneController.text = user.phone ?? '';
      }
    });
  }

  @override
  void dispose() {
    _addressController.dispose();
    _detailController.dispose();
    _contactNameController.dispose();
    _contactPhoneController.dispose();
    _descriptionController.dispose();
    _priceController.dispose();
    _driverSearchController.dispose();
    _workCodeController.dispose();
    super.dispose();
  }

  // 장비 타입 변경 시 하위 옵션 초기화
  void _onEquipmentTypeChanged(String? value) {
    setState(() {
      _selectedEquipmentType = value ?? 'AERIAL_PLATFORM';
      _selectedMeter = null;
      _selectedDays = null;
      _selectedTonnage = null;
      _selectedHours = null;
      _priceController.clear();
    });
  }

  // 야간 할증 체크 (18시 이후)
  bool get _isNightTime => _selectedTime.hour >= 18;

  // 야간 할증 가격 계산 (고소작업차만)
  int _getNightSurchargePrice(String tonnage, int hours) {
    int base;
    int perHour;
    if (tonnage.contains('16') || tonnage.contains('이상')) {
      base = 700000; perHour = 150000;
    } else if (tonnage.contains('5톤')) {
      base = 290000; perHour = 70000;
    } else {
      base = 195000; perHour = 60000;
    }
    return base + (hours > 1 ? (hours - 1) * perHour : 0);
  }

  // 단가 조회 및 자동 입력
  Future<void> _fetchPrice() async {
    try {
      // 고소작업대: 미터 + 일수 모두 선택 시
      if (_selectedEquipmentType == 'AERIAL_PLATFORM' && _selectedMeter != null && _selectedDays != null) {
        final response = await _apiService.lookupPrice(
          equipmentType: 'AERIAL_PLATFORM',
          meter: _selectedMeter,
          durationType: 'DAY',
          durationValue: _selectedDays!,
        );
        if (response.data['success'] == true && mounted) {
          final price = response.data['data']['basePrice'];
          setState(() => _priceController.text = price.toString());
        }
      }
      // 고소작업차: 톤수 + 시간 모두 선택 시
      else if (_selectedEquipmentType == 'HIGH_LIFT_TRUCK' &&
          _selectedTonnage != null &&
          _selectedHours != null) {
        // 야간 할증 (18시 이후)
        if (_isNightTime) {
          final nightPrice = _getNightSurchargePrice(_selectedTonnage!, _selectedHours!);
          if (mounted) {
            setState(() => _priceController.text = nightPrice.toString());
          }
        } else {
          final response = await _apiService.lookupPrice(
            equipmentType: 'HIGH_LIFT_TRUCK',
            tonnage: _selectedTonnage,
            durationType: 'HOUR',
            durationValue: _selectedHours!,
          );
          if (response.data['success'] == true && mounted) {
            final price = response.data['data']['basePrice'];
            setState(() => _priceController.text = price.toString());
          }
        }
      }
    } catch (e) {
      // 단가 조회 실패 시 무시 (사용자가 직접 입력 가능)
    }
  }

  // 승인된 장비 공급사 전체 로드 (웹과 동일: /dispatches/approved-drivers)
  Future<void> _loadDrivers() async {
    if (_allDrivers.isNotEmpty) return;
    setState(() => _isLoadingDrivers = true);
    try {
      final response = await _apiService.getApprovedDriversForDispatch();
      if (response.data['success'] == true && mounted) {
        final List<dynamic> drivers = response.data['data'] ?? [];
        setState(() {
          _allDrivers = drivers.map<Map<String, dynamic>>((d) {
            return <String, dynamic>{
              'id': d['id'],
              'name': d['name'] ?? '이름없음',
              'businessName': d['businessName'] ?? d['driverGroupName'],
              'email': d['email'],
              'phone': d['phone'] ?? '',
              'averageRating': (d['averageRating'] ?? 0.0).toDouble(),
              'totalRatings': d['totalRatings'] ?? 0,
              'workCountWithCompany': d['workCountWithCompany'] ?? 0,
            };
          }).toList();
          // 자주 작업한 장비 공급사 우선 정렬
          _allDrivers.sort((a, b) {
            final countA = (a['workCountWithCompany'] ?? 0) as int;
            final countB = (b['workCountWithCompany'] ?? 0) as int;
            if (countB != countA) return countB.compareTo(countA);
            return (a['name'] as String).compareTo(b['name'] as String);
          });
          _filteredDrivers = _allDrivers;
        });
      }
    } catch (e) {
      debugPrint('장비 공급사 목록 로드 실패: $e');
    } finally {
      if (mounted) {
        setState(() => _isLoadingDrivers = false);
      }
    }
  }

  // 로컬 필터링
  void _filterDrivers(String keyword) {
    if (keyword.trim().isEmpty) {
      setState(() => _filteredDrivers = _allDrivers);
      return;
    }
    final q = keyword.toLowerCase();
    setState(() {
      _filteredDrivers = _allDrivers.where((d) {
        return (d['name'] ?? '').toLowerCase().contains(q) ||
            (d['phone'] ?? '').contains(q) ||
            (d['email'] ?? '').toLowerCase().contains(q) ||
            (d['businessName'] ?? '').toLowerCase().contains(q);
      }).toList();
    });
  }

  Future<void> _selectDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _selectedDate,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked != null) {
      setState(() {
        _selectedDate = picked;
      });
    }
  }

  Future<void> _selectTime() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: _selectedTime,
      initialEntryMode: TimePickerEntryMode.input,
    );
    if (picked != null) {
      setState(() {
        _selectedTime = picked;
      });
      _fetchPrice(); // 시간 변경 시 야간 할증 재계산
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _isLoading = true);

    try {
      final response = await _apiService.createDispatch(
        siteAddress: _addressController.text.trim(),
        siteDetail: _detailController.text.trim(),
        contactName: _contactNameController.text.trim(),
        contactPhone: _contactPhoneController.text.trim(),
        workDate: DateFormat('yyyy-MM-dd').format(_selectedDate),
        workTime: '${_selectedTime.hour.toString().padLeft(2, '0')}:${_selectedTime.minute.toString().padLeft(2, '0')}',
        equipmentType: _selectedEquipmentType,
        workDescription: _descriptionController.text.trim(),
        minHeight: _minHeight,
        price: _priceController.text.isNotEmpty ? double.tryParse(_priceController.text) : null,
        isUrgent: _isUrgent,
        minDriverRating: _minDriverRating?.toInt(),
        preferredDriverId: _isPreferredDispatch && _selectedDriver != null ? _selectedDriver!['id'] as int : null,
        workCode: _workCodeController.text.trim().isNotEmpty ? _workCodeController.text.trim() : null,
      );

      if (response.data['success'] && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('배차가 등록되었습니다')),
        );
        _clearForm();
        widget.onCreated?.call();
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(response.data['message'] ?? '등록 실패')),
        );
      }
    } catch (e) {
      if (mounted) {
        String msg = '배차 등록에 실패했습니다';
        if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
          msg = e.response!.data['message'];
        }
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: Colors.red),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  void _clearForm() {
    _addressController.clear();
    _detailController.clear();
    _descriptionController.clear();
    _priceController.clear();
    _workCodeController.clear();
    // 담당자 정보는 다시 자동 입력
    final user = context.read<AuthProvider>().user;
    if (user != null) {
      _contactNameController.text = user.name ?? '';
      _contactPhoneController.text = user.phone ?? '';
    } else {
      _contactNameController.clear();
      _contactPhoneController.clear();
    }
    _driverSearchController.clear();
    setState(() {
      _selectedDate = DateTime.now().add(const Duration(days: 1));
      _selectedTime = const TimeOfDay(hour: 9, minute: 0);
      _selectedEquipmentType = 'AERIAL_PLATFORM';
      _minHeight = null;
      _minDriverRating = null;
      _maxEquipmentAge = null;
      _isUrgent = false;
      _isPreferredDispatch = false;
      _selectedDriver = null;
      _filteredDrivers = _allDrivers;
      _selectedMeter = null;
      _selectedDays = null;
      _selectedTonnage = null;
      _selectedHours = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;

    if (user != null && user.isPending) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.hourglass_empty, size: 80, color: Colors.orange[300]),
              const SizedBox(height: 16),
              const Text(
                '승인 대기 중',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                '관리자 승인 후 배차를\n등록하실 수 있습니다.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: Colors.grey[600],
                ),
              ),
            ],
          ),
        ),
      );
    }

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // 공사 관리 번호 (선택)
            TextFormField(
              controller: _workCodeController,
              decoration: const InputDecoration(
                labelText: '공사 관리 번호 (선택)',
                hintText: '관리 번호를 입력하세요',
                prefixIcon: Icon(Icons.tag),
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 12),

            // // 긴급 배차 토글
            // Card(
            //   color: _isUrgent ? Colors.red[50] : null,
            //   child: SwitchListTile(
            //     title: Row(
            //       children: [
            //         Icon(
            //           Icons.priority_high,
            //           color: _isUrgent ? Colors.red : Colors.grey,
            //         ),
            //         const SizedBox(width: 8),
            //         const Text('긴급 배차'),
            //       ],
            //     ),
            //     subtitle: const Text('모든 장비 공급사에게 즉시 노출됩니다'),
            //     value: _isUrgent,
            //     onChanged: _isPreferredDispatch ? null : (value) {
            //       setState(() => _isUrgent = value);
            //     },
            //     activeColor: Colors.red,
            //   ),
            // ),
            // const SizedBox(height: 8),

            // 현장 주소
            GestureDetector(
              onTap: () async {
                final result = await Navigator.push<AddressSearchResult>(
                  context,
                  MaterialPageRoute(
                    builder: (_) => const AddressSearchScreen(),
                  ),
                );
                if (result != null && mounted) {
                  setState(() {
                    _addressController.text = result.address;
                  });
                }
              },
              child: AbsorbPointer(
                child: TextFormField(
                  controller: _addressController,
                  decoration: InputDecoration(
                    labelText: '현장 주소 *',
                    hintText: '터치하여 주소 검색',
                    prefixIcon: const Icon(Icons.location_on),
                    suffixIcon: Icon(Icons.search, color: Colors.grey[600]),
                    border: const OutlineInputBorder(),
                  ),
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return '현장 주소를 입력해주세요';
                    }
                    return null;
                  },
                ),
              ),
            ),
            const SizedBox(height: 12),

            // 상세 주소
            TextFormField(
              controller: _detailController,
              decoration: const InputDecoration(
                labelText: '상세 주소',
                hintText: '건물명, 층수 등',
                prefixIcon: Icon(Icons.apartment),
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 16),

            // 날짜/시간 선택
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _selectDate,
                    icon: const Icon(Icons.calendar_today),
                    label: Text(DateFormat('yyyy-MM-dd').format(_selectedDate)),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 16),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _selectTime,
                    icon: const Icon(Icons.access_time),
                    label: Text(_selectedTime.format(context)),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 16),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),

            // 장비 종류
            DropdownButtonFormField<String>(
              value: _selectedEquipmentType,
              decoration: const InputDecoration(
                labelText: '장비 종류 *',
                prefixIcon: Icon(Icons.construction),
                border: OutlineInputBorder(),
              ),
              items: _equipmentTypes.map((type) {
                return DropdownMenuItem(
                  value: type['value'],
                  child: Text(type['label']!),
                );
              }).toList(),
              onChanged: _onEquipmentTypeChanged,
            ),
            const SizedBox(height: 12),

            // 고소작업대: 미터 + 일수 선택
            if (_selectedEquipmentType == 'AERIAL_PLATFORM') ...[
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<int>(
                      value: _selectedMeter,
                      decoration: const InputDecoration(
                        labelText: '작업 높이 *',
                        prefixIcon: Icon(Icons.height),
                        border: OutlineInputBorder(),
                      ),
                      items: [8, 10, 12, 14].map((m) {
                        return DropdownMenuItem(
                          value: m,
                          child: Text('${m}m'),
                        );
                      }).toList(),
                      onChanged: (value) {
                        setState(() => _selectedMeter = value);
                        _fetchPrice();
                      },
                      validator: (value) {
                        if (_selectedEquipmentType == 'AERIAL_PLATFORM' && value == null) {
                          return '작업 높이를 선택해주세요';
                        }
                        return null;
                      },
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: DropdownButtonFormField<int>(
                      value: _selectedDays,
                      decoration: const InputDecoration(
                        labelText: '작업 일수 *',
                        prefixIcon: Icon(Icons.calendar_today),
                        border: OutlineInputBorder(),
                      ),
                      items: [1, 2, 3, 4].map((d) {
                        return DropdownMenuItem(
                          value: d,
                          child: Text('$d일'),
                        );
                      }).toList(),
                      onChanged: (value) {
                        setState(() => _selectedDays = value);
                        _fetchPrice();
                      },
                      validator: (value) {
                        if (_selectedEquipmentType == 'AERIAL_PLATFORM' && value == null) {
                          return '작업 일수를 선택해주세요';
                        }
                        return null;
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
            ],

            // 고소작업차: 톤수 + 시간 선택
            if (_selectedEquipmentType == 'HIGH_LIFT_TRUCK') ...[
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      value: _selectedTonnage,
                      decoration: const InputDecoration(
                        labelText: '톤수 *',
                        prefixIcon: Icon(Icons.local_shipping),
                        border: OutlineInputBorder(),
                      ),
                      items: ['1톤 (12미터)', '2.5톤 (18미터)', '3.5톤 (23미터)', '5톤 (40미터)', '16톤이상'].map((t) {
                        return DropdownMenuItem(
                          value: t,
                          child: Text(t),
                        );
                      }).toList(),
                      onChanged: (value) {
                        setState(() => _selectedTonnage = value);
                        _fetchPrice();
                      },
                      validator: (value) {
                        if (_selectedEquipmentType == 'HIGH_LIFT_TRUCK' && value == null) {
                          return '톤수를 선택해주세요';
                        }
                        return null;
                      },
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: DropdownButtonFormField<int>(
                      value: _selectedHours,
                      decoration: const InputDecoration(
                        labelText: '작업 시간 *',
                        prefixIcon: Icon(Icons.timer),
                        border: OutlineInputBorder(),
                      ),
                      items: [1, 2, 3, 4, 5, 6, 7, 8].map((h) {
                        return DropdownMenuItem(
                          value: h,
                          child: Text('$h시간'),
                        );
                      }).toList(),
                      onChanged: (value) {
                        setState(() => _selectedHours = value);
                        _fetchPrice();
                      },
                      validator: (value) {
                        if (_selectedEquipmentType == 'HIGH_LIFT_TRUCK' && value == null) {
                          return '작업 시간을 선택해주세요';
                        }
                        return null;
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
            ],


            // 담당자 정보
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _contactNameController,
                    decoration: const InputDecoration(
                      labelText: '현장 담당자',
                      prefixIcon: Icon(Icons.person),
                      border: OutlineInputBorder(),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _contactPhoneController,
                    keyboardType: TextInputType.text,
                    decoration: const InputDecoration(
                      labelText: '담당자 연락처',
                      prefixIcon: Icon(Icons.phone),
                      border: OutlineInputBorder(),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),

            // 작업 내용
            TextFormField(
              controller: _descriptionController,
              maxLines: 3,
              decoration: const InputDecoration(
                labelText: '작업 내용',
                hintText: '작업 상세 내용을 입력해주세요',
                prefixIcon: Icon(Icons.description),
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 16),

            // 금액
            TextFormField(
              controller: _priceController,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(
                labelText: '제시 금액 (원)',
                hintText: '협의 가능',
                prefixIcon: const Icon(Icons.payment),
                border: const OutlineInputBorder(),
                suffixIcon: (_isNightTime && _selectedEquipmentType == 'HIGH_LIFT_TRUCK')
                    ? Container(
                        margin: const EdgeInsets.only(right: 8),
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.orange.shade100,
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Text('야간 할증', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.orange.shade800)),
                      )
                    : null,
              ),
            ),
            const SizedBox(height: 16),

            // 최소 장비 공급사 별점
            DropdownButtonFormField<double>(
              value: _minDriverRating,
              decoration: const InputDecoration(
                labelText: '최소 장비 공급사 별점',
                prefixIcon: Icon(Icons.star),
                border: OutlineInputBorder(),
              ),
              items: const [
                DropdownMenuItem<double>(value: null, child: Text('무관')),
                DropdownMenuItem<double>(value: 3.0, child: Text('3.0점 이상')),
                DropdownMenuItem<double>(value: 3.5, child: Text('3.5점 이상')),
                DropdownMenuItem<double>(value: 4.0, child: Text('4.0점 이상')),
                DropdownMenuItem<double>(value: 4.5, child: Text('4.5점 이상')),
              ],
              onChanged: (value) {
                setState(() => _minDriverRating = value);
              },
            ),
            const SizedBox(height: 16),

            // 장비 연식 제한
            DropdownButtonFormField<int>(
              value: _maxEquipmentAge,
              decoration: const InputDecoration(
                labelText: '장비 연식 제한',
                prefixIcon: Icon(Icons.directions_car),
                border: OutlineInputBorder(),
              ),
              items: const [
                DropdownMenuItem<int>(value: null, child: Text('무관')),
                DropdownMenuItem<int>(value: 3, child: Text('3년 이내')),
                DropdownMenuItem<int>(value: 5, child: Text('5년 이내')),
                DropdownMenuItem<int>(value: 10, child: Text('10년 이내')),
              ],
              onChanged: (value) {
                setState(() => _maxEquipmentAge = value);
              },
            ),
            const SizedBox(height: 16),

            // 지정 배차 토글
            Card(
              color: _isPreferredDispatch ? Colors.blue[50] : null,
              child: SwitchListTile(
                title: Row(
                  children: [
                    Icon(
                      Icons.person_pin,
                      color: _isPreferredDispatch ? Colors.blue : Colors.grey,
                    ),
                    const SizedBox(width: 8),
                    const Text('지정 배차'),
                  ],
                ),
                subtitle: const Text('특정 장비 공급사를 지정하여 배차합니다'),
                value: _isPreferredDispatch,
                onChanged: (value) {
                  setState(() {
                    _isPreferredDispatch = value;
                    if (value) {
                      _loadDrivers();
                    } else {
                      _selectedDriver = null;
                      _filteredDrivers = _allDrivers;
                      _driverSearchController.clear();
                    }
                  });
                },
                activeColor: Colors.blue,
              ),
            ),

            // 지정 장비 공급사 검색
            if (_isPreferredDispatch) ...[
              const SizedBox(height: 12),
              if (_selectedDriver != null) ...[
                Card(
                  color: Colors.blue[50],
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Text(
                                    _selectedDriver!['name'] ?? '',
                                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                                  ),
                                  if (_selectedDriver!['businessName'] != null) ...[
                                    const SizedBox(width: 8),
                                    Text(
                                      '(${_selectedDriver!['businessName']})',
                                      style: TextStyle(color: Colors.grey[600], fontSize: 14),
                                    ),
                                  ],
                                ],
                              ),
                              const SizedBox(height: 4),
                              Row(
                                children: [
                                  if (_selectedDriver!['email'] != null)
                                    Text(
                                      _selectedDriver!['email'],
                                      style: TextStyle(color: Colors.grey[600], fontSize: 13),
                                    ),
                                  if (_selectedDriver!['phone'] != null) ...[
                                    const SizedBox(width: 12),
                                    Text(
                                      _selectedDriver!['phone'],
                                      style: TextStyle(color: Colors.grey[600], fontSize: 13),
                                    ),
                                  ],
                                ],
                              ),
                              const SizedBox(height: 4),
                              Row(
                                children: [
                                  Icon(Icons.star, size: 14, color: Colors.amber[700]),
                                  const SizedBox(width: 4),
                                  Text(
                                    '${(_selectedDriver!['averageRating'] ?? 0.0).toStringAsFixed(1)} (${_selectedDriver!['totalRatings'] ?? 0}건)',
                                    style: TextStyle(color: Colors.blue[700], fontSize: 12),
                                  ),
                                  if ((_selectedDriver!['workCountWithCompany'] ?? 0) > 0) ...[
                                    const SizedBox(width: 12),
                                    Text(
                                      '함께 작업: ${_selectedDriver!['workCountWithCompany']}회',
                                      style: TextStyle(color: Colors.blue[700], fontSize: 12),
                                    ),
                                  ],
                                ],
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close),
                          onPressed: () {
                            setState(() {
                              _selectedDriver = null;
                              _driverSearchController.clear();
                            });
                          },
                        ),
                      ],
                    ),
                  ),
                ),
              ] else ...[
                if (_isLoadingDrivers)
                  const Center(
                    child: Padding(
                      padding: EdgeInsets.all(16),
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  )
                else ...[
                  TextFormField(
                    controller: _driverSearchController,
                    decoration: const InputDecoration(
                      labelText: '장비 공급사 검색',
                      hintText: '이름, 사업자명, 이메일, 전화번호',
                      prefixIcon: Icon(Icons.search),
                      border: OutlineInputBorder(),
                    ),
                    onChanged: _filterDrivers,
                    validator: (value) {
                      if (_isPreferredDispatch && _selectedDriver == null) {
                        return '장비 공급사를 검색하여 선택해주세요';
                      }
                      return null;
                    },
                  ),
                  if (_filteredDrivers.isNotEmpty)
                    Container(
                      margin: const EdgeInsets.only(top: 4),
                      constraints: const BoxConstraints(maxHeight: 200),
                      decoration: BoxDecoration(
                        border: Border.all(color: Colors.grey[300]!),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: ListView.builder(
                        shrinkWrap: true,
                        itemCount: _filteredDrivers.length > 20 ? 20 : _filteredDrivers.length,
                        itemBuilder: (context, index) {
                          final driver = _filteredDrivers[index];
                          return InkWell(
                            onTap: () {
                              setState(() {
                                _selectedDriver = driver;
                                _driverSearchController.clear();
                              });
                            },
                            child: Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                border: Border(
                                  bottom: index < _filteredDrivers.length - 1
                                      ? BorderSide(color: Colors.grey[200]!)
                                      : BorderSide.none,
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Text(
                                        driver['name'] ?? '',
                                        style: const TextStyle(fontWeight: FontWeight.w600),
                                      ),
                                      if (driver['businessName'] != null) ...[
                                        const SizedBox(width: 8),
                                        Text(
                                          '(${driver['businessName']})',
                                          style: TextStyle(color: Colors.grey[600], fontSize: 13),
                                        ),
                                      ],
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Row(
                                    children: [
                                      if (driver['email'] != null)
                                        Text(
                                          driver['email'],
                                          style: TextStyle(color: Colors.grey[500], fontSize: 12),
                                        ),
                                      if (driver['phone'] != null && (driver['phone'] as String).isNotEmpty) ...[
                                        const SizedBox(width: 8),
                                        Text(
                                          driver['phone'],
                                          style: TextStyle(color: Colors.grey[500], fontSize: 12),
                                        ),
                                      ],
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Row(
                                    children: [
                                      Icon(Icons.star, size: 12, color: Colors.amber[700]),
                                      const SizedBox(width: 4),
                                      Text(
                                        '${(driver['averageRating'] ?? 0.0).toStringAsFixed(1)} (${driver['totalRatings'] ?? 0}건)',
                                        style: TextStyle(color: Colors.blue[700], fontSize: 11),
                                      ),
                                      if ((driver['workCountWithCompany'] ?? 0) > 0) ...[
                                        const SizedBox(width: 8),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                                          decoration: BoxDecoration(
                                            color: Colors.orange[50],
                                            borderRadius: BorderRadius.circular(8),
                                          ),
                                          child: Text(
                                            '함께 ${driver['workCountWithCompany']}회',
                                            style: TextStyle(color: Colors.orange[700], fontSize: 10, fontWeight: FontWeight.w600),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                ],
              ],
              const SizedBox(height: 8),
              Text(
                '지정 장비 공급사를 선택하면 해당 장비 공급사에게 먼저 배차 요청이 전달됩니다.',
                style: TextStyle(color: Colors.grey[600], fontSize: 12),
              ),
            ],
            const SizedBox(height: 24),

            // 등록 버튼
            ElevatedButton(
              onPressed: _isLoading ? null : _submit,
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.orange[600],
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
              ),
              child: _isLoading
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Text(
                      '배차 등록',
                      style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                    ),
            ),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }
}
