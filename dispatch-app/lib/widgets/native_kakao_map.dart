import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class NativeKakaoMap extends StatefulWidget {
  final double latitude;
  final double longitude;
  final int zoomLevel;
  final Function()? onMapReady;
  final Function(double lat, double lng)? onMapTap;
  final Function(String id, double lat, double lng)? onMarkerTap;

  const NativeKakaoMap({
    super.key,
    required this.latitude,
    required this.longitude,
    this.zoomLevel = 15,
    this.onMapReady,
    this.onMapTap,
    this.onMarkerTap,
  });

  @override
  State<NativeKakaoMap> createState() => NativeKakaoMapState();
}

class NativeKakaoMapState extends State<NativeKakaoMap> {
  MethodChannel? _channel;
  bool _isReady = false;

  @override
  Widget build(BuildContext context) {
    if (defaultTargetPlatform == TargetPlatform.android) {
      return AndroidView(
        viewType: 'kakao_map_view',
        creationParams: {
          'latitude': widget.latitude,
          'longitude': widget.longitude,
          'zoomLevel': widget.zoomLevel,
        },
        creationParamsCodec: const StandardMessageCodec(),
        onPlatformViewCreated: _onPlatformViewCreated,
      );
    }

    // iOS는 아직 미지원
    return const Center(
      child: Text('카카오맵은 Android에서만 지원됩니다'),
    );
  }

  void _onPlatformViewCreated(int viewId) {
    _channel = MethodChannel('kakao_map_$viewId');
    _channel!.setMethodCallHandler(_handleMethodCall);
  }

  Future<dynamic> _handleMethodCall(MethodCall call) async {
    switch (call.method) {
      case 'onMapReady':
        _isReady = true;
        widget.onMapReady?.call();
        break;
      case 'onMapTap':
        final lat = call.arguments['latitude'] as double;
        final lng = call.arguments['longitude'] as double;
        widget.onMapTap?.call(lat, lng);
        break;
      case 'onMarkerTap':
        final id = call.arguments['id'] as String;
        final lat = call.arguments['latitude'] as double;
        final lng = call.arguments['longitude'] as double;
        widget.onMarkerTap?.call(id, lat, lng);
        break;
      case 'onMapError':
        debugPrint('KakaoMap Error: ${call.arguments}');
        break;
    }
  }

  /// 카메라 이동
  Future<void> moveCamera(double latitude, double longitude, {int? zoomLevel}) async {
    if (!_isReady || _channel == null) return;
    await _channel!.invokeMethod('moveCamera', {
      'latitude': latitude,
      'longitude': longitude,
      'zoomLevel': zoomLevel,
    });
  }

  /// 마커 추가
  Future<void> addMarker(String id, double latitude, double longitude) async {
    if (!_isReady || _channel == null) return;
    await _channel!.invokeMethod('addMarker', {
      'id': id,
      'latitude': latitude,
      'longitude': longitude,
    });
  }

  /// 마커 제거
  Future<void> removeMarker(String id) async {
    if (!_isReady || _channel == null) return;
    await _channel!.invokeMethod('removeMarker', {'id': id});
  }

  /// 모든 마커 제거
  Future<void> clearMarkers() async {
    if (!_isReady || _channel == null) return;
    await _channel!.invokeMethod('clearMarkers');
  }

  /// 마커 일괄 설정
  Future<void> setMarkers(List<MapMarker> markers) async {
    if (!_isReady || _channel == null) return;
    await _channel!.invokeMethod('setMarkers', {
      'markers': markers.map((m) => m.toMap()).toList(),
    });
  }
}

class MapMarker {
  final String id;
  final double latitude;
  final double longitude;

  MapMarker({
    required this.id,
    required this.latitude,
    required this.longitude,
  });

  Map<String, dynamic> toMap() => {
    'id': id,
    'latitude': latitude,
    'longitude': longitude,
  };
}
