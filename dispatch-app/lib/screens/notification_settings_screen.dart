import 'package:flutter/material.dart';
import '../services/api_service.dart';

class NotificationSettingsScreen extends StatefulWidget {
  const NotificationSettingsScreen({super.key});

  @override
  State<NotificationSettingsScreen> createState() => _NotificationSettingsScreenState();
}

class _NotificationSettingsScreenState extends State<NotificationSettingsScreen> {
  final _apiService = ApiService();

  bool _isLoading = true;
  bool _isSaving = false;

  // 활동 상태 (이게 꺼져있으면 일반 배차 알림 안 옴)
  bool _isActive = false;

  // 알림 설정
  bool _pushEnabled = true;
  bool _newDispatchAlert = true;

  @override
  void initState() {
    super.initState();
    _loadSettings();
  }

  Future<void> _loadSettings() async {
    // 알림 설정 로드
    try {
      final response = await _apiService.getNotificationSettings();
      if (!mounted) return;
      if (response.data['success'] == true) {
        final data = response.data['data'];
        setState(() {
          _pushEnabled = data['pushEnabled'] ?? true;
          _newDispatchAlert = data['newDispatchAlert'] ?? true;
        });
      }
    } catch (e) {
      debugPrint('알림 설정 로드 실패: $e');
    }

    // 장비 공급사 프로필에서 isActive 로드
    try {
      final profileResponse = await _apiService.getProfile();
      if (!mounted) return;
      if (profileResponse.data['success'] == true) {
        final data = profileResponse.data['data'];
        setState(() {
          _isActive = data['isActive'] ?? false;
        });
      }
    } catch (e) {
      debugPrint('프로필 로드 실패: $e');
    }

    if (mounted) setState(() => _isLoading = false);
  }

  Future<void> _saveSettings() async {
    setState(() => _isSaving = true);
    try {
      // 알림 설정 저장
      await _apiService.updateNotificationSettings(
        pushEnabled: _pushEnabled,
        newDispatchAlert: _newDispatchAlert,
      );

      // 활동 상태 저장
      await _apiService.setActive(_isActive);

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('설정이 저장되었습니다')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('저장 실패: $e')),
        );
      }
    }
    if (mounted) setState(() => _isSaving = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('알림 설정'),
        actions: [
          if (_isSaving)
            const Center(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              ),
            )
          else
            TextButton(
              onPressed: _saveSettings,
              style: TextButton.styleFrom(
                backgroundColor: Colors.blue,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 16),
              ),
              child: const Text('저장', style: TextStyle(fontWeight: FontWeight.bold)),
            ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              children: [
                // 활동 상태 (가장 중요)
                _buildSection(
                  title: '활동 상태',
                  children: [
                    SwitchListTile(
                      title: const Text('배차 수락 가능'),
                      subtitle: Text(
                        _isActive
                            ? '현재 배차를 받을 수 있는 상태입니다'
                            : '꺼져있으면 새 배차 알림이 오지 않습니다',
                        style: TextStyle(
                          color: _isActive ? Colors.green : Colors.red,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      value: _isActive,
                      activeColor: Colors.green,
                      onChanged: (v) => setState(() => _isActive = v),
                    ),
                  ],
                ),

                // 푸시 알림
                _buildSection(
                  title: '푸시 알림',
                  children: [
                    SwitchListTile(
                      title: const Text('푸시 알림 받기'),
                      subtitle: const Text('모든 푸시 알림을 켜거나 끕니다'),
                      value: _pushEnabled,
                      onChanged: (v) {
                        setState(() {
                          _pushEnabled = v;
                          if (!v) {
                            _newDispatchAlert = false;
                          }
                        });
                      },
                    ),
                  ],
                ),

                // 배차 알림
                _buildSection(
                  title: '배차 알림',
                  children: [
                    SwitchListTile(
                      title: const Text('새 배차 알림'),
                      subtitle: const Text('새로운 배차가 등록되면 알림을 받습니다'),
                      value: _newDispatchAlert,
                      onChanged: _pushEnabled
                          ? (v) => setState(() => _newDispatchAlert = v)
                          : null,
                    ),
                  ],
                ),

                const SizedBox(height: 16),

                // 안내 문구
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: Colors.amber.shade50,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: Colors.amber.shade200),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.info_outline, color: Colors.amber.shade700),
                            const SizedBox(width: 12),
                            const Expanded(
                              child: Text(
                                '배차 수락 가능 상태가 꺼져있으면\n새 배차 알림이 오지 않습니다!',
                                style: TextStyle(fontSize: 13),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        '* 기기의 알림 설정이 꺼져 있으면 앱 알림을 받을 수 없습니다.\n'
                        '* 설정 > 앱 > 배차 시스템에서 알림을 허용해주세요.',
                        style: TextStyle(color: Colors.grey, fontSize: 12),
                      ),
                    ],
                  ),
                ),
              ],
            ),
    );
  }

  Widget _buildSection({required String title, required List<Widget> children}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
          child: Text(
            title,
            style: TextStyle(
              fontWeight: FontWeight.bold,
              color: Theme.of(context).primaryColor,
            ),
          ),
        ),
        Card(
          margin: const EdgeInsets.symmetric(horizontal: 16),
          child: Column(children: children),
        ),
      ],
    );
  }
}
