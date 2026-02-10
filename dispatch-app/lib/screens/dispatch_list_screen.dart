import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../providers/dispatch_provider.dart';
import '../providers/auth_provider.dart';
import '../models/dispatch.dart';
import '../services/api_service.dart';
import 'dispatch_detail_screen.dart';
import 'driver_preferences_screen.dart';

class DispatchListScreen extends StatefulWidget {
  const DispatchListScreen({super.key});

  @override
  State<DispatchListScreen> createState() => _DispatchListScreenState();
}

class _DispatchListScreenState extends State<DispatchListScreen> {
  final ApiService _api = ApiService();
  Map<String, dynamic>? _preferences;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<DispatchProvider>().loadAvailableDispatches();
      _loadPreferences();
    });
  }

  Future<void> _loadPreferences() async {
    try {
      final response = await _api.getDriverPreferences();
      if (response.data['success'] == true) {
        setState(() {
          _preferences = response.data['data'];
        });
      }
    } catch (e) {
      // 무시
    }
  }

  Future<void> _refresh() async {
    await context.read<DispatchProvider>().loadAvailableDispatches();
    await _loadPreferences();
  }

  Future<void> _openFilterSettings() async {
    final result = await Navigator.push<bool>(
      context,
      MaterialPageRoute(builder: (_) => const DriverPreferencesScreen()),
    );
    if (result == true) {
      // 필터 설정 저장 후 배차 목록도 새로고침
      await _refresh();
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;

    if (user != null && user.isPending) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.hourglass_empty, size: 64, color: Colors.orange),
              SizedBox(height: 16),
              Text(
                '승인 대기 중',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
              SizedBox(height: 8),
              Text(
                '기사 등록 및 서류 제출 후\n관리자 승인을 기다려주세요.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.grey),
              ),
            ],
          ),
        ),
      );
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
                _buildFilterBar(),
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

        if (provider.availableDispatches.isEmpty) {
          return RefreshIndicator(
            onRefresh: _refresh,
            child: ListView(
              children: [
                _buildFilterBar(),
                const SizedBox(height: 100),
                const Center(
                  child: Column(
                    children: [
                      Icon(Icons.inbox, size: 64, color: Colors.grey),
                      SizedBox(height: 16),
                      Text(
                        '현재 배차 요청이 없습니다',
                        style: TextStyle(color: Colors.grey),
                      ),
                      SizedBox(height: 8),
                      Text(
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
              _buildFilterBar(),
              Expanded(
                child: ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: provider.availableDispatches.length,
                  itemBuilder: (context, index) {
                    final dispatch = provider.availableDispatches[index];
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

  Widget _buildFilterBar() {
    final equipmentTypes = _preferences?['preferredEquipmentTypes'] as List<dynamic>? ?? [];
    final regions = _preferences?['preferredRegions'] as List<dynamic>? ?? [];

    final hasActiveFilter = equipmentTypes.isNotEmpty || regions.isNotEmpty;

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
                      _buildFilterSummary(equipmentTypes, regions),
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

  String _buildFilterSummary(List<dynamic> equipmentTypes, List<dynamic> regions) {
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
        parts.add(regions.join(', '));
      } else {
        parts.add('${regions.first} 외 ${regions.length - 1}개 지역');
      }
    }

    return parts.isEmpty ? '필터 설정됨' : parts.join(' · ');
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
