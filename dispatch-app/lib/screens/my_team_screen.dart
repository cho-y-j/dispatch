import 'package:flutter/material.dart';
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

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('내 팀'),
      ),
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
                      ElevatedButton(
                        onPressed: _loadTeam,
                        child: const Text('다시 시도'),
                      ),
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
            Text(
              '소속 운송사가 없습니다',
              style: TextStyle(fontSize: 16, color: Colors.grey[600]),
            ),
            const SizedBox(height: 8),
            Text(
              '운송사에 소속되면 팀원 목록을 볼 수 있습니다',
              style: TextStyle(fontSize: 14, color: Colors.grey[400]),
            ),
          ],
        ),
      );
    }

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
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    color: Theme.of(context).primaryColor.withAlpha(30),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(
                    Icons.groups,
                    color: Theme.of(context).primaryColor,
                    size: 28,
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _groupName,
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      Text(
                        '팀원 ${_members.length}명',
                        style: TextStyle(
                          fontSize: 14,
                          color: Colors.grey[600],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // 팀원 목록
        if (_members.isEmpty)
          Center(
            child: Padding(
              padding: const EdgeInsets.all(32),
              child: Text(
                '팀원이 없습니다',
                style: TextStyle(color: Colors.grey[500]),
              ),
            ),
          )
        else
          ...(_members.map((member) => _buildMemberCard(member))),
      ],
    );
  }

  Widget _buildMemberCard(Map<String, dynamic> member) {
    final name = member['name'] as String? ?? '';
    final phone = member['phone'] as String? ?? '';
    final orgRole = member['orgRole'] as String?;
    final isMaster = orgRole == 'MASTER';

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: CircleAvatar(
          backgroundColor: isMaster
              ? Colors.deepPurple[100]
              : Theme.of(context).primaryColor.withAlpha(30),
          child: Text(
            name.isNotEmpty ? name[0] : '?',
            style: TextStyle(
              fontWeight: FontWeight.bold,
              color: isMaster
                  ? Colors.deepPurple
                  : Theme.of(context).primaryColor,
            ),
          ),
        ),
        title: Row(
          children: [
            Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
            if (isMaster) ...[
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: Colors.deepPurple[100],
                  borderRadius: BorderRadius.circular(4),
                ),
                child: const Text(
                  '관리자',
                  style: TextStyle(fontSize: 10, color: Colors.deepPurple, fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ],
        ),
        subtitle: Text(
          _formatPhone(phone),
          style: TextStyle(color: Colors.grey[600]),
        ),
        trailing: IconButton(
          icon: const Icon(Icons.phone, color: Colors.green),
          onPressed: () {
            // 전화 걸기 기능은 url_launcher 필요
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('$name: $phone')),
            );
          },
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
