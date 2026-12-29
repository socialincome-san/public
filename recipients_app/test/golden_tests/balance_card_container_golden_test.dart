import "package:alchemist/alchemist.dart";
import "package:app/core/cubits/payment/payouts_cubit.dart";
import "package:app/data/enums/balance_card_status.dart";
import "package:app/data/enums/payout_status.dart";
import "package:app/data/enums/payout_ui_status.dart";
import "package:app/data/models/payment/mapped_payout.dart";
import "package:app/data/models/payment/next_payout_data.dart";
import "package:app/data/models/payment/payout.dart";
import "package:app/data/models/payment/payouts_ui_state.dart";
import "package:app/view/widgets/income/income.dart";
import "package:flutter_test/flutter_test.dart";
import "package:mocktail/mocktail.dart";

import "../helpers/device.dart";
import "../helpers/golden_test_device_scenario.dart";
import "../helpers/pump_app.dart";

void main() {
  late PayoutsCubit mockPayoutsCubit;

  setUp(() {
    mockPayoutsCubit = MockPayoutsCubit();
  });

  group("ListTile Golden Tests", () {
    goldenTest(
      "renders correctly",
      fileName: "balance_card_confirmed",
      pumpWidget: (tester, widget) {
        when(() => mockPayoutsCubit.state).thenReturn(
          PayoutsState(
            payoutsUiState: PayoutsUiState(
              status: BalanceCardStatus.allConfirmed,
              nextPayout: const NextPayoutData(
                amount: 100,
                currency: "SLE",
                daysToPayout: 10,
              ),
              confirmedPayoutsCount: 2,
              unconfirmedPayoutsCount: 0,
              programTotalCountOfPayments: 36,
              payouts: [
                MappedPayout(
                  payout: Payout(
                    id: "2",
                    paymentAt: DateTime(2023, 8),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "2",
                    createdAt: DateTime(2023, 8),
                  ),
                  uiStatus: PayoutUiStatus.confirmed,
                ),
                MappedPayout(
                  payout: Payout(
                    id: "1",
                    paymentAt: DateTime(2023, 7),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "1",
                    createdAt: DateTime(2023, 7),
                  ),
                  uiStatus: PayoutUiStatus.confirmed,
                ),
              ],
            ),
          ),
        );

        return tester.pumpApp(widget, paymentsCubit: mockPayoutsCubit);
      },
      builder: () => GoldenTestDeviceScenario(
        name: "only confirmed payments",
        builder: () => const BalanceCardContainer(),
      ),
    );

    goldenTest(
      "renders correctly",
      fileName: "balance_card_confirmed_and_paid",
      pumpWidget: (tester, widget) {
        when(() => mockPayoutsCubit.state).thenReturn(
          PayoutsState(
            payoutsUiState: PayoutsUiState(
              status: BalanceCardStatus.allConfirmed,
              nextPayout: const NextPayoutData(
                amount: 100,
                currency: "SLE",
                daysToPayout: 10,
              ),
              confirmedPayoutsCount: 1,
              unconfirmedPayoutsCount: 1,
              programTotalCountOfPayments: 36,
              payouts: [
                MappedPayout(
                  payout: Payout(
                    id: "1",
                    paymentAt: DateTime(2023, 7),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "1",
                    createdAt: DateTime(2023, 7),
                  ),
                  uiStatus: PayoutUiStatus.confirmed,
                ),
                MappedPayout(
                  payout: Payout(
                    id: "2",
                    paymentAt: DateTime(2023, 8),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "2",
                    createdAt: DateTime(2023, 8),
                  ),
                  uiStatus: PayoutUiStatus.toReview,
                ),
              ],
            ),
          ),
        );

        return tester.pumpApp(widget, paymentsCubit: mockPayoutsCubit);
      },
      builder: () => GoldenTestDeviceScenario(
        name: "confirmed and in review payments",
        builder: () => const BalanceCardContainer(),
      ),
    );

    goldenTest(
      "renders correctly",
      fileName: "balance_card_confirmed_and_contested",
      pumpWidget: (tester, widget) {
        when(() => mockPayoutsCubit.state).thenReturn(
          PayoutsState(
            payoutsUiState: PayoutsUiState(
              status: BalanceCardStatus.allConfirmed,
              nextPayout: const NextPayoutData(
                amount: 100,
                currency: "SLE",
                daysToPayout: 10,
              ),
              confirmedPayoutsCount: 1,
              unconfirmedPayoutsCount: 1,
              programTotalCountOfPayments: 36,
              payouts: [
                MappedPayout(
                  payout: Payout(
                    id: "1",
                    paymentAt: DateTime(2023, 7),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "1",
                    createdAt: DateTime(2023, 7),
                  ),
                  uiStatus: PayoutUiStatus.confirmed,
                ),
                MappedPayout(
                  payout: Payout(
                    id: "2",
                    paymentAt: DateTime(2023, 8),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "2",
                    createdAt: DateTime(2023, 8),
                  ),
                  uiStatus: PayoutUiStatus.contested,
                ),
              ],
            ),
          ),
        );

        return tester.pumpApp(widget, paymentsCubit: mockPayoutsCubit);
      },
      builder: () => GoldenTestDeviceScenario(
        name: "confirmed and contested payments",
        builder: () => const BalanceCardContainer(),
      ),
    );

    goldenTest(
      "renders correctly",
      fileName: "balance_card_confirmed_and_triple_inreview",
      pumpWidget: (tester, widget) {
        when(() => mockPayoutsCubit.state).thenReturn(
          PayoutsState(
            payoutsUiState: PayoutsUiState(
              status: BalanceCardStatus.onHold,
              nextPayout: const NextPayoutData(
                amount: 100,
                currency: "SLE",
                daysToPayout: 10,
              ),
              confirmedPayoutsCount: 1,
              unconfirmedPayoutsCount: 3,
              programTotalCountOfPayments: 36,
              payouts: [
                MappedPayout(
                  payout: Payout(
                    id: "4",
                    paymentAt: DateTime(2023, 7),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "4",
                    createdAt: DateTime(2023, 7),
                  ),
                  uiStatus: PayoutUiStatus.confirmed,
                ),
                MappedPayout(
                  payout: Payout(
                    id: "3",
                    paymentAt: DateTime(2023, 8),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "3",
                    createdAt: DateTime(2023, 8),
                  ),
                  uiStatus: PayoutUiStatus.onHoldToReview,
                ),
                MappedPayout(
                  payout: Payout(
                    id: "2",
                    paymentAt: DateTime(2023, 9),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "2",
                    createdAt: DateTime(2023, 9),
                  ),
                  uiStatus: PayoutUiStatus.onHoldToReview,
                ),
                MappedPayout(
                  payout: Payout(
                    id: "1",
                    paymentAt: DateTime(2023, 10),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "1",
                    createdAt: DateTime(2023, 10),
                  ),
                  uiStatus: PayoutUiStatus.onHoldToReview,
                ),
              ],
            ),
          ),
        );

        return tester.pumpApp(widget, paymentsCubit: mockPayoutsCubit);
      },
      builder: () => GoldenTestDeviceScenario(
        name: "confirmed and contested payments",
        builder: () => const BalanceCardContainer(),
      ),
    );

    goldenTest(
      "renders correctly",
      fileName: "balance_card_confirmed_and_triple_contested",
      pumpWidget: (tester, widget) {
        when(() => mockPayoutsCubit.state).thenReturn(
          PayoutsState(
            payoutsUiState: PayoutsUiState(
              status: BalanceCardStatus.allConfirmed,
              nextPayout: const NextPayoutData(
                amount: 100,
                currency: "SLE",
                daysToPayout: 10,
              ),
              confirmedPayoutsCount: 1,
              unconfirmedPayoutsCount: 0,
              programTotalCountOfPayments: 36,
              payouts: [
                MappedPayout(
                  payout: Payout(
                    id: "4",
                    paymentAt: DateTime(2023, 7),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "4",
                    createdAt: DateTime(2023, 7),
                  ),
                  uiStatus: PayoutUiStatus.confirmed,
                ),
                MappedPayout(
                  payout: Payout(
                    id: "3",
                    paymentAt: DateTime(2023, 8),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "3",
                    createdAt: DateTime(2023, 8),
                  ),
                  uiStatus: PayoutUiStatus.contested,
                ),
                MappedPayout(
                  payout: Payout(
                    id: "2",
                    paymentAt: DateTime(2023, 9),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "2",
                    createdAt: DateTime(2023, 9),
                  ),
                  uiStatus: PayoutUiStatus.contested,
                ),
                MappedPayout(
                  payout: Payout(
                    id: "1",
                    paymentAt: DateTime(2023, 10),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "1",
                    createdAt: DateTime(2023, 10),
                  ),
                  uiStatus: PayoutUiStatus.contested,
                ),
              ],
            ),
          ),
        );

        return tester.pumpApp(widget, paymentsCubit: mockPayoutsCubit);
      },
      builder: () => GoldenTestDeviceScenario(
        name: "confirmed and contested payments",
        builder: () => const BalanceCardContainer(),
      ),
    );

    goldenTest(
      "renders correctly",
      fileName: "balance_card_program_completed",
      pumpWidget: (tester, widget) {
        when(() => mockPayoutsCubit.state).thenReturn(
          PayoutsState(
            payoutsUiState: PayoutsUiState(
              status: BalanceCardStatus.allConfirmed,
              nextPayout: const NextPayoutData(
                amount: 0,
                currency: "SLE",
                daysToPayout: 1,
              ),
              confirmedPayoutsCount: 2,
              unconfirmedPayoutsCount: 0,
              programTotalCountOfPayments: 2,
              payouts: [
                MappedPayout(
                  payout: Payout(
                    id: "2",
                    paymentAt: DateTime(2023, 8),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "2",
                    createdAt: DateTime(2023, 8),
                  ),
                  uiStatus: PayoutUiStatus.confirmed,
                ),
                MappedPayout(
                  payout: Payout(
                    id: "1",
                    paymentAt: DateTime(2023, 7),
                    amount: 100,
                    currency: "SLE",
                    status: PayoutStatus.confirmed,
                    recipientId: "1",
                    createdAt: DateTime(2023, 7),
                  ),
                  uiStatus: PayoutUiStatus.confirmed,
                ),
              ],
            ),
          ),
        );

        return tester.pumpApp(widget, paymentsCubit: mockPayoutsCubit);
      },
      builder: () => GoldenTestDeviceScenario(
        name: "program completed",
        builder: () => const BalanceCardContainer(),
      ),
    );

    const programs = [
      (name: "14_monthly", device: Device.iphone11, paidCount: 5, totalCount: 14),
      (name: "60_monthly", device: Device.iphone11, paidCount: 22, totalCount: 60),
      (name: "60_monthly_small_phone", device: Device.smallPhone, paidCount: 22, totalCount: 60),
      (name: "8_quarterly", device: Device.iphone11, paidCount: 3, totalCount: 8),
      (name: "2_yearly", device: Device.iphone11, paidCount: 1, totalCount: 2),
    ];

    for (final program in programs) {
      goldenTest(
        "renders ${program.name} payouts",
        fileName: "balance_card_${program.name}",
        pumpWidget: (tester, widget) {
          when(() => mockPayoutsCubit.state).thenReturn(
            PayoutsState(
              payoutsUiState: _confirmedPayoutsUiState(
                paidCount: program.paidCount,
                totalCount: program.totalCount,
              ),
            ),
          );

          return tester.pumpApp(widget, paymentsCubit: mockPayoutsCubit);
        },
        builder: () => GoldenTestDeviceScenario(
          name: program.name,
          device: program.device,
          builder: () => const BalanceCardContainer(),
        ),
      );
    }
  });
}

PayoutsUiState _confirmedPayoutsUiState({required int paidCount, required int totalCount}) {
  return PayoutsUiState(
    status: BalanceCardStatus.allConfirmed,
    nextPayout: const NextPayoutData(amount: 100, currency: "SLE", daysToPayout: 10),
    confirmedPayoutsCount: paidCount,
    unconfirmedPayoutsCount: 0,
    programTotalCountOfPayments: totalCount,
    payouts: List.generate(
      paidCount,
      (index) => MappedPayout(
        payout: Payout(
          id: "$index",
          paymentAt: DateTime(2023, index + 1),
          amount: 100,
          currency: "SLE",
          status: PayoutStatus.confirmed,
          recipientId: "1",
          createdAt: DateTime(2023, index + 1),
        ),
        uiStatus: PayoutUiStatus.confirmed,
      ),
    ),
  );
}
