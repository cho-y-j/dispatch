import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/foundation.dart';
import 'package:google_mlkit_text_recognition/google_mlkit_text_recognition.dart';
import 'package:image/image.dart' as img;
import 'package:path_provider/path_provider.dart';

/// 마스킹 결과 - 마스킹된 파일과 추출된 정보를 함께 반환
class MaskingResult {
  final File maskedFile;
  final String? birthDate;      // YYYYMMDD 형식
  final String? rrnFront;       // 주민번호 앞자리 (생년월일)
  final String? licenseNumber;  // 운전면허번호 (##-##-######-##)
  final String? name;           // 이름

  MaskingResult({
    required this.maskedFile,
    this.birthDate,
    this.rrnFront,
    this.licenseNumber,
    this.name,
  });
}

/// 온디바이스 OCR을 사용하여 민감정보를 마스킹하는 서비스
/// 운전면허증의 주민번호 뒷자리를 검출하여 이미지 픽셀 수준에서 마스킹
class MaskingService {
  static final MaskingService _instance = MaskingService._internal();
  factory MaskingService() => _instance;
  MaskingService._internal();

  // Latin 스크립트 사용 (숫자 인식에 충분하며, 별도 모델 다운로드 불필요)
  final TextRecognizer _textRecognizer = TextRecognizer();

  /// 운전면허증 이미지에서 주민번호 뒷자리를 마스킹
  /// [imageFile] - 원본 이미지 파일
  /// 반환: MaskingResult (마스킹된 파일 + 추출된 생년월일)
  Future<MaskingResult> maskDriverLicense(File imageFile) async {
    String? extractedBirth;
    String? rrnFront;
    String? extractedLicenseNumber;
    String? extractedName;

    try {
      debugPrint('[MaskingService] 마스킹 시작: ${imageFile.path}');

      // 1. 원본 이미지 로드 (별도 isolate에서 처리)
      final Uint8List imageBytes = await imageFile.readAsBytes();
      final img.Image? originalImage = await compute(_decodeImage, imageBytes);

      if (originalImage == null) {
        debugPrint('[MaskingService] 이미지 디코딩 실패');
        return MaskingResult(maskedFile: imageFile);
      }

      debugPrint('[MaskingService] 이미지 크기: ${originalImage.width}x${originalImage.height}');

      // 2. ML Kit OCR 수행
      final InputImage inputImage = InputImage.fromFile(imageFile);
      final RecognizedText recognizedText = await _textRecognizer.processImage(inputImage);

      debugPrint('[MaskingService] OCR 결과 블록 수: ${recognizedText.blocks.length}');
      debugPrint('[MaskingService] 전체 텍스트:\n${recognizedText.text}');

      // 3. 마스킹 전에 필요한 정보 추출
      // 3-1. 주민번호에서 생년월일 추출
      final birthResult = _extractBirthFromRRN(recognizedText.text);
      extractedBirth = birthResult['birth'];
      rrnFront = birthResult['rrnFront'];
      if (extractedBirth != null) {
        debugPrint('[MaskingService] 생년월일 추출 완료: $extractedBirth');
      }

      // 3-2. 운전면허번호 추출
      extractedLicenseNumber = _extractLicenseNumber(recognizedText.text);
      if (extractedLicenseNumber != null) {
        debugPrint('[MaskingService] 면허번호 추출 완료: $extractedLicenseNumber');
      }

      // 3-3. 이름 추출
      extractedName = _extractName(recognizedText.text);
      if (extractedName != null) {
        debugPrint('[MaskingService] 이름 추출 완료: $extractedName');
      }

      // 4. 마스킹 대상 영역 찾기
      final List<MaskRegion> maskRegions = _findMaskRegions(
        recognizedText,
        originalImage.width,
        originalImage.height,
      );

      if (maskRegions.isEmpty) {
        debugPrint('[MaskingService] 마스킹 대상 없음');
        return MaskingResult(
          maskedFile: imageFile,
          birthDate: extractedBirth,
          rrnFront: rrnFront,
          licenseNumber: extractedLicenseNumber,
          name: extractedName,
        );
      }

      debugPrint('[MaskingService] 마스킹 대상 ${maskRegions.length}개 발견');

      // 5. 이미지에 마스킹 적용 (별도 isolate에서 처리)
      final img.Image maskedImage = await compute(
        _applyMasking,
        _MaskingParams(originalImage, maskRegions),
      );

      // 6. 마스킹된 이미지를 새 파일로 저장
      final File maskedFile = await _saveMaskedImage(maskedImage, imageFile.path);

      debugPrint('[MaskingService] 마스킹 완료: ${maskedFile.path}');
      return MaskingResult(
        maskedFile: maskedFile,
        birthDate: extractedBirth,
        rrnFront: rrnFront,
        licenseNumber: extractedLicenseNumber,
        name: extractedName,
      );

    } catch (e, stack) {
      debugPrint('[MaskingService] 마스킹 오류: $e');
      debugPrint('[MaskingService] Stack: $stack');
      return MaskingResult(
        maskedFile: imageFile,
        birthDate: extractedBirth,
        rrnFront: rrnFront,
        licenseNumber: extractedLicenseNumber,
        name: extractedName,
      );
    }
  }

  /// 운전면허번호 추출 (##-##-######-## 형식)
  String? _extractLicenseNumber(String fullText) {
    final RegExp licensePattern = RegExp(r'(\d{2})[\-\s]?(\d{2})[\-\s]?(\d{6})[\-\s]?(\d{2})');
    final match = licensePattern.firstMatch(fullText.replaceAll(' ', ''));

    if (match == null) return null;

    return '${match.group(1)}-${match.group(2)}-${match.group(3)}-${match.group(4)}';
  }

  /// 이름 추출 (한글 2~5자)
  String? _extractName(String fullText) {
    // "이름" 또는 "성명" 레이블 뒤의 한글 이름
    final RegExp namePattern = RegExp(r'(?:이\s*름|성\s*명)\s*[:\s]*([가-힣]{2,5})');
    final match = namePattern.firstMatch(fullText);
    if (match != null) {
      return match.group(1);
    }

    // 레이블 없이 한글 이름만 있는 경우 (2~4자 한글)
    final lines = fullText.split('\n');
    for (final line in lines) {
      final trimmed = line.trim();
      if (RegExp(r'^[가-힣]{2,4}$').hasMatch(trimmed)) {
        // 제외할 단어들
        if (!RegExp(r'운전|면허|면허증|대한민국|경찰청|도로|교통|안전').hasMatch(trimmed)) {
          return trimmed;
        }
      }
    }

    return null;
  }

  /// 주민등록번호에서 생년월일 추출 (YYYYMMDD 형식으로 변환)
  Map<String, String?> _extractBirthFromRRN(String fullText) {
    // 주민번호 패턴: 6자리-7자리
    final RegExp rrnPattern = RegExp(r'(\d{6})[\-\s]?(\d{7})');
    final match = rrnPattern.firstMatch(fullText.replaceAll(' ', ''));

    if (match == null) {
      return {'birth': null, 'rrnFront': null};
    }

    final String rrnFront = match.group(1)!; // YYMMDD
    final String rrnBack = match.group(2)!;
    final String genderDigit = rrnBack.substring(0, 1);

    // 성별 숫자로 세기 판별
    // 1,2: 1900년대, 3,4: 2000년대, 5,6: 1900년대 외국인, 7,8: 2000년대 외국인
    String century;
    if (genderDigit == '1' || genderDigit == '2' ||
        genderDigit == '5' || genderDigit == '6') {
      century = '19';
    } else {
      century = '20';
    }

    final String birthDate = century + rrnFront; // YYYYMMDD
    debugPrint('[MaskingService] 주민번호 앞자리: $rrnFront, 생년월일: $birthDate');

    return {'birth': birthDate, 'rrnFront': rrnFront};
  }

  /// OCR 결과에서 마스킹할 영역 찾기
  List<MaskRegion> _findMaskRegions(
    RecognizedText recognizedText,
    int imageWidth,
    int imageHeight,
  ) {
    final List<MaskRegion> regions = [];

    // 모든 텍스트 요소를 순회
    for (final block in recognizedText.blocks) {
      for (final line in block.lines) {
        final String lineText = line.text.replaceAll(' ', '');
        debugPrint('[MaskingService] 라인 분석: "$lineText"');

        // 주민등록번호 패턴 체크 (######-#######)
        final rrnRegion = _findRRNBackRegion(line, lineText);
        if (rrnRegion != null) {
          regions.add(rrnRegion);
          debugPrint('[MaskingService] 주민번호 뒷자리 발견: ${rrnRegion.description}');
        }

        // 운전면허번호 뒷자리 마스킹 (##-##-######-##)
        final licenseRegion = _findLicenseBackRegion(line, lineText);
        if (licenseRegion != null) {
          regions.add(licenseRegion);
          debugPrint('[MaskingService] 면허번호 뒷자리 발견: ${licenseRegion.description}');
        }

        // 개별 요소에서도 찾기
        for (final element in line.elements) {
          final elementText = element.text.replaceAll(' ', '');

          // 주민번호 뒷자리만 있는 경우 (7자리 숫자)
          if (_isRRNBackPart(elementText, line.text)) {
            final rect = element.boundingBox;
            regions.add(MaskRegion(
              left: rect.left.toInt(),
              top: rect.top.toInt(),
              width: rect.width.toInt(),
              height: rect.height.toInt(),
              description: '주민번호 뒷자리 (요소): $elementText',
            ));
            debugPrint('[MaskingService] 주민번호 뒷자리 요소 발견: $elementText');
          }
        }
      }
    }

    return regions;
  }

  /// 운전면허번호 뒷자리 영역 찾기 (##-##-######-## 형식에서 ######-## 마스킹)
  MaskRegion? _findLicenseBackRegion(TextLine line, String lineText) {
    // 면허번호 패턴: 2자리-2자리-6자리-2자리
    final RegExp licensePattern = RegExp(r'(\d{2})[\-\s]?(\d{2})[\-\s]?(\d{6})[\-\s]?(\d{2})');
    final match = licensePattern.firstMatch(lineText);

    if (match == null) return null;

    final String part3 = match.group(3)!; // 6자리
    final String part4 = match.group(4)!; // 마지막 2자리
    final String fullLicense = match.group(0)!;
    final String maskTarget = '$part3-$part4'; // 마스킹할 부분: ######-##

    // 라인에서 마스킹 시작 위치 계산 (##-##- 다음부터)
    final lineRect = line.boundingBox;
    final int matchStart = lineText.indexOf(fullLicense);
    // ##-##- 는 약 6~7자 (하이픈 포함), 그 다음부터 마스킹
    final int maskStartInMatch = 6; // "##-##-" 다음부터
    final int maskStartPos = matchStart + maskStartInMatch;

    // 문자 위치 비율로 마스킹 영역 계산
    final double charWidth = lineRect.width / lineText.length;
    final int maskLeft = lineRect.left.toInt() + (charWidth * maskStartPos).toInt();
    final int maskWidth = (charWidth * 9).toInt(); // ######-## = 9자 (하이픈 포함)

    return MaskRegion(
      left: maskLeft,
      top: lineRect.top.toInt(),
      width: maskWidth + 20, // 여유 추가
      height: lineRect.height.toInt(),
      description: '면허번호 뒷자리: $maskTarget',
    );
  }

  /// 라인에서 주민번호 뒷자리 영역 찾기
  MaskRegion? _findRRNBackRegion(TextLine line, String lineText) {
    // 주민번호 패턴: 6자리-7자리 (하이픈, 공백, 또는 연속)
    final RegExp rrnPattern = RegExp(r'(\d{6})[\-\s]?(\d{7})');
    final match = rrnPattern.firstMatch(lineText);

    if (match == null) return null;

    final String backPart = match.group(2)!; // 뒷자리 7자리

    // 뒷자리에 해당하는 요소 찾기
    for (final element in line.elements) {
      final elementText = element.text.replaceAll(' ', '').replaceAll('-', '');

      // 뒷자리 7자리와 일치하거나 포함하는 경우
      if (elementText == backPart || elementText.contains(backPart)) {
        final rect = element.boundingBox;

        // 뒷자리만 마스킹 (전체 요소가 뒷자리인 경우)
        if (elementText == backPart) {
          return MaskRegion(
            left: rect.left.toInt(),
            top: rect.top.toInt(),
            width: rect.width.toInt(),
            height: rect.height.toInt(),
            description: '주민번호 뒷자리: $backPart',
          );
        }

        // 전체 주민번호가 하나의 요소인 경우 (######-#######)
        // 뒷자리 시작 위치 계산 (대략 절반 + 하이픈 이후)
        final int totalLength = elementText.length;
        final int backStartRatio = (totalLength - 7) * 100 ~/ totalLength;
        final int maskLeft = rect.left.toInt() + (rect.width * backStartRatio ~/ 100);
        final int maskWidth = rect.width.toInt() - (rect.width * backStartRatio ~/ 100);

        return MaskRegion(
          left: maskLeft,
          top: rect.top.toInt(),
          width: maskWidth,
          height: rect.height.toInt(),
          description: '주민번호 뒷자리 (부분): $backPart',
        );
      }
    }

    // 요소에서 찾지 못한 경우, 라인 전체에서 위치 추정
    final lineRect = line.boundingBox;
    final int fullMatchStart = lineText.indexOf(match.group(0)!);
    final int backPartStart = fullMatchStart + 7; // 앞자리 6자리 + 하이픈 1자리

    // 문자 위치 비율로 마스킹 영역 계산
    final double charWidth = lineRect.width / lineText.length;
    final int maskLeft = lineRect.left.toInt() + (charWidth * backPartStart).toInt();
    final int maskWidth = (charWidth * 7).toInt();

    return MaskRegion(
      left: maskLeft,
      top: lineRect.top.toInt(),
      width: maskWidth + 10, // 여유 추가
      height: lineRect.height.toInt(),
      description: '주민번호 뒷자리 (라인 추정): $backPart',
    );
  }

  /// 텍스트가 주민번호 뒷자리인지 확인
  bool _isRRNBackPart(String text, String fullLineText) {
    // 7자리 숫자이고, 라인에 주민번호 앞자리(6자리)가 있는 경우
    if (!RegExp(r'^\d{7}$').hasMatch(text)) return false;

    // 같은 라인에 6자리 숫자가 있는지 확인
    final hasRRNFront = RegExp(r'\d{6}').hasMatch(fullLineText.replaceAll(text, ''));
    return hasRRNFront;
  }

  /// 마스킹된 이미지를 파일로 저장
  Future<File> _saveMaskedImage(img.Image image, String originalPath) async {
    final Directory tempDir = await getTemporaryDirectory();
    final String fileName = 'masked_${DateTime.now().millisecondsSinceEpoch}.jpg';
    final String maskedPath = '${tempDir.path}/$fileName';

    // JPEG로 인코딩
    final Uint8List encodedBytes = img.encodeJpg(image, quality: 90);
    final File maskedFile = File(maskedPath);
    await maskedFile.writeAsBytes(encodedBytes);

    return maskedFile;
  }

  /// 리소스 정리
  void dispose() {
    _textRecognizer.close();
  }
}

/// 마스킹 영역 정보
class MaskRegion {
  final int left;
  final int top;
  final int width;
  final int height;
  final String description;

  const MaskRegion({
    required this.left,
    required this.top,
    required this.width,
    required this.height,
    this.description = '',
  });

  @override
  String toString() => 'MaskRegion($left, $top, ${width}x$height) - $description';
}

/// Isolate에서 이미지 디코딩 (UI 스레드 블로킹 방지)
img.Image? _decodeImage(Uint8List bytes) {
  return img.decodeImage(bytes);
}

/// Isolate에서 마스킹 적용
class _MaskingParams {
  final img.Image image;
  final List<MaskRegion> regions;

  _MaskingParams(this.image, this.regions);
}

img.Image _applyMasking(_MaskingParams params) {
  final img.Image image = params.image.clone();
  final img.Color blackColor = img.ColorRgb8(0, 0, 0);

  for (final region in params.regions) {
    // 좌표 유효성 검사 및 보정
    int left = region.left.clamp(0, image.width - 1);
    int top = region.top.clamp(0, image.height - 1);
    int right = (region.left + region.width).clamp(0, image.width);
    int bottom = (region.top + region.height).clamp(0, image.height);

    // 약간의 여유 추가 (패딩)
    final int padding = 5;
    left = (left - padding).clamp(0, image.width - 1);
    top = (top - padding).clamp(0, image.height - 1);
    right = (right + padding).clamp(0, image.width);
    bottom = (bottom + padding).clamp(0, image.height);

    // 검은색으로 채우기
    img.fillRect(
      image,
      x1: left,
      y1: top,
      x2: right,
      y2: bottom,
      color: blackColor,
    );
  }

  return image;
}
