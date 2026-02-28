import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:image_picker/image_picker.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';

class MyTeamScreen extends StatefulWidget {
  const MyTeamScreen({super.key});

  @override
  State<MyTeamScreen> createState() => _MyTeamScreenState();
}

class _MyTeamScreenState extends State<MyTeamScreen> {
  final ApiService _apiService = ApiService();
  bool _loading = true;
  String _groupName = '';
  int? _groupId;
  List<Map<String, dynamic>> _members = [];
  String? _error;

  bool get _isMaster {
    final user = context.read<AuthProvider>().user;
    return user?.orgRole == 'MASTER';
  }

  int? get _currentUserId {
    return context.read<AuthProvider>().user?.id;
  }

  @override
  void initState() {
    super.initState();
    _loadTeam();
  }

  Future<void> _loadTeam() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final response = await _apiService.getMyTeam();
      if (!mounted) return;
      final data = response.data;
      if (data['success'] == true) {
        final teamData = data['data'] as Map<String, dynamic>;
        setState(() {
          _groupName = teamData['groupName'] ?? '미소속';
          _groupId = teamData['groupId'] as int?;
          _members = List<Map<String, dynamic>>.from(teamData['members'] ?? []);
        });
      }
    } catch (e) {
      setState(() => _error = '팀원 정보를 불러오지 못했습니다');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _extractError(dynamic e, String fallback) {
    if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
      return e.response!.data['message'].toString();
    }
    return fallback;
  }

  // 새 계정 생성
  Future<void> _showCreateAccountDialog() async {
    final nameController = TextEditingController();
    final phoneController = TextEditingController();
    final passwordController = TextEditingController();

    final result = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('새 계정 생성'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameController,
                decoration: const InputDecoration(labelText: '이름 *', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: phoneController,
                decoration: const InputDecoration(labelText: '전화번호 (로그인 ID) *', hintText: '01012345678', border: OutlineInputBorder()),
                keyboardType: TextInputType.phone,
              ),
              const SizedBox(height: 12),
              TextField(
                controller: passwordController,
                decoration: const InputDecoration(labelText: '비밀번호 (선택, 기본: 11112222)', border: OutlineInputBorder()),
                obscureText: true,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('취소')),
          ElevatedButton(
            onPressed: () async {
              if (nameController.text.isEmpty || phoneController.text.isEmpty) {
                ScaffoldMessenger.of(ctx).showSnackBar(
                  const SnackBar(content: Text('이름과 전화번호를 입력해주세요'), backgroundColor: Colors.red),
                );
                return;
              }
              try {
                final response = await _apiService.createTeamMemberAccount(
                  name: nameController.text,
                  phone: phoneController.text,
                  password: passwordController.text.isNotEmpty ? passwordController.text : null,
                );
                if (ctx.mounted) {
                  Navigator.pop(ctx, true);
                  // 생성 결과 표시
                  final data = response.data['data'];
                  if (data != null) {
                    _showCredentialsDialog(
                      data['name'] ?? nameController.text,
                      data['phone'] ?? phoneController.text,
                      passwordController.text.isNotEmpty ? passwordController.text : '11112222',
                    );
                  }
                }
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(_extractError(e, '계정 생성에 실패했습니다')), backgroundColor: Colors.red),
                  );
                }
              }
            },
            child: const Text('생성'),
          ),
        ],
      ),
    );

    if (result == true) _loadTeam();
  }

  void _showCredentialsDialog(String name, String phone, String password) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('계정 생성 완료'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('아래 정보로 로그인할 수 있습니다:', style: TextStyle(fontWeight: FontWeight.bold)),
            const SizedBox(height: 12),
            _credentialRow('이름', name),
            _credentialRow('로그인 ID', phone),
            _credentialRow('비밀번호', password),
            const SizedBox(height: 12),
            const Text('팀원에게 전달해주세요.', style: TextStyle(fontSize: 12, color: Colors.grey)),
          ],
        ),
        actions: [
          ElevatedButton(onPressed: () => Navigator.pop(ctx), child: const Text('확인')),
        ],
      ),
    );
  }

  Widget _credentialRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: Colors.grey)),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }

  // 기존 계정 추가
  Future<void> _showAddExistingDialog() async {
    final phoneController = TextEditingController();

    final result = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('기존 계정 추가'),
        content: TextField(
          controller: phoneController,
          decoration: const InputDecoration(labelText: '전화번호 *', hintText: '01012345678', border: OutlineInputBorder()),
          keyboardType: TextInputType.phone,
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('취소')),
          ElevatedButton(
            onPressed: () async {
              if (phoneController.text.isEmpty) return;
              try {
                await _apiService.addTeamMemberByPhone(phoneController.text);
                if (ctx.mounted) {
                  Navigator.pop(ctx, true);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('팀원이 추가되었습니다')),
                  );
                }
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(_extractError(e, '팀원 추가에 실패했습니다')), backgroundColor: Colors.red),
                  );
                }
              }
            },
            child: const Text('추가'),
          ),
        ],
      ),
    );

    if (result == true) _loadTeam();
  }

  // 팀원 제거
  Future<void> _removeMember(Map<String, dynamic> member) async {
    final name = member['name'] ?? '';
    final userId = member['id'] as int?;
    if (userId == null) return;

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('팀원 제거'),
        content: Text('$name 님을 팀에서 제거하시겠습니까?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('취소')),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('제거', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      try {
        await _apiService.removeTeamMemberFromGroup(userId);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('$name 님이 팀에서 제거되었습니다')),
          );
          _loadTeam();
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(_extractError(e, '팀원 제거에 실패했습니다')), backgroundColor: Colors.red),
          );
        }
      }
    }
  }

  // 팀원 서류 관리
  void _showMemberDocsSheet(Map<String, dynamic> member) {
    final userId = member['id'] as int;
    final name = member['name'] ?? '';
    final docTypes = [
      {'type': 'LICENSE', 'label': '운전면허'},
      {'type': 'BUSINESS', 'label': '사업자등록증'},
      {'type': 'CARGO', 'label': '화물운송자격'},
      {'type': 'KOSHA', 'label': 'KOSHA 이수증'},
      {'type': 'HEALTH_CHECK', 'label': '건강검진'},
    ];

    showModalBottomSheet(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text('$name 서류 업로드', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            ),
            const Divider(height: 1),
            ...docTypes.map((doc) => ListTile(
              leading: const Icon(Icons.upload_file, color: Colors.blue),
              title: Text(doc['label']!),
              trailing: const Icon(Icons.chevron_right),
              onTap: () {
                Navigator.pop(ctx);
                _uploadMemberDoc(userId, doc['type']!);
              },
            )),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  Future<void> _uploadMemberDoc(int userId, String docType) async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(source: ImageSource.gallery, imageQuality: 85, maxWidth: 1600);
    if (picked == null || !mounted) return;

    try {
      final response = await _apiService.uploadTeamMemberDocument(userId, docType, picked.path);
      if (mounted && response.data?['success'] == true) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('서류가 업로드되었습니다')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(_extractError(e, '업로드에 실패했습니다')), backgroundColor: Colors.red),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('소속 장비 공급사')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.error_outline, size: 48, color: Colors.grey[400]),
                      const SizedBox(height: 16),
                      Text(_error!, style: TextStyle(color: Colors.grey[600])),
                      const SizedBox(height: 16),
                      ElevatedButton(onPressed: _loadTeam, child: const Text('다시 시도')),
                    ],
                  ),
                )
              : RefreshIndicator(
                  onRefresh: _loadTeam,
                  child: _buildContent(),
                ),
    );
  }

  Widget _buildContent() {
    if (_groupId == null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.group_off, size: 64, color: Colors.grey[300]),
            const SizedBox(height: 16),
            Text('소속 장비 공급사가 없습니다', style: TextStyle(fontSize: 16, color: Colors.grey[600])),
            const SizedBox(height: 8),
            Text('장비 공급사에 소속되면 팀원 목록을 볼 수 있습니다', style: TextStyle(fontSize: 14, color: Colors.grey[400])),
          ],
        ),
      );
    }

    final isMaster = _isMaster;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // 팀 정보 헤더
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Container(
                  width: 48, height: 48,
                  decoration: BoxDecoration(
                    color: Theme.of(context).primaryColor.withAlpha(30),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(Icons.groups, color: Theme.of(context).primaryColor, size: 28),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_groupName, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                      Text('팀원 ${_members.length}명', style: TextStyle(fontSize: 14, color: Colors.grey[600])),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),

        // MASTER: 팀원 추가 버튼
        if (isMaster) ...[
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _showCreateAccountDialog,
                  icon: const Icon(Icons.person_add, size: 18),
                  label: const Text('새 계정 생성'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _showAddExistingDialog,
                  icon: const Icon(Icons.group_add, size: 18),
                  label: const Text('기존 계정 추가'),
                ),
              ),
            ],
          ),
        ],

        const SizedBox(height: 16),

        // 팀원 목록
        if (_members.isEmpty)
          Center(
            child: Padding(
              padding: const EdgeInsets.all(32),
              child: Text('팀원이 없습니다', style: TextStyle(color: Colors.grey[500])),
            ),
          )
        else
          ...(_members.map((member) => _buildMemberCard(member, isMaster))),
      ],
    );
  }

  Widget _buildMemberCard(Map<String, dynamic> member, bool isMaster) {
    final name = member['name'] as String? ?? '';
    final phone = member['phone'] as String? ?? '';
    final orgRole = member['orgRole'] as String?;
    final memberIsMaster = orgRole == 'MASTER';
    final isMe = member['id'] == _currentUserId;

    String roleLabel = '';
    if (memberIsMaster) {
      roleLabel = '대표';
    } else if (orgRole == 'SUB') {
      roleLabel = '팀원';
    }

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 0),
        child: ListTile(
          leading: CircleAvatar(
            backgroundColor: memberIsMaster ? Colors.deepPurple[100] : Theme.of(context).primaryColor.withAlpha(30),
            child: Text(
              name.isNotEmpty ? name[0] : '?',
              style: TextStyle(
                fontWeight: FontWeight.bold,
                color: memberIsMaster ? Colors.deepPurple : Theme.of(context).primaryColor,
              ),
            ),
          ),
          title: Row(
            children: [
              Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
              if (isMe) ...[
                const SizedBox(width: 6),
                Text('(나)', style: TextStyle(fontSize: 12, color: Colors.grey[500])),
              ],
              if (roleLabel.isNotEmpty) ...[
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: memberIsMaster ? Colors.deepPurple[100] : Colors.blue[50],
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    roleLabel,
                    style: TextStyle(
                      fontSize: 10,
                      color: memberIsMaster ? Colors.deepPurple : Colors.blue,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ],
            ],
          ),
          subtitle: Text(_formatPhone(phone), style: TextStyle(color: Colors.grey[600])),
          trailing: isMaster
              ? Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // 서류 관리 버튼
                    IconButton(
                      icon: const Icon(Icons.description, color: Colors.blue, size: 20),
                      tooltip: '서류 관리',
                      onPressed: () => _showMemberDocsSheet(member),
                    ),
                    // 제거 버튼 (SUB만, 본인 제외)
                    if (!memberIsMaster && !isMe)
                      IconButton(
                        icon: const Icon(Icons.person_remove, color: Colors.red, size: 20),
                        tooltip: '팀원 제거',
                        onPressed: () => _removeMember(member),
                      ),
                  ],
                )
              : IconButton(
                  icon: const Icon(Icons.phone, color: Colors.green),
                  onPressed: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('$name: $phone')),
                    );
                  },
                ),
        ),
      ),
    );
  }

  String _formatPhone(String phone) {
    if (phone.length == 11) {
      return '${phone.substring(0, 3)}-${phone.substring(3, 7)}-${phone.substring(7)}';
    }
    return phone;
  }
}
