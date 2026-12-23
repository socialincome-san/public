import "dart:async";

import "package:app/core/cubits/auth/auth_cubit.dart";
import "package:app/core/cubits/payment/payouts_cubit.dart";
import "package:app/data/datasource/demo/user_demo_data_source.dart";
import "package:app/data/models/recipient.dart";
import "package:app/data/repositories/repositories.dart";
import "package:app/view/pages/dashboard_page.dart";
import "package:app/view/widgets/income/balance_card/balance_card_container.dart";
import "package:bloc_test/bloc_test.dart";
import "package:flutter/material.dart";
import "package:flutter_bloc/flutter_bloc.dart";
import "package:flutter_test/flutter_test.dart";
import "package:mocktail/mocktail.dart";

import "../../helpers/pump_app.dart";

class MockAuthCubit extends MockCubit<AuthState> implements AuthCubit {}

class MockPaymentRepository extends Mock implements PaymentRepository {}

class MockSurveyRepository extends Mock implements SurveyRepository {}

class MockLocalUserSettingsRepository extends Mock implements LocalUserSettingsRepository {}

class MockCrashReportingRepository extends Mock implements CrashReportingRepository {}

void main() {
  late MockAuthCubit authCubit;
  late MockPaymentRepository paymentRepository;
  late MockSurveyRepository surveyRepository;
  late MockLocalUserSettingsRepository settingsRepository;
  late StreamController<AuthState> authStates;
  late Recipient recipient;

  AuthState authenticated(Recipient recipient) => AuthState(status: AuthStatus.authenticated, recipient: recipient);

  setUp(() {
    authCubit = MockAuthCubit();
    paymentRepository = MockPaymentRepository();
    surveyRepository = MockSurveyRepository();
    settingsRepository = MockLocalUserSettingsRepository();
    authStates = StreamController<AuthState>();
    recipient = UserDemoDataSource().recipient;

    whenListen(authCubit, authStates.stream, initialState: authenticated(recipient));
    when(() => paymentRepository.fetchPayouts()).thenAnswer((_) => Stream.value([]));
    when(
      () => surveyRepository.fetchSurveys(recipientId: any(named: "recipientId")),
    ).thenAnswer((_) => Stream.value([]));
    when(() => settingsRepository.isWelcomeMessagePending()).thenAnswer((_) async => false);
  });

  tearDown(() => authStates.close());

  Future<void> pumpPage(WidgetTester tester) async {
    await tester.pumpApp(
      MultiRepositoryProvider(
        providers: [
          RepositoryProvider<PaymentRepository>.value(value: paymentRepository),
          RepositoryProvider<SurveyRepository>.value(value: surveyRepository),
          RepositoryProvider<LocalUserSettingsRepository>.value(value: settingsRepository),
          RepositoryProvider<CrashReportingRepository>.value(value: MockCrashReportingRepository()),
        ],
        child: BlocProvider<AuthCubit>.value(
          value: authCubit,
          child: const Scaffold(body: DashboardPage()),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets("refreshes the recipient when the app returns to the foreground", (tester) async {
    await pumpPage(tester);
    verifyNever(() => authCubit.refreshRecipient());

    tester.binding
      ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
      ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);

    verify(() => authCubit.refreshRecipient()).called(1);
  });

  testWidgets("refreshes the recipient on pull-to-refresh", (tester) async {
    await pumpPage(tester);

    await tester.fling(find.byType(ListView), const Offset(0, 400), 1000);
    await tester.pumpAndSettle();

    verify(() => authCubit.refreshRecipient()).called(1);
  });

  testWidgets("recalculates the payouts only when the program changed", (tester) async {
    await pumpPage(tester);
    final payoutsCubit = tester.element(find.byType(BalanceCardContainer)).read<PayoutsCubit>();
    clearInteractions(paymentRepository);

    authStates.add(authenticated(recipient.copyWith(contact: recipient.contact.copyWith(firstName: "New"))));
    await tester.pumpAndSettle();
    verifyNever(() => paymentRepository.fetchPayouts());

    authStates.add(authenticated(recipient.copyWith(program: recipient.program.copyWith(payoutPerInterval: 999))));
    await tester.pumpAndSettle();
    // Cancelling the finished payouts stream completes outside the test's fake async zone.
    await tester.runAsync(() => Future<void>.delayed(Duration.zero));
    await tester.pumpAndSettle();
    verify(() => paymentRepository.fetchPayouts()).called(1);
    expect(payoutsCubit.state.payoutsUiState?.nextPayout.amount, 999);
  });
}
