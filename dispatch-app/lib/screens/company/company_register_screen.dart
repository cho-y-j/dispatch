import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../../config/app_config.dart';
import '../../providers/auth_provider.dart';
import '../../services/api_service.dart';
import '../../widgets/terms_dialog.dart';
import '../address_search_screen.dart';
import '../login_screen.dart';
import 'company_home_screen.dart';

class CompanyRegisterScreen extends StatefulWidget {
  const CompanyRegisterScreen({super.key});

  @override
  State<CompanyRegisterScreen> createState() => _CompanyRegisterScreenState();
}

class _CompanyRegisterScreenState extends State<CompanyRegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _scrollController = ScrollController();
  final ApiService _apiService = ApiService();

  int _currentStep = 0;
  bool _isLoading = false;
  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;

  // 약관 동의
  bool _allConsent = false;
  bool _termsConsent = false;
  bool _privacyConsent = false;
  bool _thirdPartyConsent = false;
  bool _marketingConsent = false;

  bool get _requiredConsentsChecked =>
      _termsConsent && _privacyConsent && _thirdPartyConsent;

  // Step 1: 회사 정보
  final _companyNameController = TextEditingController();
  final _businessNumberController = TextEditingController();
  final _representativeController = TextEditingController();
  final _addressController = TextEditingController();
  final _addressDetailController = TextEditingController();
  // 회사 전화번호 3칸
  final _phoneAreaController = TextEditingController();
  final _phoneMidController = TextEditingController();
  final _phoneLastController = TextEditingController();

  // Step 1: FocusNodes
  final _companyNameFocus = FocusNode();
  final _businessNumberFocus = FocusNode();
  final _representativeFocus = FocusNode();
  final _addressDetailFocus = FocusNode();
  final _phoneAreaFocus = FocusNode();
  final _phoneMidFocus = FocusNode();
  final _phoneLastFocus = FocusNode();

  // Step 1: GlobalKeys
  final _companyNameKey = GlobalKey();
  final _businessNumberKey = GlobalKey();
  final _representativeKey = GlobalKey();
  final _addressKey = GlobalKey();
  final _addressDetailKey = GlobalKey();
  final _companyPhoneKey = GlobalKey();

  // Step 2: 담당자 + 계정 정보
  final _contactNameController = TextEditingController();
  final _contactEmailController = TextEditingController();
  final _contactPhoneController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  // Step 2: FocusNodes
  final _contactNameFocus = FocusNode();
  final _contactEmailFocus = FocusNode();
  final _contactPhoneFocus = FocusNode();
  final _passwordFocus = FocusNode();
  final _confirmPasswordFocus = FocusNode();

  // Step 2: GlobalKeys
  final _contactNameKey = GlobalKey();
  final _contactEmailKey = GlobalKey();
  final _contactPhoneKey = GlobalKey();
  final _passwordKey = GlobalKey();
  final _confirmPasswordKey = GlobalKey();
  final _consentKey = GlobalKey();

  @override
  void initState() {
    super.initState();
    // 각 필드 포커스 시 → 현재 필드를 화면 상단 1/3에 배치 (아래 다음 필드 보임)
    for (final pair in [
      [_businessNumberFocus, _businessNumberKey],
      [_representativeFocus, _representativeKey],
      [_addressDetailFocus, _addressDetailKey],
      [_phoneAreaFocus, _companyPhoneKey],
      [_phoneMidFocus, _companyPhoneKey],
      [_phoneLastFocus, _companyPhoneKey],
      [_contactNameFocus, _contactNameKey],
      [_contactEmailFocus, _contactEmailKey],
      [_contactPhoneFocus, _contactPhoneKey],
      [_passwordFocus, _passwordKey],
      [_confirmPasswordFocus, _confirmPasswordKey],
    ]) {
      _addAutoScroll(pair[0] as FocusNode, pair[1] as GlobalKey);
    }
  }

  void _addAutoScroll(FocusNode focus, GlobalKey key) {
    focus.addListener(() {
      if (focus.hasFocus) {
        Future.delayed(const Duration(milliseconds: 400), () {
          if (!mounted || key.currentContext == null) return;
          Scrollable.ensureVisible(
            key.currentContext!,
            alignment: 0.3, // 화면 위에서 30% 지점에 배치 → 아래 여유 공간
            duration: const Duration(milliseconds: 300),
            curve: Curves.easeInOut,
          );
        });
      }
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

  void _toggleAllConsent(bool? value) {
    FocusScope.of(context).unfocus();
    setState(() {
      _allConsent = value ?? false;
      _termsConsent = _allConsent;
      _privacyConsent = _allConsent;
      _thirdPartyConsent = _allConsent;
      _marketingConsent = _allConsent;
    });
  }

  void _updateAllConsentState() {
    setState(() {
      _allConsent = _termsConsent && _privacyConsent && _thirdPartyConsent && _marketingConsent;
    });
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
  void dispose() {
    _scrollController.dispose();
    _companyNameController.dispose();
    _businessNumberController.dispose();
    _representativeController.dispose();
    _addressController.dispose();
    _addressDetailController.dispose();
    _phoneAreaController.dispose();
    _phoneMidController.dispose();
    _phoneLastController.dispose();
    _contactNameController.dispose();
    _contactEmailController.dispose();
    _contactPhoneController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    _companyNameFocus.dispose();
    _businessNumberFocus.dispose();
    _representativeFocus.dispose();
    _addressDetailFocus.dispose();
    _phoneAreaFocus.dispose();
    _phoneMidFocus.dispose();
    _phoneLastFocus.dispose();
    _contactNameFocus.dispose();
    _contactEmailFocus.dispose();
    _contactPhoneFocus.dispose();
    _passwordFocus.dispose();
    _confirmPasswordFocus.dispose();
    super.dispose();
  }

  bool _validateStep1() {
    if (_companyNameController.text.trim().isEmpty) {
      _showError('회사명을 입력해주세요.');
      _focusAndScroll(_companyNameFocus, _companyNameKey);
      return false;
    }
    final bizNum = _businessNumberController.text.replaceAll('-', '').trim();
    if (bizNum.isNotEmpty && bizNum.length != 10) {
      _showError('사업자번호는 10자리로 입력해주세요.');
      _focusAndScroll(_businessNumberFocus, _businessNumberKey);
      return false;
    }
    if (_representativeController.text.trim().isEmpty) {
      _showError('대표자명을 입력해주세요.');
      _focusAndScroll(_representativeFocus, _representativeKey);
      return false;
    }
    return true;
  }

  bool _validateStep2() {
    if (_contactNameController.text.trim().isEmpty) {
      _showError('담당자 이름을 입력해주세요.');
      _focusAndScroll(_contactNameFocus, _contactNameKey);
      return false;
    }
    if (_contactEmailController.text.trim().isEmpty) {
      _showError('담당자 이메일을 입력해주세요.');
      _focusAndScroll(_contactEmailFocus, _contactEmailKey);
      return false;
    }
    if (!_contactEmailController.text.contains('@')) {
      _showError('올바른 이메일 형식이 아닙니다.');
      _focusAndScroll(_contactEmailFocus, _contactEmailKey);
      return false;
    }
    if (_contactPhoneController.text.trim().isEmpty) {
      _showError('담당자 전화번호를 입력해주세요.');
      _focusAndScroll(_contactPhoneFocus, _contactPhoneKey);
      return false;
    }
    if (_passwordController.text.isEmpty) {
      _showError('비밀번호를 입력해주세요.');
      _focusAndScroll(_passwordFocus, _passwordKey);
      return false;
    }
    if (_passwordController.text != _confirmPasswordController.text) {
      _showError('비밀번호가 일치하지 않습니다.');
      _focusAndScroll(_confirmPasswordFocus, _confirmPasswordKey);
      return false;
    }
    if (!_requiredConsentsChecked) {
      _showError('필수 약관에 모두 동의해주세요.');
      _scrollTo(_consentKey);
      return false;
    }
    return true;
  }

  void _showError(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: Colors.red),
    );
  }

  void _nextStep() {
    if (_currentStep == 0) {
      if (_validateStep1()) {
        setState(() => _currentStep = 1);
        // 스텝 전환 후 스크롤 최상단 + 첫 필드 포커스
        WidgetsBinding.instance.addPostFrameCallback((_) {
          _scrollController.jumpTo(0);
          _focusAndScroll(_contactNameFocus, _contactNameKey);
        });
      }
    } else {
      if (_validateStep2()) {
        _submit();
      }
    }
  }

  void _previousStep() {
    if (_currentStep > 0) {
      setState(() => _currentStep--);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _scrollController.jumpTo(0);
      });
    }
  }

  Future<void> _submit() async {
    setState(() => _isLoading = true);

    try {
      final response = await _apiService.registerCompany(
        name: _companyNameController.text.trim(),
        businessNumber: _businessNumberController.text.replaceAll('-', '').trim(),
        representative: _representativeController.text.trim(),
        address: _addressController.text.trim().isNotEmpty
            ? '${_addressController.text.trim()} ${_addressDetailController.text.trim()}'.trim()
            : null,
        phone: _phoneAreaController.text.trim().isNotEmpty
            ? '${_phoneAreaController.text.trim()}-${_phoneMidController.text.trim()}-${_phoneLastController.text.trim()}'
            : null,
        contactName: _contactNameController.text.trim(),
        contactEmail: _contactEmailController.text.trim(),
        contactPhone: _contactPhoneController.text.trim(),
        password: _passwordController.text,
        termsConsent: _termsConsent,
        privacyConsent: _privacyConsent,
        thirdPartyConsent: _thirdPartyConsent,
        marketingConsent: _marketingConsent,
      );

      if (response.data['success'] && mounted) {
        final authProvider = context.read<AuthProvider>();
        final loginSuccess = await authProvider.login(
          email: _contactEmailController.text.trim(),
          password: _passwordController.text,
        );
        if (mounted) {
          if (loginSuccess) {
            Navigator.of(context).pushAndRemoveUntil(
              MaterialPageRoute(builder: (_) => const CompanyHomeScreen()),
              (route) => false,
            );
          } else {
            _showSuccessDialog();
          }
        }
      } else if (mounted) {
        _showError(response.data['message'] ?? '회원가입에 실패했습니다.');
      }
    } catch (e) {
      if (mounted) {
        String msg = '회원가입 중 오류가 발생했습니다';
        if (e is DioException && e.response?.data is Map && e.response!.data['message'] != null) {
          msg = e.response!.data['message'];
        }
        _showError(msg);
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  void _showSuccessDialog() {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.check_circle, size: 64, color: Colors.green[600]),
            const SizedBox(height: 16),
            const Text(
              '가입 신청 완료',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            const Text(
              '관리자 승인 후 로그인이 가능합니다.\n승인 완료 시 알림을 보내드립니다.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Colors.grey),
            ),
          ],
        ),
        actions: [
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: () {
                Navigator.of(context).pop();
                Navigator.of(context).pushReplacement(
                  MaterialPageRoute(builder: (_) => const LoginScreen()),
                );
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.orange[600],
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 12),
              ),
              child: const Text('로그인 페이지로 이동'),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(AppConfig.isSk ? '회사 등록' : '설치 협력사 회원가입'),
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                controller: _scrollController,
                padding: const EdgeInsets.all(24),
                child: Form(
                  key: _formKey,
                  child: _currentStep == 0 ? _buildStep1() : _buildStep2(),
                ),
              ),
            ),
            _buildNavigationButtons(),
          ],
        ),
      ),
    );
  }

  Widget _buildStep1() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          '회사 정보',
          style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 8),
        Text(
          '회사 정보를 입력해주세요.',
          style: TextStyle(color: Colors.grey[600]),
        ),
        const SizedBox(height: 24),

        TextFormField(
          key: _companyNameKey,
          controller: _companyNameController,
          focusNode: _companyNameFocus,
          textInputAction: TextInputAction.next,
          onFieldSubmitted: (_) => _focusAndScroll(_businessNumberFocus, _businessNumberKey),
          decoration: const InputDecoration(
            labelText: '회사명 *',
            hintText: '(주)회사명',
            prefixIcon: Icon(Icons.business),
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 16),

        TextFormField(
          key: _businessNumberKey,
          controller: _businessNumberController,
          focusNode: _businessNumberFocus,
          keyboardType: const TextInputType.numberWithOptions(signed: false, decimal: false),
          inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9\-]'))],
          maxLength: 12,
          textInputAction: TextInputAction.next,
          onFieldSubmitted: (_) => _focusAndScroll(_representativeFocus, _representativeKey),
          onChanged: (value) {
            final digits = value.replaceAll('-', '');
            if (digits.length > 10) return;
            String formatted = digits;
            if (digits.length > 3) {
              formatted = '${digits.substring(0, 3)}-${digits.substring(3)}';
            }
            if (digits.length > 5) {
              formatted = '${digits.substring(0, 3)}-${digits.substring(3, 5)}-${digits.substring(5)}';
            }
            if (formatted != value) {
              _businessNumberController.value = TextEditingValue(
                text: formatted,
                selection: TextSelection.collapsed(offset: formatted.length),
              );
            }
          },
          decoration: const InputDecoration(
            labelText: '사업자번호',
            hintText: '123-45-67890',
            prefixIcon: Icon(Icons.badge),
            border: OutlineInputBorder(),
            counterText: '',
          ),
        ),
        const SizedBox(height: 16),

        TextFormField(
          key: _representativeKey,
          controller: _representativeController,
          focusNode: _representativeFocus,
          textInputAction: TextInputAction.next,
          onFieldSubmitted: (_) {
            // 주소는 readOnly이므로 상세주소로 이동
            _focusAndScroll(_addressDetailFocus, _addressDetailKey);
          },
          decoration: const InputDecoration(
            labelText: '대표자명 *',
            hintText: '홍길동',
            prefixIcon: Icon(Icons.person),
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 16),

        TextFormField(
          key: _addressKey,
          controller: _addressController,
          readOnly: true,
          onTap: () async {
            final result = await Navigator.push<AddressSearchResult>(
              context,
              MaterialPageRoute(builder: (_) => const AddressSearchScreen()),
            );
            if (result != null) {
              setState(() {
                _addressController.text = result.address;
              });
              // 주소 선택 후 상세주소로 자동 이동
              _focusAndScroll(_addressDetailFocus, _addressDetailKey);
            }
          },
          decoration: const InputDecoration(
            labelText: '회사 주소',
            hintText: '탭하여 주소 검색',
            prefixIcon: Icon(Icons.location_on),
            suffixIcon: Icon(Icons.search),
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),

        TextFormField(
          key: _addressDetailKey,
          controller: _addressDetailController,
          focusNode: _addressDetailFocus,
          textInputAction: TextInputAction.next,
          onFieldSubmitted: (_) => _focusAndScroll(_phoneAreaFocus, _companyPhoneKey),
          decoration: const InputDecoration(
            labelText: '상세주소',
            hintText: '동/호수 등 상세주소 입력',
            prefixIcon: Icon(Icons.apartment),
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 16),

        // 회사 전화번호 3칸
        Column(
          key: _companyPhoneKey,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.phone, color: Colors.grey, size: 20),
                const SizedBox(width: 8),
                Text('회사 전화번호', style: TextStyle(fontSize: 14, color: Colors.grey[700])),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                // 지역번호
                SizedBox(
                  width: 80,
                  child: TextFormField(
                    controller: _phoneAreaController,
                    focusNode: _phoneAreaFocus,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    maxLength: 4,
                    textAlign: TextAlign.center,
                    textInputAction: TextInputAction.next,
                    onChanged: (v) {
                      // 02는 2자리, 나머지는 3자리에서 자동 이동
                      if ((v == '02') || (v.length == 3 && v != '02')) {
                        _phoneMidFocus.requestFocus();
                      }
                    },
                    decoration: const InputDecoration(
                      hintText: '02',
                      counterText: '',
                      border: OutlineInputBorder(),
                      contentPadding: EdgeInsets.symmetric(horizontal: 8, vertical: 14),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: Text('-', style: TextStyle(fontSize: 20, color: Colors.grey[400])),
                ),
                // 중간번호
                Expanded(
                  child: TextFormField(
                    controller: _phoneMidController,
                    focusNode: _phoneMidFocus,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    maxLength: 4,
                    textAlign: TextAlign.center,
                    textInputAction: TextInputAction.next,
                    onChanged: (v) {
                      final isSeoul = _phoneAreaController.text == '02';
                      final maxMid = isSeoul ? 4 : 3;
                      if (v.length >= maxMid) {
                        _phoneMidController.text = v.substring(0, maxMid);
                        _phoneMidController.selection = TextSelection.collapsed(offset: maxMid);
                        _phoneLastFocus.requestFocus();
                      }
                    },
                    decoration: InputDecoration(
                      hintText: _phoneAreaController.text == '02' ? '1234' : '123',
                      counterText: '',
                      border: OutlineInputBorder(),
                      contentPadding: EdgeInsets.symmetric(horizontal: 8, vertical: 14),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: Text('-', style: TextStyle(fontSize: 20, color: Colors.grey[400])),
                ),
                // 끝번호
                Expanded(
                  child: TextFormField(
                    controller: _phoneLastController,
                    focusNode: _phoneLastFocus,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    maxLength: 4,
                    textAlign: TextAlign.center,
                    textInputAction: TextInputAction.done,
                    onFieldSubmitted: (_) {
                      _phoneLastFocus.unfocus();
                      _nextStep();
                    },
                    decoration: const InputDecoration(
                      hintText: '5678',
                      counterText: '',
                      border: OutlineInputBorder(),
                      contentPadding: EdgeInsets.symmetric(horizontal: 8, vertical: 14),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildStep2() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          '담당자 및 계정 정보',
          style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 8),
        Text(
          '담당자 정보와 로그인 비밀번호를 입력해주세요.',
          style: TextStyle(color: Colors.grey[600]),
        ),
        const SizedBox(height: 24),

        TextFormField(
          key: _contactNameKey,
          controller: _contactNameController,
          focusNode: _contactNameFocus,
          textInputAction: TextInputAction.next,
          onFieldSubmitted: (_) => _focusAndScroll(_contactEmailFocus, _contactEmailKey),
          decoration: const InputDecoration(
            labelText: '담당자 이름 *',
            hintText: '김담당',
            prefixIcon: Icon(Icons.person_outline),
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 16),

        TextFormField(
          key: _contactEmailKey,
          controller: _contactEmailController,
          focusNode: _contactEmailFocus,
          keyboardType: TextInputType.emailAddress,
          textInputAction: TextInputAction.next,
          onFieldSubmitted: (_) => _focusAndScroll(_contactPhoneFocus, _contactPhoneKey),
          decoration: const InputDecoration(
            labelText: '담당자 이메일 *',
            hintText: 'contact@company.com',
            prefixIcon: Icon(Icons.email),
            border: OutlineInputBorder(),
            helperText: '로그인 ID로 사용됩니다',
          ),
        ),
        const SizedBox(height: 16),

        TextFormField(
          key: _contactPhoneKey,
          controller: _contactPhoneController,
          focusNode: _contactPhoneFocus,
          keyboardType: TextInputType.phone,
          inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9\-]'))],
          maxLength: 13,
          textInputAction: TextInputAction.next,
          onFieldSubmitted: (_) => _focusAndScroll(_passwordFocus, _passwordKey),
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
              _contactPhoneController.value = TextEditingValue(
                text: formatted,
                selection: TextSelection.collapsed(offset: formatted.length),
              );
            }
          },
          decoration: const InputDecoration(
            labelText: '담당자 전화번호 *',
            hintText: '010-1234-5678',
            prefixIcon: Icon(Icons.phone_android),
            border: OutlineInputBorder(),
            counterText: '',
          ),
        ),
        const SizedBox(height: 24),

        const Divider(),
        const SizedBox(height: 16),

        TextFormField(
          key: _passwordKey,
          controller: _passwordController,
          focusNode: _passwordFocus,
          obscureText: _obscurePassword,
          textInputAction: TextInputAction.next,
          onFieldSubmitted: (_) => _focusAndScroll(_confirmPasswordFocus, _confirmPasswordKey),
          decoration: InputDecoration(
            labelText: '비밀번호 *',
            hintText: '비밀번호 입력',
            prefixIcon: const Icon(Icons.lock),
            border: const OutlineInputBorder(),
            suffixIcon: IconButton(
              icon: Icon(_obscurePassword ? Icons.visibility : Icons.visibility_off),
              onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
            ),
          ),
        ),
        const SizedBox(height: 16),

        TextFormField(
          key: _confirmPasswordKey,
          controller: _confirmPasswordController,
          focusNode: _confirmPasswordFocus,
          obscureText: _obscureConfirmPassword,
          textInputAction: TextInputAction.done,
          onFieldSubmitted: (_) {
            _confirmPasswordFocus.unfocus();
            _scrollTo(_consentKey);
          },
          decoration: InputDecoration(
            labelText: '비밀번호 확인 *',
            hintText: '비밀번호 재입력',
            prefixIcon: const Icon(Icons.lock_outline),
            border: const OutlineInputBorder(),
            suffixIcon: IconButton(
              icon: Icon(_obscureConfirmPassword ? Icons.visibility : Icons.visibility_off),
              onPressed: () => setState(() => _obscureConfirmPassword = !_obscureConfirmPassword),
            ),
          ),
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
        const SizedBox(height: 16),

        // 안내 문구
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.orange[50],
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.orange[200]!),
          ),
          child: Row(
            children: [
              Icon(Icons.info_outline, color: Colors.orange[700]),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  '회원가입 후 관리자 승인이 필요합니다.\n승인 완료 후 배차 등록이 가능합니다.',
                  style: TextStyle(
                    fontSize: 13,
                    color: Colors.orange[800],
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildNavigationButtons() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.grey.withOpacity(0.2),
            blurRadius: 4,
            offset: const Offset(0, -2),
          ),
        ],
      ),
      child: Row(
        children: [
          if (_currentStep > 0)
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _isLoading ? null : _previousStep,
                icon: const Icon(Icons.arrow_back),
                label: const Text('이전'),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
              ),
            ),
          if (_currentStep > 0) const SizedBox(width: 12),
          Expanded(
            flex: _currentStep > 0 ? 1 : 2,
            child: ElevatedButton(
              onPressed: _isLoading ? null : _nextStep,
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.orange[600],
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              child: _isLoading
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                      ),
                    )
                  : Text(
                      _currentStep == 0 ? '다음' : '가입 신청',
                      style: const TextStyle(fontSize: 16),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
