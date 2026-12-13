import "package:app/data/repositories/repositories.dart";
import "package:app/data/services/auth_service.dart";
import "package:dart_mappable/dart_mappable.dart";
import "package:flutter_bloc/flutter_bloc.dart";

part "signup_cubit.mapper.dart";
part "signup_state.dart";

// TODO add errors while signing up
/* void changeAlertVisibility(bool display, String key) {
    switch (key) {
      case "CodeCorrect":
      case "CodeWrong":
      case "LoginFail":
      case "PasswordReset":
      case "CreateUser":
      case "ineligible":
      case "formatError":
    } */

class SignupCubit extends Cubit<SignupState> {
  final AuthService authService;
  final CrashReportingRepository crashReportingRepository;
  final LocalUserSettingsRepository localUserSettingsRepository;

  SignupCubit({
    required this.crashReportingRepository,
    required this.authService,
    required this.localUserSettingsRepository,
  }) : super(const SignupState());

  Future<void> signupWithPhoneNumber({required String phoneNumber}) async {
    emit(state.copyWith(status: SignupStatus.loadingPhoneNumber));

    try {
      await authService.verifyPhoneNumber(phoneNumber);
      emit(
        state.copyWith(
          status: SignupStatus.enterVerificationCode,
          phoneNumber: phoneNumber,
        ),
      );
    } on Exception catch (ex, stackTrace) {
      crashReportingRepository.logError(ex, stackTrace);
      emit(
        state.copyWith(
          status: SignupStatus.phoneNumberFailure,
          exception: ex,
        ),
      );
    }
  }

  Future<void> submit({required String verificationCode, required String phoneNumber}) async {
    emit(state.copyWith(status: SignupStatus.loadingVerificationCode));

    if (verificationCode.isEmpty) {
      emit(state.copyWith(status: SignupStatus.verificationFailure, exception: Exception("Empty verification code")));
      return;
    }

    if (phoneNumber.isEmpty) {
      emit(
        state.copyWith(
          status: SignupStatus.phoneNumberFailure,
          exception: AuthException(code: "invalid-phone-number", message: "Empty phone number"),
        ),
      );
      return;
    }

    try {
      // Set before signing in: a successful sign-in immediately triggers the
      // dashboard, which would otherwise race this write. A stale flag after a
      // failed sign-in is harmless, since the next successful login sets it anyway.
      await localUserSettingsRepository.setWelcomeMessagePending(pending: true);
    } on Exception catch (ex, stackTrace) {
      // Not worth blocking login over; the welcome message just won't show.
      crashReportingRepository.logError(ex, stackTrace);
    }

    try {
      await authService.signInWith(verificationCode: verificationCode, phoneNumber: phoneNumber);
      emit(
        state.copyWith(
          status: SignupStatus.verificationSuccess,
          phoneNumber: phoneNumber,
        ),
      );
    } on Exception catch (ex, stackTrace) {
      crashReportingRepository.logError(ex, stackTrace);
      emit(
        state.copyWith(
          status: SignupStatus.verificationFailure,
          exception: ex,
        ),
      );
    }
  }

  Future<void> resendVerificationCode() {
    final phoneNumber = state.phoneNumber;
    if (phoneNumber == null || phoneNumber.isEmpty) {
      emit(state.copyWith(status: SignupStatus.phoneNumberFailure));
      return Future.value();
    }
    return signupWithPhoneNumber(phoneNumber: phoneNumber);
  }

  void changeToPhoneInput() {
    emit(
      state.copyWith(
        status: SignupStatus.enterPhoneNumber,
        phoneNumber: state.phoneNumber,
        exception: null,
      ),
    );
  }
}
