package com.dispatch.service;

import org.springframework.web.multipart.MultipartFile;

public interface StorageService {

    /**
     * 파일 저장
     * @param file 업로드 파일
     * @param subDir 하위 디렉토리 (예: "verifications/license")
     * @return 저장된 파일 키 (S3 key 또는 로컬 경로)
     */
    String storeFile(MultipartFile file, String subDir);

    /**
     * 바이트 배열로 파일 저장
     * @param bytes 파일 바이트
     * @param subDir 하위 디렉토리
     * @param originalFilename 원본 파일명
     * @param contentType 컨텐츠 타입
     * @return 저장된 파일 키
     */
    String storeBytes(byte[] bytes, String subDir, String originalFilename, String contentType);

    /**
     * 파일 삭제
     * @param key 파일 키
     */
    void deleteFile(String key);

    /**
     * 파일 접근 URL 반환
     * @param key 파일 키
     * @return Pre-signed URL (S3) 또는 로컬 경로
     */
    String getFileUrl(String key);
}
