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
            if (data['close'] == true) {
              if (mounted) Navigator.pop(context);
              return;
            }
            final result = AddressSearchResult(
              address: data['roadAddress'] ?? data['jibunAddress'] ?? data['address'] ?? '',
              roadAddress: data['roadAddress'],
              jibunAddress: data['jibunAddress'],
              zonecode: data['zonecode'],
              buildingName: data['buildingName'],
            );
            if (mounted && result.address.isNotEmpty) {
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
      ..loadRequest(Uri.parse('https://sk.on1.kr/address-search.html'));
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
