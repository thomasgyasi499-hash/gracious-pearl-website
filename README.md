# Gracious Pearl Driving Academy — official website

The official website of **Gracious Pearl Driving Academy**, a driving school and heavy-equipment training centre in Takoradi, Ghana. It includes a private dashboard where the academy's staff update the site and manage enquiries and student registrations without editing any code.

**Live site:** https://graciouspearldrivingacademy.com

<p>
  <img src="docs/home-desktop.jpg" alt="Gracious Pearl Driving Academy home page on a computer" width="640">
  &nbsp;
  <img src="docs/home-phone.jpg" alt="Gracious Pearl Driving Academy home page on a phone" width="180">
</p>

## Public website

- Courses and fees for driving licence classes and heavy-equipment training: forklift, excavator, wheel loader, mobile crane and tipper truck.
- **Online registration** for new students. Each registration is saved to the dashboard.
- **Enquiry form** that opens WhatsApp with the message already written and also saves the enquiry.
- **Chat assistant** that answers common questions from a list the staff edit. It costs nothing to run and needs no AI service. When it can't help, it shows the WhatsApp and call numbers.
- Photo gallery, instructors, student reviews, an FAQ, an announcement bar, directions and a privacy notice.
- Built for phones first, and fast on slow mobile connections.

![Courses and fees](docs/courses-desktop.jpg)

## Admin dashboard (`/admin`)

A private dashboard for the academy's administrators. It can be installed as an app on a phone or computer.

| Section | What staff can do |
|---|---|
| Home | Daily visitors, traffic sources, WhatsApp and call taps, latest enquiries, backup and restore |
| Photos | Upload several photos at once; they're compressed in the browser before upload |
| Team | Add instructors and student reviews |
| Fees and contacts | Edit licence and equipment fees, phone numbers, opening days, announcement and Mobile Money details |
| Chat | Edit the assistant's answers and the FAQ |
| Enquiries and Students | Call or WhatsApp people, track their status, add private notes, export to a spreadsheet |
| Settings | Change password and reset a forgotten one |

## Built with

Plain **HTML, CSS and JavaScript** (no framework), **Firebase Hosting**, **Cloud Firestore** and **Firebase Authentication**.

- **Security:** Firestore security rules decide who can do what. Visitors can read the public content, and they can create enquiries and registrations; the rules check each field's name, type and length. Visitor counters can only go up by 1. Only accounts listed as administrators can read enquiries and registrations or change content. Nobody can make themselves an administrator from the website, and everything not listed in the rules is denied.
- **Free-plan design:** the site runs on the Firebase Spark (free) plan. Photos are compressed in the browser and stored in Firestore, so no paid storage is needed. Visitor statistics are stored as daily totals, with no personal data.
- **Security headers:** a strict Content-Security-Policy (scripts only from the site and Firebase, inline scripts pinned by hash), HSTS, X-Frame-Options, Permissions-Policy and Cross-Origin-Opener-Policy, set in `firebase.json`.
- **Fast on mobile data:** the page photos are served as WebP in three sizes (480, 960 and 1440 px), so phones download only what they need, with JPEG fallbacks for older browsers.
- **Search:** structured data marks it as a driving school with opening hours and contacts, and the FAQ is published for Google in a format that stays in sync with the dashboard.
- **Privacy:** no third-party analytics or advertising scripts. Visits made while signed in to the dashboard aren't counted.

## Project structure

```
public/
  index.html            website
  privacy.html          privacy notice
  css/style.css         styles
  js/main.js            menu, sliders, gallery, live content
  js/register.js        student registration form
  js/chat.js            chat assistant
  js/track.js           anonymous visitor statistics
  js/firebase-config.js Firebase web settings (public by design)
  admin/                dashboard (HTML, CSS, JS, app manifest)
firestore.rules         database security rules
firebase.json           hosting settings
```

## Deploy

```bash
firebase deploy --only hosting,firestore:rules
```

The full setup and handover guide for the academy is in [`README.txt`](README.txt).

---

Designed and built by **Thomas Gyasi**, [NextPlan Technologies](https://nextplan-technologies-website.web.app), for Gracious Pearl Driving Academy.
