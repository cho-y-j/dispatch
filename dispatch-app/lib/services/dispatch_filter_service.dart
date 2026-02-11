import 'package:geolocator/geolocator.dart';
import '../models/dispatch.dart';

class DispatchFilterService {
  /// 배차 목록에 필터 적용 (지도 + 목록 공통)
  static List<Dispatch> applyFilters({
    required List<Dispatch> dispatches,
    required bool filterEnabled,
    List<String> preferredEquipmentTypes = const [],
    List<String> preferredRegions = const [],
    double? baseLatitude,
    double? baseLongitude,
    int maxDistanceKm = 50,
  }) {
    if (!filterEnabled) {
      return List.from(dispatches);
    }

    final hasDistanceFilter = baseLatitude != null && baseLongitude != null;
    final hasRegionFilter = preferredRegions.isNotEmpty;
    final hasEquipmentFilter = preferredEquipmentTypes.isNotEmpty;

    // 아무 필터도 없으면 전체 표시
    if (!hasDistanceFilter && !hasRegionFilter && !hasEquipmentFilter) {
      return List.from(dispatches);
    }

    return dispatches.where((dispatch) {
      // 1) 장비 타입 필터 (AND)
      if (hasEquipmentFilter) {
        if (!preferredEquipmentTypes.contains(dispatch.equipmentType.name)) {
          return false;
        }
      }

      // 2) 거리 필터 (AND) - 좌표 있는 배차만 거리 체크, 좌표 없으면 통과
      if (hasDistanceFilter) {
        if (dispatch.latitude != null && dispatch.longitude != null) {
          final distanceM = Geolocator.distanceBetween(
            baseLatitude!,
            baseLongitude!,
            dispatch.latitude!,
            dispatch.longitude!,
          );
          if (distanceM > maxDistanceKm * 1000) {
            return false;
          }
        }
        // 좌표 없는 배차는 거리 체크 스킵 (지역 필터로 판단)
      }

      // 3) 지역 필터 (AND) - 주소 기반
      if (hasRegionFilter) {
        bool regionMatched = false;
        final address = dispatch.siteAddress;
        for (final region in preferredRegions) {
          if (region.contains('>')) {
            final parts = region.split('>');
            final district = parts[1].trim();
            if (address.contains(district)) {
              regionMatched = true;
              break;
            }
          } else {
            if (address.contains(region) || address.contains(getShortName(region))) {
              regionMatched = true;
              break;
            }
          }
        }
        if (!regionMatched) return false;
      }

      return true;
    }).toList();
  }

  /// 시/도 축약명 변환
  static String getShortName(String provinceName) {
    const shortNames = {
      '서울특별시': '서울',
      '부산광역시': '부산',
      '대구광역시': '대구',
      '인천광역시': '인천',
      '광주광역시': '광주',
      '대전광역시': '대전',
      '울산광역시': '울산',
      '세종특별자치시': '세종',
      '경기도': '경기',
      '강원특별자치도': '강원',
      '충청북도': '충북',
      '충청남도': '충남',
      '전북특별자치도': '전북',
      '전라남도': '전남',
      '경상북도': '경북',
      '경상남도': '경남',
      '제주특별자치도': '제주',
    };
    return shortNames[provinceName] ?? provinceName;
  }

  /// preferences API 응답에서 필터 파라미터 파싱
  static FilterParams parsePreferences(Map<String, dynamic> data) {
    // 지역 파싱
    List<String> regions = [];
    final regionsRaw = data['preferredRegions'];
    if (regionsRaw is String && regionsRaw.isNotEmpty) {
      regions = regionsRaw.split(',').map((s) => s.trim()).where((s) => s.isNotEmpty).toList();
    } else if (regionsRaw is List) {
      regions = regionsRaw.map((e) => e.toString()).toList();
    }

    // 장비 타입 파싱
    List<String> equipmentTypes = [];
    final eqRaw = data['preferredEquipmentTypes'];
    if (eqRaw is String && eqRaw.isNotEmpty) {
      equipmentTypes = eqRaw.split(',').map((s) => s.trim()).where((s) => s.isNotEmpty).toList();
    } else if (eqRaw is List) {
      equipmentTypes = eqRaw.map((e) => e.toString()).toList();
    }

    return FilterParams(
      filterEnabled: data['filterEnabled'] ?? false,
      baseLatitude: data['baseLatitude']?.toDouble(),
      baseLongitude: data['baseLongitude']?.toDouble(),
      maxDistanceKm: data['maxDistanceKm'] ?? 50,
      preferredRegions: regions,
      preferredEquipmentTypes: equipmentTypes,
    );
  }
}

class FilterParams {
  final bool filterEnabled;
  final double? baseLatitude;
  final double? baseLongitude;
  final int maxDistanceKm;
  final List<String> preferredRegions;
  final List<String> preferredEquipmentTypes;

  const FilterParams({
    this.filterEnabled = false,
    this.baseLatitude,
    this.baseLongitude,
    this.maxDistanceKm = 50,
    this.preferredRegions = const [],
    this.preferredEquipmentTypes = const [],
  });
}
