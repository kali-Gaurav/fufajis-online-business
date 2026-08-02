import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:google_mobile_ads/google_mobile_ads.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:go_router/go_router.dart';
import 'package:sentry_flutter/sentry_flutter.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:google_sign_in/google_sign_in.dart' as gsi;
import 'l10n/app_localizations.dart';

import 'providers/theme_provider.dart';
import 'providers/auth_provider.dart';
import 'providers/cart_provider.dart';
import 'providers/product_provider.dart';
import 'providers/order_provider.dart';
import 'providers/delivery_provider.dart';
import 'providers/payment_provider.dart';
import 'providers/chat_provider.dart';
import 'providers/subscription_provider.dart';
import 'providers/location_provider.dart';
import 'providers/wallet_provider.dart';
import 'providers/admin_provider.dart';
import 'providers/notification_provider.dart';
import 'providers/shop_config_provider.dart';
import 'providers/accessibility_provider.dart';
import 'providers/employee_provider.dart';
import 'providers/review_provider.dart';
import 'providers/guest_provider.dart';
import 'providers/pos_provider.dart';
import 'providers/business_intelligence_provider.dart';
import 'providers/campaign_provider.dart';
import 'providers/retention_provider.dart';
import 'providers/agent_provider.dart';
import 'providers/agent_task_provider.dart';
import 'providers/report_provider.dart';
import 'providers/broadcast_provider.dart';
import 'providers/operational_intelligence_provider.dart';
import 'providers/identity_provider.dart';
import 'providers/ai_insights_provider.dart';
import 'providers/forecast_provider.dart';
import 'utils/app_router.dart';
import 'utils/app_theme.dart';
import 'firebase_options.dart';
import 'services/notification_service.dart';
import 'config/provider_trees.dart';
import 'services/cache_service.dart';
import 'services/offline_sync_service.dart';
import 'services/remote_config_service.dart';
import 'services/shorebird_service.dart';
import 'widgets/offline_indicator.dart';
import 'widgets/maintenance_overlay.dart';
import 'widgets/force_update_overlay.dart';
import 'services/performance_monitor.dart';
import 'services/storage_service.dart';
import 'services/ai_search_service.dart';
import 'services/update_service.dart';
import 'services/workflow_verification_service.dart';
import 'dart:ui';

import 'package:firebase_app_check/firebase_app_check.dart';
import 'services/logging_service.dart';

import 'services/runtime_config_service.dart';
import 'config/supabase_config.dart';
import 'package:workmanager/workmanager.dart';
import 'services/gps_tracking_service.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

void main() async {
  final mainStartTime = DateTime.now();
  // Fix 9: Use SentryWidgetsFlutterBinding to enable frame tracking and correct initialization sequence
  SentryWidgetsFlutterBinding.ensureInitialized();
  
  // Fix 12: Record precise start time for startup metrics
  PerformanceMonitor.setAppStartTime(mainStartTime);

  // Load environment variables from .env file (Development only)
  // Note: .env is NOT bundled in release (see pubspec.yaml assets)
  if (kDebugMode) {
    try {
      await dotenv.load(fileName: ".env");
      debugPrint('[main] .env loaded successfully');
    } catch (e) {
      // Quietly ignore missing .env in environments where it's not needed
      debugPrint('[main] Info: .env not loaded (using defaults/remote config)');
    }
  }

  // Initialize Workmanager for background tasks
  Workmanager().initialize(callbackDispatcher, isInDebugMode: kDebugMode);

  // Fix 16 (2026-07-04): Runtime config used to be AWAITED here, on the
  // main-thread startup path, with a 45s HTTP timeout against the Render
  // free-tier backend. Render free-tier instances spin down after
  // inactivity and can take 30-60s to cold-start, so a "sleeping" backend
  // turned every cold launch into a multi-second (worst case ~45s) blank
  // screen before Firebase/Sentry/runApp ever ran.
  //
  // RuntimeConfigService has safe build-time defaults (see _loadDefaults())
  // and is already loaded in Tier 2 below, immediately after first frame.
  // So it's intentionally NOT called here at all anymore - one network
  // call after paint is enough; firing a second one here would just double
  // the load on the backend for zero perceived benefit.

  // Initialize Firebase FIRST (blocking, must be complete)
  await _initializeSecurity();

  // Get Sentry DSN. Do NOT wait on the network call above for this -
  // AppConfig.sentryDsn (build-time) is the safe, instantly-available
  // fallback baked into RuntimeConfigService's getter.
  final sentryDsn = RuntimeConfig.instance.sentryDsn;

  if (sentryDsn.isEmpty) {
    debugPrint('[main] SENTRY_DSN not configured. Running without crash reporting.');
    _runAppOnly();
    return;
  }

  // Initialize Sentry for error tracking, performance monitoring, and crash reporting
  await SentryFlutter.init(
    (options) {
      options.dsn = sentryDsn;
      options.tracesSampleRate = 0.1;
      options.environment = kDebugMode ? 'development' : 'production';
      options.attachStacktrace = true;
      // Keep breadcrumbs at 100 (memory impact is negligible)
      // Profile actual memory usage before optimization
      options.maxBreadcrumbs = 100;
      options.beforeSend = (event, hint) {
        if (event.throwable?.toString().contains('Connection refused') == true) {
          return null;
        }
        return event;
      };
    },
    appRunner: () => _runAppOnly(),
  );
}

/// Extracted app runner to avoid duplication when Sentry is disabled
Future<void> _runAppOnly() async {
  // Global Flutter error handler
  FlutterError.onError = (details) {
    LoggingService().error(
      'Flutter Error: ${details.exceptionAsString()}',
      details.exception,
      details.stack,
    );
  };

  // Platform dispatcher error handler
  PlatformDispatcher.instance.onError = (error, stack) {
    LoggingService().error('Platform Error: $error', error, stack);
    return true; 
  };

  final appWidget = await _initializeApp();
  runApp(appWidget);
}

dynamic _securityInitError;
StackTrace? _securityInitStack;

Future<void> _initializeSecurity() async {
  try {
    if (Firebase.apps.isEmpty) {
      await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
    }
  } catch (e, stack) {
    LoggingService().error('Firebase Core initialization failed', e, stack);
    _securityInitError ??= e;
    _securityInitStack ??= stack;
    return;
  }

  // Fix 16 (2026-07-04): App Check attestation (Play Integrity / DeviceCheck)
  // is a network round-trip and is NOT required to render the first frame -
  // it's only consumed by Firestore/Functions calls that enforce App Check,
  // which will simply wait for the token themselves when they run. Awaiting
  // it here added another network hop to the blocking startup path.
  unawaited(
    FirebaseAppCheck.instance
        .activate(
          androidProvider: kDebugMode ? AndroidProvider.debug : AndroidProvider.playIntegrity,
          appleProvider: AppleProvider.deviceCheck,
        )
        .then((_) => LoggingService().info('Firebase App Check activated.'))
        .catchError((e, stack) {
          LoggingService().error('App Check initialization failed', e, stack);
        }),
  );
}

/// ========================================================================
/// OPTIMIZATION FIX: Lazy Initialization Pattern
/// ========================================================================
/// Instead of initializing all services synchronously, we now:
/// 1. Initialize ONLY critical services before runApp()
/// 2. Initialize medium-priority services in postFrame callback
/// 3. Initialize heavy services (AI, Analytics) after first frame
/// 4. Initialize rare-use services only when needed
///
/// This reduces cold start from ~10-12 seconds to ~2-3 seconds
/// ========================================================================

Future<Widget> _initializeApp() async {
  // Disable debug logs in release mode
  if (const bool.fromEnvironment('dart.vm.product')) {
    debugPrint = (String? message, {int? wrapWidth}) {};
  }

  // Report early startup errors (App Check / Dotenv) to Sentry
  if (_securityInitError != null) {
    LoggingService().error('Startup Initialization Error', _securityInitError, _securityInitStack);
  }

  // TIER 1: CRITICAL SERVICES (must complete before app shows)
  // Time budget: < 500ms
  try {
    // Enable offline disk persistence for Firestore
    // NOTE: Keep CACHE_SIZE_UNLIMITED for offline + weak network support
    // (Firestore cache is critical for rural/village users with poor connectivity)
    // If memory optimization needed, profile actual cache usage first
    FirebaseFirestore.instance.settings = const Settings(
      persistenceEnabled: true,
      cacheSizeBytes: Settings.CACHE_SIZE_UNLIMITED,
    );

    // Fix 10: Moved MobileAds to Tier 2 to reduce main thread blocking during startup
    LoggingService().info('Core Firebase services configured.');
  } catch (e, stack) {
    LoggingService().error('Firebase Configuration error', e, stack);
  }

  // FIX: Don't initialize SharedPreferences here (blocking I/O on main thread)
  // It will be loaded in Tier 2 after first frame
  SharedPreferences? prefs;

  // Record application startup time
  PerformanceMonitor.recordAppStartupTime();

  // Fix 10: Moved RuntimeConfig to post-first-frame to eliminate cold-start blocking.
  Future<void> initializeTier2() async {
    try {
      // FIX: Load SharedPreferences here (after first frame, non-blocking)
      // This was previously blocking on main thread (50-100ms overhead)
      try {
        prefs = await SharedPreferences.getInstance();
        debugPrint('[main] SharedPreferences loaded in Tier 2');
      } catch (e) {
        debugPrint('[main] Warning: SharedPreferences load failed: $e');
      }

      try {
        await RuntimeConfigService.instance.load();
        debugPrint('[main] Runtime configuration loaded successfully');
      } catch (e) {
        debugPrint('[main] Warning: Could not load runtime config: $e');
      }

      // Fix 10.1: Moved MobileAds and Ads init to Tier 2 to eliminate main-thread blocking
      await MobileAds.instance.initialize();

      // Initialize Cache Service (Firestore read + Redis connectivity test)
      await CacheService().init();

      // Initialize High-Performance Hive Storage
      await StorageService().init();

      // Initialize Remote Config (Feature: Instant OTA Updates)
      await RemoteConfigService().init();

      // Initialize Offline Order Sync Queue
      await OfflineSyncService().init();
    } catch (e, stack) {
      LoggingService().error('Tier 2 initialization error', e, stack);
    }
  }

  // TIER 3: HEAVY SERVICES (initialize after first frame)
  // Time budget: 2-3 seconds
  // These are AI engines, analytics, and heavy background services
  Future<void> initializeTier3() async {
    try {
      // Initialize Supabase (hybrid architecture)
      await SupabaseConfig.initialize();

      // Warm-up AI Search Service (Gemini/Vision initialization)
      await AISearchService().warmup();

      // Initialize Shorebird update check (background)
      ShorebirdService().checkForUpdates();

      // Initialize Google Sign-In (Identity singleton)
      // GoogleSignIn 7.2.0 requires explicit initialization before use
      await gsi.GoogleSignIn.instance.initialize();
    } catch (e, stack) {
      LoggingService().error('Tier 3 initialization error', e, stack);
    }
  }

  // TIER 4: VERIFICATION & STARTUP CHECKS (after first frame + 1s)
  // These checks validate app state and should not block startup
  Future<void> initializeTier4() async {
    try {
      // Run Workflow Verification (Feature: Production Guard)
      await WorkflowVerificationService().verifyWorkflow();
    } catch (e, stack) {
      LoggingService().error('Workflow verification failed (non-critical)', e, stack);
      // Continue anyway - workflow verification is not critical for app startup
    }
  }

  // =========================================================================
  // LAZY PROVIDER ARCHITECTURE (P0 Performance Fix)
  // =========================================================================
  // Before: 27 providers always initialized (even unused ones)
  //   - Customer users loaded AdminProvider, PosProvider, AgentProvider, etc
  //   - All startup overhead
  //
  // After: Role-based provider trees
  //   - Core: 4 providers (Auth, Theme, Accessibility, Guest)
  //   - Customer: +7 providers (Cart, Product, Order, Payment, etc)
  //   - Owner: +12 providers (Admin, POS, BI, etc)
  //   - Rider: +5 providers (Delivery, Location, etc)
  //   - Agent: +8 providers (lazy-loaded on demand, AI-heavy)
  //
  // Expected impact: 30-50% startup reduction for customer users
  // =========================================================================

  // Start with CORE providers only
  return MultiProvider(
    providers: getCoreProviders(prefs),
    child: RoleBasedProviderTree(
      prefs: prefs,
      onInitTier2: initializeTier2,
      onInitTier3: initializeTier3,
      onInitTier4: initializeTier4,
    ),
  );
}

/// Wrapper widget that triggers async initialization after first frame
class FufajiAppWithAsyncInit extends StatefulWidget {
  final Future<void> Function() onInitTier2;
  final Future<void> Function() onInitTier3;
  final Future<void> Function() onInitTier4;

  const FufajiAppWithAsyncInit({
    required this.onInitTier2,
    required this.onInitTier3,
    required this.onInitTier4,
    super.key,
  });

  @override
  State<FufajiAppWithAsyncInit> createState() => _FufajiAppWithAsyncInitState();
}

/// FIX 2026-07-27 (S3): process-wide guard so the startup tiers run exactly
/// once. `RoleBasedProviderTree` is a StatelessWidget that swaps the provider
/// subtree when the authenticated role resolves. That swap discards and
/// recreates `_FufajiAppWithAsyncInitState`, so `initState` fired twice and
/// Tier 2/3/4 ran twice - visible in logcat as duplicated
/// "[RuntimeConfig] Loading from ..." and "[CacheService] Step 4 ..." lines,
/// i.e. two cold-start HTTP calls to the Render free tier per launch.
bool _startupTiersScheduled = false;

class _FufajiAppWithAsyncInitState extends State<FufajiAppWithAsyncInit> {
  @override
  void initState() {
    super.initState();

    if (_startupTiersScheduled) {
      debugPrint('[main] Startup tiers already scheduled - skipping duplicate run.');
      return;
    }
    _startupTiersScheduled = true;

    // Schedule Tier 2 initialization after first frame (allows UI to render)
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      // FIX: Load CartProvider after first frame (non-blocking)
      // This was previously blocking the main thread during startup (200-500ms)
      try {
        if (mounted && context.mounted) {
          final cartProvider = context.read<CartProvider>();
          cartProvider.loadCartAsync();
          debugPrint('[main] CartProvider loaded asynchronously');
        }
      } catch (e) {
        debugPrint('[main] Warning: Failed to load cart: $e');
      }

      await widget.onInitTier2();

      // After Tier 2, schedule Tier 3 (heavy services) with a small delay
      // to keep UI responsive
      await Future.delayed(const Duration(milliseconds: 100));
      await widget.onInitTier3();

      // After Tier 3, schedule Tier 4 verification checks
      await Future.delayed(const Duration(milliseconds: 500));
      await widget.onInitTier4();
    });
  }

  @override
  Widget build(BuildContext context) {
    return const FufajiApp();
  }
}

/// =========================================================================
/// ROLE-BASED PROVIDER TREE WIDGET
/// =========================================================================
/// Conditionally builds provider tree based on authenticated user's role.
/// This ensures only necessary providers are initialized for each role,
/// reducing startup overhead by 30-50% for typical customer users.
class RoleBasedProviderTree extends StatelessWidget {
  final SharedPreferences? prefs;
  final Future<void> Function() onInitTier2;
  final Future<void> Function() onInitTier3;
  final Future<void> Function() onInitTier4;

  const RoleBasedProviderTree({
    required this.prefs,
    required this.onInitTier2,
    required this.onInitTier3,
    required this.onInitTier4,
    super.key,
  });

  @override
  Widget build(BuildContext context) {
    // Watch AuthProvider to detect role changes
    return Consumer<AuthProvider>(
      builder: (context, authProvider, _) {
        final userRole = authProvider.getUserRole();

        // Build role-appropriate provider tree
        return MultiProvider(
          providers: getRoleBasedProviders(userRole, prefs),
          child: FufajiAppWithAsyncInit(
            onInitTier2: onInitTier2,
            onInitTier3: onInitTier3,
            onInitTier4: onInitTier4,
          ),
        );
      },
    );
  }
}

class FufajiApp extends StatefulWidget {
  const FufajiApp({super.key});

  @override
  State<FufajiApp> createState() => _FufajiAppState();
}

class _FufajiAppState extends State<FufajiApp> {
  final GoRouter _router = AppRouter.router;

  late Future<bool> _forceUpdateFuture;

  @override
  void initState() {
    super.initState();
    _forceUpdateFuture = RemoteConfigService().isForceUpdateRequired();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      NotificationService().initialize(context);
      UpdateService().handleVersionCheck(context);
    });
  }

  @override
  void dispose() {
    // Add any necessary cleanup here
    super.dispose();
  }

  ThemeMode _mapThemeMode(ThemeModeType mode) {
    switch (mode) {
      case ThemeModeType.light:
        return ThemeMode.light;
      case ThemeModeType.dark:
        return ThemeMode.dark;
      case ThemeModeType.system:
        return ThemeMode.system;
    }
  }

  @override
  Widget build(BuildContext context) {
    final remoteConfig = RemoteConfigService();

    return Consumer2<ThemeProvider, AccessibilityProvider>(
      builder: (context, themeProvider, accessibilityProvider, child) {
        return MaterialApp.router(
          title: "Fufaji's Online",
          theme: AppTheme.lightTheme,
          darkTheme: AppTheme.darkTheme,
          themeMode: _mapThemeMode(themeProvider.themeMode),
          locale: Locale(accessibilityProvider.preferredLanguage),
          localizationsDelegates: const [
            AppLocalizations.delegate,
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          supportedLocales: const [Locale('en', ''), Locale('hi', '')],
          routerConfig: _router,
          debugShowCheckedModeBanner: false,
          builder: (context, child) {
            final mediaQuery = MediaQuery.of(context);
            
            // Safety: Handle edge case where layout is not yet calculated (Width is zero log)
            if (mediaQuery.size.width == 0 || mediaQuery.size.height == 0) {
              return const SizedBox.shrink();
            }

            // Apply scale factor dynamically using textScaler
            final scaledMediaQuery = mediaQuery.copyWith(
              textScaler: TextScaler.linear(accessibilityProvider.effectiveFontScale),
            );

            return MediaQuery(
              data: scaledMediaQuery,
              child: FutureBuilder<bool>(
                future: _forceUpdateFuture,
                builder: (context, snapshot) {
                  // Safety: Ensure snapshot data is available
                  final bool forceUpdate = snapshot.data ?? false;

                  if (forceUpdate) {
                    return ForceUpdateOverlay(updateUrl: remoteConfig.forceUpdateUrl);
                  }

                  if (remoteConfig.isMaintenanceMode) {
                    return MaintenanceOverlay(
                      onRetry: () async {
                        await remoteConfig.fetchAndActivate();
                        setState(() {});
                      },
                    );
                  }

                  return OfflineIndicator(child: child!);
                },
              ),
            );
          },
        );
      },
    );
  }
}
