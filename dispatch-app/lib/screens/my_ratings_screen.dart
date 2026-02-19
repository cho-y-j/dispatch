import 'package:flutter/material.dart';
import '../services/api_service.dart';

class MyRatingsScreen extends StatefulWidget {
  const MyRatingsScreen({super.key});

  @override
  State<MyRatingsScreen> createState() => _MyRatingsScreenState();
}

class _MyRatingsScreenState extends State<MyRatingsScreen> {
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
      // 내 평가 목록과 요약 정보 동시 조회
      final results = await Future.wait([
        _apiService.getMyRatings(),
        _apiService.getMyRatingSummary(),
      ]);

      final ratingsResponse = results[0];
      final summaryResponse = results[1];

      if (!mounted) return;
      if (ratingsResponse.data['success']) {
        setState(() {
          _ratings = ratingsResponse.data['data'] ?? [];
        });
      } else {
        setState(() {
          _error = ratingsResponse.data['message'] ?? '평가 목록을 불러오지 못했습니다';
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
        title: const Text('내 평가'),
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
                    const SizedBox(height: 8),
                    const Text(
                      '배차를 완료하면 평가를 받을 수 있습니다',
                      style: TextStyle(color: Colors.grey),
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
    final avgRating = _summary!['overallAverageRating'] ?? 0.0;
    final totalCount = _summary!['totalRatingCount'] ?? 0;

    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [Colors.amber[600]!, Colors.orange[400]!],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.amber.withOpacity(0.3),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          const Text(
            '나의 평균 평점',
            style: TextStyle(
              color: Colors.white,
              fontSize: 14,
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
    final updatedAt = rating['updatedAt'] as String?;

    String dateStr = '';
    if (createdAt != null) {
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
            // 수정됨 표시
            if (updatedAt != null && updatedAt != createdAt)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  '(수정됨)',
                  style: TextStyle(
                    color: Colors.grey[400],
                    fontSize: 11,
                    fontStyle: FontStyle.italic,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
