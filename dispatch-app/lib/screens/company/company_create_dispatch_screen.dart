import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../providers/auth_provider.dart';
import '../../services/api_service.dart';

class CompanyCreateDispatchScreen extends StatefulWidget {
  const CompanyCreateDispatchScreen({super.key});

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
  int? _estimatedHours;
  double? _minHeight;
  int? _minDriverRating;
  int? _minVehicleYear;
  bool _isUrgent = false;
  bool _isLoading = false;

  // 작업 코드
  final _workCodeController = TextEditingController();
  bool _workCodeLoading = false;
  String? _workCodeError;
  bool _workCodeApplied = false;
  String? _appliedWorkCode;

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
  int? _selectedMeter; // 고소작업대: 7, 10, 12, 15m
  String? _selectedTonnage; // 고소작업차: "1~3.5톤", "5톤", "16톤이상"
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
      _selectedTonnage = null;
      _selectedHours = null;
      _priceController.clear();
    });
  }

  // 단가 조회 및 자동 입력
  Future<void> _fetchPrice() async {
    try {
      // 고소작업대: 미터 선택 시 (일수는 항상 1로 고정)
      if (_selectedEquipmentType == 'AERIAL_PLATFORM' && _selectedMeter != null) {
        final response = await _apiService.lookupPrice(
          equipmentType: 'AERIAL_PLATFORM',
          meter: _selectedMeter,
          durationType: 'DAY',
          durationValue: 1, // 항상 1일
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
    } catch (e) {
      // 단가 조회 실패 시 무시 (사용자가 직접 입력 가능)
    }
  }

  // 작업 코드 조회 및 자동 채움
  Future<void> _lookupWorkCode() async {
    final code = _workCodeController.text.trim().toUpperCase();
    if (code.isEmpty) return;

    setState(() {
      _workCodeLoading = true;
      _workCodeError = null;
    });

    try {
      final response = await _apiService.lookupWorkCode(code);
      if (response.data['success'] == true && response.data['data'] != null) {
        final wc = response.data['data'];
        final status = wc['status'];

        if (status != 'AVAILABLE') {
          setState(() {
            _workCodeError = status == 'USED' ? '이미 사용된 코드입니다' : '만료된 코드입니다';
          });
          return;
        }

        setState(() {
          _appliedWorkCode = wc['code'];
          _workCodeApplied = true;

          if (wc['siteAddress'] != null) {
            _addressController.text = wc['siteAddress'];
          }
          if (wc['siteDetail'] != null) {
            _detailController.text = wc['siteDetail'];
          }
          if (wc['workDate'] != null) {
            _selectedDate = DateTime.parse(wc['workDate']);
          }
          if (wc['workTime'] != null) {
            final parts = wc['workTime'].toString().split(':');
            if (parts.length >= 2) {
              _selectedTime = TimeOfDay(
                hour: int.parse(parts[0]),
                minute: int.parse(parts[1]),
              );
            }
          }
          if (wc['equipmentType'] != null) {
            _selectedEquipmentType = wc['equipmentType'];
          }
          if (wc['equipmentHeight'] != null) {
            _minHeight = (wc['equipmentHeight'] as num).toDouble();
            if (_selectedEquipmentType == 'AERIAL_PLATFORM') {
              _selectedMeter = wc['equipmentHeight'].toInt();
            }
          }
          if (wc['price'] != null) {
            _priceController.text = wc['price'].toString();
          }
          if (wc['workDescription'] != null) {
            _descriptionController.text = wc['workDescription'];
          }
        });
      } else {
        setState(() {
          _workCodeError = '유효하지 않은 작업 코드입니다';
        });
      }
    } catch (e) {
      setState(() {
        _workCodeError = '작업 코드 조회에 실패했습니다';
      });
    } finally {
      if (mounted) {
        setState(() => _workCodeLoading = false);
      }
    }
  }

  // 승인된 기사 전체 로드 (웹과 동일: /dispatches/approved-drivers)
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
            };
          }).toList();
          _filteredDrivers = _allDrivers;
        });
      }
    } catch (e) {
      debugPrint('기사 목록 로드 실패: $e');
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
        estimatedHours: _estimatedHours,
        minHeight: _minHeight,
        price: _priceController.text.isNotEmpty ? double.tryParse(_priceController.text) : null,
        isUrgent: _isUrgent,
        minDriverRating: _minDriverRating,
        minVehicleYear: _minVehicleYear,
        preferredDriverId: _isPreferredDispatch && _selectedDriver != null ? _selectedDriver!['id'] as int : null,
        workCode: _workCodeApplied ? _appliedWorkCode : null,
      );

      if (response.data['success'] && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('배차가 등록되었습니다')),
        );
        _clearForm();
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(response.data['message'] ?? '등록 실패')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('배차 등록에 실패했습니다')),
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
      _estimatedHours = null;
      _minHeight = null;
      _minDriverRating = null;
      _minVehicleYear = null;
      _isUrgent = false;
      _isPreferredDispatch = false;
      _selectedDriver = null;
      _filteredDrivers = _allDrivers;
      _selectedMeter = null;
      _selectedTonnage = null;
      _selectedHours = null;
      _workCodeApplied = false;
      _workCodeError = null;
      _appliedWorkCode = null;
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
            // 작업 코드 입력
            Card(
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
                side: BorderSide(
                  color: _workCodeApplied ? Colors.green : Colors.grey[300]!,
                  width: _workCodeApplied ? 2 : 1,
                ),
              ),
              color: _workCodeApplied ? Colors.green[50] : null,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(Icons.qr_code, size: 20, color: _workCodeApplied ? Colors.green[700] : Colors.grey[600]),
                        const SizedBox(width: 8),
                        Text(
                          '작업 코드',
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            fontSize: 15,
                            color: _workCodeApplied ? Colors.green[700] : Colors.grey[800],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '원청에서 받은 작업 코드를 입력하면 정보가 자동으로 채워집니다',
                      style: TextStyle(fontSize: 12, color: Colors.grey[500]),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: TextFormField(
                            controller: _workCodeController,
                            textCapitalization: TextCapitalization.characters,
                            style: const TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                              letterSpacing: 2,
                            ),
                            decoration: InputDecoration(
                              hintText: 'SK-XXXX',
                              hintStyle: TextStyle(color: Colors.grey[300], letterSpacing: 2),
                              border: const OutlineInputBorder(),
                              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                              filled: _workCodeApplied,
                              fillColor: Colors.green[50],
                            ),
                            onChanged: (_) {
                              setState(() {
                                _workCodeApplied = false;
                                _workCodeError = null;
                              });
                            },
                          ),
                        ),
                        const SizedBox(width: 8),
                        SizedBox(
                          height: 48,
                          child: ElevatedButton(
                            onPressed: _workCodeLoading || _workCodeController.text.trim().isEmpty
                                ? null
                                : _lookupWorkCode,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: Colors.blue[600],
                              foregroundColor: Colors.white,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(8),
                              ),
                            ),
                            child: _workCodeLoading
                                ? const SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                                  )
                                : const Text('조회'),
                          ),
                        ),
                      ],
                    ),
                    if (_workCodeError != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Text(
                          _workCodeError!,
                          style: const TextStyle(color: Colors.red, fontSize: 12),
                        ),
                      ),
                    if (_workCodeApplied)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Row(
                          children: [
                            Icon(Icons.check_circle, size: 16, color: Colors.green[600]),
                            const SizedBox(width: 4),
                            Text(
                              '작업 코드가 적용되었습니다',
                              style: TextStyle(color: Colors.green[600], fontSize: 12, fontWeight: FontWeight.w500),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 8),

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
            //     subtitle: const Text('모든 기사에게 즉시 노출됩니다'),
            //     value: _isUrgent,
            //     onChanged: _isPreferredDispatch ? null : (value) {
            //       setState(() => _isUrgent = value);
            //     },
            //     activeColor: Colors.red,
            //   ),
            // ),
            // const SizedBox(height: 8),

            // 현장 주소
            TextFormField(
              controller: _addressController,
              decoration: const InputDecoration(
                labelText: '현장 주소 *',
                hintText: '서울시 강남구 테헤란로 123',
                prefixIcon: Icon(Icons.location_on),
                border: OutlineInputBorder(),
              ),
              validator: (value) {
                if (value == null || value.isEmpty) {
                  return '현장 주소를 입력해주세요';
                }
                return null;
              },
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

            // 고소작업대: 미터 선택
            if (_selectedEquipmentType == 'AERIAL_PLATFORM') ...[
              DropdownButtonFormField<int>(
                value: _selectedMeter,
                decoration: const InputDecoration(
                  labelText: '작업 높이 (m) *',
                  prefixIcon: Icon(Icons.height),
                  border: OutlineInputBorder(),
                ),
                items: [7, 10, 12, 15].map((m) {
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
                      items: ['1~3.5톤', '5톤', '16톤이상'].map((t) {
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

            // 예상 작업 시간 (고소작업대만)
            if (_selectedEquipmentType == 'AERIAL_PLATFORM') ...[
              DropdownButtonFormField<int>(
                value: _estimatedHours,
                decoration: const InputDecoration(
                  labelText: '예상 작업 시간',
                  prefixIcon: Icon(Icons.timer),
                  border: OutlineInputBorder(),
                ),
                items: [1, 2, 3, 4, 5, 6, 7, 8].map((hours) {
                  return DropdownMenuItem(
                    value: hours,
                    child: Text('$hours시간'),
                  );
                }).toList(),
                onChanged: (value) {
                  setState(() {
                    _estimatedHours = value;
                  });
                },
              ),
              const SizedBox(height: 16),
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
                    keyboardType: TextInputType.phone,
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
              decoration: const InputDecoration(
                labelText: '제시 금액 (원)',
                hintText: '협의 가능',
                prefixIcon: Icon(Icons.payment),
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 16),

            // 최소 기사 별점
            DropdownButtonFormField<int>(
              value: _minDriverRating,
              decoration: const InputDecoration(
                labelText: '최소 기사 별점',
                prefixIcon: Icon(Icons.star),
                border: OutlineInputBorder(),
              ),
              items: [
                const DropdownMenuItem(
                  value: null,
                  child: Text('제한 없음'),
                ),
                ...List.generate(5, (index) => index + 1).map((rating) {
                  return DropdownMenuItem(
                    value: rating,
                    child: Row(
                      children: [
                        ...List.generate(rating, (_) => const Icon(Icons.star, size: 16, color: Colors.amber)),
                        const SizedBox(width: 4),
                        Text('$rating점 이상'),
                      ],
                    ),
                  );
                }),
              ],
              onChanged: (value) {
                setState(() {
                  _minDriverRating = value;
                });
              },
            ),
            const SizedBox(height: 16),

            // 최소 차량 연식
            DropdownButtonFormField<int>(
              value: _minVehicleYear,
              decoration: const InputDecoration(
                labelText: '최소 차량 연식',
                prefixIcon: Icon(Icons.directions_car),
                border: OutlineInputBorder(),
              ),
              items: [
                const DropdownMenuItem(
                  value: null,
                  child: Text('제한 없음'),
                ),
                ...List.generate(6, (index) {
                  final year = 2020 + index;
                  return DropdownMenuItem(
                    value: year,
                    child: Text('$year년식 이상'),
                  );
                }),
              ],
              onChanged: (value) {
                setState(() {
                  _minVehicleYear = value;
                });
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
                subtitle: const Text('특정 기사를 지정하여 배차합니다'),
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

            // 지정 기사 검색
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
                      labelText: '기사 검색',
                      hintText: '이름, 사업자명, 이메일, 전화번호',
                      prefixIcon: Icon(Icons.search),
                      border: OutlineInputBorder(),
                    ),
                    onChanged: _filterDrivers,
                    validator: (value) {
                      if (_isPreferredDispatch && _selectedDriver == null) {
                        return '기사를 검색하여 선택해주세요';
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
                '지정 기사를 선택하면 해당 기사에게 먼저 배차 요청이 전달됩니다.',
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
