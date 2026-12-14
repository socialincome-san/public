import "dart:io";

import "package:app/data/services/auth_service.dart";
import "package:app/data/services/authenticated_client.dart";
import "package:firebase_app_check/firebase_app_check.dart";
import "package:firebase_auth/firebase_auth.dart";
import "package:flutter_test/flutter_test.dart";
import "package:http/http.dart" as http;
import "package:http/testing.dart";
import "package:mocktail/mocktail.dart";

class MockFirebaseAuth extends Mock implements FirebaseAuth {}

class MockFirebaseAppCheck extends Mock implements FirebaseAppCheck {}

class MockUser extends Mock implements User {}

void main() {
  final baseUri = Uri.parse("https://example.org/api/");
  late MockFirebaseAuth firebaseAuth;
  late MockFirebaseAppCheck appCheck;
  late List<http.Request> requests;
  late AuthenticatedClient client;

  FirebaseException appCheckError(String message) =>
      FirebaseException(plugin: "firebase_app_check", code: "unknown", message: message);

  setUp(() {
    firebaseAuth = MockFirebaseAuth();
    when(() => firebaseAuth.currentUser).thenReturn(null);
    appCheck = MockFirebaseAppCheck();
    requests = [];
    client = AuthenticatedClient(
      firebaseAuth,
      MockClient((request) async {
        requests.add(request);
        return http.Response("{}", 200);
      }),
      baseUri,
      appCheck: appCheck,
    );
  });

  test("sends the App Check token with the request", () async {
    when(() => appCheck.getToken()).thenAnswer((_) async => "token");

    await client.get(client.resolveUri("recipients/me"));

    expect(requests.single.headers["X-Firebase-AppCheck"], "token");
  });

  test("retries once when fetching the App Check token fails", () async {
    var attempts = 0;
    when(() => appCheck.getToken()).thenAnswer((_) async {
      attempts++;
      if (attempts == 1) throw appCheckError("unexpected end of stream");
      return "token";
    });

    await client.get(client.resolveUri("recipients/me"));

    expect(attempts, 2);
    expect(requests.single.headers["X-Firebase-AppCheck"], "token");
  });

  test("throws a network error when the App Check token still fails after the retry", () async {
    when(() => appCheck.getToken()).thenThrow(appCheckError("unexpected end of stream"));

    await expectLater(
      client.get(client.resolveUri("recipients/me")),
      throwsA(isA<HttpException>()),
    );

    verify(() => appCheck.getToken()).called(2);
    expect(requests, isEmpty);
  });

  test("keeps reporting an unavailable Play Integrity API as an auth error", () async {
    when(() => appCheck.getToken()).thenThrow(
      appCheckError("IntegrityServiceException: -1: Integrity API is not available"),
    );

    await expectLater(
      client.get(client.resolveUri("recipients/me")),
      throwsA(isA<AuthException>().having((e) => e.code, "code", "play-integrity-unavailable")),
    );
  });

  group("with a signed-in user", () {
    late MockUser user;

    setUp(() {
      user = MockUser();
      when(() => firebaseAuth.currentUser).thenReturn(user);
      when(() => appCheck.getToken()).thenAnswer((_) async => "token");
    });

    test("sends the ID token as Bearer header", () async {
      when(() => user.getIdToken(any())).thenAnswer((_) async => "id-token");

      await client.get(client.resolveUri("recipients/me"));

      expect(requests.single.headers["Authorization"], "Bearer id-token");
    });

    test("throws a network error when the ID token cannot be refreshed offline", () async {
      when(() => user.getIdToken(any())).thenThrow(FirebaseAuthException(code: "network-request-failed"));

      await expectLater(
        client.get(client.resolveUri("recipients/me")),
        throwsA(isA<HttpException>()),
      );

      expect(requests, isEmpty);
    });

    test("keeps other ID token errors as auth errors", () async {
      when(() => user.getIdToken(any())).thenThrow(FirebaseAuthException(code: "user-disabled"));

      await expectLater(
        client.get(client.resolveUri("recipients/me")),
        throwsA(isA<FirebaseAuthException>().having((e) => e.code, "code", "user-disabled")),
      );
    });

    group("when the API answers 401", () {
      late List<int> statusCodes;

      setUp(() {
        statusCodes = [401, 200];
        client = AuthenticatedClient(
          firebaseAuth,
          MockClient((request) async {
            requests.add(request);
            return http.Response("{}", statusCodes.removeAt(0));
          }),
          baseUri,
          appCheck: appCheck,
        );
        when(() => user.getIdToken()).thenAnswer((_) async => "expired-token");
      });

      test("force-refreshes the ID token and retries with it", () async {
        when(() => user.getIdToken(true)).thenAnswer((_) async => "fresh-token");

        final response = await client.get(client.resolveUri("recipients/me"));

        expect(response.statusCode, 200);
        verify(() => user.getIdToken(true)).called(1);
        expect(requests.map((r) => r.headers["Authorization"]), ["Bearer expired-token", "Bearer fresh-token"]);
      });

      test("sends the same body again when retrying", () async {
        when(() => user.getIdToken(true)).thenAnswer((_) async => "fresh-token");

        await client.post(client.resolveUri("payouts/1/confirm"), body: '{"a":1}');

        expect(requests.map((r) => r.body), ['{"a":1}', '{"a":1}']);
        expect(requests.last.method, "POST");
      });

      test("throws a network error when the forced refresh fails offline", () async {
        when(() => user.getIdToken(true)).thenThrow(FirebaseAuthException(code: "network-request-failed"));

        await expectLater(
          client.get(client.resolveUri("recipients/me")),
          throwsA(isA<HttpException>()),
        );

        expect(requests, hasLength(1));
      });

      test("keeps other forced refresh errors as auth errors", () async {
        when(() => user.getIdToken(true)).thenThrow(FirebaseAuthException(code: "user-token-expired"));

        await expectLater(
          client.get(client.resolveUri("recipients/me")),
          throwsA(isA<FirebaseAuthException>().having((e) => e.code, "code", "user-token-expired")),
        );
      });
    });
  });
}
