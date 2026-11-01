import "package:app/data/enums/payout_ui_status.dart";
import "package:flutter/material.dart";

class PaymentStatusIcon extends StatelessWidget {
  final PayoutUiStatus status;
  final double size;
  final double iconSize;

  const PaymentStatusIcon({
    super.key,
    required this.status,
    this.size = 20,
    this.iconSize = 14,
  });

  @override
  Widget build(BuildContext context) {
    return CircleAvatar(
      radius: size / 2,
      backgroundColor: status.color,
      child: Icon(
        size: iconSize,
        status.icon,
        color: status.iconColor,
      ),
    );
  }
}
