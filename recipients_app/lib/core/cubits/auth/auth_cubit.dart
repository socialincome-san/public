import "dart:async";
import "dart:io";

import "package:app/data/datasource/local/app_cache_database.dart";
import "package:app/data/models/api/recipient_self_update.dart";
import "package:app/data/models/recipient.dart";
import "package:app/data/repositories/repositories.dart";
import "package:app/data/services/auth_service.dart";
import "package:dart_mappable/dart_mappable.dart";
import "package:firebase_auth/firebase_auth.dart";
import "package:flutter_bloc/flutter_bloc.dart";

part "auth_cubit.mapper.dart";
part "auth_state.dart";

class AuthCubit extends Cubit<AuthState> {
  final UserRepository userRepository;
  final CrashReportingRepository crashReportingRepository;
  final AuthService authService;
  final AppCacheDatabase cacheDatabase;

  late final StreamSubscription<User?> _authSubscription;
  StreamSubscription<Recipient?>? _recipientSubscription;
  int _recipientListenerVersion = 0;

  AuthCubit({
    required this.userRepository,
    required this.crashReportingRepository,
    required this.authService,
    required this.cacheDatabase,
  }) : super(const AuthState()) {
    /// Register a listener which will be triggered if the auth state of the user
    /// changes for whatever reason.
    _authSubscription = authService.authStateChanges().listen((user) async {
      if (user != null) {
        await _listenToRecipient(user);
      } else {
        _recipientListenerVersion++;
        await _recipientSubscription?.cancel();
        _recipientSubscription = null;
        emit(const AuthState());
      }
    });
  }

  Future<void> _listenToRecipient(User user) async {
    final version = ++_recipientListenerVersion;
    final previousSubscription = _recipientSubscription;
    _recipientSubscription = null;
    await previousSubscription?.cancel();

    if (version != _recipientListenerVersion) {
      return;
    }

    _recipientSubscription = userRepository
        .fetchRecipient(user)
        .listen(
          (recipient) {
            if (version != _recipientListenerVersion) {
              return;
            }
            if (recipient == null) {
              emit(const AuthState(status: AuthStatus.authenticatedWithoutRecipient));
              return;
            }

            emit(
              AuthState(
                status: AuthStatus.authenticated,
                firebaseUser: user,
                recipient: recipient,
              ),
            );
          },
          onError: (Object error, StackTrace stackTrace) {
            if (version != _recipientListenerVersion) {
              return;
            }
            if (error is SocketException) {
              // Do not log this kind of errors in Sentry as they are caused by network issues on the client side
              // and do not indicate a problem in the app itself.
            } else {
              crashReportingRepository.logError(error is Exception ? error : Exception(error.toString()), stackTrace);
            }

            // Only emit failure if we don't already have a recipient
            if (state.recipient == null) {
              emit(
                AuthState(
                  status: AuthStatus.failure,
                  exception: error is Exception ? error : Exception(error.toString()),
                ),
              );
            }
          },
        );
  }

  /// Checks if user is logged in already.
  /// If so, emit [AuthState] with [AuthStatus.authenticated].
  /// Otherwise, emit [AuthState] with [AuthStatus.unauthenticated].
  Future<void> init() async {
    emit(const AuthState(status: AuthStatus.loading));

    final user = userRepository.currentUser;

    if (user != null) {
      await _listenToRecipient(user);
    } else {
      emit(const AuthState());
    }
  }

  Future<void> refreshRecipient() async {
    final user = state.firebaseUser;
    if (user != null && state.status != AuthStatus.updatingRecipient) {
      await _listenToRecipient(user);
    }
  }

  /// Use the RecipientSelfUpdate model to update the recipient.
  Future<bool> updateRecipient({required RecipientSelfUpdate selfUpdate}) async {
    _recipientListenerVersion++;
    final previousSubscription = _recipientSubscription;
    _recipientSubscription = null;
    await previousSubscription?.cancel();

    emit(state.copyWith(status: AuthStatus.updatingRecipient));

    try {
      final updatedRecipient = await userRepository.updateRecipient(selfUpdate);

      emit(
        state.copyWith(
          status: AuthStatus.updateRecipientSuccess,
          recipient: updatedRecipient,
          exception: null,
        ),
      );
      return true;
    } on Exception catch (ex, stackTrace) {
      crashReportingRepository.logError(ex, stackTrace);
      emit(
        state.copyWith(
          status: AuthStatus.updateRecipientFailure,
          exception: ex,
        ),
      );
      return false;
    }
  }

  Future<void> logout() async {
    _recipientListenerVersion++;
    final previousSubscription = _recipientSubscription;
    _recipientSubscription = null;
    await previousSubscription?.cancel();

    emit(const AuthState(status: AuthStatus.loading));
    try {
      await authService.signOut();
      await cacheDatabase.clearAll();
      emit(const AuthState());
    } on Exception catch (ex, stackTrace) {
      crashReportingRepository.logError(ex, stackTrace);
      emit(
        state.copyWith(
          status: AuthStatus.failure,
          exception: ex,
        ),
      );
    }
  }

  @override
  Future<void> close() async {
    await _authSubscription.cancel();
    await _recipientSubscription?.cancel();
    return super.close();
  }
}
