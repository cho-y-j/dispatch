package com.dispatch.service;

import com.dispatch.exception.CustomException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

import java.io.IOException;
import java.time.Duration;
import java.util.UUID;

@Slf4j
@Service
@Profile({"docker", "prod"})
@RequiredArgsConstructor
public class S3StorageService implements StorageService {

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;

    @Value("${aws.s3.bucket:dispatch-files}")
    private String bucket;

    @Override
    public String storeFile(MultipartFile file, String subDir) {
        String originalFilename = StringUtils.cleanPath(file.getOriginalFilename());

        if (originalFilename.contains("..")) {
            throw CustomException.badRequest("잘못된 파일명입니다: " + originalFilename);
        }

        String extension = getFileExtension(originalFilename);
        if (!isAllowedExtension(extension)) {
            throw CustomException.badRequest("허용되지 않는 파일 형식입니다: " + extension);
        }

        String key = subDir + "/" + UUID.randomUUID() + "." + extension;

        try {
            PutObjectRequest putRequest = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .contentType(file.getContentType())
                    .build();

            s3Client.putObject(putRequest, RequestBody.fromInputStream(file.getInputStream(), file.getSize()));

            log.info("File uploaded to S3: bucket={}, key={}", bucket, key);
            return key;

        } catch (IOException e) {
            throw new RuntimeException("S3 파일 업로드에 실패했습니다: " + originalFilename, e);
        }
    }

    @Override
    public String storeBytes(byte[] bytes, String subDir, String originalFilename, String contentType) {
        String extension = getFileExtension(originalFilename);
        if (extension.isEmpty()) {
            // contentType에서 확장자 추출
            if (contentType != null && contentType.contains("/")) {
                extension = contentType.split("/")[1];
                if (extension.equals("jpeg")) extension = "jpg";
            } else {
                extension = "jpg";
            }
        }

        if (!isAllowedExtension(extension)) {
            throw CustomException.badRequest("허용되지 않는 파일 형식입니다: " + extension);
        }

        String key = subDir + "/" + UUID.randomUUID() + "." + extension;

        PutObjectRequest putRequest = PutObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .contentType(contentType)
                .build();

        s3Client.putObject(putRequest, RequestBody.fromBytes(bytes));

        log.info("File uploaded to S3 from bytes: bucket={}, key={}", bucket, key);
        return key;
    }

    @Override
    public void deleteFile(String key) {
        try {
            DeleteObjectRequest deleteRequest = DeleteObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .build();

            s3Client.deleteObject(deleteRequest);
            log.info("File deleted from S3: bucket={}, key={}", bucket, key);

        } catch (Exception e) {
            log.error("Failed to delete file from S3: key={}", key, e);
        }
    }

    @Override
    public String getFileUrl(String key) {
        if (key == null || key.isEmpty()) {
            return null;
        }

        try {
            GetObjectRequest getObjectRequest = GetObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .build();

            GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                    .signatureDuration(Duration.ofMinutes(15))
                    .getObjectRequest(getObjectRequest)
                    .build();

            return s3Presigner.presignGetObject(presignRequest).url().toString();

        } catch (Exception e) {
            log.error("Failed to generate pre-signed URL: key={}", key, e);
            return null;
        }
    }

    private String getFileExtension(String filename) {
        int lastDot = filename.lastIndexOf('.');
        return lastDot > 0 ? filename.substring(lastDot + 1).toLowerCase() : "";
    }

    private boolean isAllowedExtension(String extension) {
        return extension.matches("^(jpg|jpeg|png|pdf|gif)$");
    }
}
