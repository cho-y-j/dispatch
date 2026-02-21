import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../providers/dispatch_provider.dart';
import '../providers/auth_provider.dart';
import '../models/dispatch.dart';
import '../services/api_service.dart';
import '../services/dispatch_filter_service.dart';
import 'dispatch_detail_screen.dart';
import 'driver_preferences_screen.dart';
import 'my_vehicle_screen.dart';
import 'driver_registration_screen.dart';

class DispatchListScreen extends StatefulWidget {
  const DispatchListScreen({super.key});

  @override
  State<DispatchListScreen> createState() => _DispatchListScreenState();
}

class _DispatchListScreenState extends State<DispatchListScreen> {
  final ApiService _api = ApiService();
  FilterParams? _filterParams;

  // 게이트 상태
  bool _gateLoading = true;
  int _equipmentCount = 0;
  bool _hasDriver = false; // 기사 등록(서류 제출) 여부
  bool _hasLicense = false; // 운전면허 제출 여부

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _checkGate();
    });
  }

  Future<void> _checkGate() async {
    setState(() => _gateLoading = true);
    try {
      final results = await Future.wait<dynamic>([
        _api.getMyEquipments(),
        _api.getMyVerificationSummary(),
      ]);

      final equipRes = results[0];
      final verifyRes = results[1];

      if (mounted) {
        final eqList = equipRes.data['success'] == true ? (equipRes.data['data'] as List?) : null;

        // 서류 제출 확인
        bool hasSubmittedDocs = false;
        bool hasLicense = false;
        if (verifyRes.data['success'] == true && verifyRes.data['data'] != null) {
          final verifications = verifyRes.data['data']['verifications'] as Map<String, dynamic>?;
          if (verifications != null && verifications.isNotEmpty) {
            hasSubmittedDocs = true;
            // 운전면허 제출 여부 확인
            if (verifications.containsKey('LICENSE')) {
              hasLicense = true;
            }
          }
        }

        // 어드민 수락 여부 확인
        final user = context.read<AuthProvider>().user;
        final isAdminApproved = user?.isApproved ?? false;

        setState(() {
          _equipmentCount = eqList?.length ?? 0;
          _hasDriver = hasSubmittedDocs;
          _hasLicense = hasLicense;
          _gateLoading = false;
        });

        // 게이트 통과 조건: 장비 있음 OR 운전면허 제출 OR 어드민 수락
        if (_equipmentCount > 0 || _hasLicense || isAdminApproved) {
          context.read<DispatchProvider>().loadAvailableDispatches();
          _loadPreferences();
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() => _gateLoading = false);
        // 게이트 확인 실패 시 일단 배차 목록 로드 시도
        context.read<DispatchProvider>().loadAvailableDispatches();
        _loadPreferences();
      }
    }
  }

  Future<void> _loadPreferences() async {
    try {
      final response = await _api.getDriverPreferences();
      if (response.data['success'] == true) {
        setState(() {
          _filterParams = DispatchFilterService.parsePreferences(response.data['data']);
        });
      }
    } catch (e) {
      // 무시
    }
  }

  Future<void> _refresh() async {
    await _checkGate();
  }

  Future<void> _openFilterSettings() async {
    final result = await Navigator.push<bool>(
      context,
      MaterialPageRoute(builder: (_) => const DriverPreferencesScreen()),
    );
    if (result == true) {
      await _refresh();
    }
  }

  List<Dispatch> _getFilteredDispatches(List<Dispatch> all) {
    if (_filterParams == null) return all;
    return DispatchFilterService.applyFilters(
      dispatches: all,
      filterEnabled: _filterParams!.filterEnabled,
      preferredEquipmentTypes: _filterParams!.preferredEquipmentTypes,
      preferredRegions: _filterParams!.preferredRegions,
      baseLatitude: _filterParams!.baseLatitude,
      baseLongitude: _filterParams!.baseLongitude,
      maxDistanceKm: _filterParams!.maxDistanceKm,
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;

    // 게이트 로딩 중
    if (_gateLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    // 게이트: 장비 OR 운전면허 OR 어드민 수락 → 통과
    final isAdminApproved = user?.isApproved ?? false;
    if (_equipmentCount == 0 && !_hasLicense && !isAdminApproved) {
      return _buildGateScreen();
    }

    return Consumer<DispatchProvider>(
      builder: (context, provider, child) {
        if (provider.isLoading && provider.availableDispatches.isEmpty) {
          return const Center(child: CircularProgressIndicator());
        }

        if (provider.error != null) {
          return RefreshIndicator(
            onRefresh: _refresh,
            child: ListView(
              children: [
                _buildFilterBar(provider.availableDispatches.length, provider.availableDispatches.length),
                const SizedBox(height: 100),
                Center(
                  child: Column(
                    children: [
                      const Icon(Icons.error_outline, size: 64, color: Colors.red),
                      const SizedBox(height: 16),
                      Text(
                        '오류: ${provider.error}',
                        style: const TextStyle(color: Colors.red),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: _refresh,
                        child: const Text('다시 시도'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          );
        }

        final allDispatches = provider.availableDispatches;
        final filteredDispatches = _getFilteredDispatches(allDispatches);

        if (filteredDispatches.isEmpty) {
          return RefreshIndicator(
            onRefresh: _refresh,
            child: ListView(
              children: [
                _buildFilterBar(filteredDispatches.length, allDispatches.length),
                const SizedBox(height: 100),
                Center(
                  child: Column(
                    children: [
                      Icon(
                        _filterParams?.filterEnabled == true ? Icons.filter_list_off : Icons.inbox,
                        size: 64,
                        color: Colors.grey,
                      ),
                      const SizedBox(height: 16),
                      Text(
                        _filterParams?.filterEnabled == true
                            ? '필터 조건에 맞는 배차가 없습니다'
                            : '현재 배차 요청이 없습니다',
                        style: const TextStyle(color: Colors.grey),
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        '당겨서 새로고침',
                        style: TextStyle(color: Colors.grey, fontSize: 12),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          );
        }

        return RefreshIndicator(
          onRefresh: _refresh,
          child: Column(
            children: [
              _buildFilterBar(filteredDispatches.length, allDispatches.length),
              Expanded(
                child: ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: filteredDispatches.length,
                  itemBuilder: (context, index) {
                    final dispatch = filteredDispatches[index];
                    return _DispatchCard(dispatch: dispatch);
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildFilterBar(int filteredCount, int totalCount) {
    final isActive = _filterParams?.filterEnabled == true;
    final equipmentTypes = _filterParams?.preferredEquipmentTypes ?? [];
    final regions = _filterParams?.preferredRegions ?? [];

    final hasActiveFilter = isActive && (equipmentTypes.isNotEmpty || regions.isNotEmpty ||
        (_filterParams?.baseLatitude != null && _filterParams?.baseLongitude != null));

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: hasActiveFilter ? Colors.blue.shade50 : Colors.grey.shade100,
        border: Border(
          bottom: BorderSide(color: Colors.grey.shade300),
        ),
      ),
      child: InkWell(
        onTap: _openFilterSettings,
        child: Row(
          children: [
            Icon(
              Icons.filter_list,
              size: 20,
              color: hasActiveFilter ? Colors.blue : Colors.grey,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: hasActiveFilter
                  ? Text(
                      '$filteredCount/$totalCount건 · ${_buildFilterSummary(equipmentTypes, regions)}',
                      style: const TextStyle(fontSize: 13, color: Colors.blue),
                      overflow: TextOverflow.ellipsis,
                    )
                  : const Text(
                      '필터 설정',
                      style: TextStyle(fontSize: 13, color: Colors.grey),
                    ),
            ),
            Icon(
              Icons.chevron_right,
              size: 20,
              color: hasActiveFilter ? Colors.blue : Colors.grey,
            ),
          ],
        ),
      ),
    );
  }

  String _buildFilterSummary(List<String> equipmentTypes, List<String> regions) {
    final parts = <String>[];

    if (equipmentTypes.isNotEmpty) {
      final typeLabels = {
        'AERIAL_PLATFORM': '고소작업대',
        'HIGH_LIFT_TRUCK': '고소작업차',
        'SCISSOR_LIFT': '시저리프트',
        'BOOM_LIFT': '붐리프트',
        'LADDER_TRUCK': '사다리차',
        'CRANE': '크레인',
        'FORKLIFT': '지게차',
      };
      final names = equipmentTypes
          .map((t) => typeLabels[t] ?? t)
          .take(2)
          .toList();
      if (equipmentTypes.length > 2) {
        names.add('외 ${equipmentTypes.length - 2}개');
      }
      parts.add(names.join(', '));
    }

    if (regions.isNotEmpty) {
      if (regions.length <= 2) {
        parts.add(regions.map((r) => DispatchFilterService.getShortName(r)).join(', '));
      } else {
        parts.add('${DispatchFilterService.getShortName(regions.first)} 외 ${regions.length - 1}개 지역');
      }
    }

    if (_filterParams?.baseLatitude != null) {
      parts.add('${_filterParams!.maxDistanceKm}km');
    }

    return parts.isEmpty ? '필터 설정됨' : parts.join(' · ');
  }

  Widget _buildGateScreen() {
    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 40),
      child: Column(
        children: [
          const Icon(
            Icons.construction,
            size: 80,
            color: Colors.blue,
          ),
          const SizedBox(height: 24),
          const Text(
            '배차를 받으려면\n아래 준비가 필요합니다',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.bold,
              height: 1.4,
            ),
          ),
          const SizedBox(height: 40),

          // 1. 장비 등록
          _GateStepCard(
            step: 1,
            title: '내 장비 등록하기',
            subtitle: '보유 장비를 등록해주세요',
            icon: Icons.local_shipping,
            completed: _equipmentCount > 0,
            onTap: () async {
              await Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const MyVehicleScreen()),
              );
              _checkGate();
            },
          ),
          const SizedBox(height: 16),

          // 2. 서류 제출
          _GateStepCard(
            step: 2,
            title: '서류 제출하기',
            subtitle: '운전면허증, 자격증 등을 제출해주세요',
            icon: Icons.description,
            completed: _hasDriver,
            onTap: () async {
              await Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const DriverRegistrationScreen()),
              );
              _checkGate();
            },
          ),
          const SizedBox(height: 32),

          Text(
            '장비를 등록하면 배차 목록을 볼 수 있습니다',
            style: TextStyle(
              fontSize: 14,
              color: Colors.grey.shade600,
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

class _GateStepCard extends StatelessWidget {
  final int step;
  final String title;
  final String subtitle;
  final IconData icon;
  final bool completed;
  final VoidCallback onTap;

  const _GateStepCard({
    required this.step,
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.completed,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: completed ? Colors.green.shade50 : Colors.white,
      borderRadius: BorderRadius.circular(16),
      elevation: completed ? 0 : 2,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: completed ? Colors.green.shade300 : Colors.grey.shade200,
              width: completed ? 2 : 1,
            ),
          ),
          child: Row(
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  color: completed ? Colors.green : Colors.blue,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  completed ? Icons.check : icon,
                  color: Colors.white,
                  size: 28,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                        color: completed ? Colors.green.shade700 : Colors.black87,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      completed ? '완료' : subtitle,
                      style: TextStyle(
                        fontSize: 14,
                        color: completed ? Colors.green.shade600 : Colors.grey.shade600,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(
                completed ? Icons.check_circle : Icons.chevron_right,
                color: completed ? Colors.green : Colors.grey,
                size: 28,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DispatchCard extends StatelessWidget {
  final Dispatch dispatch;

  const _DispatchCard({required this.dispatch});

  @override
  Widget build(BuildContext context) {
    final dateFormat = DateFormat('MM/dd (E)', 'ko_KR');
    final priceFormat = NumberFormat('#,###');
    final canAccept = dispatch.canAccept ?? true;

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: canAccept ? null : Colors.grey.shade100,
      child: InkWell(
        onTap: () async {
          context.read<DispatchProvider>().setCurrentDispatch(dispatch);
          await Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => DispatchDetailScreen(dispatch: dispatch),
            ),
          );
          // 상세 화면에서 돌아오면 목록 새로고침
          if (context.mounted) {
            context.read<DispatchProvider>().loadAvailableDispatches();
          }
        },
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 지정 배차 표시
              if (dispatch.isPreferredDispatch == true &&
                  dispatch.preferredDriverStatus == 'PENDING') ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [Colors.orange.shade400, Colors.orange.shade600],
                    ),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.star, size: 16, color: Colors.white),
                      SizedBox(width: 6),
                      Text(
                        '지정 배차 요청',
                        style: TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
              ],

              // 장비 타입 & 날짜
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: canAccept
                          ? Theme.of(context).primaryColor.withOpacity(0.1)
                          : Colors.grey.shade300,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      dispatch.equipmentTypeName,
                      style: TextStyle(
                        color: canAccept
                            ? Theme.of(context).primaryColor
                            : Colors.grey.shade600,
                        fontWeight: FontWeight.bold,
                        fontSize: 12,
                      ),
                    ),
                  ),
                  Text(
                    dateFormat.format(dispatch.workDate),
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      color: canAccept ? null : Colors.grey.shade600,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),

              // 주소
              Row(
                children: [
                  Icon(Icons.location_on, size: 16, color: canAccept ? Colors.grey : Colors.grey.shade400),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(
                      dispatch.siteAddress,
                      style: TextStyle(
                        fontSize: 14,
                        color: canAccept ? null : Colors.grey.shade600,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),

              // 시간 & 요금
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      Icon(Icons.access_time, size: 16, color: canAccept ? Colors.grey : Colors.grey.shade400),
                      const SizedBox(width: 4),
                      Text(
                        dispatch.workTime.substring(0, 5),
                        style: TextStyle(
                          fontSize: 14,
                          color: canAccept ? null : Colors.grey.shade600,
                        ),
                      ),
                      if (dispatch.estimatedHours != null) ...[
                        const SizedBox(width: 8),
                        Text(
                          '(약 ${dispatch.estimatedHours}시간)',
                          style: TextStyle(fontSize: 12, color: canAccept ? Colors.grey : Colors.grey.shade400),
                        ),
                      ],
                    ],
                  ),
                  if (dispatch.price != null)
                    Text(
                      '${priceFormat.format(dispatch.price)}원',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                        color: canAccept ? Colors.green : Colors.grey.shade500,
                      ),
                    )
                  else if (dispatch.priceNegotiable == true)
                    Text(
                      '협의',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        color: canAccept ? Colors.orange : Colors.grey.shade500,
                      ),
                    ),
                ],
              ),

              // 수락 불가 사유
              if (!canAccept && dispatch.cannotAcceptReason != null) ...[
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.red.shade50,
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: Colors.red.shade200),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.block, size: 16, color: Colors.red.shade400),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          dispatch.cannotAcceptReason!,
                          style: TextStyle(
                            fontSize: 13,
                            color: Colors.red.shade700,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
