package com.dispatch.service;

import com.dispatch.entity.*;
import com.drew.imaging.ImageMetadataReader;
import com.drew.metadata.Metadata;
import com.drew.metadata.exif.ExifIFD0Directory;
import com.itextpdf.io.font.PdfEncodings;
import com.itextpdf.io.image.ImageDataFactory;
import com.itextpdf.kernel.colors.ColorConstants;
import com.itextpdf.kernel.colors.DeviceRgb;
import com.itextpdf.kernel.font.PdfFont;
import com.itextpdf.kernel.font.PdfFontFactory;
import com.itextpdf.kernel.geom.PageSize;
import com.itextpdf.kernel.pdf.PdfDocument;
import com.itextpdf.kernel.pdf.PdfWriter;
import com.itextpdf.layout.Document;
import com.itextpdf.layout.borders.Border;
import com.itextpdf.layout.borders.SolidBorder;
import com.itextpdf.layout.element.*;
import com.itextpdf.layout.properties.HorizontalAlignment;
import com.itextpdf.layout.properties.TextAlignment;
import com.itextpdf.layout.properties.UnitValue;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.geom.AffineTransform;
import java.awt.image.AffineTransformOp;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class PdfGenerationService {

    @Value("${file.upload-dir:./uploads}")
    private String uploadDir;

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyy.MM.dd");
    private static final DateTimeFormatter TIME_FORMATTER = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DATETIME_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    private static final DeviceRgb PRIMARY_COLOR = new DeviceRgb(37, 99, 235);
    private static final DeviceRgb HEADER_BG = new DeviceRgb(243, 244, 246);
    private static final DeviceRgb BORDER_COLOR = new DeviceRgb(209, 213, 219);
    private static final float FONT_S = 7.5f;
    private static final float FONT_M = 8.5f;
    private static final float PAD = 4f;

    public String generateWorkReport(DispatchMatch match) throws IOException {
        DispatchRequest request = match.getRequest();
        User executor = match.getExecutor();
        DriverGroup driverGroup = match.getDriverGroup();
        Equipment equipment = match.getEquipment();

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        PdfWriter writer = new PdfWriter(baos);
        PdfDocument pdfDoc = new PdfDocument(writer);
        Document doc = new Document(pdfDoc, PageSize.A4);
        doc.setMargins(25, 30, 20, 30);

        try {
            PdfFont font = createKoreanFont();

            // 제목 + 문서번호 (한 줄)
            Table header = new Table(UnitValue.createPercentArray(new float[]{3, 2})).useAllAvailableWidth().setMarginBottom(8);
            header.addCell(new Cell().add(new Paragraph("작 업 확 인 서").setFont(font).setFontSize(20).setBold()).setBorder(Border.NO_BORDER));
            Cell infoCell = new Cell().setBorder(Border.NO_BORDER).setTextAlignment(TextAlignment.RIGHT);
            infoCell.add(new Paragraph("문서번호: WR-" + String.format("%06d", match.getId())).setFont(font).setFontSize(FONT_S));
            infoCell.add(new Paragraph("발행: " + LocalDateTime.now().format(DATETIME_FORMATTER)).setFont(font).setFontSize(FONT_S));
            header.addCell(infoCell);
            doc.add(header);

            // 배차 정보 + 장비/장비 공급사 정보 (2열 나란히)
            Table twoCol = new Table(UnitValue.createPercentArray(new float[]{1, 1})).useAllAvailableWidth().setMarginBottom(6);

            // 좌: 배차 정보
            Cell leftCol = new Cell().setBorder(Border.NO_BORDER).setPaddingRight(5);
            leftCol.add(sectionTitle("배차 정보", font));
            Table dispatchTable = new Table(UnitValue.createPercentArray(new float[]{1, 2})).useAllAvailableWidth();
            addRow(dispatchTable, font, "작업일", request.getWorkDate().format(DATE_FORMATTER));
            addRow(dispatchTable, font, "작업시간", request.getWorkTime().format(TIME_FORMATTER));
            addRow(dispatchTable, font, "현장주소", request.getSiteAddress());
            if (request.getSiteDetail() != null) addRow(dispatchTable, font, "상세위치", request.getSiteDetail());
            addRow(dispatchTable, font, "담당자", nvl(request.getContactName()));
            addRow(dispatchTable, font, "연락처", nvl(request.getContactPhone()));
            leftCol.add(dispatchTable);
            twoCol.addCell(leftCol);

            // 우: 장비/장비 공급사 정보
            Cell rightCol = new Cell().setBorder(Border.NO_BORDER).setPaddingLeft(5);
            rightCol.add(sectionTitle("장비 / 장비 공급사", font));
            Table equipTable = new Table(UnitValue.createPercentArray(new float[]{1, 2})).useAllAvailableWidth();
            addRow(equipTable, font, "장비 공급사명", executor.getName());
            addRow(equipTable, font, "연락처", executor.getPhone());
            addRow(equipTable, font, "장비", equipment.getType().getDisplayName());
            addRow(equipTable, font, "차량번호", equipment.getVehicleNumber());
            addRow(equipTable, font, "사업자명", driverGroup != null && driverGroup.getBusinessName() != null ? driverGroup.getBusinessName() : "-");
            addRow(equipTable, font, "사업자번호", driverGroup != null && driverGroup.getBusinessRegistrationNumber() != null ? driverGroup.getBusinessRegistrationNumber() : "-");
            rightCol.add(equipTable);
            twoCol.addCell(rightCol);
            doc.add(twoCol);

            // 작업 내용 (1행)
            doc.add(sectionTitle("작업 내용", font));
            Table workTable = new Table(UnitValue.createPercentArray(new float[]{1, 2, 1, 1, 1, 1})).useAllAvailableWidth().setMarginBottom(6);
            addRow(workTable, font, "작업내용", nvl(request.getWorkDescription()));
            if (match.getWorkStartedAt() != null && match.getCompletedAt() != null) {
                addRow(workTable, font, "시작", match.getWorkStartedAt().format(DATETIME_FORMATTER));
                addRow(workTable, font, "완료", match.getCompletedAt().format(DATETIME_FORMATTER));
                long mins = java.time.Duration.between(match.getWorkStartedAt(), match.getCompletedAt()).toMinutes();
                // 같은 줄에 작업시간 + 메모
                Table timeRow = new Table(UnitValue.createPercentArray(new float[]{1, 1, 1, 3})).useAllAvailableWidth().setMarginBottom(4);
                addRow(timeRow, font, "작업시간", String.format("%d시간 %d분", mins / 60, mins % 60));
                addRow(timeRow, font, "메모", match.getWorkNotes() != null ? match.getWorkNotes() : "-");
                doc.add(timeRow);
            } else {
                if (match.getWorkNotes() != null && !match.getWorkNotes().isEmpty()) {
                    addRow(workTable, font, "메모", match.getWorkNotes());
                }
            }
            doc.add(workTable);

            // 요금
            BigDecimal originalPrice = request.getPrice() != null ? request.getPrice() : BigDecimal.ZERO;
            BigDecimal finalPrice = match.getFinalPrice() != null ? match.getFinalPrice() : originalPrice;
            Paragraph priceLine = new Paragraph().setFont(font).setFontSize(FONT_M)
                    .add(new Text("기본요금: " + formatPrice(originalPrice) + "  │  ").setFontColor(ColorConstants.DARK_GRAY))
                    .add(new Text("최종요금: " + formatPrice(finalPrice)).setBold().setFontColor(PRIMARY_COLOR))
                    .setMarginBottom(8);
            doc.add(priceLine);

            // 현장 사진 + 서명 (나란히)
            Table bottomTable = new Table(UnitValue.createPercentArray(new float[]{3, 2})).useAllAvailableWidth().setMarginBottom(4);

            // 좌: 현장 사진
            Cell photoCell = new Cell().setBorder(new SolidBorder(BORDER_COLOR, 0.5f)).setPadding(5);
            photoCell.add(new Paragraph("현장 사진").setFont(font).setFontSize(FONT_M).setBold().setMarginBottom(3));
            addWorkPhotos(photoCell, font, match);
            bottomTable.addCell(photoCell);

            // 우: 설치 협력사 서명
            Cell signCell = new Cell().setBorder(new SolidBorder(BORDER_COLOR, 0.5f)).setPadding(5);
            signCell.add(new Paragraph("설치 협력사 확인").setFont(font).setFontSize(FONT_M).setBold().setTextAlignment(TextAlignment.CENTER).setMarginBottom(3));
            if (match.getCompanySignature() != null && !match.getCompanySignature().isEmpty()) {
                // base64 이미지 서명 vs 텍스트 서명 (이름+날짜) 분기
                if (match.getCompanySignature().contains("base64,") || match.getCompanySignature().length() > 200) {
                    try {
                        String sigData = match.getCompanySignature().replace("data:image/png;base64,", "");
                        byte[] imgBytes = Base64.getDecoder().decode(sigData);
                        Image sigImg = new Image(ImageDataFactory.create(imgBytes))
                                .setMaxWidth(120).setMaxHeight(60).setHorizontalAlignment(HorizontalAlignment.CENTER);
                        signCell.add(sigImg);
                    } catch (Exception e) {
                        signCell.add(new Paragraph("[서명]").setFont(font).setTextAlignment(TextAlignment.CENTER));
                    }
                } else {
                    // 텍스트 서명 (서명 생략 시 이름+날짜)
                    signCell.add(new Paragraph(match.getCompanySignature())
                            .setFont(font).setFontSize(FONT_M).setTextAlignment(TextAlignment.CENTER).setMarginTop(5));
                }
            }
            String signedBy = match.getCompanySignedBy() != null ? match.getCompanySignedBy() : "-";
            signCell.add(new Paragraph(signedBy).setFont(font).setFontSize(FONT_M).setTextAlignment(TextAlignment.CENTER).setMarginTop(3));
            if (match.getCompanySignedAt() != null) {
                signCell.add(new Paragraph(match.getCompanySignedAt().format(DATETIME_FORMATTER))
                        .setFont(font).setFontSize(FONT_S).setFontColor(ColorConstants.GRAY).setTextAlignment(TextAlignment.CENTER));
            }
            bottomTable.addCell(signCell);
            doc.add(bottomTable);

            // 푸터
            doc.add(new Paragraph("본 작업확인서는 전자서명법에 의거하여 법적 효력을 가집니다.")
                    .setFont(font).setFontSize(FONT_S).setFontColor(ColorConstants.GRAY).setTextAlignment(TextAlignment.CENTER).setMarginTop(6));

            doc.close();

            // 파일 저장
            String fileName = "work-report-" + match.getId() + "-" + UUID.randomUUID().toString().substring(0, 8) + ".pdf";
            Path pdfDir = Paths.get(uploadDir, "reports");
            Files.createDirectories(pdfDir);
            Path filePath = pdfDir.resolve(fileName);
            Files.write(filePath, baos.toByteArray());
            log.info("Work report PDF generated: {}", filePath);
            return "/uploads/reports/" + fileName;

        } catch (Exception e) {
            log.error("Failed to generate PDF: {}", e.getMessage(), e);
            throw new IOException("PDF 생성 실패: " + e.getMessage(), e);
        }
    }

    private void addWorkPhotos(Cell cell, PdfFont font, DispatchMatch match) {
        List<String> photoUrls = parsePhotos(match.getWorkPhotos());
        if (photoUrls.isEmpty()) {
            cell.add(new Paragraph("등록된 사진 없음").setFont(font).setFontSize(FONT_S).setFontColor(ColorConstants.GRAY));
            return;
        }

        // 사진을 가로로 배치 (최대 5장, 한 줄에 최대 3장)
        int cols = Math.min(photoUrls.size(), 3);
        float[] widths = new float[cols];
        for (int i = 0; i < cols; i++) widths[i] = 1f;
        Table photoTable = new Table(UnitValue.createPercentArray(widths)).useAllAvailableWidth();

        for (String photoUrl : photoUrls) {
            try {
                Path photoPath = Paths.get(uploadDir, photoUrl.replace("/uploads/", ""));
                if (Files.exists(photoPath)) {
                    byte[] photoBytes = correctImageOrientation(Files.readAllBytes(photoPath));
                    Image img = new Image(ImageDataFactory.create(photoBytes))
                            .setMaxWidth(110).setMaxHeight(80)
                            .setHorizontalAlignment(HorizontalAlignment.CENTER);
                    photoTable.addCell(new Cell().add(img).setBorder(Border.NO_BORDER).setPadding(2));
                }
            } catch (Exception e) {
                photoTable.addCell(new Cell().add(new Paragraph("[사진]").setFont(font).setFontSize(FONT_S)).setBorder(Border.NO_BORDER));
            }
        }
        // 빈 셀 채우기 (테이블 행 맞추기)
        int remainder = photoUrls.size() % cols;
        if (remainder != 0) {
            for (int i = 0; i < cols - remainder; i++) {
                photoTable.addCell(new Cell().setBorder(Border.NO_BORDER));
            }
        }
        cell.add(photoTable);
    }

    private List<String> parsePhotos(String workPhotos) {
        List<String> result = new ArrayList<>();
        if (workPhotos == null || workPhotos.isBlank()) return result;
        try {
            String trimmed = workPhotos.trim();
            if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
                trimmed = trimmed.substring(1, trimmed.length() - 1);
                if (trimmed.isBlank()) return result;
                for (String s : trimmed.split(",")) {
                    String url = s.trim().replaceAll("^\"|\"$", "");
                    if (!url.isBlank()) result.add(url);
                }
            }
        } catch (Exception e) {
            log.warn("Failed to parse work photos for PDF: {}", e.getMessage());
        }
        return result;
    }

    /**
     * EXIF 회전 메타데이터를 읽어서 이미지를 올바른 방향으로 보정
     */
    private byte[] correctImageOrientation(byte[] imageBytes) {
        try {
            Metadata metadata = ImageMetadataReader.readMetadata(new ByteArrayInputStream(imageBytes));
            ExifIFD0Directory directory = metadata.getFirstDirectoryOfType(ExifIFD0Directory.class);
            if (directory == null || !directory.containsTag(ExifIFD0Directory.TAG_ORIENTATION)) {
                return imageBytes;
            }

            int orientation = directory.getInt(ExifIFD0Directory.TAG_ORIENTATION);
            if (orientation == 1) return imageBytes; // 정상 방향

            BufferedImage original = ImageIO.read(new ByteArrayInputStream(imageBytes));
            if (original == null) return imageBytes;

            int w = original.getWidth();
            int h = original.getHeight();
            AffineTransform transform = new AffineTransform();
            int newW = w, newH = h;

            switch (orientation) {
                case 2: // 좌우 반전
                    transform.scale(-1, 1);
                    transform.translate(-w, 0);
                    break;
                case 3: // 180도 회전
                    transform.rotate(Math.PI, w / 2.0, h / 2.0);
                    break;
                case 4: // 상하 반전
                    transform.scale(1, -1);
                    transform.translate(0, -h);
                    break;
                case 5: // 좌우 반전 + 시계 270도
                    newW = h; newH = w;
                    transform.rotate(Math.PI / 2);
                    transform.scale(1, -1);
                    break;
                case 6: // 시계 90도 회전
                    newW = h; newH = w;
                    transform.rotate(Math.PI / 2);
                    transform.translate(0, -h);
                    break;
                case 7: // 좌우 반전 + 시계 90도
                    newW = h; newH = w;
                    transform.rotate(-Math.PI / 2);
                    transform.scale(1, -1);
                    transform.translate(0, -w);
                    break;
                case 8: // 시계 270도 회전 (반시계 90도)
                    newW = h; newH = w;
                    transform.rotate(-Math.PI / 2);
                    transform.translate(-w, 0);
                    break;
                default:
                    return imageBytes;
            }

            BufferedImage rotated = new BufferedImage(newW, newH, BufferedImage.TYPE_INT_RGB);
            AffineTransformOp op = new AffineTransformOp(transform, AffineTransformOp.TYPE_BILINEAR);
            op.filter(original, rotated);

            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            ImageIO.write(rotated, "jpg", baos);
            return baos.toByteArray();
        } catch (Exception e) {
            log.debug("EXIF orientation correction failed, using original: {}", e.getMessage());
            return imageBytes;
        }
    }

    private PdfFont createKoreanFont() throws IOException {
        String[] fontPaths = {
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc,0",
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc,1",
            "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc,0",
            "/System/Library/Fonts/AppleSDGothicNeo.ttc,0",
            "C:/Windows/Fonts/malgun.ttf",
        };
        for (String path : fontPaths) {
            try {
                PdfFont font = PdfFontFactory.createFont(path, PdfEncodings.IDENTITY_H);
                log.info("Korean font loaded: {}", path);
                return font;
            } catch (Exception ignored) {}
        }
        log.warn("Korean font not found, using default font");
        return PdfFontFactory.createFont();
    }

    private Paragraph sectionTitle(String title, PdfFont font) {
        return new Paragraph(title).setFont(font).setFontSize(10).setBold()
                .setFontColor(PRIMARY_COLOR).setBorderBottom(new SolidBorder(PRIMARY_COLOR, 1))
                .setPaddingBottom(2).setMarginBottom(4).setMarginTop(6);
    }

    private void addRow(Table table, PdfFont font, String label, String value) {
        table.addCell(new Cell().add(new Paragraph(label).setFont(font).setFontSize(FONT_S).setBold())
                .setBackgroundColor(HEADER_BG).setBorder(new SolidBorder(BORDER_COLOR, 0.5f)).setPadding(PAD));
        table.addCell(new Cell().add(new Paragraph(value != null ? value : "-").setFont(font).setFontSize(FONT_S))
                .setBorder(new SolidBorder(BORDER_COLOR, 0.5f)).setPadding(PAD));
    }

    private String nvl(String s) { return s != null ? s : "-"; }

    private String formatPrice(BigDecimal price) {
        if (price == null) return "0원";
        return String.format("%,d원", price.longValue());
    }
}
