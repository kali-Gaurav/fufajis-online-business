import 'package:provider/provider.dart';
import 'package:provider/single_child_widget.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../providers/theme_provider.dart';
import '../providers/auth_provider.dart';
import '../providers/cart_provider.dart';
import '../providers/product_provider.dart';
import '../providers/order_provider.dart';
import '../providers/delivery_provider.dart';
import '../providers/payment_provider.dart';
import '../providers/chat_provider.dart';
import '../providers/subscription_provider.dart';
import '../providers/location_provider.dart';
import '../providers/wallet_provider.dart';
import '../providers/admin_provider.dart';
import '../providers/notification_provider.dart';
import '../providers/shop_config_provider.dart';
import '../providers/accessibility_provider.dart';
import '../providers/employee_provider.dart';
import '../providers/review_provider.dart';
import '../providers/guest_provider.dart';
import '../providers/pos_provider.dart';
import '../providers/business_intelligence_provider.dart';
import '../providers/campaign_provider.dart';
import '../providers/retention_provider.dart';
import '../providers/agent_provider.dart';
import '../providers/agent_task_provider.dart';
import '../providers/report_provider.dart';
import '../providers/broadcast_provider.dart';
import '../providers/operational_intelligence_provider.dart';
import '../providers/identity_provider.dart';
import '../providers/ai_insights_provider.dart';
import '../providers/forecast_provider.dart';
import '../providers/inventory_provider.dart';

/// Returns the core providers required for app startup (Tier 1)
List<SingleChildWidget> getCoreProviders(SharedPreferences? prefs) {
  return [
    ChangeNotifierProvider(
      create: (_) => prefs != null ? ThemeProvider(prefs) : ThemeProvider.withDefaults(),
    ),
    ChangeNotifierProvider(create: (_) => AuthProvider()),
    ChangeNotifierProvider(create: (_) => AccessibilityProvider()),
  ];
}

/// Returns role-specific providers based on the authenticated user's role
List<SingleChildWidget> getRoleBasedProviders(String? userRole, SharedPreferences? prefs) {
  final List<SingleChildWidget> providers = [];

  // Common providers for all authenticated users
  if (userRole != null) {
    providers.addAll([
      ChangeNotifierProvider(create: (_) => NotificationProvider()),
      ChangeNotifierProvider(create: (_) => ChatProvider()),
      ChangeNotifierProvider(create: (_) => LocationProvider()),
      ChangeNotifierProvider(create: (_) => IdentityProvider()),
    ]);
  }

  // Role-specific providers
  switch (userRole) {
    case 'customer':
      providers.addAll(getCustomerProviders(prefs));
      break;
    case 'owner':
    case 'admin':
      providers.addAll(getOwnerProviders(prefs));
      break;
    case 'agent':
      providers.addAll(getAgentProviders(prefs));
      break;
    case 'employee':
      providers.addAll(getEmployeeProviders(prefs));
      break;
    default:
      providers.addAll(getGuestProviders(prefs));
      break;
  }

  return providers;
}

List<SingleChildWidget> getCustomerProviders(SharedPreferences? prefs) {
  return [
    ChangeNotifierProvider(
      create: (_) => prefs != null ? ProductProvider(prefs) : ProductProvider.withDefaults(),
    ),
    ChangeNotifierProvider(create: (_) => CartProvider()),
    ChangeNotifierProvider(create: (_) => OrderProvider()),
    ChangeNotifierProvider(create: (_) => PaymentProvider()),
    ChangeNotifierProvider(create: (_) => WalletProvider()),
    ChangeNotifierProvider(create: (_) => ReviewProvider()),
    ChangeNotifierProvider(create: (_) => SubscriptionProvider()),
    ChangeNotifierProvider(create: (_) => RetentionProvider()),
  ];
}

List<SingleChildWidget> getOwnerProviders(SharedPreferences? prefs) {
  return [
    ChangeNotifierProvider(
      create: (_) => prefs != null ? ProductProvider(prefs) : ProductProvider.withDefaults(),
    ),
    ChangeNotifierProvider(create: (_) => AdminProvider()),
    ChangeNotifierProvider(create: (_) => PosProvider()),
    ChangeNotifierProvider(create: (_) => ShopConfigProvider()),
    ChangeNotifierProvider(create: (_) => BusinessIntelligenceProvider()),
    ChangeNotifierProvider(create: (_) => CampaignProvider()),
    ChangeNotifierProvider(create: (_) => ReportProvider()),
    ChangeNotifierProvider(create: (_) => ForecastProvider()),
    ChangeNotifierProvider(create: (_) => OperationalIntelligenceProvider()),
    ChangeNotifierProvider(create: (_) => AiInsightsProvider()),
    ChangeNotifierProvider(create: (_) => InventoryProvider()),
    ChangeNotifierProvider(create: (_) => BroadcastProvider()),
  ];
}

List<SingleChildWidget> getAgentProviders(SharedPreferences? prefs) {
  return [
    ChangeNotifierProvider(create: (_) => AgentProvider()),
    ChangeNotifierProvider(create: (_) => AgentTaskProvider()),
    ChangeNotifierProvider(create: (_) => DeliveryProvider()),
  ];
}

List<SingleChildWidget> getEmployeeProviders(SharedPreferences? prefs) {
  return [
    ChangeNotifierProvider(create: (_) => EmployeeProvider()),
    ChangeNotifierProvider(create: (_) => DeliveryProvider()),
    ChangeNotifierProvider(create: (_) => OrderProvider()),
    ChangeNotifierProvider(create: (_) => InventoryProvider()),
  ];
}

List<SingleChildWidget> getGuestProviders(SharedPreferences? prefs) {
  return [
    ChangeNotifierProvider(
      create: (_) => prefs != null ? ProductProvider(prefs) : ProductProvider.withDefaults(),
    ),
    ChangeNotifierProvider(create: (_) => GuestProvider()),
  ];
}
