class ProductReviewModel {
  final String id;
  final String orderId;
  final String productId;
  final String customerId;
  final String orderItemId;
  final String userName;
  final String? userImage;

  final int rating; // 1-5
  final String? comment;
  final String? reviewText; // Alias for comment for backend compatibility
  final List<String> tags; // ['quality', 'freshness', 'packaging', 'damage', 'wrong_item']
  final List<String> mediaUrls;
  final String? videoUrl;

  final bool isFlagged;
  final String? flagReason;
  final bool resolved;
  final DateTime? resolvedAt;
  final bool isVerifiedPurchase;
  
  final String? ownerReply;
  final DateTime? ownerReplyDate;
  final int helpfulCount;

  final DateTime createdAt;
  final DateTime updatedAt;

  ProductReviewModel({
    required this.id,
    required this.orderId,
    required this.productId,
    required this.customerId,
    required this.orderItemId,
    required this.userName,
    this.userImage,
    required this.rating,
    this.comment,
    this.reviewText,
    this.tags = const [],
    this.mediaUrls = const [],
    this.videoUrl,
    this.isFlagged = false,
    this.flagReason,
    this.resolved = false,
    this.resolvedAt,
    this.isVerifiedPurchase = true,
    this.ownerReply,
    this.ownerReplyDate,
    this.helpfulCount = 0,
    required this.createdAt,
    required this.updatedAt,
  });

  factory ProductReviewModel.fromJson(Map<String, dynamic> json) {
    return ProductReviewModel(
      id: json['id'] as String,
      orderId: json['order_id'] as String? ?? '',
      productId: json['product_id'] as String,
      customerId: json['customer_id'] as String? ?? json['userId'] as String? ?? '',
      orderItemId: json['order_item_id'] as String? ?? '',
      userName: json['userName'] as String? ?? 'User',
      userImage: json['userImage'] as String?,
      rating: (json['rating'] as num).toInt(),
      comment: json['comment'] as String? ?? json['review_text'] as String?,
      reviewText: json['review_text'] as String? ?? json['comment'] as String?,
      tags: List<String>.from(json['tags'] as List? ?? []),
      mediaUrls: List<String>.from(json['mediaUrls'] as List? ?? []),
      videoUrl: json['videoUrl'] as String?,
      isFlagged: json['is_flagged'] as bool? ?? false,
      flagReason: json['flag_reason'] as String?,
      resolved: json['resolved'] as bool? ?? false,
      resolvedAt: json['resolved_at'] != null ? DateTime.parse(json['resolved_at'] as String) : null,
      isVerifiedPurchase: json['isVerifiedPurchase'] as bool? ?? true,
      ownerReply: json['ownerReply'] as String? ?? json['owner_reply'] as String?,
      ownerReplyDate: json['ownerReplyDate'] != null ? DateTime.parse(json['ownerReplyDate'] as String) : null,
      helpfulCount: json['helpfulCount'] as int? ?? 0,
      createdAt: DateTime.parse(json['created_at'] as String),
      updatedAt: DateTime.parse(json['updated_at'] as String),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'order_id': orderId,
      'product_id': productId,
      'customer_id': customerId,
      'order_item_id': orderItemId,
      'userName': userName,
      'userImage': userImage,
      'rating': rating,
      'comment': comment,
      'review_text': reviewText ?? comment,
      'tags': tags,
      'mediaUrls': mediaUrls,
      'videoUrl': videoUrl,
      'is_flagged': isFlagged,
      'flag_reason': flagReason,
      'resolved': resolved,
      'resolved_at': resolvedAt?.toIso8601String(),
      'isVerifiedPurchase': isVerifiedPurchase,
      'ownerReply': ownerReply,
      'ownerReplyDate': ownerReplyDate?.toIso8601String(),
      'helpfulCount': helpfulCount,
      'created_at': createdAt.toIso8601String(),
      'updated_at': updatedAt.toIso8601String(),
    };
  }

  factory ProductReviewModel.fromMap(Map<String, dynamic> map) => ProductReviewModel.fromJson(map);
  Map<String, dynamic> toMap() => toJson();

  ProductReviewModel copyWith({
    String? id,
    String? orderId,
    String? productId,
    String? customerId,
    String? orderItemId,
    String? userName,
    String? userImage,
    int? rating,
    String? comment,
    String? reviewText,
    List<String>? tags,
    List<String>? mediaUrls,
    String? videoUrl,
    bool? isFlagged,
    String? flagReason,
    bool? resolved,
    DateTime? resolvedAt,
    bool? isVerifiedPurchase,
    String? ownerReply,
    DateTime? ownerReplyDate,
    int? helpfulCount,
    DateTime? createdAt,
    DateTime? updatedAt,
  }) {
    return ProductReviewModel(
      id: id ?? this.id,
      orderId: orderId ?? this.orderId,
      productId: productId ?? this.productId,
      customerId: customerId ?? this.customerId,
      orderItemId: orderItemId ?? this.orderItemId,
      userName: userName ?? this.userName,
      userImage: userImage ?? this.userImage,
      rating: rating ?? this.rating,
      comment: comment ?? this.comment,
      reviewText: reviewText ?? this.reviewText,
      tags: tags ?? this.tags,
      mediaUrls: mediaUrls ?? this.mediaUrls,
      videoUrl: videoUrl ?? this.videoUrl,
      isFlagged: isFlagged ?? this.isFlagged,
      flagReason: flagReason ?? this.flagReason,
      resolved: resolved ?? this.resolved,
      resolvedAt: resolvedAt ?? this.resolvedAt,
      isVerifiedPurchase: isVerifiedPurchase ?? this.isVerifiedPurchase,
      ownerReply: ownerReply ?? this.ownerReply,
      ownerReplyDate: ownerReplyDate ?? this.ownerReplyDate,
      helpfulCount: helpfulCount ?? this.helpfulCount,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}
