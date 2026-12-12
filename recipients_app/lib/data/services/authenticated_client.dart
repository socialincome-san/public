import "dart:async";
import "dart:io";

import "package:app/data/services/auth_service.dart";
import "package:firebase_app_check/firebase_app_check.dart";
import "package:firebase_auth/firebase_auth.dart";
import "package:http/http.dart" as http;

/// A HTTP client that automatically adds the Firebase ID token as
/// `Authorization: Bearer <token>` header, appCheckToken as X-Firebase-AppCheck header and sets `Content-Type: application/json`.
///
/// Wrap a real `http.Client` and pass this wrapper wherever authenticated
/// requests are required.
class AuthenticatedClient extends http.BaseClient {
  final FirebaseAuth _firebaseAuth;
  final http.Client _baseHttpClient;
  final Uri _baseUri;
  final FirebaseAppCheck _appCheck;

  static const _appCheckRetryDelay = Duration(seconds: 1);

  AuthenticatedClient(
    this._firebaseAuth,
    this._baseHttpClient,
    this._baseUri, {
    FirebaseAppCheck? appCheck,
  }) : _appCheck = appCheck ?? FirebaseAppCheck.instance;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    // Refuse cross-origin requests so Bearer + AppCheck tokens can't leak to
    // an unintended host if a caller passes an absolute URL.
    if (request.url.scheme != _baseUri.scheme ||
        request.url.host != _baseUri.host ||
        request.url.port != _baseUri.port) {
      throw ArgumentError.value(
        request.url,
        "request.url",
        "AuthenticatedClient authority does not match base "
            "'${_baseUri.scheme}://${_baseUri.host}:${_baseUri.port}'. Use resolveUri() with a relative path.",
      );
    }

    // Ensure JSON content type regardless of what `http` added earlier.
    request.headers.removeWhere((k, v) => k.toLowerCase() == "content-type");
    request.headers["content-type"] = "application/json";

    // Add app check token to access our Social Income API.
    request.headers["X-Firebase-AppCheck"] = await _getAppCheckToken();

    // Add Firebase ID token as Bearer authentication if available.
    final user = _firebaseAuth.currentUser;
    if (user != null) {
      final idToken = await _getIdToken(user);
      request.headers["Authorization"] = "Bearer $idToken";
    }

    // Send the request.
    var response = await _baseHttpClient
        .send(request)
        .timeout(
          const Duration(seconds: 30),
          onTimeout: () => throw TimeoutException("Request to '${request.url}' timed out. Please try again."),
        );

    // If statusCode 401 (Unauthorized) is returned, force-refresh id token and retry once.
    // A sent request cannot be sent again, so only requests whose body can be copied are retried.
    if (response.statusCode == 401 && request is http.Request) {
      final newToken = user == null ? null : await _getIdToken(user, forceRefresh: true);
      if (newToken != null) {
        await _releaseConnection(response);
        final retryRequest = _copyRequest(request);
        retryRequest.headers["Authorization"] = "Bearer $newToken";
        response = await _baseHttpClient
            .send(retryRequest)
            .timeout(
              const Duration(seconds: 30),
              onTimeout: () => throw TimeoutException("Request to '${request.url}' timed out. Please try again."),
            );
      }
    }

    return response;
  }

  Uri resolveUri(String path) {
    return _baseUri.resolve(path);
  }

  /// Releases the connection of a [response] that will not be used, so it can be reused for
  /// the next request. The connection stays busy until the body is read, so the body is read
  /// and discarded.
  static Future<void> _releaseConnection(http.StreamedResponse response) {
    return response.stream.timeout(const Duration(seconds: 30)).drain<void>();
  }

  /// Returns an unsent copy of [request], since `http` refuses to send the same request twice.
  static http.Request _copyRequest(http.Request request) {
    return http.Request(request.method, request.url)
      ..headers.addAll(request.headers)
      ..followRedirects = request.followRedirects
      ..maxRedirects = request.maxRedirects
      ..persistentConnection = request.persistentConnection
      ..bodyBytes = request.bodyBytes;
  }

  Future<String?> _getIdToken(User user, {bool forceRefresh = false}) async {
    try {
      return await user.getIdToken(forceRefresh);
    } on FirebaseAuthException catch (e) {
      // An offline token refresh is a network error, so callers fall back to cached data.
      if (e.code == "network-request-failed") {
        throw HttpException("Failed to get ID token: ${e.message}");
      }
      rethrow;
    }
  }

  Future<String> _getAppCheckToken() async {
    try {
      final appCheckToken = await _fetchAppCheckToken();
      if (appCheckToken == null) {
        throw AuthException(
          code: "invalid-app-check-token",
          message: "Failed to get App Check token. Can't verify user. Please try again later and update the app.",
        );
      }
      return appCheckToken;
    } on FirebaseException catch (e) {
      // Play Integrity exposes its error code only in the message string
      // (e.g. "IntegrityServiceException: -1: Integrity API is not available"),
      // so we substring-match. -1 = API_NOT_AVAILABLE, fixable by updating Play Store.
      final message = (e.message ?? "").toLowerCase();
      if (message.contains("integrity api is not available") || message.contains("integrityserviceexception: -1")) {
        throw AuthException(code: "play-integrity-unavailable", message: e.toString());
      }
      if (message.contains("app attestation failed")) {
        throw AuthException(code: "app-attestation-failed", message: e.toString());
      }
      // The SDK reports a dropped connection with the code "unknown", so what is left is treated
      // as a network error. Callers then fall back to cached data like for any failed request.
      throw HttpException("Failed to get App Check token: ${e.message}");
    }
  }

  Future<String?> _fetchAppCheckToken() async {
    try {
      return await _appCheck.getToken();
    } on FirebaseException {
      await Future<void>.delayed(_appCheckRetryDelay);
      return _appCheck.getToken();
    }
  }

  /// Close both this wrapper and the inner http client.
  @override
  void close() {
    _baseHttpClient.close();
    super.close();
  }
}
