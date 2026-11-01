import "dart:math";

import "package:app/data/enums/payout_ui_status.dart";
import "package:app/data/models/payment/mapped_payout.dart";
import "package:app/ui/icons/payment_status_icon.dart";
import "package:flutter/material.dart";

const _kMaxBubblesPerRow = 10;
const _kMaxBubbleSize = 40.0;
const _kBubbleSpacing = 6.0;
const _kIconToBubbleRatio = 0.55;

/// Splits [bubbleCount] into as few rows as possible, with row lengths that differ by at most one.
/// For example, 14 becomes 7/7 and 48 becomes 10/10/10/9/9.
List<int> balanceCardRowLengths(int bubbleCount) {
  final rowCount = (bubbleCount / _kMaxBubblesPerRow).ceil();

  return List.generate(rowCount, (row) {
    final hasExtraBubble = row < bubbleCount % rowCount;
    return bubbleCount ~/ rowCount + (hasExtraBubble ? 1 : 0);
  });
}

/// Shows one bubble per payout of the program, starting with the oldest.
class BalanceCardGrid extends StatelessWidget {
  final List<MappedPayout> payments;
  final int programTotalCountOfPayments;

  const BalanceCardGrid({
    super.key,
    required this.payments,
    required this.programTotalCountOfPayments,
  });

  @override
  Widget build(BuildContext context) {
    final rowLengths = balanceCardRowLengths(programTotalCountOfPayments);
    if (rowLengths.isEmpty) return const SizedBox.shrink();

    return LayoutBuilder(
      builder: (context, constraints) {
        final bubbleSize = _bubbleSize(constraints.maxWidth, rowLengths.first);
        var nextIndex = 0;

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: _kBubbleSpacing,
          children: [
            for (final rowLength in rowLengths)
              Row(
                spacing: _kBubbleSpacing,
                children: List.generate(
                  rowLength,
                  (_) => PaymentStatusIcon(
                    status: _statusAt(nextIndex++),
                    size: bubbleSize,
                    iconSize: bubbleSize * _kIconToBubbleRatio,
                  ),
                ),
              ),
          ],
        );
      },
    );
  }

  /// The longest row fills [availableWidth], unless its bubbles would get larger than [_kMaxBubbleSize].
  double _bubbleSize(double availableWidth, int longestRowLength) {
    final totalSpacing = _kBubbleSpacing * (longestRowLength - 1);
    return min(_kMaxBubbleSize, (availableWidth - totalSpacing) / longestRowLength);
  }

  PayoutUiStatus _statusAt(int index) {
    if (index < payments.length) return payments[index].uiStatus;

    final isNextPayout = index == payments.length;
    final hasPayoutToBePaid = payments.any((payment) => payment.uiStatus == PayoutUiStatus.toBePaid);

    return isNextPayout && !hasPayoutToBePaid ? PayoutUiStatus.toBePaid : PayoutUiStatus.empty;
  }
}
