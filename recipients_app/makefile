.PHONY: generate watch test check-all check-format check-lint clean get translations fontsize-smallest fontsize-regular fontsize-largest flavor-stage flavor-prod

generate:
	fvm dart run build_runner build

watch:
	fvm dart run build_runner watch

run-tests: 
	fvm flutter test

update-tests:
	fvm flutter test --update-goldens

# CI (.github/workflows/recipients-app.yml) runs check-format and check-lint without FVM.
# ?= means "use fvm unless a value was already set".
FVM ?= fvm

check-all: check-format check-lint

# drift writes *.g.dart at 80 columns and, unlike dart_mappable, without a "dart format off" header
check-format:
	find lib test -name '*.dart' ! -name '*.g.dart' -print0 | xargs -0 $(FVM) dart format --output=none --set-exit-if-changed

check-lint:
	$(FVM) flutter analyze

clean:
	fvm flutter clean

get: 
	fvm flutter pub get

clean-get:
	make clean && make get

translations:
	fvm flutter gen-l10n

fontsize-smallest:
	adb shell settings put system font_scale 0.8

fontsize-regular:
	adb shell settings put system font_scale 1.0

fontsize-largest:
	adb shell settings put system font_scale 1.3

flavor-stage:
	flutterfire config --project=social-income-staging --out=lib/firebase_options_stage.dart --ios-bundle-id=org.socialincome.app.stage  --ios-out=ios/flavors/stage/GoogleService-Info.plist  --android-package-name=org.socialincome.app.stage  --android-out=android/app/src/stage/google-services.json

flavor-prod:
	flutterfire config --project=social-income-prod --out=lib/firebase_options_prod.dart --ios-bundle-id=org.socialincome.app  --ios-out=ios/flavors/prod/GoogleService-Info.plist  --android-package-name=org.socialincome.app  --android-out=android/app/src/prod/google-services.json

clean-build:
	make clean && make get && make generate && make translations

# After this initial running of "flutterfire configure", you need to re-run the command any time that you:
# - Start supporting a new platform in your Flutter app.
# - Start using a new Firebase service or product in your Flutter app, especially if you start using sign-in with Google, Crashlytics, Performance Monitoring, or Realtime Database.
# Re-running the command ensures that your Flutter app's Firebase configuration is up-to-date and (for Android) automatically adds any required Gradle plugins to your app.
