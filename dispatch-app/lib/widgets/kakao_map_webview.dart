import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../config/app_config.dart';

class KakaoMapWebView extends StatefulWidget {
  final double latitude;
  final double longitude;
  final int zoomLevel;
  final Function()? onMapReady;
  final Function(double lat, double lng)? onMapTap;
  final Function(String id, double lat, double lng)? onMarkerTap;

  const KakaoMapWebView({
    super.key,
    required this.latitude,
    required this.longitude,
    this.zoomLevel = 13,
    this.onMapReady,
    this.onMapTap,
    this.onMarkerTap,
  });

  @override
  State<KakaoMapWebView> createState() => KakaoMapWebViewState();
}

class KakaoMapWebViewState extends State<KakaoMapWebView> {
  late final WebViewController _controller;
  bool _isReady = false;

  @override
  void initState() {
    super.initState();
    final lat = widget.latitude;
    final lng = widget.longitude;
    final zoom = widget.zoomLevel;
    // 서버에서 호스팅하는 맵 HTML 로드 (카카오 JS API 도메인 제한 우회)
    final url = '${AppConfig.apiBaseUrl.replaceAll('/api', '')}/kakao-map.html?lat=$lat&lng=$lng&zoom=$zoom';

    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..addJavaScriptChannel(
        'FlutterBridge',
        onMessageReceived: _onJsMessage,
      )
      ..setNavigationDelegate(NavigationDelegate(
        onPageFinished: (_) {
          // page loaded
        },
      ))
      ..loadRequest(Uri.parse(url));
  }

  void _onJsMessage(JavaScriptMessage message) {
    try {
      final data = jsonDecode(message.message);
      final type = data['type'] as String;

      switch (type) {
        case 'mapReady':
          _isReady = true;
          widget.onMapReady?.call();
          break;
        case 'mapTap':
          widget.onMapTap?.call(
            (data['latitude'] as num).toDouble(),
            (data['longitude'] as num).toDouble(),
          );
          break;
        case 'markerTap':
          widget.onMarkerTap?.call(
            data['id'] as String,
            (data['latitude'] as num).toDouble(),
            (data['longitude'] as num).toDouble(),
          );
          break;
      }
    } catch (e) {
      debugPrint('KakaoMapWebView JS message error: $e');
    }
  }

  Future<void> moveCamera(double latitude, double longitude, {int? zoomLevel}) async {
    if (!_isReady) return;
    final zoom = zoomLevel ?? widget.zoomLevel;
    await _controller.runJavaScript('moveCamera($latitude, $longitude, $zoom)');
  }

  Future<void> setMarkers(List<WebViewMapMarker> markers) async {
    if (!_isReady) return;
    final json = jsonEncode(markers.map((m) => m.toMap()).toList());
    await _controller.runJavaScript('setMarkers($json)');
  }

  Future<void> clearMarkers() async {
    if (!_isReady) return;
    await _controller.runJavaScript('clearMarkers()');
  }

  Future<void> setMarkersWithGeocode(List<WebViewMapMarker> markers) async {
    if (!_isReady) return;
    final json = jsonEncode(markers.map((m) => m.toMap()).toList());
    await _controller.runJavaScript('setMarkersWithGeocode($json)');
  }

  @override
  Widget build(BuildContext context) {
    return WebViewWidget(controller: _controller);
  }
}

class WebViewMapMarker {
  final String id;
  final double? latitude;
  final double? longitude;
  final String? address;
  final String? status;
  final String? label;

  WebViewMapMarker({
    required this.id,
    this.latitude,
    this.longitude,
    this.address,
    this.status,
    this.label,
  });

  Map<String, dynamic> toMap() => {
    'id': id,
    'latitude': latitude,
    'longitude': longitude,
    'address': address,
    'status': status,
    'label': label,
  };
}
