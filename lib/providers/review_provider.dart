import 'package:flutter/material.dart';
import '../models/product_review_model.dart';
import '../models/delivery_feedback_model.dart';
import '../services/review_service.dart';

class ReviewProvider extends ChangeNotifier {
  final ReviewService _reviewService = ReviewService();

  List<ProductReviewModel> _productReviews = [];
  List<DeliveryFeedbackModel> _deliveryFeedback = [];
  bool _isLoading = false;
  String? _error;

  List<ProductReviewModel> get productReviews => _productReviews;
  List<ProductReviewModel> get reviews => _productReviews; // Alias for widget compatibility
  List<DeliveryFeedbackModel> get deliveryFeedback => _deliveryFeedback;
  bool get isLoading => _isLoading;
  String? get error => _error;

  double get averageRating {
    if (_productReviews.isEmpty) return 0.0;
    final sum = _productReviews.fold<int>(0, (prev, element) => prev + element.rating);
    return sum / _productReviews.length;
  }

  Map<int, int> get ratingDistribution {
    final distribution = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0};
    for (var review in _productReviews) {
      if (distribution.containsKey(review.rating)) {
        distribution[review.rating] = distribution[review.rating]! + 1;
      }
    }
    return distribution;
  }

  Future<bool> submitProductReviews(List<ProductReviewModel> reviews) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final submitted = await _reviewService.submitProductReviews(reviews);
      _productReviews.addAll(submitted);
      _isLoading = false;
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<bool> submitReview(ProductReviewModel review) async {
    return submitProductReviews([review]);
  }

  Future<bool> fetchProductReviews(String productId, {int limit = 10, String sortBy = 'recent'}) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      _productReviews = await _reviewService.getProductReviews(
        productId: productId,
        limit: limit,
      );
      _isLoading = false;
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<bool> markAsHelpful(String productId, String reviewId) async {
    try {
      await _reviewService.markAsHelpful(reviewId);
      final index = _productReviews.indexWhere((r) => r.id == reviewId);
      if (index != -1) {
        _productReviews[index] = _productReviews[index].copyWith(
          helpfulCount: _productReviews[index].helpfulCount + 1,
        );
        notifyListeners();
      }
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> addOwnerResponse(String productId, String reviewId, String response) async {
    try {
      final updated = await _reviewService.addOwnerResponse(reviewId, response);
      final index = _productReviews.indexWhere((r) => r.id == reviewId);
      if (index != -1) {
        _productReviews[index] = updated;
        notifyListeners();
      }
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> submitDeliveryFeedback(DeliveryFeedbackModel feedback) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final submitted = await _reviewService.submitDeliveryFeedback(feedback);
      _deliveryFeedback.add(submitted);
      _isLoading = false;
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<bool> loadReviews({
    String? productId,
    int? rating,
    DateTime? dateFrom,
    DateTime? dateTo,
    bool? onlyFlagged,
  }) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      _productReviews = await _reviewService.getProductReviews(
        productId: productId,
        rating: rating,
        dateFrom: dateFrom,
        dateTo: dateTo,
        onlyFlagged: onlyFlagged,
      );
      _isLoading = false;
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<bool> loadOrderReviews(String orderId) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      _productReviews = await _reviewService.getOrderReviews(orderId);
      _isLoading = false;
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<bool> canReviewOrder(String orderId) async {
    try {
      return await _reviewService.canReviewOrder(orderId);
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> flagReview(dynamic arg1, dynamic arg2, [dynamic arg3]) async {
    // Handle both (reviewId, reason) and (productId, reviewId, reasons)
    String reviewId;
    String reason;

    if (arg3 != null) {
      // (productId, reviewId, reasons)
      reviewId = arg2 as String;
      if (arg3 is List) {
        reason = arg3.join(', ');
      } else {
        reason = arg3.toString();
      }
    } else {
      // (reviewId, reason)
      reviewId = arg1 as String;
      reason = arg2.toString();
    }

    try {
      final updated = await _reviewService.flagReview(reviewId, reason);
      final index = _productReviews.indexWhere((r) => r.id == reviewId);
      if (index != -1) {
        _productReviews[index] = updated;
        notifyListeners();
      }
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> resolveReview(String reviewId) async {
    try {
      final updated = await _reviewService.resolveReview(reviewId);
      final index = _productReviews.indexWhere((r) => r.id == reviewId);
      if (index != -1) {
        _productReviews[index] = updated;
        notifyListeners();
      }
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<Map<String, dynamic>?> getProductStats(String productId) async {
    try {
      return await _reviewService.getProductStats(productId);
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return null;
    }
  }

  Future<bool> loadEmployeeFeedback(String employeeId) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      _deliveryFeedback =
          await _reviewService.getEmployeeFeedback(employeeId);
      _isLoading = false;
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<Map<String, dynamic>?> getEmployeeStats(String employeeId) async {
    try {
      return await _reviewService.getEmployeeStats(employeeId);
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return null;
    }
  }

  void clearError() {
    _error = null;
    notifyListeners();
  }

  set error(String? value) {
    _error = value;
    notifyListeners();
  }
}
