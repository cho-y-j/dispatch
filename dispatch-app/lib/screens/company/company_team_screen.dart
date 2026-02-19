import 'package:flutter/material.dart';
import '../../services/api_service.dart';

class CompanyTeamScreen extends StatefulWidget {
  const CompanyTeamScreen({super.key});

  @override
  State<CompanyTeamScreen> createState() => _CompanyTeamScreenState();
}

class _CompanyTeamScreenState extends State<CompanyTeamScreen> {
  final ApiService _apiService = ApiService();
  List<Map<String, dynamic>> _teams = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadTeams();
  }

  Future<void> _loadTeams() async {
    setState(() => _isLoading = true);
    try {
      final response = await _apiService.getTeams();
      if (!mounted) return;
      if (response.data['success']) {
        setState(() {
          _teams = List<Map<String, dynamic>>.from(response.data['data'] ?? []);
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('팀 목록을 불러오지 못했습니다')),
        );
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _showCreateTeamDialog() async {
    final nameController = TextEditingController();
    final descController = TextEditingController();

    final result = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('새 팀 생성'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameController,
              decoration: const InputDecoration(
                labelText: '팀 이름 *',
                border: OutlineInputBorder(),
              ),
              autofocus: true,
            ),
            const SizedBox(height: 12),
            TextField(
              controller: descController,
              decoration: const InputDecoration(
                labelText: '설명 (선택)',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('취소'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('생성'),
          ),
        ],
      ),
    );

    if (result == true && nameController.text.isNotEmpty) {
      try {
        await _apiService.createTeam(
          name: nameController.text,
          description: descController.text.isEmpty ? null : descController.text,
        );
        _loadTeams();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('팀이 생성되었습니다'), backgroundColor: Colors.green),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('팀 생성에 실패했습니다'), backgroundColor: Colors.red),
          );
        }
      }
    }
  }

  Future<void> _showAddMemberDialog(int teamId, String teamName) async {
    final nameCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final pwCtrl = TextEditingController();
    String orgRole = 'SUB';

    final result = await showDialog<bool>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text('$teamName 멤버 추가'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(labelText: '이름 *', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: emailCtrl,
                  decoration: const InputDecoration(labelText: '이메일 *', border: OutlineInputBorder()),
                  keyboardType: TextInputType.emailAddress,
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: phoneCtrl,
                  decoration: const InputDecoration(labelText: '전화번호', border: OutlineInputBorder()),
                  keyboardType: TextInputType.phone,
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: pwCtrl,
                  decoration: const InputDecoration(labelText: '임시 비밀번호 *', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  value: orgRole,
                  decoration: const InputDecoration(labelText: '역할', border: OutlineInputBorder()),
                  items: const [
                    DropdownMenuItem(value: 'SUB', child: Text('팀원')),
                    DropdownMenuItem(value: 'MASTER', child: Text('관리자')),
                  ],
                  onChanged: (v) => setDialogState(() => orgRole = v ?? 'SUB'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context), child: const Text('취소')),
            ElevatedButton(onPressed: () => Navigator.pop(context, true), child: const Text('생성')),
          ],
        ),
      ),
    );

    if (result == true && nameCtrl.text.isNotEmpty && emailCtrl.text.isNotEmpty && pwCtrl.text.isNotEmpty) {
      try {
        await _apiService.createTeamMember(
          teamId,
          name: nameCtrl.text,
          email: emailCtrl.text,
          phone: phoneCtrl.text,
          password: pwCtrl.text,
          orgRole: orgRole,
        );
        _loadTeams();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('멤버가 추가되었습니다'), backgroundColor: Colors.green),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('멤버 추가에 실패했습니다'), backgroundColor: Colors.red),
          );
        }
      }
    }
  }

  Future<void> _showTransferDialog(Map<String, dynamic> member, int fromTeamId) async {
    final otherTeams = _teams.where((t) => t['id'] != fromTeamId).toList();
    if (otherTeams.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('이동할 다른 팀이 없습니다')),
      );
      return;
    }

    int? selectedTeamId;
    final result = await showDialog<bool>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text('${member['name']} 팀 이동'),
          content: DropdownButtonFormField<int>(
            decoration: const InputDecoration(labelText: '이동할 팀', border: OutlineInputBorder()),
            items: otherTeams.map((t) => DropdownMenuItem<int>(
              value: t['id'],
              child: Text(t['name']),
            )).toList(),
            onChanged: (v) => setDialogState(() => selectedTeamId = v),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context), child: const Text('취소')),
            ElevatedButton(onPressed: () => Navigator.pop(context, true), child: const Text('이동')),
          ],
        ),
      ),
    );

    if (result == true && selectedTeamId != null) {
      try {
        await _apiService.transferMember(member['id'], selectedTeamId!);
        _loadTeams();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('팀 이동이 완료되었습니다'), backgroundColor: Colors.green),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('팀 이동에 실패했습니다'), backgroundColor: Colors.red),
          );
        }
      }
    }
  }

  Future<void> _deleteTeam(int teamId, String teamName) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('팀 삭제'),
        content: Text('$teamName 팀을 삭제하시겠습니까?\n멤버가 있는 팀은 삭제할 수 없습니다.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('취소')),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('삭제'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      try {
        await _apiService.deleteTeam(teamId);
        _loadTeams();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('팀이 삭제되었습니다'), backgroundColor: Colors.green),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('팀 삭제에 실패했습니다. 멤버를 먼저 이동하세요.'), backgroundColor: Colors.red),
          );
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    return RefreshIndicator(
      onRefresh: _loadTeams,
      child: _teams.isEmpty
          ? Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.group_off, size: 64, color: Colors.grey[400]),
                  const SizedBox(height: 16),
                  Text('등록된 팀이 없습니다', style: TextStyle(color: Colors.grey[600], fontSize: 16)),
                  const SizedBox(height: 16),
                  ElevatedButton.icon(
                    onPressed: _showCreateTeamDialog,
                    icon: const Icon(Icons.add),
                    label: const Text('팀 생성'),
                  ),
                ],
              ),
            )
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                // 팀 생성 버튼
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: OutlinedButton.icon(
                    onPressed: _showCreateTeamDialog,
                    icon: const Icon(Icons.add),
                    label: const Text('새 팀 생성'),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                  ),
                ),
                // 팀 목록
                ..._teams.map((team) => _buildTeamCard(team)),
              ],
            ),
    );
  }

  Widget _buildTeamCard(Map<String, dynamic> team) {
    final members = List<Map<String, dynamic>>.from(team['members'] ?? []);
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: ExpansionTile(
        leading: CircleAvatar(
          backgroundColor: Colors.blue[100],
          child: Icon(Icons.group, color: Colors.blue[700]),
        ),
        title: Text(team['name'], style: const TextStyle(fontWeight: FontWeight.bold)),
        subtitle: Text(
          '${team['description'] ?? ''} (${members.length}명)',
          style: const TextStyle(fontSize: 13),
        ),
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            IconButton(
              icon: const Icon(Icons.person_add, size: 20),
              onPressed: () => _showAddMemberDialog(team['id'], team['name']),
              tooltip: '멤버 추가',
            ),
            IconButton(
              icon: const Icon(Icons.delete_outline, size: 20, color: Colors.red),
              onPressed: () => _deleteTeam(team['id'], team['name']),
              tooltip: '팀 삭제',
            ),
          ],
        ),
        children: [
          if (members.isEmpty)
            const Padding(
              padding: EdgeInsets.all(16),
              child: Text('멤버 없음', style: TextStyle(color: Colors.grey)),
            ),
          ...members.map((member) => ListTile(
            leading: CircleAvatar(
              radius: 18,
              backgroundColor: member['orgRole'] == 'MASTER' ? Colors.amber[100] : Colors.grey[200],
              child: Icon(
                Icons.person,
                size: 20,
                color: member['orgRole'] == 'MASTER' ? Colors.amber[700] : Colors.grey[600],
              ),
            ),
            title: Row(
              children: [
                Text(member['name'] ?? '', style: const TextStyle(fontSize: 14)),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: member['orgRole'] == 'MASTER' ? Colors.amber[50] : Colors.grey[100],
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    member['orgRole'] == 'MASTER' ? '관리자' : '팀원',
                    style: TextStyle(
                      fontSize: 11,
                      color: member['orgRole'] == 'MASTER' ? Colors.amber[800] : Colors.grey[700],
                    ),
                  ),
                ),
              ],
            ),
            subtitle: Text(
              '${member['email'] ?? ''}${member['phone'] != null ? ' | ${member['phone']}' : ''}',
              style: const TextStyle(fontSize: 12),
            ),
            trailing: IconButton(
              icon: const Icon(Icons.swap_horiz, size: 20),
              onPressed: () => _showTransferDialog(member, team['id']),
              tooltip: '팀 이동',
            ),
          )),
        ],
      ),
    );
  }
}
