import "package:app/data/enums/payout_status.dart";
import "package:app/data/enums/payout_ui_status.dart";
import "package:app/data/models/payment/mapped_payout.dart";
import "package:app/data/models/payment/payout.dart";
import "package:app/ui/icons/payment_status_icon.dart";
import "package:app/view/widgets/income/balance_card/balance_card_grid.dart";
import "package:flutter/material.dart";
import "package:flutter_test/flutter_test.dart";

void main() {
  for (final (paymentCount, expectedRowSizes) in [
    (6, [6]),
    (9, [5, 4]),
    (14, [7, 7]),
    (36, [8, 7, 7, 7, 7]),
    (60, [8, 8, 8, 8, 7, 7, 7, 7]),
  ]) {
    testWidgets(
      "distributes $paymentCount payments evenly across rows of at most 8",
      (tester) async {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: BalanceCardGrid(
                payments: const [],
                programTotalCountOfPayments: paymentCount,
              ),
            ),
          ),
        );

        final rows = tester.widgetList<Row>(
          find.descendant(
            of: find.byType(LayoutBuilder),
            matching: find.byType(Row),
          ),
        );
        expect(rows.map((row) => row.children.length), expectedRowSizes);

        final sizedBoxes = tester.widgetList<SizedBox>(
          find.descendant(
            of: find.byType(Row),
            matching: find.byType(SizedBox),
          ),
        );
        expect(sizedBoxes.length, paymentCount);
        for (final box in sizedBoxes) {
          expect(box.width, isNotNull);
          expect(box.height, box.width);
          expect(box.width, greaterThan(0));
        }

        final icons = tester.widgetList<PaymentStatusIcon>(
          find.descendant(
            of: find.byType(Row),
            matching: find.byType(PaymentStatusIcon),
          ),
        );
        expect(
          icons.map((icon) => icon.status).toList(),
          [
            PayoutUiStatus.toBePaid,
            ...List.filled(paymentCount - 1, PayoutUiStatus.empty),
          ],
        );
      },
    );
  }

  testWidgets("preserves payment status order for non-empty payments", (tester) async {
    final baseDate = DateTime(2026, 1, 1);
    final payments = [
      MappedPayout(
        payout: Payout(
          id: "p1",
          amount: 100,
          currency: "SLE",
          paymentAt: baseDate,
          status: PayoutStatus.confirmed,
          recipientId: "r1",
          createdAt: baseDate,
        ),
        uiStatus: PayoutUiStatus.confirmed,
      ),
      MappedPayout(
        payout: Payout(
          id: "p2",
          amount: 100,
          currency: "SLE",
          paymentAt: baseDate,
          status: PayoutStatus.paid,
          recipientId: "r1",
          createdAt: baseDate,
        ),
        uiStatus: PayoutUiStatus.toBeConfirmed,
      ),
    ];

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: BalanceCardGrid(
            payments: payments,
            programTotalCountOfPayments: 4,
          ),
        ),
      ),
    );

    final icons = tester.widgetList<PaymentStatusIcon>(
      find.descendant(
        of: find.byType(Row),
        matching: find.byType(PaymentStatusIcon),
      ),
    );
    expect(
      icons.map((icon) => icon.status).toList(),
      [
        PayoutUiStatus.confirmed,
        PayoutUiStatus.toBeConfirmed,
        PayoutUiStatus.toBePaid,
        PayoutUiStatus.empty,
      ],
    );
  });
}
