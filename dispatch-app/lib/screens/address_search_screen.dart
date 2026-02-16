import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

class AddressSearchResult {
  final String address;
  final String? roadAddress;
  final String? jibunAddress;
  final String? zonecode;
  final String? buildingName;

  AddressSearchResult({
    required this.address,
    this.roadAddress,
    this.jibunAddress,
    this.zonecode,
    this.buildingName,
  });
}

class AddressSearchScreen extends StatefulWidget {
  const AddressSearchScreen({super.key});

  @override
  State<AddressSearchScreen> createState() => _AddressSearchScreenState();
}

class _AddressSearchScreenState extends State<AddressSearchScreen> {
  late final WebViewController _controller;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..addJavaScriptChannel(
        'FlutterChannel',
        onMessageReceived: (message) {
          try {
            final data = jsonDecode(message.message);
            final result = AddressSearchResult(
              address: data['roadAddress'] ?? data['jibunAddress'] ?? data['address'] ?? '',
              roadAddress: data['roadAddress'],
              jibunAddress: data['jibunAddress'],
              zonecode: data['zonecode'],
              buildingName: data['buildingName'],
            );
            if (mounted) {
              Navigator.pop(context, result);
            }
          } catch (e) {
            debugPrint('주소 파싱 오류: $e');
          }
        },
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageFinished: (_) {
            if (mounted) setState(() => _isLoading = false);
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
    #wrap { width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="wrap"></div>
  <script src="//t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js"></script>
  <script>
    new daum.Postcode({
      oncomplete: function(data) {
        var result = {
          address: data.address,
          roadAddress: data.roadAddress || '',
          jibunAddress: data.jibunAddress || data.autoJibunAddress || '',
          zonecode: data.zonecode || '',
          buildingName: data.buildingName || ''
        };
        FlutterChannel.postMessage(JSON.stringify(result));
      },
      onclose: function(state) {
        if (state === 'FORCE_CLOSE') {
          FlutterChannel.postMessage(JSON.stringify({close: true}));
        }
      },
      width: '100%',
      height: '100%'
    }).embed(document.getElementById('wrap'));
  </script>
</body>
</html>
''';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('주소 검색'),
        leading: IconButton(
          icon: const Icon(Icons.close),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: Stack(
        children: [
          WebViewWidget(controller: _controller),
          if (_isLoading)
            const Center(child: CircularProgressIndicator()),
        ],
      ),
    );
  }
}
