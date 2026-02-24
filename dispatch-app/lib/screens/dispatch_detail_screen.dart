import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:image_picker/image_picker.dart';
import 'package:geolocator/geolocator.dart';
import '../providers/dispatch_provider.dart';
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

  Widget _buildActionButton(BuildContext context, DispatchProvider provider, Dispatch dispatch) {
    final loading = provider.isLoading;

    // 배차 상태에 따른 버튼
    if (dispatch.status == DispatchStatus.OPEN) {
      final canAccept = dispatch.canAccept ?? true;

      if (!canAccept) {
        // 수락 불가 상태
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
                  style: TextStyle(
                    fontSize: 14,
                    color: Colors.red.shade700,
                  ),
                  textAlign: TextAlign.center,
                ),
              ],
            ],
          ),
        );
      }

      // 지정 배차인 경우 수락/거절 버튼 함께 표시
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

    if (dispatch.match != null) {
      switch (dispatch.match!.status) {
        case MatchStatus.ACCEPTED:
          return ElevatedButton(
            onPressed: loading ? null : () => _departWithEta(context, provider, dispatch.id),
            style: ElevatedButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16)),
            child: loading
                ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('출발하기', style: TextStyle(fontSize: 16)),
          );
        case MatchStatus.EN_ROUTE:
          return ElevatedButton(
            onPressed: loading ? null : () => _updateStatus(context, provider, dispatch.id, 'arrive'),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              backgroundColor: Colors.orange,
            ),
            child: loading
                ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : const Text('현장 도착', style: TextStyle(fontSize: 16, color: Colors.white)),
          );
        case MatchStatus.ARRIVED:
          return ElevatedButton(
            onPressed: loading ? null : () => _updateStatus(context, provider, dispatch.id, 'start'),
            style: ElevatedButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16)),
            child: loading
                ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('작업 시작', style: TextStyle(fontSize: 16)),
          );
        case MatchStatus.WORKING:
          return ElevatedButton(
            onPressed: loading ? null : () => _updateStatus(context, provider, dispatch.id, 'complete'),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              backgroundColor: Colors.blue,
            ),
            child: loading
                ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : const Text('작업 완료', style: TextStyle(fontSize: 16, color: Colors.white)),
          );
        case MatchStatus.COMPLETED:
          return _WorkPhotoSection(dispatch: dispatch);
        case MatchStatus.SIGNED:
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
        default:
          return const SizedBox.shrink();
      }
    }

    return const SizedBox.shrink();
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
          // 수락 성공 → 목록으로 돌아가기 (최신 상태 반영)
          Navigator.of(context).pop(true);
        } else {
          final errorMsg = provider.error ?? '배차 수락에 실패했습니다';
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(errorMsg),
              backgroundColor: Colors.red,
            ),
          );
        }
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

// 현장 사진 섹션 (COMPLETED 상태에서 표시)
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
        return Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.orange.shade50,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: Colors.orange.shade200),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.edit_note, color: Colors.orange),
                  SizedBox(width: 8),
                  Text('작업 완료', style: TextStyle(color: Colors.orange, fontWeight: FontWeight.bold)),
                ],
              ),
              const SizedBox(height: 4),
              const Center(
                child: Text('사진을 촬영하고 서명을 진행해주세요.', style: TextStyle(color: Colors.orange, fontSize: 12)),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () {
                    Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => SignatureScreen(dispatch: widget.dispatch),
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
              ),
              const Divider(height: 20),
              Row(
                children: [
                  const Icon(Icons.camera_alt, size: 18),
                  const SizedBox(width: 6),
                  const Text('현장 사진', style: TextStyle(fontWeight: FontWeight.bold)),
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
        );
      },
    );
  }
}
