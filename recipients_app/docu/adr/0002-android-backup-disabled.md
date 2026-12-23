# ADR 0002: Android backup is turned off

- Status: accepted
- Date: 2026-12-23

## Context

[ADR 0001](0001-offline-cache-storage-location.md) moved the offline
cache database on Android to `files/offline_cache/` and excluded only
that directory from cloud backup and device-to-device transfer. The
manifest did not set `android:allowBackup`, so it kept its default,
`true`, and everything else the app stores was still backed up.

A security scan with Aikido flagged the missing `allowBackup` setting.
Looking at what the app stores outside the offline cache:

- Firebase Auth keeps the signed-in user and its token response,
  including the refresh token, in the SharedPreferences file
  `com.google.firebase.auth.api.Store.<key>`. Since at least
  `firebase-auth` 24.1.0 it encrypts these values before writing them,
  with a Tink keyset whose master key lives in the Android Keystore
  (`firebear_main_key_id_for_storage_crypto.<key>`). Keystore keys are
  never part of a backup or device transfer, so a restored session
  cannot be decrypted on another phone. Older, unencrypted values are
  still read. This was found by reading the compiled classes
  `com.google.firebase.auth.internal.zzce` and `zzcb` with `javap`;
  Firebase Auth for Android is not open source and does not document
  it.
- Firebase also caches its App Check, Installations and Messaging
  tokens on the device. It was not checked whether these are encrypted.
- The app's own local settings (`LocalUserSettingsRepository`) hold
  only display flags, such as whether the welcome message was seen.

So backup does not, as far as we know, move a signed-in session to
another phone. It also keeps nothing a recipient would miss: everything
else can be fetched again after signing in. Whether a backup is safe,
however, depends on how each library stores its data, which is
undocumented and can change with any update. Recipients often share
phones or pass them on.

On Android 12 and higher, `allowBackup="false"` turns off cloud backup
but not device-to-device transfer. Only `dataExtractionRules` controls
the transfer.

## Decision

Backup is turned off as defence in depth.

- `android:allowBackup="false"` is set on the `<application>` element
  in `android/app/src/main/AndroidManifest.xml`. All flavors inherit
  it.
- `res/xml/data_extraction_rules.xml` (Android 12 and higher) excludes
  the `root`, `file`, `database`, `sharedpref` and `external` domains
  from both `cloud-backup` and `device-transfer`. It also excludes
  `device_root`, `device_file`, `device_database` and
  `device_sharedpref`, which cover device-protected storage.
- `res/xml/backup_rules.xml` (Android 11 and lower) stays as it is. It
  has no effect while `allowBackup` is `false`. But it is kept as a 
  safeguard should backup ever be turned on again.

## Alternatives considered

- **Exclude only the Firebase Auth file.** Backup rules take exact
  paths without wildcards. The file name ends in a key that Firebase
  derives internally and may change with an SDK update, so the
  exclusion could stop matching without anyone noticing. It would also
  leave out the other libraries.
- **Keep `allowBackup` and exclude the whole `sharedpref` domain.**
  This is a denylist: data that a library writes to `files/` or a
  database would be backed up until someone excludes it. All that
  backup would still keep is the display flags, and the scanner would
  keep flagging the setting.
- **Keep the default and rely on Firebase's encryption.** This depends
  on undocumented behaviour of every library the app uses, for no
  benefit to recipients.

## Consequences

- No app data leaves the device through Android backup or device
  transfer, whatever a library stores and however it stores it.
- After a new phone, a restore or a reinstall, recipients sign in again
  with their phone number and see the welcome message again. Because
  of the Keystore encryption, signing in again was already needed
  before this change.
- New data the app or a library stores is not backed up unless someone
  deliberately changes this decision.
- This was not yet checked with a real backup, restore or device
  transfer on a device.
