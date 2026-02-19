import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../config/app_config.dart';

class RoadviewScreen extends StatefulWidget {
  final double latitude;
  final double longitude;
  final String? address;

  const RoadviewScreen({
    super.key,
    required this.latitude,
    required this.longitude,
    this.address,
  });

  @override
  State<RoadviewScreen> createState() => _RoadviewScreenState();
}

class _RoadviewScreenState extends State<RoadviewScreen> {
  late final WebViewController _controller;
  bool _isLoading = true;
  bool _hasError = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..addJavaScriptChannel(
        'FlutterRoadview',
        onMessageReceived: (message) {
          if (message.message == 'NO_ROADVIEW' && mounted) {
            setState(() {
              _hasError = true;
              _isLoading = false;
            });
          } else if (message.message == 'LOADED' && mounted) {
            setState(() => _isLoading = false);
          }
        },
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageFinished: (_) {
            // HTML loaded
          },
        ),
      )
      ..loadRequest(Uri.parse(_buildUrl()));
  }

  String _buildUrl() {
    final baseUrl = AppConfig.apiBaseUrl.replaceAll('/api', '');
    return '$baseUrl/roadview.html?lat=${widget.latitude}&lng=${widget.longitude}';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.address ?? '로드뷰'),
        titleTextStyle: const TextStyle(
          fontSize: 16,
          fontWeight: FontWeight.w600,
          color: Colors.black87,
        ),
      ),
      body: Stack(
        children: [
          if (_hasError)
            Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.streetview, size: 64, color: Colors.grey[400]),
                  const SizedBox(height: 16),
                  const Text(
                    '이 위치에서 로드뷰를\n사용할 수 없습니다',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 16, color: Colors.grey),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    '반경 100m 내에 로드뷰 데이터가 없습니다',
                    style: TextStyle(fontSize: 13, color: Colors.grey[500]),
                  ),
                ],
              ),
            )
          else
            WebViewWidget(controller: _controller),
          if (_isLoading && !_hasError)
            const Center(child: CircularProgressIndicator()),
        ],
      ),
    );
  }
}
