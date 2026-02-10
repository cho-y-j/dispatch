import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'verification_flow_screen.dart';

class VerificationScreen extends StatefulWidget {
  const VerificationScreen({super.key});

  @override
  State<VerificationScreen> createState() => _VerificationScreenState();
}

class _VerificationScreenState extends State<VerificationScreen> {
  static const List<_DocType> _docTypes = [
    _DocType('LICENSE', '운전면허증', Icons.drive_eta),
    _DocType('BUSINESS', '사업자등록증', Icons.business),
    _DocType('CARGO', '화물운송자격증', Icons.local_shipping),
    _DocType('KOSHA', 'KOSHA 이수증', Icons.health_and_safety),
    _DocType('EQUIPMENT_REGISTRATION', '자동차등록증', Icons.directions_car),
  ];

  Map<String, bool> _verifiedMap = {};

  @override
  void initState() {
    super.initState();
    _loadLocalStatus();
  }

  Future<void> _loadLocalStatus() async {
    final prefs = await SharedPreferences.getInstance();
    final map = <String, bool>{};
    for (final doc in _docTypes) {
      map[doc.type] = prefs.getBool('verified_${doc.type}') ?? false;
    }
    if (mounted) {
      setState(() => _verifiedMap = map);
    }
  }

  Future<void> _setVerified(String type, bool value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('verified_$type', value);
    if (mounted) {
      setState(() => _verifiedMap[type] = value);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('서류 검증'),
      ),
      body: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _docTypes.length,
        itemBuilder: (context, index) {
          final doc = _docTypes[index];
          final verified = _verifiedMap[doc.type] ?? false;

          return Card(
            margin: const EdgeInsets.only(bottom: 12),
            child: ListTile(
              leading: Icon(doc.icon, size: 32, color: Theme.of(context).primaryColor),
              title: Text(
                doc.label,
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
              subtitle: Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: verified ? Colors.green : Colors.orange,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        verified ? '검증 완료' : '검증 필요',
                        style: const TextStyle(color: Colors.white, fontSize: 12),
                      ),
                    ),
                  ],
                ),
              ),
              trailing: const Icon(Icons.chevron_right),
              onTap: () async {
                final result = await Navigator.of(context).push<String>(
                  MaterialPageRoute(
                    builder: (_) => VerificationFlowScreen(
                      type: doc.type,
                      label: doc.label,
                    ),
                  ),
                );
                // 결과에 따라 상태 업데이트 (VALID일 때만 완료, 나머지는 미완료)
                if (result != null) {
                  _setVerified(doc.type, result == 'VALID');
                }
              },
            ),
          );
        },
      ),
    );
  }
}

class _DocType {
  final String type;
  final String label;
  final IconData icon;

  const _DocType(this.type, this.label, this.icon);
}
