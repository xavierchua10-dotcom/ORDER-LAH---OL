# Order Lah (OL)

Waiter, Kitchen, Cashier and Owner screens for a small restaurant.

## 1. Put it online
1. On GitHub, open this repo and tap **Settings**.
2. Tap **Pages**.
3. Under **Branch**, pick **main** and **/ (root)**, then **Save**.
4. Wait about 2 minutes, then open the link shown there.

It now works in **demo mode** (one device only).

## 2. Connect devices together
1. Go to supabase.com, sign up, and create a **New project**.
2. Open **SQL Editor**, paste everything from `setup.sql`, tap **Run**.
3. Open **Project Settings**, then **API** (or **API Keys**).
4. Copy the **Project URL** and the **anon** (or **publishable**) key.
5. On GitHub, open `config.js`, tap the pencil, paste both, then **Commit**.
6. Wait 2 minutes and reload the app on every device.

The red "Demo mode" bar disappears when it is connected.

## Before a real shop uses it
- Anyone with the link can read and change the data. Staff login is still needed.
- The Owner PIN only hides the screen. It is not real security.
- Sound works while the app is open with the screen on. No locked-screen alerts yet.
