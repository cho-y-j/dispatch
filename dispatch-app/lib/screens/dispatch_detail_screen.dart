import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:image_picker/image_picker.dart';
import 'package:geolocator/geolocator.dart';
import '../providers/dispatch_provider.dart';
import '../providers/auth_provider.dart';
import '../models/dispatch.dart';
import '../models/chat_message.dart';
import '../services/api_service.dart';
import 'signature_screen.dart';
import 'chat_screen.dart';
import 'roadview_screen.dart';

class DispatchDetailScreen extends StatefulWidget {
  final Dispatch dispatch;

  const DispatchDetailScreen({super.key, required this.dispatch});

  @override
  State<DispatchDetailScreen> createState() => _DispatchDetailScreenState();
}

class _DispatchDetailScreenState extends State<DispatchDetailScreen> {
  final ApiService _api = ApiService();

  Future<void> _departWithEta(BuildContext context, DispatchProvider provider, int id) async {
    final success = await provider.updateStatus(id, 'depart');
    if (success) {
      // 출발 성공 → GPS 위치 획득 → ETA 1회 전송
      try {
        final position = await Geolocator.getCurrentPosition(
          desiredAccuracy: LocationAccuracy.high,
          timeLimit: const Duration(seconds: 10),
        );
        await _api.updateEta(id, position.latitude, position.longitude);
      } catch (_) {}
    } else if (context.mounted) {
      final errorMsg = provider.error ?? '상태 변경에 실패했습니다';
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(errorMsg), backgroundColor: Colors.red),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('배차 상세'),
        actions: [
          if (widget.dispatch.match != null)
            IconButton(
              icon: const Icon(Icons.chat_bubble_outline),
              tooltip: '채팅',
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => ChatScreen(
                      dispatchId: widget.dispatch.id,
                      currentUserType: SenderType.DRIVER,
                    ),
                  ),
                );
              },
            ),
        ],
      ),
      body: Consumer<DispatchProvider>(
        builder: (context, provider, child) {
          final currentDispatch = provider.currentDispatch ?? widget.dispatch;
          return SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // 지정 배차 표시
                if (currentDispatch.isPreferredDispatch == true &&
                    currentDispatch.preferredDriverStatus == 'PENDING')
                  _buildPreferredDispatchBanner(context),
                _buildInfoCard(context, currentDispatch),
                const SizedBox(height: 16),
                _buildLocationCard(context, currentDispatch),
                const SizedBox(height: 16),
                _buildWorkCard(currentDispatch),
                // 스텝 인디케이터
                if (currentDispatch.match != null) ...[
                  const SizedBox(height: 16),
                  _buildStepIndicator(currentDispatch),
                ],
                // 사진 섹션 (ACCEPTED 이후 모든 상태에서)
                if (currentDispatch.match != null &&
                    currentDispatch.match!.status != MatchStatus.SIGNED &&
                    currentDispatch.match!.status != MatchStatus.CANCELLED) ...[
                  const SizedBox(height: 16),
                  _WorkPhotoSection(dispatch: currentDispatch),
                ],
                const SizedBox(height: 24),
                _buildActionButton(context, provider, currentDispatch),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildPreferredDispatchBanner(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [Colors.orange.shade400, Colors.orange.shade600],
        ),
        borderRadius: BorderRadius.circular(12),
        boxShadow: [
          BoxShadow(
            color: Colors.orange.withOpacity(0.3),
            blurRadius: 8,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          const Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.star, color: Colors.white, size: 24),
              SizedBox(width: 8),
              Text(
                '지정 배차 요청',
                style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.bold,
                  fontSize: 18,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          const Text(
            '고객이 당신을 지정하여 배차를 요청했습니다.\n우선적으로 수락하거나 거절할 수 있습니다.',
            style: TextStyle(color: Colors.white, fontSize: 13),
            textAlign: TextAlign.center,
          ),
          if (widget.dispatch.preferredDriverExpiresAt != null) ...[
            const SizedBox(height: 8),
            Text(
              '만료 시간: ${DateFormat('MM/dd HH:mm').format(widget.dispatch.preferredDriverExpiresAt!)}',
              style: TextStyle(
                color: Colors.white.withOpacity(0.9),
                fontSize: 12,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildInfoCard(BuildContext context, Dispatch dispatch) {
    final dateFormat = DateFormat('yyyy년 MM월 dd일 (E)', 'ko_KR');
    final priceFormat = NumberFormat('#,###');

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: Theme.of(context).primaryColor,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    dispatch.equipmentTypeName,
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: _getStatusColor(dispatch),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    dispatch.match != null ? dispatch.matchStatusText : dispatch.statusText,
                    style: const TextStyle(color: Colors.white, fontSize: 12),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Text(
              dateFormat.format(dispatch.workDate),
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 4),
            Text(
              '${dispatch.workTime.substring(0, 5)} 시작',
              style: const TextStyle(fontSize: 16, color: Colors.grey),
            ),
            if (dispatch.price != null) ...[
              const Divider(height: 24),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('요금', style: TextStyle(color: Colors.grey)),
                  Text(
                    '${priceFormat.format(dispatch.price)}원',
                    style: const TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                      color: Colors.green,
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildLocationCard(BuildContext context, Dispatch dispatch) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.location_on, color: Colors.red),
                const SizedBox(width: 8),
                const Text('현장 위치', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                const Spacer(),
                if (dispatch.latitude != null && dispatch.longitude != null)
                  TextButton.icon(
                    onPressed: () {
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => RoadviewScreen(
                            latitude: dispatch.latitude!,
                            longitude: dispatch.longitude!,
                            address: dispatch.siteAddress,
                          ),
                        ),
                      );
                    },
                    icon: const Icon(Icons.streetview, size: 18),
                    label: const Text('로드뷰'),
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                    ),
                  ),
                TextButton.icon(
                  onPressed: () => _openKakaoNavi(context, dispatch),
                  icon: const Icon(Icons.navigation, size: 18),
                  label: const Text('길안내'),
                  style: TextButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(dispatch.siteAddress, style: const TextStyle(fontSize: 15)),
            if (dispatch.siteDetail != null) ...[
              const SizedBox(height: 4),
              Text(
                dispatch.siteDetail!,
                style: const TextStyle(color: Colors.grey),
              ),
            ],
            const SizedBox(height: 12),
            if (dispatch.contactName != null || dispatch.contactPhone != null) ...[
              const Divider(),
              const SizedBox(height: 8),
              const Text('현장 담당자', style: TextStyle(color: Colors.grey, fontSize: 12)),
              const SizedBox(height: 4),
              Row(
                children: [
                  if (dispatch.contactName != null)
                    Text(dispatch.contactName!, style: const TextStyle(fontWeight: FontWeight.bold)),
                  if (dispatch.contactPhone != null) ...[
                    const SizedBox(width: 8),
                    Text(dispatch.contactPhone!, style: const TextStyle(color: Colors.blue)),
                  ],
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Future<void> _openKakaoNavi(BuildContext context, Dispatch dispatch) async {
    final hasCoords = dispatch.latitude != null && dispatch.longitude != null;

    // 카카오내비 딥링크 (좌표가 있는 경우)
    final kakaoNaviUrl = hasCoords
        ? Uri.parse('kakaonavi-sdk://route?ep=${dispatch.latitude},${dispatch.longitude}&by=CAR')
        : null;

    // 카카오맵 웹 URL (주소 기반 - 좌표 없어도 작동)
    final kakaoMapUrl = Uri.parse(
      'https://map.kakao.com/link/search/${Uri.encodeComponent(dispatch.siteAddress)}',
    );

    try {
      // 좌표가 있고 카카오내비가 설치된 경우
      if (kakaoNaviUrl != null && await canLaunchUrl(kakaoNaviUrl)) {
        await launchUrl(kakaoNaviUrl);
      }
      // 카카오맵 웹으로 주소 검색
      else if (await canLaunchUrl(kakaoMapUrl)) {
        await launchUrl(kakaoMapUrl, mode: LaunchMode.externalApplication);
      } else {
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('내비게이션을 열 수 없습니다')),
          );
        }
      }
    } catch (e) {
      debugPrint('내비게이션 열기 오류: $e');
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('내비게이션을 열 수 없습니다')),
        );
      }
    }
  }

  Widget _buildWorkCard(Dispatch dispatch) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(Icons.work, color: Colors.blue),
                SizedBox(width: 8),
                Text('작업 정보', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
              ],
            ),
            const SizedBox(height: 12),
            if (dispatch.estimatedHours != null)
              _buildInfoRow('예상 작업 시간', '약 ${dispatch.estimatedHours}시간'),
            if (dispatch.minHeight != null)
              _buildInfoRow('최소 작업 높이', '${dispatch.minHeight}m'),
            if (dispatch.equipmentRequirements != null)
              _buildInfoRow('장비 요구사항', dispatch.equipmentRequirements!),
            if (dispatch.workDescription != null) ...[
              const SizedBox(height: 8),
              const Text('작업 내용', style: TextStyle(color: Colors.grey, fontSize: 12)),
              const SizedBox(height: 4),
              Text(dispatch.workDescription!),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildInfoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: Colors.grey)),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w500)),
        ],
      ),
    );
  }

  // 장비별 스텝 정의
  List<Map<String, String>> _getStepsForEquipment(EquipmentType type) {
    switch (type) {
      case EquipmentType.HIGH_LIFT_TRUCK:
        return [
          {'status': 'ACCEPTED', 'label': '수락'},
          {'status': 'EN_ROUTE', 'label': '이동'},
          {'status': 'WORKING', 'label': '도착 및\n작업시작'},
          {'status': 'COMPLETED', 'label': '완료'},
        ];
      case EquipmentType.AERIAL_PLATFORM:
        return [
          {'status': 'ACCEPTED', 'label': '수락'},
          {'status': 'EN_ROUTE', 'label': '출발'},
          {'status': 'COMPLETED', 'label': '하차'},
          {'status': 'SIGNED', 'label': '회수'},
        ];
      default:
        return [
          {'status': 'ACCEPTED', 'label': '수락'},
          {'status': 'EN_ROUTE', 'label': '이동'},
          {'status': 'ARRIVED', 'label': '도착'},
          {'status': 'WORKING', 'label': '작업'},
          {'status': 'COMPLETED', 'label': '완료'},
        ];
    }
  }

  int _getStepIndex(MatchStatus status, EquipmentType type) {
    final steps = _getStepsForEquipment(type);
    final statusName = status.name;
    for (int i = steps.length - 1; i >= 0; i--) {
      if (steps[i]['status'] == statusName) return i;
    }
    // 고소작업차: ARRIVED/WORKING → index 2
    if (type == EquipmentType.HIGH_LIFT_TRUCK &&
        (status == MatchStatus.ARRIVED || status == MatchStatus.WORKING)) {
      return 2;
    }
    // 고소작업대: ARRIVED → index 2, SIGNED → index 3
    if (type == EquipmentType.AERIAL_PLATFORM) {
      if (status == MatchStatus.ARRIVED) return 2;
      if (status == MatchStatus.SIGNED) return 3;
    }
    return 0;
  }

  Widget _buildStepIndicator(Dispatch dispatch) {
    if (dispatch.match == null) return const SizedBox.shrink();
    final steps = _getStepsForEquipment(dispatch.equipmentType);
    final currentIndex = _getStepIndex(dispatch.match!.status, dispatch.equipmentType);

    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
        child: Row(
          children: List.generate(steps.length * 2 - 1, (i) {
            if (i.isOdd) {
              // 연결선
              final stepIdx = i ~/ 2;
              final done = stepIdx < currentIndex;
              return Expanded(
                child: Container(
                  height: 2,
                  color: done ? Colors.green : Colors.grey.shade300,
                ),
              );
            }
            final stepIdx = i ~/ 2;
            final done = stepIdx <= currentIndex;
            final isCurrent = stepIdx == currentIndex;
            return Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: isCurrent ? 28 : 22,
                  height: isCurrent ? 28 : 22,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: done ? Colors.green : Colors.grey.shade300,
                    border: isCurrent ? Border.all(color: Colors.green.shade700, width: 2) : null,
                  ),
                  child: Center(
                    child: done
                        ? const Icon(Icons.check, size: 14, color: Colors.white)
                        : Text('${stepIdx + 1}', style: TextStyle(fontSize: 10, color: Colors.grey.shade600)),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  steps[stepIdx]['label']!,
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: isCurrent ? FontWeight.bold : FontWeight.normal,
                    color: done ? Colors.green.shade700 : Colors.grey,
                  ),
                  textAlign: TextAlign.center,
                ),
              ],
            );
          }),
        ),
      ),
    );
  }

  Widget _buildActionButton(BuildContext context, DispatchProvider provider, Dispatch dispatch) {
    final loading = provider.isLoading;

    // 배차 상태에 따른 버튼
    if (dispatch.status == DispatchStatus.OPEN) {
      final canAccept = dispatch.canAccept ?? true;

      if (!canAccept) {
        return Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 16),
          decoration: BoxDecoration(
            color: Colors.grey.shade200,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: Colors.grey.shade400),
          ),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.block, color: Colors.grey.shade600),
                  const SizedBox(width: 8),
                  Text(
                    '수락 불가',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: Colors.grey.shade600,
                    ),
                  ),
                ],
              ),
              if (dispatch.cannotAcceptReason != null) ...[
                const SizedBox(height: 8),
                Text(
                  dispatch.cannotAcceptReason!,
                  style: TextStyle(fontSize: 14, color: Colors.red.shade700),
                  textAlign: TextAlign.center,
                ),
              ],
            ],
          ),
        );
      }

      if (dispatch.isPreferredDispatch == true &&
          dispatch.preferredDriverStatus == 'PENDING') {
        return Column(
          children: [
            ElevatedButton(
              onPressed: loading ? null : () => _acceptDispatch(context, provider, dispatch.id),
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 16),
                backgroundColor: Colors.green,
                minimumSize: const Size(double.infinity, 50),
              ),
              child: loading
                  ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : const Text('배차 수락', style: TextStyle(fontSize: 16, color: Colors.white)),
            ),
            const SizedBox(height: 12),
            OutlinedButton(
              onPressed: loading ? null : () => _rejectPreferredDispatch(context, provider, dispatch.id),
              style: OutlinedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 16),
                minimumSize: const Size(double.infinity, 50),
                side: const BorderSide(color: Colors.red),
              ),
              child: const Text('거절 (다른 장비 공급사에게 넘기기)',
                  style: TextStyle(fontSize: 16, color: Colors.red)),
            ),
          ],
        );
      }

      return ElevatedButton(
        onPressed: loading ? null : () => _acceptDispatch(context, provider, dispatch.id),
        style: ElevatedButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 16),
          backgroundColor: Colors.green,
        ),
        child: loading
            ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
            : const Text('배차 수락', style: TextStyle(fontSize: 16, color: Colors.white)),
      );
    }

    if (dispatch.match == null) return const SizedBox.shrink();

    final ms = dispatch.match!.status;
    final eqType = dispatch.equipmentType;

    // 장비별 액션 버튼 분기
    switch (eqType) {
      case EquipmentType.HIGH_LIFT_TRUCK:
        return _buildHighLiftTruckAction(context, provider, dispatch, ms, loading);
      case EquipmentType.AERIAL_PLATFORM:
        return _buildAerialPlatformAction(context, provider, dispatch, ms, loading);
      default:
        return _buildDefaultAction(context, provider, dispatch, ms, loading);
    }
  }

  // 고소작업차 플로우: 수락→이동→도착 및 작업시작→완료→서명
  Widget _buildHighLiftTruckAction(BuildContext context, DispatchProvider provider, Dispatch dispatch, MatchStatus ms, bool loading) {
    switch (ms) {
      case MatchStatus.ACCEPTED:
        return _actionButton(
          label: '이동',
          color: Colors.blue,
          loading: loading,
          onPressed: () => _departWithEta(context, provider, dispatch.id),
        );
      case MatchStatus.EN_ROUTE:
        return _actionButton(
          label: '도착 및 작업시작',
          color: Colors.orange,
          loading: loading,
          onPressed: () => _arriveAndStartWork(context, provider, dispatch.id),
        );
      case MatchStatus.ARRIVED:
      case MatchStatus.WORKING:
        return _actionButton(
          label: '완료',
          color: Colors.blue,
          loading: loading,
          onPressed: () => _updateStatus(context, provider, dispatch.id, 'complete'),
        );
      case MatchStatus.COMPLETED:
        return _buildSignatureAction(dispatch);
      case MatchStatus.SIGNED:
        return _completedBadge();
      default:
        return const SizedBox.shrink();
    }
  }

  // 고소작업대 플로우: 수락→출발→하차(도착+완료)→회수(설치협력사 확인 후)
  Widget _buildAerialPlatformAction(BuildContext context, DispatchProvider provider, Dispatch dispatch, MatchStatus ms, bool loading) {
    switch (ms) {
      case MatchStatus.ACCEPTED:
        return _actionButton(
          label: '출발',
          color: Colors.blue,
          loading: loading,
          onPressed: () => _departWithEta(context, provider, dispatch.id),
        );
      case MatchStatus.EN_ROUTE:
        return _actionButton(
          label: '하차',
          color: Colors.orange,
          loading: loading,
          onPressed: () => _arriveAndComplete(context, provider, dispatch.id),
        );
      case MatchStatus.ARRIVED:
        return _actionButton(
          label: '하차 완료',
          color: Colors.orange,
          loading: loading,
          onPressed: () => _updateStatus(context, provider, dispatch.id, 'complete'),
        );
      case MatchStatus.COMPLETED:
        final confirmed = dispatch.match?.companyConfirmed ?? false;
        if (confirmed) {
          return _actionButton(
            label: '회수',
            color: Colors.green,
            loading: loading,
            onPressed: () => _retrieveEquipment(context, provider, dispatch.id),
          );
        }
        return Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(vertical: 14),
          decoration: BoxDecoration(
            color: Colors.orange.shade50,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: Colors.orange.shade200),
          ),
          child: const Text(
            '설치 협력사 서명 대기 중',
            style: TextStyle(color: Colors.orange, fontWeight: FontWeight.bold, fontSize: 14),
            textAlign: TextAlign.center,
          ),
        );
      case MatchStatus.SIGNED:
        return _completedBadge();
      default:
        return const SizedBox.shrink();
    }
  }

  // 기본 플로우: 수락→출발→도착→작업시작→완료→서명
  Widget _buildDefaultAction(BuildContext context, DispatchProvider provider, Dispatch dispatch, MatchStatus ms, bool loading) {
    switch (ms) {
      case MatchStatus.ACCEPTED:
        return _actionButton(
          label: '출발',
          color: Colors.blue,
          loading: loading,
          onPressed: () => _departWithEta(context, provider, dispatch.id),
        );
      case MatchStatus.EN_ROUTE:
        return _actionButton(
          label: '도착 확인',
          color: Colors.orange,
          loading: loading,
          onPressed: () => _updateStatus(context, provider, dispatch.id, 'arrive'),
        );
      case MatchStatus.ARRIVED:
        return _actionButton(
          label: '작업 시작',
          color: Colors.blue,
          loading: loading,
          onPressed: () => _updateStatus(context, provider, dispatch.id, 'start'),
        );
      case MatchStatus.WORKING:
        return _actionButton(
          label: '작업 완료',
          color: Colors.blue,
          loading: loading,
          onPressed: () => _updateStatus(context, provider, dispatch.id, 'complete'),
        );
      case MatchStatus.COMPLETED:
        return _buildSignatureAction(dispatch);
      case MatchStatus.SIGNED:
        return _completedBadge();
      default:
        return const SizedBox.shrink();
    }
  }

  Widget _actionButton({
    required String label,
    required Color color,
    required bool loading,
    required VoidCallback onPressed,
  }) {
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton(
        onPressed: loading ? null : onPressed,
        style: ElevatedButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 16),
          backgroundColor: color,
        ),
        child: loading
            ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
            : Text(label, style: const TextStyle(fontSize: 16, color: Colors.white)),
      ),
    );
  }

  Widget _buildSignatureAction(Dispatch dispatch) {
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton.icon(
        onPressed: () {
          Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => SignatureScreen(dispatch: dispatch),
            ),
          );
        },
        icon: const Icon(Icons.draw, color: Colors.white),
        label: const Text('서명하기', style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)),
        style: ElevatedButton.styleFrom(
          backgroundColor: Colors.orange,
          padding: const EdgeInsets.symmetric(vertical: 14),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        ),
      ),
    );
  }

  Widget _completedBadge() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.green.shade50,
        borderRadius: BorderRadius.circular(8),
      ),
      child: const Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.check_circle, color: Colors.green),
          SizedBox(width: 8),
          Text('완료됨', style: TextStyle(color: Colors.green, fontWeight: FontWeight.bold)),
        ],
      ),
    );
  }

  // 도착 + 작업시작 순차 호출 (고소작업차)
  Future<void> _arriveAndStartWork(BuildContext context, DispatchProvider provider, int id) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('도착 및 작업시작'),
        content: const Text('도착 및 작업을 시작하시겠습니까?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('취소')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('확인')),
        ],
      ),
    );
    if (confirmed != true) return;

    final arriveOk = await provider.updateStatus(id, 'arrive');
    if (!arriveOk) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(provider.error ?? '도착 처리에 실패했습니다'), backgroundColor: Colors.red),
        );
      }
      return;
    }
    final startOk = await provider.updateStatus(id, 'start');
    if (!startOk && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(provider.error ?? '작업 시작에 실패했습니다'), backgroundColor: Colors.red),
      );
    }
  }

  // 도착 + 완료 순차 호출 (고소작업대 하차)
  Future<void> _arriveAndComplete(BuildContext context, DispatchProvider provider, int id) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('하차'),
        content: const Text('하차 처리하시겠습니까?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('취소')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('확인')),
        ],
      ),
    );
    if (confirmed != true) return;

    final arriveOk = await provider.updateStatus(id, 'arrive');
    if (!arriveOk) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(provider.error ?? '도착 처리에 실패했습니다'), backgroundColor: Colors.red),
        );
      }
      return;
    }
    final completeOk = await provider.updateStatus(id, 'complete');
    if (!completeOk && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(provider.error ?? '하차 완료에 실패했습니다'), backgroundColor: Colors.red),
      );
    }
  }

  // 장비 회수 (고소작업대)
  Future<void> _retrieveEquipment(BuildContext context, DispatchProvider provider, int id) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('장비 회수'),
        content: const Text('장비를 회수하시겠습니까?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('취소')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('확인')),
        ],
      ),
    );
    if (confirmed != true) return;

    final success = await provider.retrieveEquipment(id);
    if (context.mounted) {
      if (success) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('장비 회수가 완료되었습니다')),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(provider.error ?? '장비 회수에 실패했습니다'), backgroundColor: Colors.red),
        );
      }
    }
  }

  Color _getStatusColor(Dispatch dispatch) {
    if (dispatch.match != null) {
      switch (dispatch.match!.status) {
        case MatchStatus.ACCEPTED:
          return Colors.blue;
        case MatchStatus.EN_ROUTE:
          return Colors.orange;
        case MatchStatus.ARRIVED:
          return Colors.purple;
        case MatchStatus.WORKING:
          return Colors.deepPurple;
        case MatchStatus.COMPLETED:
          return Colors.teal;
        case MatchStatus.SIGNED:
          return Colors.green;
        case MatchStatus.CANCELLED:
          return Colors.red;
      }
    }
    switch (dispatch.status) {
      case DispatchStatus.OPEN:
        return Colors.green;
      case DispatchStatus.MATCHED:
        return Colors.blue;
      case DispatchStatus.DEPARTED:
        return Colors.blue;
      case DispatchStatus.IN_PROGRESS:
        return Colors.orange;
      case DispatchStatus.COMPLETED:
        return Colors.green;
      case DispatchStatus.CANCELLED:
        return Colors.red;
    }
  }

  Future<void> _rejectPreferredDispatch(BuildContext context, DispatchProvider provider, int id) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('지정 배차 거절'),
        content: const Text('이 배차를 거절하시겠습니까?\n거절하면 다른 장비 공급사들에게 공개됩니다.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('취소')),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('거절'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      final success = await provider.rejectPreferredDispatch(id);
      if (context.mounted) {
        if (success) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('지정 배차를 거절했습니다. 다른 장비 공급사들에게 공개됩니다.')),
          );
          Navigator.of(context).pop();
        } else {
          final errorMsg = provider.error ?? '지정 배차 거절에 실패했습니다';
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(errorMsg), backgroundColor: Colors.red),
          );
        }
      }
    }
  }

  Future<void> _acceptDispatch(BuildContext context, DispatchProvider provider, int id) async {
    final user = context.read<AuthProvider>().user;
    final isMaster = user?.orgRole == 'MASTER';

    if (isMaster) {
      await _acceptDispatchAsMaster(context, provider, id);
      return;
    }

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('배차 수락'),
        content: const Text('이 배차를 수락하시겠습니까?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('취소')),
          ElevatedButton(onPressed: () => Navigator.pop(context, true), child: const Text('수락')),
        ],
      ),
    );

    if (confirmed == true) {
      final success = await provider.acceptDispatch(id);
      if (context.mounted) {
        if (success) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('배차를 수락했습니다')),
          );
          Navigator.of(context).pop(true);
        } else {
          final errorMsg = provider.error ?? '배차 수락에 실패했습니다';
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(errorMsg), backgroundColor: Colors.red),
          );
        }
      }
    }
  }

  Future<void> _acceptDispatchAsMaster(BuildContext context, DispatchProvider provider, int id) async {
    final api = ApiService();
    try {
      final results = await Future.wait([
        api.getGroupEquipments(),
        api.getMyTeam(),
      ]);

      final eqData = results[0].data['success'] == true ? (results[0].data['data'] as List?) ?? [] : [];
      final teamData = results[1].data['success'] == true ? results[1].data['data'] : null;
      final members = teamData is Map ? (teamData['members'] as List?) ?? [] : [];

      // 현재 배차의 장비 타입과 일치 + 활성 + 사용중 아닌 장비 필터
      final dispatch = provider.currentDispatch ?? widget.dispatch;
      final matchingEq = eqData.where((e) {
        return e['type'] == dispatch.equipmentType &&
            e['status'] == 'ACTIVE' &&
            e['inUse'] != true;
      }).toList();

      if (!context.mounted) return;

      // 장비 1개 + 팀원 1명이면 자동 수락
      if (matchingEq.length == 1 && members.length == 1) {
        final confirmed = await showDialog<bool>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('배차 수락'),
            content: const Text('이 배차를 수락하시겠습니까?'),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('취소')),
              ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('수락')),
            ],
          ),
        );
        if (confirmed != true || !context.mounted) return;

        final success = await provider.acceptDispatchAsSupplier(
          id,
          equipmentId: matchingEq[0]['id'],
          executorId: members[0]['id'],
        );
        if (context.mounted) {
          if (success) {
            ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('배차를 수락했습니다')));
            Navigator.of(context).pop(true);
          } else {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(provider.error ?? '배차 수락에 실패했습니다'), backgroundColor: Colors.red),
            );
          }
        }
        return;
      }

      // 장비/팀원 선택 모달 표시
      int? selectedEqId;
      int? selectedExecId;

      final result = await showModalBottomSheet<Map<String, int>>(
        context: context,
        isScrollControlled: true,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
        ),
        builder: (ctx) {
          return StatefulBuilder(
            builder: (ctx, setModalState) {
              return DraggableScrollableSheet(
                expand: false,
                initialChildSize: 0.6,
                maxChildSize: 0.85,
                builder: (ctx, scrollController) {
                  return Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text('장비 및 장비 공급사 선택', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 16),
                        const Text('장비 선택', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                        const SizedBox(height: 8),
                        Expanded(
                          child: ListView(
                            controller: scrollController,
                            children: [
                              if (matchingEq.isEmpty)
                                const Padding(
                                  padding: EdgeInsets.all(16),
                                  child: Text('사용 가능한 장비가 없습니다', style: TextStyle(color: Colors.grey)),
                                ),
                              ...matchingEq.map((eq) {
                                final eqId = eq['id'] as int;
                                final vehicleNum = eq['vehicleNumber'] ?? '';
                                final model = eq['model'] ?? '';
                                final tonnage = eq['tonnage'] ?? eq['maxHeight'] ?? '';
                                final isSelected = selectedEqId == eqId;
                                return Card(
                                  color: isSelected ? Colors.blue.shade50 : null,
                                  child: ListTile(
                                    leading: Icon(
                                      eq['type'] == 'HIGH_LIFT_TRUCK' ? Icons.fire_truck : Icons.inventory_2,
                                      color: isSelected ? Colors.blue : Colors.grey,
                                    ),
                                    title: Text(vehicleNum.isNotEmpty ? vehicleNum : model),
                                    subtitle: Text(tonnage.toString()),
                                    trailing: isSelected ? const Icon(Icons.check_circle, color: Colors.blue) : null,
                                    onTap: () {
                                      setModalState(() {
                                        selectedEqId = eqId;
                                        // 장비에 배정된 기사가 있으면 자동 선택
                                        final assignedId = eq['assignedDriverId'];
                                        if (assignedId != null) {
                                          selectedExecId = assignedId;
                                        }
                                      });
                                    },
                                  ),
                                );
                              }),
                              const SizedBox(height: 16),
                              const Text('장비 공급사 선택', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                              const SizedBox(height: 8),
                              if (members.isEmpty)
                                const Padding(
                                  padding: EdgeInsets.all(16),
                                  child: Text('팀원이 없습니다', style: TextStyle(color: Colors.grey)),
                                ),
                              ...members.map((m) {
                                final mId = m['id'] as int;
                                final mName = m['name'] ?? '';
                                final mPhone = m['phone'] ?? '';
                                final mRole = m['orgRole'] ?? '';
                                final isSelected = selectedExecId == mId;
                                return Card(
                                  color: isSelected ? Colors.blue.shade50 : null,
                                  child: ListTile(
                                    leading: CircleAvatar(
                                      backgroundColor: isSelected ? Colors.blue : Colors.grey.shade300,
                                      child: Text(mName.isNotEmpty ? mName[0] : '?', style: TextStyle(color: isSelected ? Colors.white : Colors.black54)),
                                    ),
                                    title: Text('$mName ${mRole == "MASTER" ? "(대표)" : ""}'),
                                    subtitle: Text(mPhone),
                                    trailing: isSelected ? const Icon(Icons.check_circle, color: Colors.blue) : null,
                                    onTap: () => setModalState(() => selectedExecId = mId),
                                  ),
                                );
                              }),
                            ],
                          ),
                        ),
                        const SizedBox(height: 8),
                        ElevatedButton(
                          onPressed: (selectedEqId != null && selectedExecId != null)
                              ? () => Navigator.pop(ctx, {'equipmentId': selectedEqId!, 'executorId': selectedExecId!})
                              : null,
                          style: ElevatedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            backgroundColor: Colors.green,
                          ),
                          child: const Text('수락', style: TextStyle(fontSize: 16, color: Colors.white)),
                        ),
                      ],
                    ),
                  );
                },
              );
            },
          );
        },
      );

      if (result != null && context.mounted) {
        final success = await provider.acceptDispatchAsSupplier(
          id,
          equipmentId: result['equipmentId']!,
          executorId: result['executorId']!,
        );
        if (context.mounted) {
          if (success) {
            ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('배차를 수락했습니다')));
            Navigator.of(context).pop(true);
          } else {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(provider.error ?? '배차 수락에 실패했습니다'), backgroundColor: Colors.red),
            );
          }
        }
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('장비/팀원 정보를 불러오지 못했습니다'), backgroundColor: Colors.red),
        );
      }
    }
  }

  Future<void> _updateStatus(BuildContext context, DispatchProvider provider, int id, String action) async {
    final success = await provider.updateStatus(id, action);
    if (!success && context.mounted) {
      final errorMsg = provider.error ?? '상태 변경에 실패했습니다';
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(errorMsg), backgroundColor: Colors.red),
      );
    }
  }

  void _goToSignature(BuildContext context, Dispatch dispatch) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => SignatureScreen(dispatch: dispatch),
      ),
    );
  }
}

// 현장 사진 섹션 (ACCEPTED 이후 모든 상태에서 표시)
class _WorkPhotoSection extends StatefulWidget {
  final Dispatch dispatch;
  const _WorkPhotoSection({required this.dispatch});

  @override
  State<_WorkPhotoSection> createState() => _WorkPhotoSectionState();
}

class _WorkPhotoSectionState extends State<_WorkPhotoSection> {
  bool _uploading = false;
  final _baseUrl = 'https://duckfac.store';

  List<String> get _photos => widget.dispatch.match?.workPhotos ?? [];

  Future<void> _pickAndUpload(ImageSource source) async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(source: source, imageQuality: 80, maxWidth: 1200);
    if (picked == null || !mounted) return;

    setState(() => _uploading = true);
    final provider = context.read<DispatchProvider>();
    final success = await provider.uploadWorkPhoto(widget.dispatch.id, picked.path);
    if (mounted) {
      setState(() => _uploading = false);
      if (!success) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(provider.error ?? '업로드 실패')),
        );
      }
    }
  }

  Future<void> _deletePhoto(String url) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('사진 삭제'),
        content: const Text('이 사진을 삭제하시겠습니까?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('취소')),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('삭제', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    final provider = context.read<DispatchProvider>();
    await provider.deleteWorkPhoto(widget.dispatch.id, url);
  }

  @override
  Widget build(BuildContext context) {
    return Consumer<DispatchProvider>(
      builder: (context, provider, _) {
        final photos = provider.currentDispatch?.match?.workPhotos ?? _photos;
        return Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.camera_alt, size: 18),
                    const SizedBox(width: 6),
                    const Text('작업 사진', style: TextStyle(fontWeight: FontWeight.bold)),
                    const Spacer(),
                    Text('${photos.length}/5', style: TextStyle(color: Colors.grey.shade600, fontSize: 12)),
                  ],
                ),
                const SizedBox(height: 8),
                if (photos.isNotEmpty)
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: photos.map((url) => ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: SizedBox(
                        width: 80, height: 80,
                        child: Stack(
                          children: [
                            Image.network(
                              '$_baseUrl$url',
                              width: 80, height: 80, fit: BoxFit.cover,
                              errorBuilder: (_, __, ___) => Container(
                                width: 80, height: 80, color: Colors.grey.shade300,
                                child: const Icon(Icons.broken_image),
                              ),
                            ),
                            Positioned(
                              top: 2, right: 2,
                              child: GestureDetector(
                                onTap: () => _deletePhoto(url),
                                child: Container(
                                  padding: const EdgeInsets.all(2),
                                  decoration: BoxDecoration(
                                    color: Colors.black.withValues(alpha: 0.5),
                                    shape: BoxShape.circle,
                                  ),
                                  child: const Icon(Icons.close, size: 14, color: Colors.white),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    )).toList(),
                  ),
                const SizedBox(height: 8),
                if (photos.length < 5)
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _uploading ? null : () => _pickAndUpload(ImageSource.camera),
                          icon: const Icon(Icons.camera_alt, size: 18),
                          label: const Text('촬영'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _uploading ? null : () => _pickAndUpload(ImageSource.gallery),
                          icon: const Icon(Icons.photo_library, size: 18),
                          label: const Text('앨범'),
                        ),
                      ),
                    ],
                  ),
                if (_uploading)
                  const Padding(
                    padding: EdgeInsets.only(top: 8),
                    child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}
