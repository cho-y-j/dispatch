import 'dart:io';
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';

class DocumentCameraScreen extends StatefulWidget {
  final String documentType; // 'LICENSE' or 'CARGO'
  final String label;

  const DocumentCameraScreen({
    super.key,
    required this.documentType,
    required this.label,
  });

  @override
  State<DocumentCameraScreen> createState() => _DocumentCameraScreenState();
}

class _DocumentCameraScreenState extends State<DocumentCameraScreen> {
  CameraController? _controller;
  bool _isInitialized = false;
  bool _isTakingPicture = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _initCamera();
  }

  Future<void> _initCamera() async {
    try {
      final cameras = await availableCameras();
      if (cameras.isEmpty) {
        setState(() => _error = '카메라를 찾을 수 없습니다');
        return;
      }

      final backCamera = cameras.firstWhere(
        (c) => c.lensDirection == CameraLensDirection.back,
        orElse: () => cameras.first,
      );

      _controller = CameraController(
        backCamera,
        ResolutionPreset.high,
        enableAudio: false,
      );

      await _controller!.initialize();
      if (mounted) {
        setState(() => _isInitialized = true);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = '카메라 초기화 실패: $e');
      }
    }
  }

  Future<void> _takePicture() async {
    if (_controller == null || _isTakingPicture) return;

    setState(() => _isTakingPicture = true);
    try {
      final xFile = await _controller!.takePicture();
      if (mounted) {
        Navigator.pop(context, File(xFile.path));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('촬영 실패: $e')),
        );
        setState(() => _isTakingPicture = false);
      }
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_error != null) {
      return Scaffold(
        appBar: AppBar(title: Text('${widget.label} 촬영')),
        body: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline, size: 64, color: Colors.red),
              const SizedBox(height: 16),
              Text(_error!, style: const TextStyle(color: Colors.red)),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('돌아가기'),
              ),
            ],
          ),
        ),
      );
    }

    if (!_isInitialized) {
      return Scaffold(
        backgroundColor: Colors.black,
        body: const Center(
          child: CircularProgressIndicator(color: Colors.white),
        ),
      );
    }

    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        fit: StackFit.expand,
        children: [
          // Camera preview
          Center(
            child: CameraPreview(_controller!),
          ),

          // Guide overlay
          CustomPaint(
            painter: _DocumentGuidePainter(),
            size: Size.infinite,
          ),

          // Top bar
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: SafeArea(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                child: Row(
                  children: [
                    IconButton(
                      onPressed: () => Navigator.pop(context),
                      icon: const Icon(Icons.close, color: Colors.white, size: 28),
                    ),
                    const Spacer(),
                  ],
                ),
              ),
            ),
          ),

          // Guide text
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: SafeArea(
              child: Padding(
                padding: const EdgeInsets.only(top: 56),
                child: Column(
                  children: [
                    Text(
                      widget.label,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                        shadows: [Shadow(blurRadius: 4, color: Colors.black54)],
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      '네모 안에 서류를 맞춰주세요',
                      style: TextStyle(
                        color: Colors.white70,
                        fontSize: 14,
                        shadows: [Shadow(blurRadius: 4, color: Colors.black54)],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),

          // Bottom controls
          Positioned(
            bottom: 0,
            left: 0,
            right: 0,
            child: SafeArea(
              child: Padding(
                padding: const EdgeInsets.only(bottom: 24),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    GestureDetector(
                      onTap: _isTakingPicture ? null : _takePicture,
                      child: Container(
                        width: 72,
                        height: 72,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 4),
                          color: _isTakingPicture ? Colors.grey : Colors.white24,
                        ),
                        child: _isTakingPicture
                            ? const Center(
                                child: SizedBox(
                                  width: 28,
                                  height: 28,
                                  child: CircularProgressIndicator(
                                    color: Colors.white,
                                    strokeWidth: 3,
                                  ),
                                ),
                              )
                            : const Icon(Icons.camera_alt, color: Colors.white, size: 32),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DocumentGuidePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    // Card-like aspect ratio (roughly 85.6mm x 54mm = ~1.585:1)
    const double aspectRatio = 1.585;
    final double guideWidth = size.width * 0.85;
    final double guideHeight = guideWidth / aspectRatio;

    final double left = (size.width - guideWidth) / 2;
    final double top = (size.height - guideHeight) / 2 - 20; // slightly above center
    final Rect guideRect = Rect.fromLTWH(left, top, guideWidth, guideHeight);

    // Dimmed overlay outside the guide
    final Paint dimPaint = Paint()..color = Colors.black.withValues(alpha: 0.5);
    final Path fullPath = Path()..addRect(Rect.fromLTWH(0, 0, size.width, size.height));
    final Path guidePath = Path()..addRRect(RRect.fromRectAndRadius(guideRect, const Radius.circular(12)));
    final Path overlayPath = Path.combine(PathOperation.difference, fullPath, guidePath);
    canvas.drawPath(overlayPath, dimPaint);

    // Guide border
    final Paint borderPaint = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5;
    canvas.drawRRect(RRect.fromRectAndRadius(guideRect, const Radius.circular(12)), borderPaint);

    // Corner accents
    const double cornerLen = 24;
    const double cornerThick = 4;
    final Paint cornerPaint = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = cornerThick
      ..strokeCap = StrokeCap.round;

    // Top-left
    canvas.drawLine(Offset(left, top + 12), Offset(left, top + 12 + cornerLen), cornerPaint);
    canvas.drawLine(Offset(left, top + 12), Offset(left + cornerLen, top + 12), cornerPaint);

    // Top-right
    canvas.drawLine(Offset(left + guideWidth, top + 12), Offset(left + guideWidth, top + 12 + cornerLen), cornerPaint);
    canvas.drawLine(Offset(left + guideWidth, top + 12), Offset(left + guideWidth - cornerLen, top + 12), cornerPaint);

    // Bottom-left
    canvas.drawLine(Offset(left, top + guideHeight - 12), Offset(left, top + guideHeight - 12 - cornerLen), cornerPaint);
    canvas.drawLine(Offset(left, top + guideHeight - 12), Offset(left + cornerLen, top + guideHeight - 12), cornerPaint);

    // Bottom-right
    canvas.drawLine(Offset(left + guideWidth, top + guideHeight - 12), Offset(left + guideWidth, top + guideHeight - 12 - cornerLen), cornerPaint);
    canvas.drawLine(Offset(left + guideWidth, top + guideHeight - 12), Offset(left + guideWidth - cornerLen, top + guideHeight - 12), cornerPaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
