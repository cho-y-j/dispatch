import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../providers/dispatch_provider.dart';
import '../models/dispatch.dart';
import '../services/api_service.dart';
import '../services/dispatch_filter_service.dart';
import '../widgets/kakao_map_webview.dart';
import 'dispatch_detail_screen.dart';
import 'driver_preferences_screen.dart';
import 'roadview_screen.dart';

class MapScreen extends StatefulWidget {
  const MapScreen({super.key});

  @override
  State<MapScreen> createState() => _MapScreenState();
}

class _MapScreenState extends State<MapScreen> {
  final ApiService _api = ApiService();
  final GlobalKey<KakaoMapWebViewState> _mapKey = GlobalKey();
  Position? _currentPosition;
  bool _isLoading = true;
  String? _errorMessage;

  // 필터 설정
  double? _baseLatitude;
  double? _baseLongitude;
  int _maxDistanceKm = 50;
  bool _filterEnabled = false;
  List<String> _preferredRegions = [];
  List<String> _preferredEquipmentTypes = [];

  // 거리 측정 모드
  bool _measureMode = false;
  List<LatLngPoint> _measurePoints = [];
  double _totalDistance = 0;

  // 배차 목록 (OPEN + MATCHED)
  List<Dispatch> _allDispatches = [];
  List<Dispatch> _filteredDispatches = [];

  @override
  void initState() {
    super.initState();
    _initializeMap();
  }

  Future<void> _initializeMap() async {
    await _loadPreferences();
    if (!mounted) return;
    await _getCurrentLocation();
    if (!mounted) return;
    await _loadAllDispatches();
    if (!mounted) return;
    _applyFilters();
    setState(() {
      _isLoading = false;
    });
  }

  Future<void> _loadPreferences() async {
    try {
      final response = await _api.getDriverPreferences();
      debugPrint('[MAP] preferences response: ${response.data}');
      if (response.data['success'] == true) {
        final params = DispatchFilterService.parsePreferences(response.data['data']);
        _baseLatitude = params.baseLatitude;
        _baseLongitude = params.baseLongitude;
        _maxDistanceKm = params.maxDistanceKm;
        _filterEnabled = params.filterEnabled;
        _preferredRegions = params.preferredRegions;
        _preferredEquipmentTypes = params.preferredEquipmentTypes;
        debugPrint('[MAP] loaded: filterEnabled=$_filterEnabled, regions=$_preferredRegions, equipment=$_preferredEquipmentTypes, maxDist=$_maxDistanceKm');
      } else {
        debugPrint('[MAP] preferences API returned success=false');
      }
    } catch (e) {
      debugPrint('[MAP] 선호 설정 로드 오류: $e');
    }
  }

  Future<void> _getCurrentLocation() async {
    try {
      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
        if (permission == LocationPermission.denied) {
          if (!mounted) return;
          setState(() {
            _errorMessage = '위치 권한이 필요합니다';
            _isLoading = false;
          });
          return;
        }
      }

      if (permission == LocationPermission.deniedForever) {
        if (!mounted) return;
        setState(() {
          _errorMessage = '설정에서 위치 권한을 허용해주세요';
          _isLoading = false;
        });
        return;
      }

      bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        if (!mounted) return;
        setState(() {
          _errorMessage = '위치 서비스를 활성화해주세요';
          _isLoading = false;
        });
        return;
      }

      Position position = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
      );

      if (!mounted) return;
      setState(() {
        _currentPosition = position;
      });
    } catch (e) {
      debugPrint('위치 가져오기 오류: $e');
    }
  }

  Future<void> _loadAllDispatches() async {
    try {
      // 지도용: 위치 필터 없이 전체 OPEN 배차 로드 (DB 좌표 NULL이면 Haversine 필터에서 제외되므로)
      final response = await _api.getAvailableDispatches();
      if (response.data['success'] == true) {
        final List<dynamic> data = response.data['data'] ?? [];
        _allDispatches = data.map((d) => Dispatch.fromJson(d)).toList();
        debugPrint('지도 배차 로드: ${_allDispatches.length}건');
      }
    } catch (e) {
      debugPrint('배차 목록 로드 오류: $e');
      // fallback: provider 통해서라도 로드
      try {
        await context.read<DispatchProvider>().loadAvailableDispatches();
        _allDispatches = context.read<DispatchProvider>().availableDispatches;
      } catch (_) {}
    }
  }

  void _applyFilters() {
    _filteredDispatches = DispatchFilterService.applyFilters(
      dispatches: _allDispatches,
      filterEnabled: _filterEnabled,
      preferredEquipmentTypes: _preferredEquipmentTypes,
      preferredRegions: _preferredRegions,
      baseLatitude: _baseLatitude,
      baseLongitude: _baseLongitude,
      maxDistanceKm: _maxDistanceKm,
    );
    debugPrint('[MAP] 필터 적용: ${_allDispatches.length}건 → ${_filteredDispatches.length}건 (enabled=$_filterEnabled, regions=$_preferredRegions, equipment=$_preferredEquipmentTypes, baseLat=$_baseLatitude)');
  }

  void _onMapReady() {
    _updateMarkers();
  }

  void _updateMarkers() {
    final mapState = _mapKey.currentState;
    if (mapState == null) return;

    // 필터 적용
    _applyFilters();

    List<WebViewMapMarker> markers = [];

    // 현재 위치 마커
    if (_currentPosition != null) {
      markers.add(WebViewMapMarker(
        id: 'current_location',
        latitude: _currentPosition!.latitude,
        longitude: _currentPosition!.longitude,
        status: 'CURRENT',
      ));
    }

    // 기준 위치 마커
    if (_filterEnabled && _baseLatitude != null && _baseLongitude != null) {
      markers.add(WebViewMapMarker(
        id: 'base_location',
        latitude: _baseLatitude,
        longitude: _baseLongitude,
        status: 'BASE',
      ));
    }

    // 필터링된 배차 마커들
    for (final dispatch in _filteredDispatches) {
      markers.add(WebViewMapMarker(
        id: 'dispatch_${dispatch.id}',
        latitude: dispatch.latitude,
        longitude: dispatch.longitude,
        address: dispatch.siteAddress,
        status: dispatch.status.name,
        label: dispatch.equipmentTypeName,
      ));
    }

    // 좌표 없는 마커가 있으면 지오코딩 포함 버전 사용
    final hasGeocodeNeeded = markers.any((m) =>
      (m.latitude == null || m.longitude == null) && m.address != null);

    if (hasGeocodeNeeded) {
      mapState.setMarkersWithGeocode(markers);
    } else {
      mapState.setMarkers(markers);
    }
  }

  void _onMapTap(double lat, double lng) {
    if (_measureMode) {
      _addMeasurePoint(lat, lng);
    }
  }

  void _onMarkerTap(String id, double lat, double lng) {
    if (_measureMode) {
      _addMeasurePoint(lat, lng);
      return;
    }

    if (id.startsWith('dispatch_')) {
      final dispatchId = int.tryParse(id.replaceFirst('dispatch_', ''));
      if (dispatchId != null) {
        final dispatches = _filteredDispatches.isNotEmpty ? _filteredDispatches : _allDispatches;
        final dispatch = dispatches.firstWhere(
          (d) => d.id == dispatchId,
          orElse: () => dispatches.first,
        );
        _showDispatchBottomSheet(dispatch);
      }
    }
  }

  void _addMeasurePoint(double lat, double lng) {
    setState(() {
      _measurePoints.add(LatLngPoint(lat, lng));

      if (_measurePoints.length >= 2) {
        _totalDistance = 0;
        for (int i = 1; i < _measurePoints.length; i++) {
          _totalDistance += Geolocator.distanceBetween(
            _measurePoints[i - 1].latitude,
            _measurePoints[i - 1].longitude,
            _measurePoints[i].latitude,
            _measurePoints[i].longitude,
          );
        }
      }
    });
  }

  String _formatDistance(double meters) {
    if (meters < 1000) {
      return '${meters.toStringAsFixed(0)}m';
    } else {
      return '${(meters / 1000).toStringAsFixed(1)}km';
    }
  }

  void _showDispatchBottomSheet(Dispatch dispatch) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => _DispatchInfoSheet(
        dispatch: dispatch,
        currentPosition: _currentPosition,
        onViewDetail: () {
          Navigator.pop(ctx);
          context.read<DispatchProvider>().setCurrentDispatch(dispatch);
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => DispatchDetailScreen(dispatch: dispatch),
            ),
          );
        },
        onNavigate: () {
          Navigator.pop(ctx);
          _openKakaoNavi(dispatch);
        },
        onRoadview: dispatch.latitude != null && dispatch.longitude != null
            ? () {
                Navigator.pop(ctx);
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) => RoadviewScreen(
                      latitude: dispatch.latitude!,
                      longitude: dispatch.longitude!,
                      address: dispatch.siteAddress,
                    ),
                  ),
                );
              }
            : null,
        onAccept: (dispatch.status == DispatchStatus.OPEN && dispatch.canAccept == true)
            ? () async {
                Navigator.pop(ctx);
                final provider = context.read<DispatchProvider>();
                final confirmed = await showDialog<bool>(
                  context: context,
                  builder: (c) => AlertDialog(
                    title: const Text('배차 수락'),
                    content: const Text('이 배차를 수락하시겠습니까?'),
                    actions: [
                      TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('취소')),
                      ElevatedButton(onPressed: () => Navigator.pop(c, true), child: const Text('수락')),
                    ],
                  ),
                );
                if (confirmed == true && mounted) {
                  final success = await provider.acceptDispatch(dispatch.id);
                  if (mounted) {
                    if (success) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('배차를 수락했습니다')),
                      );
                      _loadAllDispatches();
                    } else {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text(provider.error ?? '수락에 실패했습니다'), backgroundColor: Colors.red),
                      );
                    }
                  }
                }
              }
            : null,
      ),
    );
  }

  Future<void> _openKakaoNavi(Dispatch dispatch) async {
    final hasCoords = dispatch.latitude != null && dispatch.longitude != null;

    final kakaoNaviUrl = hasCoords
        ? Uri.parse('kakaonavi-sdk://route?ep=${dispatch.latitude},${dispatch.longitude}&by=CAR')
        : null;

    final kakaoMapUrl = Uri.parse(
      'https://map.kakao.com/link/search/${Uri.encodeComponent(dispatch.siteAddress)}',
    );

    try {
      if (kakaoNaviUrl != null && await canLaunchUrl(kakaoNaviUrl)) {
        await launchUrl(kakaoNaviUrl);
      } else if (await canLaunchUrl(kakaoMapUrl)) {
        await launchUrl(kakaoMapUrl, mode: LaunchMode.externalApplication);
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('내비게이션을 열 수 없습니다')),
          );
        }
      }
    } catch (e) {
      debugPrint('내비게이션 열기 오류: $e');
    }
  }

  Future<void> _refresh() async {
    await _loadPreferences();
    await _loadAllDispatches();
    _applyFilters();
    if (mounted) {
      setState(() {});
      _updateMarkers();
    }
  }

  Future<void> _openFilterSettings() async {
    final result = await Navigator.push<bool>(
      context,
      MaterialPageRoute(builder: (_) => const DriverPreferencesScreen()),
    );
    if (result == true) {
      _refresh();
    }
  }

  void _toggleMeasureMode() {
    setState(() {
      _measureMode = !_measureMode;
      if (!_measureMode) {
        _clearMeasure();
      }
    });

    if (_measureMode) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('지도를 터치하여 거리를 측정하세요'),
          duration: Duration(seconds: 2),
        ),
      );
    }
  }

  void _clearMeasure() {
    setState(() {
      _measurePoints.clear();
      _totalDistance = 0;
    });
  }

  Future<void> _setCurrentAsBase() async {
    if (_currentPosition == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('현재 위치를 가져올 수 없습니다')),
      );
      return;
    }

    final address = '현재 위치 (${_currentPosition!.latitude.toStringAsFixed(4)}, ${_currentPosition!.longitude.toStringAsFixed(4)})';

    try {
      await _api.updateDriverPreferences(
        baseLatitude: _currentPosition!.latitude,
        baseLongitude: _currentPosition!.longitude,
        baseAddress: address,
      );
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('현재 위치가 기준 위치로 설정되었습니다'),
          backgroundColor: Colors.green,
        ),
      );
      _refresh();
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('설정 실패: $e'), backgroundColor: Colors.red),
      );
    }
  }

  void _moveToCurrentLocation() {
    if (_currentPosition != null) {
      _mapKey.currentState?.moveCamera(
        _currentPosition!.latitude,
        _currentPosition!.longitude,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(),
            SizedBox(height: 16),
            Text('지도를 불러오는 중...'),
          ],
        ),
      );
    }

    if (_errorMessage != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.map_outlined, size: 64, color: Colors.grey[400]),
              const SizedBox(height: 16),
              Text(
                _errorMessage!,
                style: const TextStyle(fontSize: 16),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: _initializeMap,
                child: const Text('다시 시도'),
              ),
            ],
          ),
        ),
      );
    }

    final lat = _currentPosition?.latitude ?? 37.5665;
    final lng = _currentPosition?.longitude ?? 126.9780;

    return Stack(
      children: [
        KakaoMapWebView(
          key: _mapKey,
          latitude: lat,
          longitude: lng,
          zoomLevel: 13,
          onMapReady: _onMapReady,
          onMapTap: _onMapTap,
          onMarkerTap: _onMarkerTap,
        ),
        // 범례
        Positioned(
          top: 16,
          left: 16,
          child: _buildLegend(),
        ),
        // 배차 개수 표시
        Positioned(
          top: 16,
          right: 16,
          child: _buildDispatchCount(),
        ),
        // 컨트롤 버튼들
        Positioned(
          bottom: 16,
          right: 16,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // 거리 측정 버튼
              FloatingActionButton.small(
                heroTag: 'measure',
                onPressed: _toggleMeasureMode,
                backgroundColor: _measureMode ? Colors.red : null,
                child: Icon(
                  _measureMode ? Icons.close : Icons.straighten,
                  color: _measureMode ? Colors.white : null,
                ),
              ),
              if (_measureMode) ...[
                const SizedBox(height: 8),
                FloatingActionButton.small(
                  heroTag: 'clearMeasure',
                  onPressed: _clearMeasure,
                  backgroundColor: Colors.orange,
                  child: const Icon(Icons.refresh, color: Colors.white),
                ),
              ],
              const SizedBox(height: 8),
              // 필터 설정 버튼
              FloatingActionButton.small(
                heroTag: 'filter',
                onPressed: _openFilterSettings,
                backgroundColor: _filterEnabled ? Colors.blue : null,
                child: Icon(
                  Icons.tune,
                  color: _filterEnabled ? Colors.white : null,
                ),
              ),
              const SizedBox(height: 8),
              // 현재 위치를 기준으로 설정
              FloatingActionButton.small(
                heroTag: 'setBase',
                onPressed: _setCurrentAsBase,
                child: const Icon(Icons.my_location),
              ),
              const SizedBox(height: 8),
              // 현재 위치로 이동
              FloatingActionButton.small(
                heroTag: 'moveToMe',
                onPressed: _moveToCurrentLocation,
                child: const Icon(Icons.gps_fixed),
              ),
              const SizedBox(height: 8),
              FloatingActionButton.small(
                heroTag: 'refresh',
                onPressed: _refresh,
                child: const Icon(Icons.refresh),
              ),
            ],
          ),
        ),
        // 필터 상태 배너 (디버그 포함)
        Positioned(
          bottom: 16,
          left: 16,
          right: 80,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: _filterEnabled ? Colors.blue.shade700 : Colors.grey.shade700,
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              'F:${_filterEnabled ? "ON" : "OFF"} '
              '${_filteredDispatches.length}/${_allDispatches.length} '
              'E:${_preferredEquipmentTypes.join(",")} '
              'R:${_preferredRegions.join(",")} '
              'D:${_baseLatitude != null ? "${_maxDistanceKm}km" : "없음"}',
              style: const TextStyle(color: Colors.white, fontSize: 10),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ),
        // 측정 모드 안내
        if (_measureMode)
          Positioned(
            top: 80,
            left: 16,
            right: 16,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              decoration: BoxDecoration(
                color: Colors.red.shade50,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.red.shade200),
              ),
              child: Row(
                children: [
                  Icon(Icons.straighten, color: Colors.red.shade700, size: 20),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      '거리 측정 모드 - 지도나 마커를 터치하세요',
                      style: TextStyle(color: Colors.red.shade700, fontSize: 13),
                    ),
                  ),
                ],
              ),
            ),
          ),
        // 측정 결과 표시
        if (_measureMode && _measurePoints.length >= 2)
          Positioned(
            bottom: 80,
            left: 0,
            right: 0,
            child: Center(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                decoration: BoxDecoration(
                  color: Colors.black.withOpacity(0.8),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  '총 거리: ${_formatDistance(_totalDistance)}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }

  String _buildFilterSummary() {
    List<String> parts = [];
    if (_baseLatitude != null) {
      parts.add('${_maxDistanceKm}km 이내');
    }
    if (_preferredRegions.isNotEmpty) {
      final count = _preferredRegions.length;
      parts.add('지역 ${count}개');
    }
    if (_preferredEquipmentTypes.isNotEmpty) {
      parts.add('장비 ${_preferredEquipmentTypes.length}종');
    }
    return parts.isEmpty ? '필터 활성' : parts.join(' / ');
  }

  Widget _buildLegend() {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(8),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.1),
            blurRadius: 4,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          _legendItem(Colors.blue, '배차 대기'),
          _legendItem(Colors.orange, '매칭 완료'),
          _legendItem(Colors.amber, '내 위치'),
          if (_filterEnabled) ...[
            if (_baseLatitude != null)
              _legendItem(Colors.red, '기준 위치'),
            Padding(
              padding: const EdgeInsets.only(left: 18, top: 2),
              child: Text(
                _buildFilterSummary(),
                style: TextStyle(fontSize: 10, color: Colors.blue.shade700),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _legendItem(Color color, String label) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 12,
            height: 12,
            decoration: BoxDecoration(
              color: color,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 6),
          Text(label, style: const TextStyle(fontSize: 12)),
        ],
      ),
    );
  }

  Widget _buildDispatchCount() {
    final displayList = _filteredDispatches;
    final openCount = displayList.where((d) => d.status == DispatchStatus.OPEN).length;
    final matchedCount = displayList.where((d) => d.status == DispatchStatus.MATCHED).length;
    final totalCount = _allDispatches.length;
    final filteredCount = displayList.length;
    final isFiltered = _filterEnabled && filteredCount != totalCount;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.1),
            blurRadius: 4,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (isFiltered)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text(
                '$filteredCount/$totalCount',
                style: TextStyle(fontSize: 10, color: Colors.blue.shade700),
              ),
            ),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(width: 8, height: 8, decoration: const BoxDecoration(color: Colors.green, shape: BoxShape.circle)),
              const SizedBox(width: 4),
              Text('$openCount건', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
            ],
          ),
          const SizedBox(height: 2),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(width: 8, height: 8, decoration: const BoxDecoration(color: Colors.orange, shape: BoxShape.circle)),
              const SizedBox(width: 4),
              Text('$matchedCount건', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
            ],
          ),
        ],
      ),
    );
  }
}

class LatLngPoint {
  final double latitude;
  final double longitude;

  LatLngPoint(this.latitude, this.longitude);
}

class _DispatchInfoSheet extends StatelessWidget {
  final Dispatch dispatch;
  final Position? currentPosition;
  final VoidCallback onViewDetail;
  final VoidCallback onNavigate;
  final VoidCallback? onRoadview;
  final VoidCallback? onAccept;

  const _DispatchInfoSheet({
    required this.dispatch,
    this.currentPosition,
    required this.onViewDetail,
    required this.onNavigate,
    this.onRoadview,
    this.onAccept,
  });

  String _calculateDistance() {
    if (currentPosition == null || dispatch.latitude == null || dispatch.longitude == null) return '';

    double distance = Geolocator.distanceBetween(
      currentPosition!.latitude,
      currentPosition!.longitude,
      dispatch.latitude!,
      dispatch.longitude!,
    );

    if (distance < 1000) {
      return '${distance.toStringAsFixed(0)}m';
    } else {
      return '${(distance / 1000).toStringAsFixed(1)}km';
    }
  }

  @override
  Widget build(BuildContext context) {
    final distance = _calculateDistance();

    Color statusColor;
    String statusText;

    if (dispatch.status == DispatchStatus.MATCHED) {
      statusColor = Colors.orange;
      statusText = '매칭 완료';
    } else {
      statusColor = Colors.green;
      statusText = dispatch.statusText;
    }

    return Container(
      padding: const EdgeInsets.all(20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: statusColor,
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Text(
                  statusText,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              const Spacer(),
              if (distance.isNotEmpty)
                Row(
                  children: [
                    const Icon(Icons.near_me, size: 16, color: Colors.blue),
                    const SizedBox(width: 4),
                    Text(
                      distance,
                      style: const TextStyle(
                        color: Colors.blue,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            dispatch.equipmentTypeName,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              const Icon(Icons.location_on, size: 16, color: Colors.grey),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  dispatch.siteAddress,
                  style: TextStyle(color: Colors.grey[700]),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Row(
            children: [
              const Icon(Icons.calendar_today, size: 16, color: Colors.grey),
              const SizedBox(width: 4),
              Text(
                '${dispatch.workDate.year}.${dispatch.workDate.month}.${dispatch.workDate.day} ${dispatch.workTime}',
                style: TextStyle(color: Colors.grey[700]),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Row(
            children: [
              const Icon(Icons.payments, size: 16, color: Colors.grey),
              const SizedBox(width: 4),
              Text(
                dispatch.price != null
                    ? '${dispatch.price!.toStringAsFixed(0)}원'
                    : '가격 협의',
                style: TextStyle(
                  color: Colors.grey[700],
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onNavigate,
                  icon: const Icon(Icons.navigation, size: 18),
                  label: const Text('길안내'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
              ),
              if (onRoadview != null) ...[
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: onRoadview,
                    icon: const Icon(Icons.streetview, size: 18),
                    label: const Text('로드뷰'),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                  ),
                ),
              ],
              const SizedBox(width: 8),
              Expanded(
                child: ElevatedButton(
                  onPressed: onViewDetail,
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  child: const Text('상세 보기'),
                ),
              ),
            ],
          ),
          if (onAccept != null) ...[
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: onAccept,
                icon: const Icon(Icons.check, size: 18),
                label: const Text('배차 수락'),
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  backgroundColor: Colors.green,
                  foregroundColor: Colors.white,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
