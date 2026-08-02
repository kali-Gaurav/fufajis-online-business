import 'dart:async';

/// Utility for analytics performance tracking and simple memory caching.
class AnalyticsPerformance {
  static final Map<String, _CacheEntry> _cache = {};

  /// Gets a cached value if it exists and is not expired.
  static T? getCachedValue<T>(String key) {
    final entry = _cache[key];
    if (entry != null && !entry.isExpired) {
      return entry.value as T;
    }
    if (entry != null && entry.isExpired) {
      _cache.remove(key);
    }
    return null;
  }

  /// Sets a cached value with a specific TTL.
  static void setCachedValue<T>(String key, T value, Duration ttl) {
    _cache[key] = _CacheEntry(value, DateTime.now().add(ttl));
  }

  /// Clears a specific cache key.
  static void clearCacheKey(String key) {
    _cache.remove(key);
  }

  /// Clears all caches.
  static void clearAllCaches() {
    _cache.clear();
  }

  /// Measures the execution time of a synchronous function.
  static T measure<T>(String name, T Function() fn) {
    final sw = Stopwatch()..start();
    try {
      return fn();
    } finally {
      sw.stop();
      // In a real implementation, this would log to an analytics service.
    }
  }

  /// Measures the execution time of an asynchronous function.
  static Future<T> measureAsync<T>(String name, Future<T> Function() fn) async {
    final sw = Stopwatch()..start();
    try {
      return await fn();
    } finally {
      sw.stop();
    }
  }
}

class _CacheEntry {
  final dynamic value;
  final DateTime expiry;

  _CacheEntry(this.value, this.expiry);

  bool get isExpired => DateTime.now().isAfter(expiry);
}
