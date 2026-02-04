package com.dispatch.dispatch_app

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        // Kakao Map Platform View 등록
        flutterEngine.platformViewsController.registry.registerViewFactory(
            "kakao_map_view",
            KakaoMapViewFactory(flutterEngine.dartExecutor.binaryMessenger)
        )
    }
}
