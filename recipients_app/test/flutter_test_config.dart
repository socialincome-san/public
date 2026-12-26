import "dart:async";
import "dart:io";

import "package:alchemist/alchemist.dart";

// Font rendering differs slightly between operating systems: CI compares only the CI goldens, which are rendered on
// Linux and cannot be updated on macOS or Windows. Locally only the platform goldens run.
Future<void> testExecutable(FutureOr<void> Function() testMain) {
  final isRunningInCi = Platform.environment["CI"] == "true";

  return AlchemistConfig.runWithConfig(
    config: AlchemistConfig(
      platformGoldensConfig: PlatformGoldensConfig(enabled: !isRunningInCi),
      ciGoldensConfig: CiGoldensConfig(enabled: isRunningInCi),
    ),
    run: () async => testMain(),
  );
}
