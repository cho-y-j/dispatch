package com.dispatch.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String fromEmail;

    @Value("${app.base-url:https://sk.on1.kr}")
    private String appBaseUrl;

    public void sendPasswordResetEmail(String to, String resetToken) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(fromEmail);
            helper.setTo(to);
            helper.setSubject("[배차 시스템] 비밀번호 재설정 안내");

            String resetLink = appBaseUrl + "/reset-password?token=" + resetToken;

            String html = """
                <div style="max-width:600px;margin:0 auto;font-family:-apple-system,sans-serif;color:#333;">
                  <div style="background:#3b82f6;padding:24px;text-align:center;">
                    <h1 style="color:#fff;margin:0;font-size:20px;">배차 시스템</h1>
                  </div>
                  <div style="padding:32px 24px;">
                    <h2 style="font-size:18px;margin:0 0 16px;">비밀번호 재설정</h2>
                    <p>비밀번호 재설정을 요청하셨습니다. 아래 버튼을 클릭하여 새 비밀번호를 설정해 주세요.</p>
                    <div style="text-align:center;margin:32px 0;">
                      <a href="%s" style="display:inline-block;background:#3b82f6;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px;">비밀번호 재설정</a>
                    </div>
                    <p style="font-size:13px;color:#666;">이 링크는 <strong>30분</strong> 후 만료됩니다.</p>
                    <p style="font-size:13px;color:#666;">본인이 요청하지 않았다면 이 이메일을 무시해 주세요.</p>
                    <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;">
                    <p style="font-size:12px;color:#999;">버튼이 작동하지 않으면 아래 링크를 브라우저에 직접 입력하세요:</p>
                    <p style="font-size:12px;color:#3b82f6;word-break:break-all;">%s</p>
                  </div>
                </div>
                """.formatted(resetLink, resetLink);

            helper.setText(html, true);
            mailSender.send(message);
            log.info("비밀번호 재설정 이메일 발송: {}", to);
        } catch (Exception e) {
            log.error("이메일 발송 실패: to={}, error={}", to, e.getMessage());
            throw new RuntimeException("이메일 발송에 실패했습니다. 잠시 후 다시 시도해 주세요.");
        }
    }
}
