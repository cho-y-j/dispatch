import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../widgets/terms_dialog.dart';
import 'home_screen.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _scrollController = ScrollController();

  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();

  final _emailFocus = FocusNode();
  final _passwordFocus = FocusNode();
  final _confirmPasswordFocus = FocusNode();
  final _nameFocus = FocusNode();
  final _phoneFocus = FocusNode();

  final _emailKey = GlobalKey();
  final _passwordKey = GlobalKey();
  final _confirmPasswordKey = GlobalKey();
  final _nameKey = GlobalKey();
  final _phoneKey = GlobalKey();
  final _consentKey = GlobalKey();

  String? _accountType; // 'SKY' or 'RENTAL'

  bool _obscurePassword = true;
  bool _allConsent = false;
  bool _termsConsent = false;
  bool _privacyConsent = false;
  bool _locationConsent = false;
  bool _thirdPartyConsent = false;
  bool _marketingConsent = false;

  bool get _requiredConsentsChecked =>
      _termsConsent && _privacyConsent && _locationConsent && _thirdPartyConsent;

  void _toggleAllConsent(bool? value) {
    FocusScope.of(context).unfocus();
    setState(() {
      _allConsent = value ?? false;
      _termsConsent = _allConsent;
      _privacyConsent = _allConsent;
      _locationConsent = _allConsent;
      _thirdPartyConsent = _allConsent;
      _marketingConsent = _allConsent;
    });
  }

  void _updateAllConsentState() {
    setState(() {
      _allConsent = _termsConsent && _privacyConsent && _locationConsent && _thirdPartyConsent && _marketingConsent;
    });
  }

  void _focusAndScroll(FocusNode focus, GlobalKey key) {
    focus.requestFocus();
    Future.delayed(const Duration(milliseconds: 350), () {
      if (key.currentContext != null) {
        Scrollable.ensureVisible(
          key.currentContext!,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeInOut,
          alignmentPolicy: ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
        );
      }
    });
  }

  void _scrollTo(GlobalKey key) {
    Future.delayed(const Duration(milliseconds: 350), () {
      if (key.currentContext != null) {
        Scrollable.ensureVisible(
          key.currentContext!,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeInOut,
        );
      }
    });
  }

  @override
  void dispose() {
    _scrollController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    _nameController.dispose();
    _phoneController.dispose();
    _emailFocus.dispose();
    _passwordFocus.dispose();
    _confirmPasswordFocus.dispose();
    _nameFocus.dispose();
    _phoneFocus.dispose();
    super.dispose();
  }

  Future<void> _register() async {
    if (_accountType == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('장비 유형을 선택해주세요')),
      );
      return;
    }

    if (!_formKey.currentState!.validate()) return;

    if (!_requiredConsentsChecked) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('필수 약관에 모두 동의해주세요')),
      );
      _scrollTo(_consentKey);
      return;
    }

    final authProvider = context.read<AuthProvider>();
    final success = await authProvider.register(
      email: _emailController.text.trim(),
      password: _passwordController.text,
      name: _nameController.text.trim(),
      phone: _phoneController.text.trim(),
      accountType: _accountType,
      termsConsent: _termsConsent,
      privacyConsent: _privacyConsent,
      locationConsent: _locationConsent,
      thirdPartyConsent: _thirdPartyConsent,
      marketingConsent: _marketingConsent,
    );

    if (success && mounted) {
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const HomeScreen()),
        (route) => false,
      );
    } else if (mounted && authProvider.error != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(authProvider.error!)),
      );
    }
  }

  Widget _buildConsentItem({
    required bool value,
    required String label,
    required TermsType termsType,
    required ValueChanged<bool?> onChanged,
    bool isOptional = false,
  }) {
    return Row(
      children: [
        Expanded(
          child: CheckboxListTile(
            value: value,
            onChanged: onChanged,
            title: Text(label, style: TextStyle(fontSize: 13, color: isOptional ? Colors.grey : null)),
            controlAffinity: ListTileControlAffinity.leading,
            dense: true,
          ),
        ),
        Padding(
          padding: const EdgeInsets.only(right: 8),
          child: GestureDetector(
            onTap: () => TermsDialog.show(context, termsType),
            child: const Text('보기', style: TextStyle(fontSize: 12, color: Colors.blue, decoration: TextDecoration.underline)),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('회원가입'),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          controller: _scrollController,
          padding: const EdgeInsets.all(24),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // 장비 유형 선택
                const Text(
                  '장비 유형 선택',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: _AccountTypeCard(
                        icon: Icons.fire_truck,
                        label: '고소작업차',
                        subtitle: 'SKY',
                        selected: _accountType == 'SKY',
                        onTap: () => setState(() => _accountType = 'SKY'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _AccountTypeCard(
                        icon: Icons.inventory_2,
                        label: '고소작업대',
                        subtitle: 'RENTAL',
                        selected: _accountType == 'RENTAL',
                        onTap: () => setState(() => _accountType = 'RENTAL'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 24),

                // 이메일
                TextFormField(
                  key: _emailKey,
                  controller: _emailController,
                  focusNode: _emailFocus,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  onFieldSubmitted: (_) => _focusAndScroll(_passwordFocus, _passwordKey),
                  decoration: const InputDecoration(
                    labelText: '이메일',
                    prefixIcon: Icon(Icons.email),
                    border: OutlineInputBorder(),
                  ),
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return '이메일을 입력해주세요';
                    }
                    if (!value.contains('@')) {
                      return '올바른 이메일 형식이 아닙니다';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),

                // 비밀번호
                TextFormField(
                  key: _passwordKey,
                  controller: _passwordController,
                  focusNode: _passwordFocus,
                  obscureText: _obscurePassword,
                  textInputAction: TextInputAction.next,
                  onFieldSubmitted: (_) => _focusAndScroll(_confirmPasswordFocus, _confirmPasswordKey),
                  decoration: InputDecoration(
                    labelText: '비밀번호',
                    prefixIcon: const Icon(Icons.lock),
                    border: const OutlineInputBorder(),
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscurePassword ? Icons.visibility : Icons.visibility_off,
                      ),
                      onPressed: () {
                        setState(() => _obscurePassword = !_obscurePassword);
                      },
                    ),
                  ),
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return '비밀번호를 입력해주세요';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),

                // 비밀번호 확인
                TextFormField(
                  key: _confirmPasswordKey,
                  controller: _confirmPasswordController,
                  focusNode: _confirmPasswordFocus,
                  obscureText: true,
                  textInputAction: TextInputAction.next,
                  onFieldSubmitted: (_) => _focusAndScroll(_nameFocus, _nameKey),
                  decoration: const InputDecoration(
                    labelText: '비밀번호 확인',
                    prefixIcon: Icon(Icons.lock_outline),
                    border: OutlineInputBorder(),
                  ),
                  validator: (value) {
                    if (value != _passwordController.text) {
                      return '비밀번호가 일치하지 않습니다';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),

                // 이름
                TextFormField(
                  key: _nameKey,
                  controller: _nameController,
                  focusNode: _nameFocus,
                  textInputAction: TextInputAction.next,
                  onFieldSubmitted: (_) => _focusAndScroll(_phoneFocus, _phoneKey),
                  decoration: const InputDecoration(
                    labelText: '이름',
                    prefixIcon: Icon(Icons.person),
                    border: OutlineInputBorder(),
                  ),
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return '이름을 입력해주세요';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),

                // 전화번호 (자동 하이픈)
                TextFormField(
                  key: _phoneKey,
                  controller: _phoneController,
                  focusNode: _phoneFocus,
                  keyboardType: TextInputType.phone,
                  textInputAction: TextInputAction.done,
                  onFieldSubmitted: (_) {
                    _phoneFocus.unfocus();
                    _scrollTo(_consentKey);
                  },
                  onChanged: (value) {
                    final digits = value.replaceAll('-', '');
                    if (digits.length > 11) return;
                    String formatted = digits;
                    if (digits.length > 3 && digits.length <= 7) {
                      formatted = '${digits.substring(0, 3)}-${digits.substring(3)}';
                    } else if (digits.length > 7) {
                      formatted = '${digits.substring(0, 3)}-${digits.substring(3, 7)}-${digits.substring(7)}';
                    }
                    if (formatted != value) {
                      _phoneController.value = TextEditingValue(
                        text: formatted,
                        selection: TextSelection.collapsed(offset: formatted.length),
                      );
                    }
                  },
                  decoration: const InputDecoration(
                    labelText: '전화번호',
                    prefixIcon: Icon(Icons.phone),
                    border: OutlineInputBorder(),
                    hintText: '010-1234-5678',
                  ),
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return '전화번호를 입력해주세요';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 24),

                // 약관 동의
                Container(
                  key: _consentKey,
                  decoration: BoxDecoration(
                    border: Border.all(color: Colors.grey.shade300),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Column(
                    children: [
                      CheckboxListTile(
                        value: _allConsent,
                        onChanged: _toggleAllConsent,
                        title: const Text('전체 동의', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                        controlAffinity: ListTileControlAffinity.leading,
                        dense: true,
                      ),
                      const Divider(height: 1),
                      _buildConsentItem(
                        value: _termsConsent,
                        label: '[필수] 서비스 이용약관 동의',
                        termsType: TermsType.terms,
                        onChanged: (v) { setState(() => _termsConsent = v ?? false); _updateAllConsentState(); },
                      ),
                      _buildConsentItem(
                        value: _privacyConsent,
                        label: '[필수] 개인정보 수집 및 이용 동의',
                        termsType: TermsType.privacy,
                        onChanged: (v) { setState(() => _privacyConsent = v ?? false); _updateAllConsentState(); },
                      ),
                      _buildConsentItem(
                        value: _locationConsent,
                        label: '[필수] 위치기반서비스 이용약관 동의',
                        termsType: TermsType.location,
                        onChanged: (v) { setState(() => _locationConsent = v ?? false); _updateAllConsentState(); },
                      ),
                      _buildConsentItem(
                        value: _thirdPartyConsent,
                        label: '[필수] 개인정보 제3자 제공 동의',
                        termsType: TermsType.thirdParty,
                        onChanged: (v) { setState(() => _thirdPartyConsent = v ?? false); _updateAllConsentState(); },
                      ),
                      _buildConsentItem(
                        value: _marketingConsent,
                        label: '[선택] 마케팅 정보 수신 동의',
                        termsType: TermsType.marketing,
                        onChanged: (v) { setState(() => _marketingConsent = v ?? false); _updateAllConsentState(); },
                        isOptional: true,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),

                // 회원가입 버튼
                Consumer<AuthProvider>(
                  builder: (context, auth, child) {
                    return ElevatedButton(
                      onPressed: auth.isLoading ? null : _register,
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 16),
                      ),
                      child: auth.isLoading
                          ? const SizedBox(
                              height: 20,
                              width: 20,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Text(
                              '회원가입',
                              style: TextStyle(fontSize: 16),
                            ),
                    );
                  },
                ),
                const SizedBox(height: 16),
                const Text(
                  '* 회원가입 후 장비 공급사 등록 및 서류 제출이 필요합니다.',
                  style: TextStyle(color: Colors.grey, fontSize: 12),
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _AccountTypeCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  const _AccountTypeCard({
    required this.icon,
    required this.label,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final color = selected ? Theme.of(context).primaryColor : Colors.grey.shade400;
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 12),
        decoration: BoxDecoration(
          border: Border.all(color: color, width: selected ? 2 : 1),
          borderRadius: BorderRadius.circular(12),
          color: selected ? color.withValues(alpha: 0.05) : null,
        ),
        child: Column(
          children: [
            Icon(icon, size: 36, color: color),
            const SizedBox(height: 8),
            Text(
              label,
              style: TextStyle(
                fontSize: 15,
                fontWeight: selected ? FontWeight.bold : FontWeight.w500,
                color: selected ? color : Colors.black87,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              subtitle,
              style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
            ),
          ],
        ),
      ),
    );
  }
}
