import 'package:shorebird_code_push/shorebird_code_push.dart';
import 'package:flutter/foundation.dart';
import 'logging_service.dart';

class ShorebirdService {
  static final ShorebirdService _instance = ShorebirdService._internal();
  factory ShorebirdService() => _instance;
  ShorebirdService._internal();

  final _shorebirdUpdater = ShorebirdUpdater();
  bool _updateChecked = false;

  /// Check if a patch is available and download it in the background
  Future<void> checkForUpdates() async {
    // Shorebird is only available in release builds and on supported platforms.
    if (kDebugMode) {
      return;
    }

    try {
      // Only check once per session to avoid redundant logs
      if (_updateChecked) return;
      _updateChecked = true;

      // Shorebird 2.x uses checkForUpdate()
      // Note: This returns a status which we can check
      await _shorebirdUpdater.checkForUpdate();
    } catch (e, stack) {
      LoggingService().error('[Shorebird] Error checking for updates', e, stack);
    }
  }

  /// Get current patch number
  Future<int?> getCurrentPatchNumber() async {
    try {
      // Shorebird 2.x uses readCurrentPatch()
      final patch = await _shorebirdUpdater.readCurrentPatch();
      return patch?.number;
    } catch (e) {
      return null;
    }
  }
}
