package com.dispatch.dispatch_app

import android.content.Context
import android.view.View
import android.widget.FrameLayout
import com.kakao.vectormap.*
import com.kakao.vectormap.camera.CameraUpdateFactory
import com.kakao.vectormap.label.*
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.platform.PlatformView

class KakaoMapPlatformView(
    private val context: Context,
    private val viewId: Int,
    messenger: BinaryMessenger,
    private val creationParams: Map<String, Any?>?
) : PlatformView, MethodChannel.MethodCallHandler {

    private val container: FrameLayout = FrameLayout(context)
    private var mapView: MapView? = null
    private var kakaoMap: KakaoMap? = null
    private val methodChannel: MethodChannel
    private var labelLayer: LabelLayer? = null
    private val labels = mutableMapOf<String, Label>()

    init {
        methodChannel = MethodChannel(messenger, "kakao_map_$viewId")
        methodChannel.setMethodCallHandler(this)
        initMapView()
    }

    private fun initMapView() {
        mapView = MapView(context)
        container.addView(mapView)

        val initialLat = (creationParams?.get("latitude") as? Double) ?: 37.5665
        val initialLng = (creationParams?.get("longitude") as? Double) ?: 126.9780
        val initialZoom = (creationParams?.get("zoomLevel") as? Int) ?: 15

        mapView?.start(
            object : MapLifeCycleCallback() {
                override fun onMapDestroy() {
                    // Map destroyed
                }

                override fun onMapError(error: Exception) {
                    methodChannel.invokeMethod("onMapError", error.message)
                }
            },
            object : KakaoMapReadyCallback() {
                override fun onMapReady(map: KakaoMap) {
                    kakaoMap = map
                    labelLayer = map.labelManager?.layer

                    // 지도 클릭 이벤트
                    map.setOnMapClickListener { _, latLng, _, _ ->
                        methodChannel.invokeMethod("onMapTap", mapOf(
                            "latitude" to latLng.latitude,
                            "longitude" to latLng.longitude
                        ))
                    }

                    methodChannel.invokeMethod("onMapReady", null)
                }

                override fun getPosition(): LatLng {
                    return LatLng.from(initialLat, initialLng)
                }

                override fun getZoomLevel(): Int {
                    return initialZoom
                }
            }
        )
    }

    override fun getView(): View = container

    override fun dispose() {
        mapView?.finish()
        mapView = null
        kakaoMap = null
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "moveCamera" -> {
                val lat = call.argument<Double>("latitude") ?: return result.error("INVALID_ARGS", "latitude required", null)
                val lng = call.argument<Double>("longitude") ?: return result.error("INVALID_ARGS", "longitude required", null)
                val zoom = call.argument<Int>("zoomLevel")

                kakaoMap?.moveCamera(
                    CameraUpdateFactory.newCenterPosition(LatLng.from(lat, lng), zoom ?: kakaoMap?.zoomLevel ?: 15)
                )
                result.success(null)
            }
            "addMarker" -> {
                val id = call.argument<String>("id") ?: return result.error("INVALID_ARGS", "id required", null)
                val lat = call.argument<Double>("latitude") ?: return result.error("INVALID_ARGS", "latitude required", null)
                val lng = call.argument<Double>("longitude") ?: return result.error("INVALID_ARGS", "longitude required", null)

                addMarker(id, lat, lng)
                result.success(null)
            }
            "removeMarker" -> {
                val id = call.argument<String>("id") ?: return result.error("INVALID_ARGS", "id required", null)
                removeMarker(id)
                result.success(null)
            }
            "clearMarkers" -> {
                clearMarkers()
                result.success(null)
            }
            "setMarkers" -> {
                val markers = call.argument<List<Map<String, Any>>>("markers") ?: emptyList()
                setMarkers(markers)
                result.success(null)
            }
            else -> result.notImplemented()
        }
    }

    private fun addMarker(id: String, lat: Double, lng: Double) {
        val layer = labelLayer ?: return

        // 기존 마커 제거
        labels[id]?.let { layer.remove(it) }

        val styles = LabelStyles.from(
            LabelStyle.from(R.drawable.ic_marker).setAnchorPoint(0.5f, 1.0f)
        )

        val options = LabelOptions.from(LatLng.from(lat, lng))
            .setStyles(styles)

        val label = layer.addLabel(options)
        if (label != null) {
            labels[id] = label

            // 마커 클릭 이벤트
            kakaoMap?.setOnLabelClickListener { _, _, clickedLabel ->
                labels.entries.find { it.value == clickedLabel }?.let { entry ->
                    methodChannel.invokeMethod("onMarkerTap", mapOf(
                        "id" to entry.key,
                        "latitude" to clickedLabel.position.latitude,
                        "longitude" to clickedLabel.position.longitude
                    ))
                }
                true
            }
        }
    }

    private fun removeMarker(id: String) {
        labels[id]?.let { label ->
            labelLayer?.remove(label)
            labels.remove(id)
        }
    }

    private fun clearMarkers() {
        labels.values.forEach { labelLayer?.remove(it) }
        labels.clear()
    }

    private fun setMarkers(markers: List<Map<String, Any>>) {
        clearMarkers()
        markers.forEach { marker ->
            val id = marker["id"] as? String ?: return@forEach
            val lat = marker["latitude"] as? Double ?: return@forEach
            val lng = marker["longitude"] as? Double ?: return@forEach
            addMarker(id, lat, lng)
        }
    }

    fun resume() {
        mapView?.resume()
    }

    fun pause() {
        mapView?.pause()
    }
}
