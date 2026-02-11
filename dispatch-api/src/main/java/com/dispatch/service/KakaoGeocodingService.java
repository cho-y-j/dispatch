package com.dispatch.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@Slf4j
@Service
public class KakaoGeocodingService {

    @Value("${kakao.rest-api-key:}")
    private String restApiKey;

    /**
     * 주소를 위도/경도 좌표로 변환
     * @param address 주소 문자열
     * @return [latitude, longitude] 또는 실패 시 null
     */
    public double[] geocode(String address) {
        if (address == null || address.isBlank()) {
            return null;
        }
        if (restApiKey == null || restApiKey.isBlank()) {
            log.warn("[Geocode] Kakao REST API key가 설정되지 않았습니다");
            return null;
        }

        try {
            String encodedAddress = URLEncoder.encode(address, StandardCharsets.UTF_8);
            String urlStr = "https://dapi.kakao.com/v2/local/search/address.json?query=" + encodedAddress;

            HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Authorization", "KakaoAK " + restApiKey);
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);

            int responseCode = conn.getResponseCode();
            if (responseCode != 200) {
                log.warn("[Geocode] Kakao API 응답 오류: {} for address: {}", responseCode, address);
                conn.disconnect();
                return null;
            }

            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) {
                    sb.append(line);
                }
            }
            conn.disconnect();

            String json = sb.toString();

            // 간단한 JSON 파싱 (외부 라이브러리 없이)
            // documents 배열이 비어있으면 null
            if (json.contains("\"documents\":[]") || !json.contains("\"documents\"")) {
                log.info("[Geocode] 결과 없음: {}", address);
                return null;
            }

            // y = latitude, x = longitude (첫 번째 결과)
            double lat = extractDouble(json, "\"y\":\"");
            double lng = extractDouble(json, "\"x\":\"");

            if (lat == 0 && lng == 0) {
                log.warn("[Geocode] 좌표 파싱 실패: {}", address);
                return null;
            }

            log.info("[Geocode] 성공: {} → lat={}, lng={}", address, lat, lng);
            return new double[]{lat, lng};

        } catch (Exception e) {
            log.error("[Geocode] 에러: address={}, error={}", address, e.getMessage());
            return null;
        }
    }

    private double extractDouble(String json, String prefix) {
        int idx = json.indexOf(prefix);
        if (idx < 0) return 0;
        idx += prefix.length();
        int endIdx = json.indexOf("\"", idx);
        if (endIdx < 0) return 0;
        try {
            return Double.parseDouble(json.substring(idx, endIdx));
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
