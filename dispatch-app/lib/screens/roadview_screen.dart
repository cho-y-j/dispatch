import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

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
      ..loadHtmlString(_buildHtml());
  }

  String _buildHtml() {
    return '''
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { width: 100%; height: 100vh; overflow: hidden; }
    #roadview { width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="roadview"></div>
  <script src="//dapi.kakao.com/v2/maps/sdk.js?appkey=b256aadcae01d73437bd117f8162382f&autoload=false"></script>
  <script>
    kakao.maps.load(function() {
      var container = document.getElementById('roadview');
      var roadview = new kakao.maps.Roadview(container);
      var client = new kakao.maps.RoadviewClient();
      var position = new kakao.maps.LatLng(${widget.latitude}, ${widget.longitude});

      client.getNearestPanoId(position, 100, function(panoId) {
        if (panoId) {
          roadview.setPanoId(panoId, position);
          FlutterRoadview.postMessage('LOADED');
        } else {
          FlutterRoadview.postMessage('NO_ROADVIEW');
        }
      });
    });
  </script>
</body>
</html>
''';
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
