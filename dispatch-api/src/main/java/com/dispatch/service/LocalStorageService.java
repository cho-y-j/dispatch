package com.dispatch.service;

import com.dispatch.exception.CustomException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Slf4j
@Service
@Primary
public class LocalStorageService implements StorageService {

    @Value("${file.upload-dir:/app/uploads}")
    private String uploadDir;

    @Value("${file.base.url:}")
    private String baseUrl;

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

        String filename = UUID.randomUUID() + "." + extension;
        String relativePath = subDir + "/" + filename;

        try {
            Path uploadPath = Paths.get(uploadDir, subDir);
            if (!Files.exists(uploadPath)) {
                Files.createDirectories(uploadPath);
            }

            Path filePath = uploadPath.resolve(filename);
            Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);

            log.info("File stored locally: {}", relativePath);
            return relativePath;

        } catch (IOException e) {
            throw new RuntimeException("파일 저장에 실패했습니다: " + originalFilename, e);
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

        String filename = UUID.randomUUID() + "." + extension;
        String relativePath = subDir + "/" + filename;

        try {
            Path uploadPath = Paths.get(uploadDir, subDir);
            if (!Files.exists(uploadPath)) {
                Files.createDirectories(uploadPath);
            }

            Path filePath = uploadPath.resolve(filename);
            Files.write(filePath, bytes);

            log.info("File stored locally from bytes: {}", relativePath);
            return relativePath;

        } catch (IOException e) {
            throw new RuntimeException("파일 저장에 실패했습니다: " + originalFilename, e);
        }
    }

    @Override
    public void deleteFile(String key) {
        if (key == null || key.isEmpty()) {
            return;
        }

        try {
            Path filePath = Paths.get(uploadDir, key);
            Files.deleteIfExists(filePath);
            log.info("File deleted: {}", key);
        } catch (IOException e) {
            log.error("Failed to delete file: {}", key, e);
        }
    }

    @Override
    public String getFileUrl(String key) {
        if (key == null || key.isEmpty()) {
            return null;
        }

        // baseUrl이 설정되어 있으면 전체 URL 반환, 아니면 상대 경로
        if (baseUrl != null && !baseUrl.isEmpty()) {
            return baseUrl + "/uploads/" + key;
        }
        return "/uploads/" + key;
    }

    private String getFileExtension(String filename) {
        int lastDot = filename.lastIndexOf('.');
        return lastDot > 0 ? filename.substring(lastDot + 1).toLowerCase() : "";
    }

    private boolean isAllowedExtension(String extension) {
        return extension.matches("^(jpg|jpeg|png|pdf|gif)$");
    }
}
