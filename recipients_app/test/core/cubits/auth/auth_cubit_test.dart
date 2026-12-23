import "dart:async";
import "dart:io";

import "package:app/core/cubits/auth/auth_cubit.dart";
import "package:app/data/datasource/demo/user_demo_data_source.dart";
import "package:app/data/datasource/local/app_cache_database.dart";
import "package:app/data/models/recipient.dart";
import "package:app/data/repositories/repositories.dart";
import "package:app/data/services/auth_service.dart";
import "package:firebase_auth/firebase_auth.dart";
import "package:flutter_test/flutter_test.dart";
import "package:mocktail/mocktail.dart";

class MockUserRepository extends Mock implements UserRepository {}

class MockCrashReportingRepository extends Mock implements CrashReportingRepository {}

class MockAuthService extends Mock implements AuthService {}

class MockAppCacheDatabase extends Mock implements AppCacheDatabase {}

class MockUser extends Mock implements User {}

void main() {
  late MockUserRepository userRepository;
  late MockCrashReportingRepository crashReporting;
  late MockAuthService authService;
  late MockUser user;
  late StreamController<Recipient?> recipients;
  late Recipient recipient;

  setUpAll(() {
    registerFallbackValue(Exception());
    registerFallbackValue(StackTrace.empty);
    registerFallbackValue(MockUser());
  });

  setUp(() {
    userRepository = MockUserRepository();
    crashReporting = MockCrashReportingRepository();
    authService = MockAuthService();
    user = MockUser();
    recipients = StreamController<Recipient?>();
    recipient = UserDemoDataSource().recipient;

    when(() => authService.authStateChanges()).thenAnswer((_) => const Stream.empty());
    when(() => userRepository.currentUser).thenReturn(user);
    when(() => userRepository.fetchRecipient(any())).thenAnswer((_) => recipients.stream);
    when(() => crashReporting.logError(any(), any())).thenAnswer((_) async {});
  });

  tearDown(() => recipients.close());

  Future<AuthCubit> startCubit() async {
    final cubit = AuthCubit(
      userRepository: userRepository,
      crashReportingRepository: crashReporting,
      authService: authService,
      cacheDatabase: MockAppCacheDatabase(),
    );
    await cubit.init();
    return cubit;
  }

  Future<void> pump() => Future<void>.delayed(Duration.zero);

  group("when fetching the recipient fails", () {
    final networkErrors = <String, Exception>{
      "SocketException": const SocketException("offline"),
      "HttpException": const HttpException("Failed to get ID token"),
      "TimeoutException": TimeoutException("timed out"),
    };

    for (final entry in networkErrors.entries) {
      test("does not report a ${entry.key} to Sentry", () async {
        final cubit = await startCubit();

        recipients.addError(entry.value);
        await pump();

        verifyNever(() => crashReporting.logError(any(), any()));
        expect(cubit.state.status, AuthStatus.failure);
        expect(cubit.state.exception, entry.value);
        await cubit.close();
      });
    }

    test("reports other errors to Sentry", () async {
      final error = Exception("unexpected");
      final cubit = await startCubit();

      recipients.addError(error);
      await pump();

      verify(() => crashReporting.logError(error, any())).called(1);
      expect(cubit.state.status, AuthStatus.failure);
      await cubit.close();
    });

    test("keeps the cached recipient instead of failing", () async {
      final cubit = await startCubit();

      recipients.add(recipient);
      await pump();
      recipients.addError(const HttpException("Failed to get ID token"));
      await pump();

      expect(cubit.state.status, AuthStatus.authenticated);
      expect(cubit.state.recipient, recipient);
      await cubit.close();
    });
  });

  group("refreshRecipient", () {
    test("emits the newly fetched recipient", () async {
      final cubit = await startCubit();
      recipients.add(recipient);
      await pump();

      final refreshed = recipient.copyWith(program: recipient.program.copyWith(payoutPerInterval: 999));
      when(() => userRepository.fetchRecipient(any())).thenAnswer((_) => Stream.value(refreshed));
      cubit.refreshRecipient();
      await pump();

      expect(cubit.state.recipient, refreshed);
      await cubit.close();
    });

    test("leaves only one active listener when refreshes overlap", () async {
      final cubit = await startCubit();
      recipients.add(recipient);
      await pump();

      final refreshes = [StreamController<Recipient?>(), StreamController<Recipient?>()];
      var next = 0;
      when(() => userRepository.fetchRecipient(any())).thenAnswer((_) => refreshes[next++].stream);
      cubit
        ..refreshRecipient()
        ..refreshRecipient();
      await pump();

      expect(refreshes.map((refresh) => refresh.hasListener), [false, true]);
      await cubit.close();
      expect(refreshes.last.hasListener, isFalse);
    });

    test("does nothing without a signed-in recipient", () async {
      final cubit = await startCubit();
      recipients.add(null);
      await pump();

      cubit.refreshRecipient();

      verify(() => userRepository.fetchRecipient(any())).called(1);
      await cubit.close();
    });
  });
}
