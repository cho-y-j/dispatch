class User {
  final int id;
  final String email;
  final String name;
  final String phone;
  final UserRole role;
  final UserStatus status;
  final String? profileImageUrl;
  final String? orgRole;      // 'MASTER' | 'SUB' | null
  final String? accountType;  // 'SKY' | 'RENTAL' | null

  User({
    required this.id,
    required this.email,
    required this.name,
    required this.phone,
    required this.role,
    required this.status,
    this.profileImageUrl,
    this.orgRole,
    this.accountType,
  });

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: json['id'],
      email: json['email'],
      name: json['name'],
      phone: json['phone'],
      role: UserRole.values.firstWhere(
        (e) => e.name == json['role'],
        orElse: () => UserRole.DRIVER,
      ),
      status: UserStatus.values.firstWhere(
        (e) => e.name == json['status'],
        orElse: () => UserStatus.PENDING,
      ),
      profileImageUrl: json['profileImageUrl'],
      orgRole: json['orgRole'],
      accountType: json['accountType'],
    );
  }

  User copyWith({
    String? profileImageUrl,
    String? orgRole,
    String? accountType,
  }) {
    return User(
      id: id,
      email: email,
      name: name,
      phone: phone,
      role: role,
      status: status,
      profileImageUrl: profileImageUrl ?? this.profileImageUrl,
      orgRole: orgRole ?? this.orgRole,
      accountType: accountType ?? this.accountType,
    );
  }

  bool get isApproved => status == UserStatus.APPROVED;
  bool get isPending => status == UserStatus.PENDING;
  bool get isDriver => role == UserRole.DRIVER;
  bool get isCompany => role == UserRole.COMPANY || role == UserRole.HEAD_OFFICE || role == UserRole.STAFF;
  bool get isAdmin => role == UserRole.ADMIN;
  bool get isMaster => orgRole == 'MASTER';
  bool get isRental => accountType == 'RENTAL';
}

enum UserRole { DRIVER, COMPANY, STAFF, ADMIN, HEAD_OFFICE }
enum UserStatus { PENDING, APPROVED, REJECTED, SUSPENDED }
