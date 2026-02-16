package com.dispatch.service;

import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

@Slf4j
@Service
public class KakaoMobilityService {

    @Value("${kakao.mobility-api-key:}")
    private String mobilityApiKey;

    private static final String FUTURE_DIRECTIONS_URL = "https://apis-navi.kakaomobility.com/v1/future/directions";
    private static final String DIRECTIONS_URL = "https://apis-navi.kakaomobility.com/v1/directions";
    private static final DateTimeFormatter DEPARTURE_TIME_FMT = DateTimeFormatter.ofPattern("yyyyMMddHHmm");

    @Data
    public static class EtaResult {
        private int durationSeconds;    // 소요시간 (초)
        private int distanceMeters;     // 거리 (미터)
        private String summary;         // 경로 요약

        public int getDurationMinutes() {
            return (int) Math.ceil(durationSeconds / 60.0);
        }

        public double getDistanceKm() {
            return Math.round(distanceMeters / 100.0) / 10.0;
        }
    }

    /**
     * 출발지→목적지 소요시간/거리 계산 (미래 경로)
     * @param originLng 출발지 경도
     * @param originLat 출발지 위도
     * @param destLng 목적지 경도
     * @param destLat 목적지 위도
     * @return EtaResult 또는 실패 시 null
     */
    public EtaResult calculateEta(double originLng, double originLat, double destLng, double destLat) {
        if (mobilityApiKey == null || mobilityApiKey.isBlank()) {
            log.warn("[ETA] Kakao Mobility API key가 설정되지 않았습니다");
            return null;
        }

        // 먼저 실시간 경로로 시도
        EtaResult result = callDirectionsApi(originLng, originLat, destLng, destLat);
        if (result != null) return result;

        // 실패 시 미래 경로로 시도 (departure_time 필요)
        return callFutureDirectionsApi(originLng, originLat, destLng, destLat);
    }

    private EtaResult callDirectionsApi(double originLng, double originLat, double destLng, double destLat) {
        try {
            String urlStr = DIRECTIONS_URL
                    + "?origin=" + originLng + "," + originLat
                    + "&destination=" + destLng + "," + destLat
                    + "&priority=RECOMMEND";

            String json = httpGet(urlStr);
            if (json == null) return null;

            return parseDirectionsResponse(json);
        } catch (Exception e) {
            log.error("[ETA] Directions API 호출 실패: {}", e.getMessage());
            return null;
        }
    }

    private EtaResult callFutureDirectionsApi(double originLng, double originLat, double destLng, double destLat) {
        try {
            String departureTime = LocalDateTime.now().plusMinutes(5).format(DEPARTURE_TIME_FMT);

            String urlStr = FUTURE_DIRECTIONS_URL
                    + "?origin=" + originLng + "," + originLat
                    + "&destination=" + destLng + "," + destLat
                    + "&departure_time=" + departureTime
                    + "&priority=RECOMMEND";

            String json = httpGet(urlStr);
            if (json == null) return null;

            return parseDirectionsResponse(json);
        } catch (Exception e) {
            log.error("[ETA] Future Directions API 호출 실패: {}", e.getMessage());
            return null;
        }
    }

    private String httpGet(String urlStr) {
        try {
            HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Authorization", "KakaoAK " + mobilityApiKey);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);

            int responseCode = conn.getResponseCode();
            if (responseCode != 200) {
                // 에러 응답 읽기
                try (BufferedReader br = new BufferedReader(
                        new InputStreamReader(conn.getErrorStream(), StandardCharsets.UTF_8))) {
                    StringBuilder sb = new StringBuilder();
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line);
                    log.warn("[ETA] API 응답 오류: code={}, body={}", responseCode, sb);
                }
                conn.disconnect();
                return null;
            }

            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(
                    new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }
            conn.disconnect();
            return sb.toString();
        } catch (Exception e) {
            log.error("[ETA] HTTP 요청 실패: {}", e.getMessage());
            return null;
        }
    }

    /**
     * 카카오 네비 응답에서 duration/distance 파싱
     * 응답 구조: { "routes": [ { "summary": { "duration": 초, "distance": 미터 }, ... } ] }
     */
    private EtaResult parseDirectionsResponse(String json) {
        try {
            // "result_code" 확인
            if (json.contains("\"result_code\":0") || json.contains("\"result_code\": 0")) {
                // 정상 응답
            } else if (json.contains("\"result_code\"")) {
                log.warn("[ETA] API 에러 응답: {}", json.substring(0, Math.min(json.length(), 200)));
                return null;
            }

            // summary에서 duration, distance 추출
            int summaryIdx = json.indexOf("\"summary\"");
            if (summaryIdx < 0) {
                log.warn("[ETA] summary 필드 없음");
                return null;
            }

            String afterSummary = json.substring(summaryIdx);

            int duration = extractInt(afterSummary, "\"duration\":");
            int distance = extractInt(afterSummary, "\"distance\":");

            if (duration <= 0 && distance <= 0) {
                log.warn("[ETA] duration/distance 파싱 실패");
                return null;
            }

            EtaResult result = new EtaResult();
            result.setDurationSeconds(duration);
            result.setDistanceMeters(distance);

            log.info("[ETA] 계산 완료: {}분, {}km", result.getDurationMinutes(), result.getDistanceKm());
            return result;
        } catch (Exception e) {
            log.error("[ETA] 응답 파싱 실패: {}", e.getMessage());
            return null;
        }
    }

    private int extractInt(String json, String key) {
        int idx = json.indexOf(key);
        if (idx < 0) return 0;
        idx += key.length();
        // 공백 스킵
        while (idx < json.length() && json.charAt(idx) == ' ') idx++;
        int endIdx = idx;
        while (endIdx < json.length() && (Character.isDigit(json.charAt(endIdx)) || json.charAt(endIdx) == '-')) {
            endIdx++;
        }
        if (endIdx == idx) return 0;
        try {
            return Integer.parseInt(json.substring(idx, endIdx));
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
