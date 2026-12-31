# Order Lah (OL)

Waiter, Kitchen, Cashier and Owner screens for a small restaurant.

| Page | For |
|---|---|
| `index.html` | pick what the device is for |
| `waiter.html` | take orders, serve, cancel |
| `kitchen.html` | cook, undo |
| `cashier.html` | take payment |
| `owner.html` | sales and menu (PIN) |

`core.js` and `style.css` are shared by all pages.

## 1. Put it online
1. On GitHub, open this repo and tap **Settings**.
2. Tap **Pages**.
3. Under **Branch**, pick **main** and **/ (root)**, then **Save**.
4. Wait about 2 minutes, then open the link shown there.

It now works in **demo mode** (one device only).

## 2. Connect devices together
1. Go to supabase.com, sign up, and create a **New project**.
2. Open **SQL Editor**, paste everything from `setup.sql`, tap **Run**. (If you ran an older one, run this again.)
3. Open **Project Settings**, then **API** (or **API Keys**).
4. Copy the **Project URL** and the **anon** (or **publishable**) key.
5. On GitHub, open `config.js`, tap the pencil, paste both, then **Commit**.
6. Wait 2 minutes and reload the app on every device.

The red "Demo mode" bar disappears when it is connected.

## Before a real shop uses it
- Anyone with the link can read and change the data. Staff login is still needed.
- The Owner PIN only hides the screen. It is not real security.
- Sound works while the app is open with the screen on. No locked-screen alerts yet.
