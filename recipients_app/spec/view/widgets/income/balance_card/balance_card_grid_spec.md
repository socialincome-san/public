# BalanceCardGrid spec

The grid of bubbles below "My Payments" on the dashboard's balance card. It shows recipients how many payouts their program has and the status of each one.

Programs run for 6 to 60 months and pay out monthly, quarterly or yearly. The layout has to look balanced for all of them.

## Bubbles

- One bubble is one payout, not one month.
- `PayoutsCubit` calculates the number of payouts from the program duration and payout interval, rounding up. The grid only receives the total and needs no special case per interval.
- Bubbles run from the oldest payout (top left) to the last one (bottom right).
- Payouts already made show the color and icon of their `PayoutUiStatus`. All others are empty.
- If there are more payouts than the program total (for example, after a failed payout was sent again), only the oldest ones up to that total get a bubble. The payment list still shows all of them.

## Rows

1. A row has at most 10 bubbles.
2. There are as few rows as possible: `rows = ceil(payouts / 10)`.
3. Row lengths differ by at most one bubble. Longer rows come first.

| Program | Payouts | Rows |
| --- | --- | --- |
| 6 months, monthly | 6 | 6 |
| 12 months, monthly | 12 | 6 / 6 |
| 14 months, monthly | 14 | 7 / 7 |
| 24 months, monthly | 24 | 8 / 8 / 8 |
| 36 months, monthly | 36 | 9 / 9 / 9 / 9 |
| 48 months, monthly | 48 | 10 / 10 / 10 / 9 / 9 |
| 60 months, monthly | 60 | 10 / 10 / 10 / 10 / 10 / 10 |
| 24 months, quarterly | 8 | 8 |
| 60 months, quarterly | 20 | 10 / 10 |
| 24 months, yearly | 2 | 2 |
| 60 months, yearly | 5 | 5 |

## Size

- The longest row fills the card width, but a bubble is never larger than 40 px: `size = min(40, (width - gaps) / longest row)`.
- All bubbles on a card have the same size, so the size can differ between programs.
- The gap is 6 px between bubbles and between rows. Rows align left.
- The icon takes up 55% of the bubble.
- Bubbles and icons do not grow with the phone's text size.

## Why

- **At most 10 per row:** the previous 12 columns stood for the months of a year, which does not fit other payout intervals, and left uneven rows such as 12 / 2. With 8 per row, bubbles are larger, but the card gets much taller: 8 rows instead of 6 for 60 payouts.
- **Bubbles grow in shorter rows:** otherwise 6 / 6 would leave about 40% of the card width empty.
- **40 px limit:** without it, the 2 bubbles of a yearly program would be huge.

## Not included

- Labels below the bubbles, such as month or number.
- A marker for the payout interval, such as "quarterly".

## Tests

- `test/view/widgets/income/balance_card/balance_card_grid_test.dart`: the row rule for 0 to 60 payouts.
- `test/golden_tests/balance_card_container_golden_test.dart`: the rendered card.
