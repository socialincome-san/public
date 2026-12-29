import "dart:math";

import "package:app/view/widgets/income/balance_card/balance_card_grid.dart";
import "package:collection/collection.dart";
import "package:flutter_test/flutter_test.dart";

void main() {
  group("balanceCardRowLengths", () {
    const expectedRowLengths = {
      0: <int>[],
      2: [2],
      10: [10],
      11: [6, 5],
      12: [6, 6],
      14: [7, 7],
      24: [8, 8, 8],
      36: [9, 9, 9, 9],
      48: [10, 10, 10, 9, 9],
      60: [10, 10, 10, 10, 10, 10],
    };

    expectedRowLengths.forEach((bubbleCount, rowLengths) {
      test("splits $bubbleCount bubbles into $rowLengths", () {
        expect(balanceCardRowLengths(bubbleCount), rowLengths);
      });
    });

    test("keeps the rows balanced for every program length", () {
      for (var bubbleCount = 1; bubbleCount <= 60; bubbleCount++) {
        final rowLengths = balanceCardRowLengths(bubbleCount);
        final longest = rowLengths.reduce(max);
        final shortest = rowLengths.reduce(min);

        expect(rowLengths.sum, bubbleCount);
        expect(rowLengths.length, (bubbleCount / 10).ceil());
        expect(longest, lessThanOrEqualTo(10));
        expect(longest - shortest, lessThanOrEqualTo(1));
        expect(rowLengths.isSorted((a, b) => b.compareTo(a)), isTrue, reason: "$bubbleCount bubbles: $rowLengths");
      }
    });
  });
}
