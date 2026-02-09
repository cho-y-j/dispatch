class User {
  final int id;
  final String email;
  final String name;
  final String phone;
  final UserRole role;
  final UserStatus status;
  final OrgRole? orgRole;
  final DriverGroup? driverGroup;

  User({
    required this.id,
    required this.email,
    required this.name,
    required this.phone,
    required this.role,
    required this.status,
    this.orgRole,
    this.driverGroup,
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
      orgRole: json['orgRole'] != null
          ? OrgRole.values.firstWhere(
              (e) => e.name == json['orgRole'],
              orElse: () => OrgRole.SUB,
            )
          : null,
      driverGroup: json['driverGroup'] != null
          ? DriverGroup.fromJson(json['driverGroup'])
          : null,
    );
  }

  bool get isApproved => status == UserStatus.APPROVED;
  bool get isPending => status == UserStatus.PENDING;
  bool get isDriver => role == UserRole.DRIVER;
  bool get isCompany => role == UserRole.COMPANY;
  bool get isAdmin => role == UserRole.ADMIN;
  bool get isMaster => orgRole == OrgRole.MASTER;

  String get orgRoleText {
    switch (orgRole) {
      case OrgRole.MASTER:
        return '마스터';
      case OrgRole.SUB:
        return '서브';
      default:
        return '';
    }
  }
}

class DriverGroup {
  final int id;
  final String name;
  final int? masterDriverId;
  final String? masterDriverName;

  DriverGroup({
    required this.id,
    required this.name,
    this.masterDriverId,
    this.masterDriverName,
  });

  factory DriverGroup.fromJson(Map<String, dynamic> json) {
    return DriverGroup(
      id: json['id'],
      name: json['name'],
      masterDriverId: json['masterDriverId'],
      masterDriverName: json['masterDriverName'],
    );
  }
}

enum UserRole { DRIVER, COMPANY, STAFF, ADMIN }
enum UserStatus { PENDING, APPROVED, REJECTED, SUSPENDED }
enum OrgRole { MASTER, SUB }
