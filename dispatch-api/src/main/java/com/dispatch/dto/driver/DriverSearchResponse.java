package com.dispatch.dto.driver;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DriverSearchResponse {

    private Long id;
    private String name;
    private String businessName;
    private String email;
    private String maskedPhone;
    private Double averageRating;
    private Integer totalRatings;
    private Integer workCountWithCompany; // 해당 설치 협력사와 함께 작업한 횟수

    public static String maskPhone(String phone) {
        if (phone == null || phone.length() < 8) {
            return phone;
        }
        // 010-1234-5678 -> 010-****-5678
        // 01012345678 -> 010****5678
        if (phone.contains("-")) {
            String[] parts = phone.split("-");
            if (parts.length == 3) {
                return parts[0] + "-****-" + parts[2];
            }
        }
        // 하이픈 없는 경우
        if (phone.length() == 11) {
            return phone.substring(0, 3) + "****" + phone.substring(7);
        }
        return phone.substring(0, 3) + "****" + phone.substring(phone.length() - 4);
    }
}
