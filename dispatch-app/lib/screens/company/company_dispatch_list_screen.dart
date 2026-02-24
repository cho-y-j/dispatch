import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../providers/auth_provider.dart';
import '../../services/api_service.dart';
import 'company_dispatch_detail_screen.dart';

class CompanyDispatchListScreen extends StatefulWidget {
  const CompanyDispatchListScreen({super.key});

  @override
  State<CompanyDispatchListScreen> createState() => _CompanyDispatchListScreenState();
}

class _CompanyDispatchListScreenState extends State<CompanyDispatchListScreen> with WidgetsBindingObserver {
  final ApiService _apiService = ApiService();
  List<dynamic> _dispatches = [];
  bool _isLoading = false;
  String? _error;

  // Filters
  String _statusFilter = 'ALL';
  String _searchQuery = '';
  String _sortOption = 'workSoonest';
  String? _regionFilter;
  String? _equipmentFilter;
  bool _showFilters = false;
  final TextEditingController _searchController = TextEditingController();

  static const List<String> _regions = [
    '서울', '경기', '인천', '강원', '충북', '충남', '세종', '대전',
    '광주', '전북', '전남', '대구', '경북', '부산', '울산', '경남', '제주',
  ];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _loadDispatches();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _searchController.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _loadDispatches();
    }
  }

  Future<void> _loadDispatches() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final response = await _apiService.getCompanyDispatches();
      if (response.data['success']) {
        if (!mounted) return;
        setState(() {
          _dispatches = response.data['data'] ?? [];
        });
      } else {
        if (!mounted) return;
        setState(() {
          _error = response.data['message'];
        });
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '배차 목록을 불러오지 못했습니다';
      });
    } finally {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
      });
    }
  }

  List<dynamic> get _filteredDispatches {
    var result = List<dynamic>.from(_dispatches);

    // Date filter: ALL, ACTIVE, OPEN, MATCHED → 오늘 이후만
    final today = DateTime.now();
    final todayStr = '${today.year}-${today.month.toString().padLeft(2, '0')}-${today.day.toString().padLeft(2, '0')}';
    if (_statusFilter == 'ALL' || _statusFilter == 'ACTIVE' || _statusFilter == 'OPEN' || _statusFilter == 'MATCHED') {
      result = result.where((d) {
        final workDate = (d['workDate'] ?? '').toString();
        if (workDate.isEmpty) return true;
        return workDate.compareTo(todayStr) >= 0;
      }).toList();
    }

    // Status filter
    if (_statusFilter == 'ALL') {
      // 전체: 취소 제외
      result = result.where((d) => d['status'] != 'CANCELLED').toList();
    } else if (_statusFilter == 'ACTIVE') {
      result = result.where((d) =>
        d['status'] != 'COMPLETED' && d['status'] != 'CANCELLED'
      ).toList();
    } else {
      result = result.where((d) => d['status'] == _statusFilter).toList();
    }

    // Search
    if (_searchQuery.isNotEmpty) {
      final q = _searchQuery.toLowerCase();
      result = result.where((d) {
        final address = (d['siteAddress'] ?? '').toString().toLowerCase();
        final driver = (d['driverName'] ?? '').toString().toLowerCase();
        final code = (d['codeNumber'] ?? '').toString().toLowerCase();
        return address.contains(q) || driver.contains(q) || code.contains(q);
      }).toList();
    }

    // Region
    if (_regionFilter != null) {
      result = result.where((d) {
        final address = (d['siteAddress'] ?? '').toString();
        return address.startsWith(_regionFilter!);
      }).toList();
    }

    // Equipment
    if (_equipmentFilter != null) {
      result = result.where((d) {
        final eq = (d['equipmentType'] ?? '').toString();
        return eq == _equipmentFilter;
      }).toList();
    }

    // Sort
    result.sort((a, b) {
      switch (_sortOption) {
        case 'workSoonest':
          final dateA = '${a['workDate'] ?? ''}${a['workTime'] ?? ''}';
          final dateB = '${b['workDate'] ?? ''}${b['workTime'] ?? ''}';
          return dateA.compareTo(dateB);
        case 'workLatest':
          final dateA = '${a['workDate'] ?? ''}${a['workTime'] ?? ''}';
          final dateB = '${b['workDate'] ?? ''}${b['workTime'] ?? ''}';
          return dateB.compareTo(dateA);
        case 'regNewest':
          return (b['id'] ?? 0).compareTo(a['id'] ?? 0);
        case 'regOldest':
          return (a['id'] ?? 0).compareTo(b['id'] ?? 0);
        case 'priceHigh':
          return ((b['price'] ?? 0) as num).compareTo((a['price'] ?? 0) as num);
        case 'priceLow':
          return ((a['price'] ?? 0) as num).compareTo((b['price'] ?? 0) as num);
        default:
          return 0;
      }
    });

    return result;
  }

  int _countByStatus(String status) {
    final today = DateTime.now();
    final todayStr = '${today.year}-${today.month.toString().padLeft(2, '0')}-${today.day.toString().padLeft(2, '0')}';

    bool dateFilter(dynamic d) {
      if (status == 'COMPLETED' || status == 'CANCELLED') return true;
      final workDate = (d['workDate'] ?? '').toString();
      if (workDate.isEmpty) return true;
      return workDate.compareTo(todayStr) >= 0;
    }

    if (status == 'ALL') return _dispatches.where((d) => d['status'] != 'CANCELLED' && dateFilter(d)).length;
    if (status == 'ACTIVE') {
      return _dispatches.where((d) =>
        d['status'] != 'COMPLETED' && d['status'] != 'CANCELLED' && dateFilter(d)
      ).length;
    }
    return _dispatches.where((d) => d['status'] == status && dateFilter(d)).length;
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
              const Text('승인 대기 중', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              Text('관리자 승인 후 배차 서비스를\n이용하실 수 있습니다.',
                textAlign: TextAlign.center, style: TextStyle(color: Colors.grey[600])),
            ],
          ),
        ),
      );
    }

    if (_isLoading && _dispatches.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null && _dispatches.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(_error!, style: const TextStyle(color: Colors.red)),
            const SizedBox(height: 16),
            ElevatedButton(onPressed: _loadDispatches, child: const Text('다시 시도')),
          ],
        ),
      );
    }

    final filtered = _filteredDispatches;

    return Column(
      children: [
        // Status Tabs
        _buildStatusTabs(),

        // Search Bar
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(
            children: [
              Expanded(
                child: SizedBox(
                  height: 40,
                  child: TextField(
                    controller: _searchController,
                    onChanged: (v) => setState(() => _searchQuery = v),
                    decoration: InputDecoration(
                      hintText: '주소, 장비 공급사명, 코드 검색...',
                      hintStyle: TextStyle(fontSize: 13, color: Colors.grey[400]),
                      prefixIcon: const Icon(Icons.search, size: 20),
                      suffixIcon: _searchQuery.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.close, size: 18),
                              onPressed: () {
                                _searchController.clear();
                                setState(() => _searchQuery = '');
                              },
                            )
                          : null,
                      contentPadding: const EdgeInsets.symmetric(vertical: 0),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: BorderSide(color: Colors.grey[300]!),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: const BorderSide(color: Colors.blue),
                      ),
                    ),
                    style: const TextStyle(fontSize: 13),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              InkWell(
                onTap: () => setState(() => _showFilters = !_showFilters),
                borderRadius: BorderRadius.circular(8),
                child: Container(
                  height: 40,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  decoration: BoxDecoration(
                    color: _showFilters || _regionFilter != null || _equipmentFilter != null || _sortOption != 'workSoonest'
                        ? Colors.blue[50]
                        : Colors.white,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: _showFilters || _regionFilter != null || _equipmentFilter != null || _sortOption != 'workSoonest'
                          ? Colors.blue[300]!
                          : Colors.grey[300]!,
                    ),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.tune, size: 18,
                        color: _showFilters ? Colors.blue[700] : Colors.grey[600]),
                      const SizedBox(width: 4),
                      Text('필터', style: TextStyle(
                        fontSize: 13,
                        color: _showFilters ? Colors.blue[700] : Colors.grey[600],
                        fontWeight: FontWeight.w500,
                      )),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),

        // Filter Panel
        if (_showFilters) _buildFilterPanel(),

        // Result count
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
          child: Row(
            children: [
              Text('${filtered.length}건', style: TextStyle(
                fontSize: 13, color: Colors.grey[600], fontWeight: FontWeight.w500)),
              const Spacer(),
              if (_regionFilter != null || _equipmentFilter != null)
                GestureDetector(
                  onTap: () => setState(() {
                    _regionFilter = null;
                    _equipmentFilter = null;
                    _sortOption = 'workSoonest';
                  }),
                  child: Text('필터 초기화', style: TextStyle(
                    fontSize: 12, color: Colors.red[400])),
                ),
            ],
          ),
        ),

        // List
        Expanded(
          child: filtered.isEmpty
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.inbox, size: 60, color: Colors.grey[300]),
                      const SizedBox(height: 12),
                      Text(
                        _dispatches.isEmpty ? '등록된 배차가 없습니다' : '조건에 맞는 배차가 없습니다',
                        style: TextStyle(fontSize: 15, color: Colors.grey[500]),
                      ),
                    ],
                  ),
                )
              : RefreshIndicator(
                  onRefresh: _loadDispatches,
                  child: ListView.builder(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    itemCount: filtered.length,
                    itemBuilder: (context, index) {
                      final dispatch = filtered[index];
                      return _DispatchCard(
                        dispatch: dispatch,
                        onTap: () async {
                          await Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => CompanyDispatchDetailScreen(
                                dispatchId: dispatch['id'],
                              ),
                            ),
                          );
                          _loadDispatches();
                        },
                      );
                    },
                  ),
                ),
        ),
      ],
    );
  }

  Widget _buildStatusTabs() {
    final tabs = [
      {'key': 'ALL', 'label': '전체'},
      {'key': 'ACTIVE', 'label': '진행중'},
      {'key': 'OPEN', 'label': '대기'},
      {'key': 'MATCHED', 'label': '매칭'},
      {'key': 'COMPLETED', 'label': '완료'},
      {'key': 'CANCELLED', 'label': '취소'},
    ];

    return Container(
      height: 44,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      child: ListView(
        scrollDirection: Axis.horizontal,
        children: tabs.map((tab) {
          final key = tab['key']!;
          final isActive = _statusFilter == key;
          final count = _countByStatus(key);
          return Padding(
            padding: const EdgeInsets.symmetric(horizontal: 3, vertical: 6),
            child: InkWell(
              onTap: () => setState(() => _statusFilter = key),
              borderRadius: BorderRadius.circular(20),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                decoration: BoxDecoration(
                  color: isActive ? Colors.blue : Colors.grey[100],
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  children: [
                    Text(tab['label']!, style: TextStyle(
                      color: isActive ? Colors.white : Colors.grey[700],
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                    )),
                    const SizedBox(width: 4),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                      decoration: BoxDecoration(
                        color: isActive ? Colors.white.withValues(alpha: 0.25) : Colors.grey[300],
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text('$count', style: TextStyle(
                        color: isActive ? Colors.white : Colors.grey[600],
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                      )),
                    ),
                  ],
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildFilterPanel() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.grey[50],
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.grey[200]!),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Sort
          Text('정렬', style: TextStyle(fontSize: 12, color: Colors.grey[600], fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              _sortChip('workSoonest', '작업일 빠른순'),
              _sortChip('workLatest', '작업일 늦은순'),
              _sortChip('regNewest', '최신 등록순'),
              _sortChip('priceHigh', '가격 높은순'),
              _sortChip('priceLow', '가격 낮은순'),
            ],
          ),
          const SizedBox(height: 12),

          // Region
          Text('지역', style: TextStyle(fontSize: 12, color: Colors.grey[600], fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              _filterChip(null, '전체', _regionFilter == null, (v) => setState(() => _regionFilter = v)),
              ..._regions.map((r) => _filterChip(r, r, _regionFilter == r, (v) => setState(() => _regionFilter = v))),
            ],
          ),
          const SizedBox(height: 12),

          // Equipment
          Text('장비', style: TextStyle(fontSize: 12, color: Colors.grey[600], fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              _filterChip(null, '전체', _equipmentFilter == null, (v) => setState(() => _equipmentFilter = v)),
              _filterChip('AERIAL_PLATFORM', '고소작업대', _equipmentFilter == 'AERIAL_PLATFORM', (v) => setState(() => _equipmentFilter = v)),
              _filterChip('HIGH_LIFT_TRUCK', '고소작업차', _equipmentFilter == 'HIGH_LIFT_TRUCK', (v) => setState(() => _equipmentFilter = v)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _sortChip(String value, String label) {
    final isActive = _sortOption == value;
    return GestureDetector(
      onTap: () => setState(() => _sortOption = value),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: isActive ? Colors.blue : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: isActive ? Colors.blue : Colors.grey[300]!),
        ),
        child: Text(label, style: TextStyle(
          fontSize: 12,
          color: isActive ? Colors.white : Colors.grey[700],
          fontWeight: isActive ? FontWeight.w600 : FontWeight.normal,
        )),
      ),
    );
  }

  Widget _filterChip(String? value, String label, bool isActive, void Function(String?) onTap) {
    return GestureDetector(
      onTap: () => onTap(value),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: isActive ? Colors.blue : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: isActive ? Colors.blue : Colors.grey[300]!),
        ),
        child: Text(label, style: TextStyle(
          fontSize: 12,
          color: isActive ? Colors.white : Colors.grey[700],
          fontWeight: isActive ? FontWeight.w600 : FontWeight.normal,
        )),
      ),
    );
  }
}

class _DispatchCard extends StatelessWidget {
  final dynamic dispatch;
  final VoidCallback onTap;

  const _DispatchCard({
    required this.dispatch,
    required this.onTap,
  });

  static String? _equipmentTypeName(String? type) {
    const map = {'HIGH_LIFT_TRUCK': '고소작업차', 'AERIAL_PLATFORM': '고소작업대'};
    return type == null ? null : map[type];
  }

  Color _getStatusColor(String status, String? matchStatus) {
    if (matchStatus != null) {
      switch (matchStatus) {
        case 'COMPLETED':
          return Colors.orange;
        case 'SIGNED':
          return Colors.green;
        case 'WORKING':
          return Colors.blue;
        case 'ARRIVED':
          return Colors.teal;
        case 'EN_ROUTE':
          return Colors.indigo;
        case 'ACCEPTED':
          return Colors.purple;
      }
    }
    switch (status) {
      case 'OPEN':
        return Colors.blue;
      case 'MATCHED':
        return Colors.orange;
      case 'IN_PROGRESS':
        return Colors.green;
      case 'COMPLETED':
        return Colors.green;
      case 'CANCELLED':
        return Colors.red;
      default:
        return Colors.grey;
    }
  }

  String _getStatusText(String status, String? matchStatus) {
    if (matchStatus != null) {
      switch (matchStatus) {
        case 'COMPLETED':
          return '서명 대기';
        case 'SIGNED':
          return '서명 완료';
        case 'WORKING':
          return '작업중';
        case 'ARRIVED':
          return '현장 도착';
        case 'EN_ROUTE':
          return '이동중';
        case 'ACCEPTED':
          return '수락됨';
      }
    }
    switch (status) {
      case 'OPEN':
        return '대기중';
      case 'MATCHED':
        return '매칭됨';
      case 'IN_PROGRESS':
        return '진행중';
      case 'COMPLETED':
        return '완료';
      case 'CANCELLED':
        return '취소됨';
      default:
        return status;
    }
  }

  String _formatPrice(dynamic price) {
    if (price == null) return '';
    final num p = price is num ? price : num.tryParse(price.toString()) ?? 0;
    return NumberFormat('#,###').format(p);
  }

  @override
  Widget build(BuildContext context) {
    final status = dispatch['status'] ?? 'OPEN';
    final match = dispatch['match'];
    final matchStatus = match != null ? match['status'] as String? : null;
    final dateStr = dispatch['workDate'] ?? '';
    final timeStr = dispatch['workTime'] ?? '';
    final address = dispatch['siteAddress'] ?? '';
    final equipmentType = dispatch['equipmentTypeName'] ?? _equipmentTypeName(dispatch['equipmentType']) ?? '';
    final needsSignature = matchStatus == 'COMPLETED';
    final price = dispatch['price'];

    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      shape: needsSignature
          ? RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: const BorderSide(color: Colors.orange, width: 2),
            )
          : RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(4),
                      border: Border.all(color: _getStatusColor(status, matchStatus).withValues(alpha: 0.3)),
                    ),
                    child: Text(
                      _getStatusText(status, matchStatus),
                      style: TextStyle(
                        color: _getStatusColor(status, matchStatus),
                        fontWeight: FontWeight.w600,
                        fontSize: 12,
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(4),
                      border: Border.all(color: Colors.grey[300]!),
                    ),
                    child: Text(equipmentType, style: TextStyle(color: Colors.grey[700], fontSize: 11)),
                  ),
                  if (price != null) ...[
                    const Spacer(),
                    Text('${_formatPrice(price)}원', style: TextStyle(
                      color: Colors.green[700], fontSize: 13, fontWeight: FontWeight.w600)),
                  ] else
                    const Spacer(),
                  if (price == null)
                    Text('#${dispatch['id']}', style: TextStyle(color: Colors.grey[400], fontSize: 11)),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  const Icon(Icons.location_on, size: 15, color: Colors.grey),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(address, style: const TextStyle(fontSize: 14),
                      maxLines: 1, overflow: TextOverflow.ellipsis),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Row(
                children: [
                  const Icon(Icons.calendar_today, size: 15, color: Colors.grey),
                  const SizedBox(width: 4),
                  Text('$dateStr $timeStr',
                    style: TextStyle(color: Colors.grey[600], fontSize: 13)),
                ],
              ),
              if (dispatch['driverName'] != null) ...[
                const SizedBox(height: 6),
                Row(
                  children: [
                    const Icon(Icons.person, size: 15, color: Colors.grey),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text('장비 공급사: ${dispatch['driverName']}',
                        style: TextStyle(color: Colors.grey[600], fontSize: 13)),
                    ),
                    if (status == 'COMPLETED' && dispatch['rating'] != null)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: Colors.green[50],
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(color: Colors.green[200]!),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.check_circle, size: 12, color: Colors.green[600]),
                            const SizedBox(width: 3),
                            Text('평가완료', style: TextStyle(
                              color: Colors.green[700], fontSize: 10, fontWeight: FontWeight.w600)),
                          ],
                        ),
                      )
                    else if (status == 'COMPLETED' && matchStatus == 'SIGNED' && dispatch['rating'] == null)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: Colors.amber[50],
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(color: Colors.amber[200]!),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.star_border, size: 12, color: Colors.amber[700]),
                            const SizedBox(width: 3),
                            Text('평가하기', style: TextStyle(
                              color: Colors.amber[800], fontSize: 10, fontWeight: FontWeight.w600)),
                          ],
                        ),
                      ),
                  ],
                ),
              ],
              if (needsSignature) ...[
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: Colors.orange[50],
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: Colors.orange[200]!),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.edit, size: 16, color: Colors.orange[700]),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text('작업 완료! 터치하여 서명해주세요', style: TextStyle(
                          color: Colors.orange[800], fontWeight: FontWeight.w500, fontSize: 12)),
                      ),
                      Icon(Icons.arrow_forward_ios, size: 12, color: Colors.orange[400]),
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
