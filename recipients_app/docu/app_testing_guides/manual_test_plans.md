# Manual test plans

Usually these tests are done on the environment STAGING. Testaccounts
can be created in the Admin Staging Tool
https://staging.socialincome.org/en/int/login.

## Phone verification and Login, Logout

- Login via phone number (Success case)
- Login via phone number (Error cases)
  - Enter wrong OTP
    - Error message is: "Failed to verify the code. Please check your Internet and try again."
  - Test resending of a OTP code
    - After some time, a new SMS with the same OTP as one from the first SMS is received.
  - Test OTP code expired (Expired after 10 Minutes)
    - Error message is : "Failed to verify the code. Please check your Internet and try again."
  - Enter an invalid phone number like +4901991234567.
    - Error message is: "Invalid phone number. Please check your phone number and try again."
  - Login with valid phone number but no recipient account exists.
    - Enter a valid phone number but one which is not used by a registered recipient. E.g. the phone number of your husband. The number must be a real one to be able to receive a OTP code.
    - Wait for the OTP and enter it to login.
    - Error message is: "No recipient account found for this phone number. Please check your phone number or contact your local partner."

- User stays logged in after app restart.
- Switch off the internet and try to login. 
  - An error message is occurs "Failed to send verification code. Please check your Internet and try again. ...".
  - The offline banner is shown.
- Logout of the app: Go to “Edit”, scroll down and “Sign Out” => The
  user is signed out and back on the Login page. This also works if
  there is no internet.

## Very first login after app installation
- After the first successful login, the user sees a welcome message "Welcome to the Social Income app!" on the dashboard.
  - The welcome message is visible until the user clicks on the X button. 
  - The welcome message is never shown again until the user uninstalls and reinstalls the app.
- After the first successful login and if "Terms Accepted" is false in the Portal for the user, the user sees the Onboarding page.
  - On this page the user can add a successor or modify a existing successor.
  - The text link “Privacy Policy” opens a webview with the privacy policy.
  - The user needs to "Accept and Continue" the privacy policy to continue.
  - A new or modified successor, is saved to the portal (Check the user data on the portal).
  - On the next login, the onboarding page is not shown.

## Demo mode

- Switch between normal mode and demo mode

## Profile/Account

- Tap on “Edit” and change personal data. => There should be a message
  “Profile updated successfully” after the change
- Switch off the internet and tap on “Edit” and change personal data. =>
  There is a message which tells you that you are offline and you can
  not do this change at the moment.
- Payment phone number and mobile money provider can not be changed in
  the mobile app. Fields are read-only.
- Test contact phone: Contact number can be empty or another phone number than the payment number. If you try to set the payment number as contact number, the value will not be saved.
- Test language settings

## Payments

- Can you pull to refresh to see a newly added payment in the Admin
  Staging Tool
- Can you confirm if a payment has been made and if the change has been
  stored into the Backend?
  - Offline feature: Additionally, if you confirm while in flight mode
    you get a message which tells you that you are offline and you can
    not do this change at the moment.
- Can you deny a payment?
- Can you resolve the issue from the mobile phone?

## Surveys

- Do you see the card “My surveys”
- If you tap the button “Overview”, then a new page with a list of all
  surveys is shown.
- If there is a due survey, then the list entry of this survey has a
  “Start Survey” button
- Can you pull to refresh to see a changed survey status in the Admin
  Staging Tool
- Is a survey that is due shown as a separate card on the main screen?
  - A card for a survey should show if
    - Survey’s due date is in 10 days or less
    - Survey’s due date was less than 20 days ago
  - The card says “Missed Survey” if
    - Survey’s due date was less than 15 days ago
- If two surveys are due, then two cards are shown
- Does the survey open on a new page when you tap “Start Survey”?
- Can you fill out the survey?
- If you filled out a survey, then the survey is shown as “Completed”.

## Test offline case

- Offline banner should be shown if there is no internet connection.
- Offline on first launch of the app.
  - no error message
  - you see the offline banner
- Offline on non first app launch and after you logged in.
  - no error message
  - you see the offline banner
  - You are logged in and see cached data.
- Offline after the login token expired: Log in, keep the app closed
  for more than 1 hour, switch on flight mode and open the app. => The
  user is still logged in, the offline banner is shown and the
  dashboard shows the cached payments and surveys, not an error
  screen.
- Offline and want to change data
  - Give payment feedback
    - Error message: "This action requires an internet connection"
  - Do recipient changes
    - Error message: "This action requires an internet connection"
  - Accept Terms
    - Error message: "This action requires an internet connection"

## Operating System permission stuff

### Android 13 and higher

On first startup the app asks for permission to send notifications. This
happens when the login page is shown.

### Android 12 and lower

There is no permission dialog on app start up. Permissions for
notifications are set automatically to “allowed”. You can check this in
the app info for the app in the Android settings app:
Settings->Apps->Social Income-> Notifications are allowed.

## Test Push notifications

Test with the release build of the staging app "Stage Social Income"
on a real device. Install it from PlayStore test channel or
TestFlight (see `test_environments.md`). The app uses the Firebase
project "Social Income Staging" (`social-income-staging`).

Release builds do not show the device's FCM token, so the test push notifications
are sent as a campaign to all installations of the staging app. Every tester with the staging app installed receives them.

### Preparation

1. Install the latest staging release build on the device and open it.
2. Allow notifications when the app asks for permission (iOS and
   Android 13 and higher).
3. Log in with a staging test account. Keep the app open for a moment,
   so it can register for push notifications.
4. Open the
   [Firebase Console](https://console.firebase.google.com/project/social-income-staging/messaging)
   for the project "Social Income Staging" and go to Messaging.

### Send a test push

1. Click "New campaign" -> "Notifications".
2. Enter a notification title and a notification text. Use a new title
   for each test (e.g. "Foreground iOS 1"), so you can tell the
   notifications apart.
3. Click "Next". Under "Target" choose "App" and select the staging
   app:
   - iOS: `org.socialincome.app.stage`
   - Android: `org.socialincome.app.stage`
4. Under "Scheduling" choose "Now".
5. Click "Review" -> "Publish". The push usually arrives within a
   minute.

### Foreground (app open)

- Keep the app open on the dashboard and send a test push.
  - A banner with the same title and text appears at the top of the
    screen, while the app stays open.
  - On iOS the notification is shown only once, not twice.
- Send a test push with only a text (leave the title empty).
  - The notification is shown.
- Turn off notifications for the app in the system settings, go back
  to the open app and send a test push.
  - No notification is shown. Turn notifications back on afterwards.

### Background (app in the background, still running)

- Open the app, then send the app to the background e.g. by going to the home screen.
- Send a test push.
  - The system shows the notification (banner and notification center,
    on Android also in the status bar).
- Tap the notification.
  - The app opens where you left it.

### Closed app (terminated)

- Close the app completely (swipe it away in the app switcher)
- Send a test push.
  - The system shows the notification.
- Tap the notification.
  - The app starts and shows the dashboard (or the login page, if you
    are logged out).

Note: Tapping a notification does not yet open a specific screen (e.g.
a payment or survey). This is not implemented yet.

## Account deletion

Not yet added as a feature

# Admin Staging Tool

## How do you add a new recipient in the Admin Staging Tool?

TODO

## How do you add a new payment in the Admin Staging Tool?

TODO

## How do you change a survey status in the Admin Staging Tool?

TODO
