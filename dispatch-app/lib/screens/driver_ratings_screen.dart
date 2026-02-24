import 'package:flutter/material.dart';
import '../services/api_service.dart';

/// 특정 장비 공급사의 평가 내역을 보여주는 화면
/// 다른 사람이 장비 공급사의 평가를 조회할 때 사용
class DriverRatingsScreen extends StatefulWidget {
  final int driverId;
  final String driverName;
  final int? companyId; // 설치 협력사 ID (내 설치 협력사 평가만 보기 위해)

  const DriverRatingsScreen({
    super.key,
    required this.driverId,
    required this.driverName,
    this.companyId,
  });

  @override
  State<DriverRatingsScreen> createState() => _DriverRatingsScreenState();
}

class _DriverRatingsScreenState extends State<DriverRatingsScreen> {
  final ApiService _apiService = ApiService();
  List<dynamic> _ratings = [];
  Map<String, dynamic>? _summary;
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadRatings();
  }

  Future<void> _loadRatings() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final results = await Future.wait([
        _apiService.getDriverRatings(widget.driverId),
        _apiService.getDriverRatingSummary(widget.driverId, companyId: widget.companyId),
      ]);

      final ratingsResponse = results[0];
      final summaryResponse = results[1];

      if (!mounted) return;
      if (ratingsResponse.data['success']) {
        setState(() {
          _ratings = ratingsResponse.data['data'] ?? [];
        });
      }

      if (summaryResponse.data['success']) {
        setState(() {
          _summary = summaryResponse.data['data'];
        });
      }
    } catch (e) {
      setState(() {
        _error = '평가 목록을 불러오지 못했습니다';
      });
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('${widget.driverName} 장비 공급사 평가'),
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(_error!, style: const TextStyle(color: Colors.red)),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: _loadRatings,
              child: const Text('다시 시도'),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadRatings,
      child: CustomScrollView(
        slivers: [
          // 요약 정보
          if (_summary != null)
            SliverToBoxAdapter(
              child: _buildSummaryCard(),
            ),
          // 평가 목록
          if (_ratings.isEmpty)
            SliverFillRemaining(
              child: Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.star_border, size: 80, color: Colors.grey[300]),
                    const SizedBox(height: 16),
                    const Text(
                      '아직 받은 평가가 없습니다',
                      style: TextStyle(
                        fontSize: 18,
                        color: Colors.grey,
                      ),
                    ),
                  ],
                ),
              ),
            )
          else
            SliverPadding(
              padding: const EdgeInsets.all(16),
              sliver: SliverList(
                delegate: SliverChildBuilderDelegate(
                  (context, index) {
                    final rating = _ratings[index];
                    return _RatingCard(rating: rating);
                  },
                  childCount: _ratings.length,
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildSummaryCard() {
    final avgRating = (_summary!['overallAverageRating'] ?? 0.0) as num;
    final totalCount = _summary!['totalRatingCount'] ?? 0;
    final companyAvg = _summary!['companyAverageRating'] as num?;
    final companyCount = _summary!['companyRatingCount'] as int?;

    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [Colors.blue[600]!, Colors.blue[400]!],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.blue.withOpacity(0.3),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          Text(
            '${widget.driverName} 장비 공급사',
            style: const TextStyle(
              color: Colors.white,
              fontSize: 16,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.star, color: Colors.white, size: 40),
              const SizedBox(width: 8),
              Text(
                avgRating.toStringAsFixed(1),
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 48,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(5, (index) {
              final starValue = index + 1;
              if (avgRating >= starValue) {
                return const Icon(Icons.star, color: Colors.white, size: 24);
              } else if (avgRating >= starValue - 0.5) {
                return const Icon(Icons.star_half, color: Colors.white, size: 24);
              } else {
                return const Icon(Icons.star_border, color: Colors.white, size: 24);
              }
            }),
          ),
          const SizedBox(height: 8),
          Text(
            '총 $totalCount개의 평가',
            style: const TextStyle(
              color: Colors.white,
              fontSize: 14,
            ),
          ),
          // 설치 협력사별 평가 표시 (해당하는 경우)
          if (companyAvg != null && companyCount != null && companyCount > 0) ...[
            const Divider(color: Colors.white54, height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.business, color: Colors.white70, size: 16),
                const SizedBox(width: 4),
                Text(
                  '우리 설치 협력사: ${companyAvg.toStringAsFixed(1)}점 ($companyCount개)',
                  style: const TextStyle(
                    color: Colors.white70,
                    fontSize: 13,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _RatingCard extends StatelessWidget {
  final dynamic rating;

  const _RatingCard({required this.rating});

  @override
  Widget build(BuildContext context) {
    final ratingValue = rating['rating'] ?? 0;
    final comment = rating['comment'] as String?;
    final companyName = rating['companyName'] ?? '알 수 없음';
    final raterName = rating['raterName'] ?? '알 수 없음';
    final createdAt = rating['createdAt'] as String?;

    String dateStr = '';
    if (createdAt != null && createdAt.length >= 10) {
      dateStr = createdAt.substring(0, 10);
    }

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                // 별점
                Row(
                  children: List.generate(5, (index) {
                    return Icon(
                      index < ratingValue ? Icons.star : Icons.star_border,
                      color: Colors.amber,
                      size: 20,
                    );
                  }),
                ),
                const SizedBox(width: 8),
                Text(
                  '$ratingValue점',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                  ),
                ),
                const Spacer(),
                Text(
                  dateStr,
                  style: TextStyle(
                    color: Colors.grey[500],
                    fontSize: 12,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            // 평가자 정보
            Row(
              children: [
                Icon(Icons.business, size: 16, color: Colors.grey[600]),
                const SizedBox(width: 4),
                Text(
                  companyName,
                  style: TextStyle(
                    color: Colors.grey[700],
                    fontSize: 14,
                  ),
                ),
                const SizedBox(width: 12),
                Icon(Icons.person, size: 16, color: Colors.grey[600]),
                const SizedBox(width: 4),
                Text(
                  raterName,
                  style: TextStyle(
                    color: Colors.grey[700],
                    fontSize: 14,
                  ),
                ),
              ],
            ),
            // 코멘트
            if (comment != null && comment.isNotEmpty) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.grey[100],
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.format_quote, size: 16, color: Colors.grey[400]),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        comment,
                        style: TextStyle(
                          color: Colors.grey[800],
                          fontSize: 14,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
