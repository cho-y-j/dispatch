package com.dispatch.dispatch_app

import android.app.Application
import com.kakao.vectormap.KakaoMapSdk

class MainApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        // Kakao Maps SDK 초기화 (Native App Key 사용)
        KakaoMapSdk.init(this, "2dfa15b6216a2a7c853bf193675afa73")
    }
}
