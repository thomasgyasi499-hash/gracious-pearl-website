GRACIOUS PEARL DRIVING ACADEMY - WEBSITE AND DASHBOARD
Built by NextPlan Technologies

WHAT IS IN THIS FOLDER
  public/                 the website (index.html, css, js, img)
  public/admin/           the private Website Dashboard (Premium package)
  public/js/firebase-config.js   the one file you fill in to switch the dashboard on
  firestore.rules         the security rules for the dashboard data
  firebase.json           hosting settings

The website works on its own. Without the steps in part B it simply shows its built-in content.
Everything uses the free Firebase Spark plan. Photos are stored as small compressed text (base64)
inside Firestore, so no paid cloud storage is needed.


A. PUT THE WEBSITE ONLINE (free)
  1. Go to console.firebase.google.com and create a NEW project for the website
     (for example "gracious-pearl-website"). Do not use the management system's project.
     Keep the Spark (free) plan.
  2. On your computer, install Node.js, then in a terminal:
         npm install -g firebase-tools
         firebase login
         cd <this folder>
         firebase deploy --only hosting
  3. The site is live at https://<project-id>.web.app
  4. For a real address (for example graciouspearl.com): Hosting > Add custom domain, then add the
     DNS records Firebase shows at the domain registrar (for example Namecheap).


B. SWITCH ON THE DASHBOARD (photos, instructors, fees, contacts, enquiries)
  1. Firebase console > Build > Firestore Database > Create database (production mode, any nearby region).
  2. Build > Authentication > Get started > Sign-in method > Email/Password > Enable.
  3. Authentication > Users > Add user: the academy owner's email and a strong password.
     Copy the "User UID" shown for that user.
  4. Firestore Database > Start collection, name it:  admins
     Document ID: paste the User UID.  Add one field, for example  ok  (boolean) = true.  Save.
     (Only people listed here can change the website. Add one document per extra administrator.)
  5. Project settings (gear icon) > Your apps > Add app > Web (</>). Register it.
     Copy the config values into public/js/firebase-config.js (replace every PASTE_HERE).
  5b. DONE: the config for project gracious-pearl-website is already filled in, and .firebaserc points to it.
  6. Deploy the website and the rules together:
         firebase deploy --only hosting,firestore:rules
  7. Open https://<your-address>/admin  and sign in with the owner's email and password.

  What the owner can do in the dashboard:
     Home              visitors, how people found the site, WhatsApp/call taps, enquiry forms sent, latest enquiries
     Photos            add many photos at once (shrunk automatically), pick Cars / Classroom / Hands-on, delete
     Instructors       name, role and photo. The Instructors section stays hidden until one is added
     Fees and contacts call numbers, WhatsApp number, email, address, opening days, nine licence fees and six equipment course fees
     Chat answers      the replies of the chat button on the website (words visitors use, and the answer)
     Enquiries         every enquiry from the website form, with call and WhatsApp buttons and a status

  Enquiries: the form still opens WhatsApp for the visitor, and the enquiry is also saved in the dashboard.


C. FREE-PLAN LIMITS TO KNOW (Spark)
  Firestore: 1 GiB stored, 50,000 reads per day, 20,000 writes per day.
  Each photo is shrunk to about 100-170 KB, so 1 GiB holds several thousand photos.
  The gallery loads the 36 newest dashboard photos when a visitor scrolls to it (about 4-6 MB),
  which is fine for a few thousand visitors a month. Keep the dashboard gallery to the best 30 to 40 photos.
  Hosting: 10 GB stored and about 360 MB sent per day.


D. THINGS TO CONFIRM BEFORE LAUNCH
  - Register button (top of the page): opens the online registration form for new students. The details are saved in the dashboard under "Students".
    The form also has a small "Already a student? Student login" link to https://gracious-pearl-driving-academy.web.app/student.html .
    If the student portal address is different, change that one link in public/index.html (search "Student login").
    Link you can share on WhatsApp or Facebook: https://gracious-pearl-website.web.app/#register
  - The photo at the top of the page (public/img/hero-driving.jpg) is a stand-in. Replace it with a real photo.
  - Fees for licence classes A to F, BE and DE, instructor names and photos, student comments (with permission).
  - WhatsApp number on the site is 0249 448 645 (all WhatsApp buttons and the enquiry form). The call numbers are 0553 111 634 and 0544 959 181.
    Support email shown: graciouspearldrivingsch1144@gmail.com

CHAT ASSISTANT
  The chat button on the website answers common questions from the Chat answers list (no AI service, no running cost).
  After 2 minutes of chatting, or when it cannot help, it shows the WhatsApp and call numbers.
  Chats are not saved anywhere. Check the answers with the CEO, especially licence fees.

VISITOR NUMBERS (HOME PAGE)
  The website adds 1 to a daily total in the stats collection (visits, source: search / social / direct / other, phone or computer, WhatsApp and call taps, chat opened, enquiry form sent).
  No names or personal details are stored. Visits made while signed in to the dashboard are not counted.
  Search impressions (people who saw the school in Google but did not click) are only available from Google Search Console, which can be added after the domain is bought.

NEW: ANNOUNCEMENT, DIRECTIONS, PAYMENT, REVIEWS, SPREADSHEET
- Dashboard > Fees: type an Announcement (shows as a bar across the top of the website), paste a Google Maps link for the Get directions button, and add the Mobile Money number to show how to pay (the website only displays it, it never takes money).
- Dashboard > Team: below the instructors there is a Student reviews box. Add a review only with the student's permission. The section appears on the website once one is saved.
- Dashboard > Enquiries: "Download as spreadsheet" saves all enquiries as a file that opens in Excel.

COMMON QUESTIONS AND BACKUP
- Dashboard > Chat: below the chat answers is "Common questions on the website". Add the real requirements there (for example what to bring to register) and press Save. Until you save, the website shows its standard questions.
- Dashboard > Home (bottom): Backup. "Download a backup" saves one file with photos, team, reviews, questions, fees, enquiries and visitor numbers. Do it about once a month and keep the file in your email. "Restore from a backup" brings back settings, photos and team from such a file.

PASSWORD
- Dashboard > Settings (gear icon at the top on a phone, "Settings" button at the bottom of the left menu on a computer): type the current password, then the new one twice, and press Save new password.
- If the password is forgotten: on the sign-in page type the email and tap "Forgot your password?". A reset link is sent to that email (check the spam folder).

- Dashboard > Students: every registration from the website. Call or WhatsApp the student, set the status (New, Contacted, Registered, Not coming), add a private note, or download them all as a spreadsheet.
  Remember to deploy the firestore rules too (the normal deploy command already does this), otherwise the form cannot save.

- Privacy notice: public/privacy.html (address /privacy). It is linked in the footer and under the Register form. Ask the CEO to read it once and tell me if anything does not match how the academy handles students' details.

DASHBOARD AS AN APP
The dashboard (/admin) can be installed on phones and computers: sign in, open Settings, and use "Install as an app". Files: public/admin/manifest.webmanifest, public/admin-sw.js, public/img/admin-*.png.


VERSION 2 CHANGES (December 2026)
  - Tested at widths from 320px to 1920px, phones, tablets, laptops and wide screens: no sideways scrolling.
  - Larger tap areas on touch screens, tidier headline and machine photos, WhatsApp icon fixed in Contact.
  - Chat assistant: more professional wording, shows if the academy is open, polite hand-over to WhatsApp and phone, bottom-sheet layout on phones.
