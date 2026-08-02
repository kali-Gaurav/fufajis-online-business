import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../services/runtime_config_service.dart';

/// Supabase configuration and initialization
class SupabaseConfig {
  static SupabaseClient? _client;
  static bool _initialized = false;
  static Future<void>? _inFlight;

  /// Why the init failed, if it did. Surfaced by the workflow verification
  /// service so a broken source-of-truth is visible instead of silent.
  static String? lastError;

  /// Initialize Supabase with Flutter.
  ///
  /// FIX 2026-07-27 (D3/S1): re-entrancy guard. The old `if (_initialized)`
  /// check was set only AFTER the await, so two concurrent callers both ran
  /// the full initialization. Callers now share one future.
  static Future<void> initialize() {
    if (_initialized) return Future.value();
    return _inFlight ??= _initialize();
  }

  static Future<void> _initialize() async {
    try {
      final url = RuntimeConfig.instance.supabaseUrl;
      final anonKey = RuntimeConfig.instance.supabaseAnonKey;

      if (url.isEmpty || anonKey.isEmpty) {
        // FIX 2026-07-27 (D3): this used to be a `print` warning that scrolled
        // past unnoticed. Supabase PostgreSQL is the ONLY source of truth
        // (CLAUDE.md §Database) - with it offline, checkout, inventory,
        // wallets and orders all silently degrade. Make it impossible to miss.
        lastError =
            'Supabase config incomplete (url=${url.isNotEmpty}, key=${anonKey.isNotEmpty}). '
            'Set SUPABASE_URL / SUPABASE_ANON_KEY in the Render backend environment.';
        debugPrint('[Supabase] ============================================');
        debugPrint('[Supabase] CRITICAL: $lastError');
        debugPrint('[Supabase] Source of truth is OFFLINE. Checkout, inventory,');
        debugPrint('[Supabase] wallet and order writes will NOT persist.');
        debugPrint('[Supabase] ============================================');
        _inFlight = null;
        return;
      }

      await Supabase.initialize(
        url: url,
        anonKey: anonKey,
        headers: {'Content-Type': 'application/json'},
      );
      _client = Supabase.instance.client;
      _initialized = true;
      lastError = null;
      debugPrint('[Supabase] Initialized successfully at $url');
    } catch (e) {
      lastError = e.toString();
      debugPrint('[Supabase] CRITICAL: Initialization failed: $e');
      _inFlight = null;
    }
  }

  /// Check if Supabase is initialized and available
  static bool get isAvailable => _initialized && _client != null;

  /// Get Supabase client instance
  static SupabaseClient get client {
    if (!_initialized || _client == null) {
      throw StateError('Supabase has not been initialized. Check isAvailable first.');
    }
    return _client!;
  }

  /// Get Auth client
  static GoTrueClient get auth => client.auth;

  /// Get Storage client
  static SupabaseStorageClient get storage => client.storage;

  /// Get current user
  static User? get currentUser => isAvailable ? _client?.auth.currentUser : null;

  /// Get current user ID
  static String? get userId => isAvailable ? _client?.auth.currentUser?.id : null;

  /// Check if user is authenticated
  static bool get isAuthenticated => isAvailable && _client?.auth.currentUser != null;

  /// Sign out
  static Future<void> signOut() async {
    if (!isAvailable) return;
    try {
      await _client?.auth.signOut();
      print('[Supabase] Signed out successfully');
    } catch (e) {
      print('[Supabase] Sign out failed: $e');
      rethrow;
    }
  }
}
