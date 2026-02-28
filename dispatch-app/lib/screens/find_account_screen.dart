import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../services/api_service.dart';

class FindAccountScreen extends StatefulWidget {
  const FindAccountScreen({super.key});

  @override
  State<FindAccountScreen> createState() => _FindAccountScreenState();
}

class _FindAccountScreenState extends State<FindAccountScreen> with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  final ApiService _api = ApiService();

  // 아이디 찾기
  final _phoneController = TextEditingController();
  bool _findingId = false;
  String? _foundEmail;
  String? _findIdError;

  // 비밀번호 찾기
  final _emailController = TextEditingController();
  bool _resettingPassword = false;
  bool _resetEmailSent = false;
  String? _resetError;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    super.dispose();
  }

  String _extractError(dynamic e, String fallback) {
    if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
      return e.response!.data['message'].toString();
    }
    return fallback;
  }

  Future<void> _findId() async {
    final phone = _phoneController.text.trim();
    if (phone.isEmpty) return;

    setState(() {
      _findingId = true;
      _foundEmail = null;
      _findIdError = null;
    });

    try {
      final response = await _api.findId(phone);
      if (mounted) {
        if (response.data['success'] == true) {
          setState(() => _foundEmail = response.data['data']?['email'] ?? response.data['data']?.toString());
        } else {
          setState(() => _findIdError = response.data['message'] ?? '아이디를 찾을 수 없습니다');
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() => _findIdError = _extractError(e, '아이디를 찾을 수 없습니다'));
      }
    } finally {
      if (mounted) setState(() => _findingId = false);
    }
  }

  Future<void> _forgotPassword() async {
    final email = _emailController.text.trim();
    if (email.isEmpty) return;

    setState(() {
      _resettingPassword = true;
      _resetEmailSent = false;
      _resetError = null;
    });

    try {
      final response = await _api.forgotPassword(email);
      if (mounted) {
        if (response.data['success'] == true) {
          setState(() => _resetEmailSent = true);
        } else {
          setState(() => _resetError = response.data['message'] ?? '비밀번호 재설정에 실패했습니다');
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() => _resetError = _extractError(e, '비밀번호 재설정에 실패했습니다'));
      }
    } finally {
      if (mounted) setState(() => _resettingPassword = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('계정 찾기'),
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(text: '아이디 찾기'),
            Tab(text: '비밀번호 찾기'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _buildFindIdTab(),
          _buildForgotPasswordTab(),
        ],
      ),
    );
  }

  Widget _buildFindIdTab() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const SizedBox(height: 16),
          const Text(
            '가입 시 등록한 전화번호를 입력하세요.',
            style: TextStyle(fontSize: 15, color: Colors.grey),
          ),
          const SizedBox(height: 24),
          TextField(
            controller: _phoneController,
            decoration: const InputDecoration(
              labelText: '전화번호',
              hintText: '01012345678',
              border: OutlineInputBorder(),
              prefixIcon: Icon(Icons.phone),
            ),
            keyboardType: TextInputType.phone,
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => _findId(),
          ),
          const SizedBox(height: 16),
          ElevatedButton(
            onPressed: _findingId ? null : _findId,
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
            child: _findingId
                ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('아이디 찾기', style: TextStyle(fontSize: 16)),
          ),
          const SizedBox(height: 24),
          if (_foundEmail != null)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.green.shade50,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.green.shade200),
              ),
              child: Column(
                children: [
                  const Icon(Icons.check_circle, color: Colors.green, size: 32),
                  const SizedBox(height: 8),
                  const Text('등록된 이메일:', style: TextStyle(color: Colors.grey)),
                  const SizedBox(height: 4),
                  Text(
                    _foundEmail!,
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                ],
              ),
            ),
          if (_findIdError != null)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.red.shade50,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.red.shade200),
              ),
              child: Text(
                _findIdError!,
                style: TextStyle(color: Colors.red.shade700),
                textAlign: TextAlign.center,
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildForgotPasswordTab() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const SizedBox(height: 16),
          const Text(
            '가입 시 등록한 이메일을 입력하세요.\n비밀번호 재설정 안내를 보내드립니다.',
            style: TextStyle(fontSize: 15, color: Colors.grey),
          ),
          const SizedBox(height: 24),
          TextField(
            controller: _emailController,
            decoration: const InputDecoration(
              labelText: '이메일',
              hintText: 'example@email.com',
              border: OutlineInputBorder(),
              prefixIcon: Icon(Icons.email),
            ),
            keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => _forgotPassword(),
          ),
          const SizedBox(height: 16),
          ElevatedButton(
            onPressed: _resettingPassword ? null : _forgotPassword,
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
            child: _resettingPassword
                ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('비밀번호 재설정', style: TextStyle(fontSize: 16)),
          ),
          const SizedBox(height: 24),
          if (_resetEmailSent)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.green.shade50,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.green.shade200),
              ),
              child: const Column(
                children: [
                  Icon(Icons.mark_email_read, color: Colors.green, size: 32),
                  SizedBox(height: 8),
                  Text(
                    '비밀번호 재설정 안내가 전송되었습니다.\n이메일을 확인해주세요.',
                    style: TextStyle(color: Colors.green),
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            ),
          if (_resetError != null)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.red.shade50,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.red.shade200),
              ),
              child: Text(
                _resetError!,
                style: TextStyle(color: Colors.red.shade700),
                textAlign: TextAlign.center,
              ),
            ),
        ],
      ),
    );
  }
}
