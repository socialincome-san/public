import "dart:async";
import "dart:io";

import "package:app/data/datasource/demo/payout_demo_data_source.dart";
import "package:app/data/datasource/demo/survey_demo_data_source.dart";
import "package:app/data/datasource/demo/user_demo_data_source.dart";
import "package:app/data/datasource/local/app_cache_database.dart";
import "package:app/data/datasource/remote/payout_remote_data_source.dart";
import "package:app/data/datasource/remote/survey_remote_data_source.dart";
import "package:app/data/datasource/remote/user_remote_data_source.dart";
import "package:app/data/models/api/recipient_self_update.dart";
import "package:app/data/models/recipient.dart";
import "package:app/data/repositories/repositories.dart";
import "package:app/data/services/connectivity_service.dart";
import "package:app/demo_manager.dart";
import "package:drift/native.dart";
import "package:firebase_auth/firebase_auth.dart";
import "package:flutter_test/flutter_test.dart";
import "package:mocktail/mocktail.dart";

class MockUserRemoteDataSource extends Mock implements UserRemoteDataSource {}

class MockPayoutRemoteDataSource extends Mock implements PayoutRemoteDataSource {}

class MockSurveyRemoteDataSource extends Mock implements SurveyRemoteDataSource {}

class MockConnectivityService extends Mock implements ConnectivityService {}

class MockUser extends Mock implements User {}

/// The repositories show cached data when the network fails, and only surface the
/// network error when there is nothing cached to show.
void main() {
  final networkErrors = <String, Exception>{
    "SocketException": const SocketException("offline"),
    "HttpException": const HttpException("Failed to get ID token"),
    "TimeoutException": TimeoutException("timed out"),
  };

  final userDemo = UserDemoDataSource();
  final recipient = userDemo.recipient;
  final payoutDemo = PayoutDemoDataSource(recipient);
  final surveyDemo = SurveyDemoDataSource();
  final user = MockUser();

  late AppCacheDatabase cache;

  setUpAll(() => DemoManager().isDemoEnabled = false);

  setUp(() => cache = AppCacheDatabase(NativeDatabase.memory()));

  tearDown(() => cache.close());

  group("UserRepository.fetchRecipient", () {
    late MockUserRemoteDataSource remote;
    late UserRepository repository;

    setUp(() {
      remote = MockUserRemoteDataSource();
      when(() => remote.currentFirebaseUser).thenReturn(user);
      final connectivity = MockConnectivityService();
      when(() => connectivity.isOnline).thenReturn(true);
      repository = UserRepository(
        remoteDataSource: remote,
        demoDataSource: userDemo,
        demoManager: DemoManager(),
        cacheDatabase: cache,
        connectivityService: connectivity,
      );
    });

    test("caches the fetched recipient", () async {
      when(() => remote.fetchRecipient(user)).thenAnswer((_) async => recipient);

      await expectLater(repository.fetchRecipient(user), emitsInOrder([recipient, emitsDone]));
      expect(await cache.get("recipient"), recipient.toJson());
    });

    test("drops a response that was overtaken by a profile update", () async {
      const selfUpdate = RecipientSelfUpdate(firstName: "New");
      final updated = recipient.copyWith(contact: recipient.contact.copyWith(firstName: "New"));
      final response = Completer<Recipient?>();
      when(() => remote.fetchRecipient(user)).thenAnswer((_) => response.future);
      when(() => remote.updateRecipient(selfUpdate)).thenAnswer((_) async => updated);

      final emitted = repository.fetchRecipient(user).toList();
      await untilCalled(() => remote.fetchRecipient(user));
      await repository.updateRecipient(selfUpdate);
      response.complete(recipient);

      expect(await emitted, isEmpty);
      expect(await cache.get("recipient"), updated.toJson());
    });

    test("drops a response that arrives after sign-out", () async {
      when(() => remote.fetchRecipient(user)).thenAnswer((_) async {
        when(() => remote.currentFirebaseUser).thenReturn(null);
        return recipient;
      });

      await expectLater(repository.fetchRecipient(user), emitsDone);
      expect(await cache.get("recipient"), isNull);
    });

    for (final MapEntry(key: name, value: error) in networkErrors.entries) {
      test("shows the cached recipient on a $name", () async {
        await cache.put("recipient", recipient.toJson());
        when(() => remote.fetchRecipient(user)).thenThrow(error);

        await expectLater(repository.fetchRecipient(user), emitsInOrder([recipient, emitsDone]));
      });

      test("rethrows a $name when nothing is cached", () async {
        when(() => remote.fetchRecipient(user)).thenThrow(error);

        await expectLater(repository.fetchRecipient(user), emitsInOrder([emitsError(error), emitsDone]));
      });
    }

    test("rethrows other errors even when something is cached", () async {
      await cache.put("recipient", recipient.toJson());
      final error = Exception("unexpected");
      when(() => remote.fetchRecipient(user)).thenThrow(error);

      await expectLater(repository.fetchRecipient(user), emitsInOrder([recipient, emitsError(error)]));
    });
  });

  group("PaymentRepository.fetchPayouts", () {
    late MockPayoutRemoteDataSource remote;
    late PaymentRepository repository;

    setUp(() {
      remote = MockPayoutRemoteDataSource();
      repository = PaymentRepository(
        remoteDataSource: remote,
        demoDataSource: payoutDemo,
        demoManager: DemoManager(),
        cacheDatabase: cache,
        connectivityService: MockConnectivityService(),
      );
    });

    Future<void> cachePayouts() async {
      when(() => remote.fetchPayouts()).thenAnswer((_) async => payoutDemo.payments);
      await repository.fetchPayouts().drain<void>();
    }

    for (final MapEntry(key: name, value: error) in networkErrors.entries) {
      test("shows the cached payouts on a $name", () async {
        await cachePayouts();
        when(() => remote.fetchPayouts()).thenThrow(error);

        await expectLater(repository.fetchPayouts(), emitsInOrder([payoutDemo.payments, emitsDone]));
      });

      test("rethrows a $name when nothing is cached", () async {
        when(() => remote.fetchPayouts()).thenThrow(error);

        await expectLater(repository.fetchPayouts(), emitsInOrder([emitsError(error), emitsDone]));
      });
    }

    test("rethrows other errors even when something is cached", () async {
      await cachePayouts();
      final error = Exception("unexpected");
      when(() => remote.fetchPayouts()).thenThrow(error);

      await expectLater(repository.fetchPayouts(), emitsInOrder([payoutDemo.payments, emitsError(error)]));
    });
  });

  group("SurveyRepository.fetchSurveys", () {
    const recipientId = "demo";
    late MockSurveyRemoteDataSource remote;
    late SurveyRepository repository;
    late List<Object?> surveys;

    setUp(() async {
      remote = MockSurveyRemoteDataSource();
      repository = SurveyRepository(
        remoteDataSource: remote,
        demoDataSource: surveyDemo,
        demoManager: DemoManager(),
        cacheDatabase: cache,
      );
      surveys = await surveyDemo.fetchSurveys(recipientId: recipientId);
    });

    Future<void> cacheSurveys() async {
      when(
        () => remote.fetchSurveys(recipientId: recipientId),
      ).thenAnswer((_) => surveyDemo.fetchSurveys(recipientId: recipientId));
      await repository.fetchSurveys(recipientId: recipientId).drain<void>();
    }

    for (final MapEntry(key: name, value: error) in networkErrors.entries) {
      test("shows the cached surveys on a $name", () async {
        await cacheSurveys();
        when(() => remote.fetchSurveys(recipientId: recipientId)).thenThrow(error);

        await expectLater(repository.fetchSurveys(recipientId: recipientId), emitsInOrder([surveys, emitsDone]));
      });

      test("rethrows a $name when nothing is cached", () async {
        when(() => remote.fetchSurveys(recipientId: recipientId)).thenThrow(error);

        await expectLater(
          repository.fetchSurveys(recipientId: recipientId),
          emitsInOrder([emitsError(error), emitsDone]),
        );
      });
    }

    test("rethrows other errors even when something is cached", () async {
      await cacheSurveys();
      final error = Exception("unexpected");
      when(() => remote.fetchSurveys(recipientId: recipientId)).thenThrow(error);

      await expectLater(
        repository.fetchSurveys(recipientId: recipientId),
        emitsInOrder([surveys, emitsError(error)]),
      );
    });
  });
}
