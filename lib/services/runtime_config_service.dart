import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../config/app_config.dart';

/// Runtime Configuration Service
///
/// Loads safe application configuration from the backend at startup.
/// This ensures secrets (like RAZORPAY_KEY_SECRET) are NEVER embedded in the APK.
///
/// Flow:
/// 1. App starts
/// 2. Flutter loads default config from build environment
/// 3. RuntimeConfigService.load() fetches fresh config from /config/app-config
/// 4. Merges with defaults, storing in memory
/// 5. All app code uses RuntimeConfig instead of AppConfig
///
/// Example Usage:
/// ```dart
/// void main() async {
///   // Load runtime config before initializing app
///   await RuntimeConfigService.instance.load();
///   runApp(MyApp());
/// }
///
/// // In your code:
/// final apiUrl = RuntimeConfig.apiBaseUrl;
/// final razorpayKeyId = RuntimeConfig.razorpayKeyId;
/// ```

class RuntimeConfigService {
  static final RuntimeConfigService _instance = RuntimeConfigService._();

  factory RuntimeConfigService() => _instance;

  RuntimeConfigService._();

  static RuntimeConfigService get instance => _instance;

  Map<String, dynamic> _config = {};
  bool _isLoaded = false;

  /// Load configuration from backend
  Future<void> load() async {
    try {
      // Use default API URL from build environment
      final apiUrl = AppConfig.apiBaseUrl;
      final configUrl = Uri.parse('$apiUrl/config/app-config');

      debugPrint('[RuntimeConfig] Loading from $configUrl');

      // Fix 16 (2026-07-04): was a 45s timeout. This call runs in the
      // background (see main.dart) against a Render free-tier backend,
      // which cold-starts after inactivity. A 45s hang left the app
      // running on stale/default config far longer than necessary and
      // risked looking stuck if anything awaited `load()` directly.
      // Build-time defaults (_loadDefaults) cover every value this
      // endpoint returns, so failing fast is strictly better than
      // waiting out a slow cold start.
      final response = await http
          .get(configUrl, headers: {'Content-Type': 'application/json'})
          .timeout(const Duration(seconds: 30));

      if (response.statusCode == 200) {
        final json = jsonDecode(response.body);
        _config = json['data'] ?? {};
        _isLoaded = true;
        debugPrint('[RuntimeConfig] Successfully loaded configuration');
        if (kDebugMode) {
          debugPrint('[RuntimeConfig] Received keys: ${_config.keys.join(', ')}');
        }
        // FIX 2026-07-27 (D3): this check used `!= null`, which is true for an
        // empty string. The backend was returning anonKey:'' and this logged
        // "url=true, key=true" while Supabase.initialize() was being skipped.
        // Check for actual content, and warn in release builds too - Supabase
        // is the source of truth, a silent miss here disables all writes.
        final sb = _config['supabase'];
        if (sb == null) {
          debugPrint('[RuntimeConfig] CRITICAL: "supabase" section missing in config response!');
        } else {
          final hasUrl = (sb['url'] as String?)?.isNotEmpty ?? false;
          final hasKey = (sb['anonKey'] as String?)?.isNotEmpty ?? false;
          debugPrint('[RuntimeConfig] Supabase Config: url=$hasUrl, key=$hasKey');
          if (!hasUrl || !hasKey) {
            debugPrint(
              '[RuntimeConfig] CRITICAL: Supabase config incomplete '
              '(url=$hasUrl, key=$hasKey). Set SUPABASE_URL / SUPABASE_ANON_KEY '
              'in the Render backend environment.',
            );
          }
        }
      } else {
        debugPrint(
          '[RuntimeConfig] Failed to load config (${response.statusCode}): ${response.body}',
        );
        _loadDefaults();
      }
    } catch (e, stack) {
      debugPrint('[RuntimeConfig] Error loading config: $e\n$stack');
      _loadDefaults();
    }
  }

  /// Fallback to build-time configuration
  void _loadDefaults() {
    debugPrint('[RuntimeConfig] Using build-time defaults');
    try {
      _config = {
        'apiBaseUrl': AppConfig.apiBaseUrl,
        'payments': {'razorpayKeyId': AppConfig.razorpayKeyId},
        'monitoring': {'sentryDsn': AppConfig.sentryDsn},
        'shop': {
          'latitude': AppConfig.shopLatitude,
          'longitude': AppConfig.shopLongitude,
          'maxDeliveryRadiusKm': AppConfig.deliveryRadiusKm,
        },
      };
    } catch (e) {
      debugPrint('[RuntimeConfig] Critical: Failed to load defaults: $e');
      _config = {};
    }
    _isLoaded = true;
  }

  // ─────────────────────────────────────────────────────────
  // Getters
  // ─────────────────────────────────────────────────────────

  bool get isLoaded => _isLoaded;

  /// Helper to get a string value from config with a fallback.
  /// Treats empty strings as missing (to trigger the fallback).
  String _getString(String key, String fallback, {String? subKey}) {
    final dynamic val = subKey != null ? _config[key]?[subKey] : _config[key];
    if (val is String && val.isNotEmpty) return val;
    return fallback;
  }

  String get apiBaseUrl => _getString('apiBaseUrl', AppConfig.apiBaseUrl);

  String get razorpayKeyId =>
      _getString('payments', AppConfig.razorpayKeyId, subKey: 'razorpayKeyId');

  String get sentryDsn => _getString('monitoring', AppConfig.sentryDsn, subKey: 'sentryDsn');

  String get supabaseUrl => _getString('supabase', AppConfig.supabaseUrl, subKey: 'url');

  String get supabaseAnonKey =>
      _getString('supabase', AppConfig.supabaseAnonKey, subKey: 'anonKey');

  double get shopLatitude => (_config['shop']?['latitude'] ?? AppConfig.shopLatitude).toDouble();

  double get shopLongitude => (_config['shop']?['longitude'] ?? AppConfig.shopLongitude).toDouble();

  double get deliveryRadiusKm =>
      (_config['shop']?['maxDeliveryRadiusKm'] ?? AppConfig.deliveryRadiusKm).toDouble();

  bool get whatsappEnabled => _config['features']?['whatsappEnabled'] ?? false;

  String get googleMapsKey => _getString('google', AppConfig.googleMapsKey, subKey: 'mapsKey');

  String get minSupportedVersion =>
      _getString('app', '1.0.0', subKey: 'minSupportedVersion');

  /// Get raw config for debugging
  Map<String, dynamic> get rawConfig => Map.from(_config);
}

/// Convenience singleton access
/// Usage: RuntimeConfig.instance.apiBaseUrl
class RuntimeConfig {
  static RuntimeConfigService get instance => RuntimeConfigService.instance;
}
