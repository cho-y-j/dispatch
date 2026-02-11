package com.dispatch.dispatch_app

import android.app.Application
import com.kakao.vectormap.KakaoMapSdk

class MainApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        // Kakao Maps SDK 초기화 (Native App Key 사용)
        KakaoMapSdk.init(this, "147496d179c24b4357b10d5900acc019")
    }
}
