# sideQuests

https://sidequests-zfz7.onrender.com/

Shared bucket lists for trips. Create lists, add places with travel dates and estimated costs,
invite friends as editors, and download a flash card or certificate when the trip is done.

**Stack:** React (Vite), Tailwind CSS, TanStack Query, Node.js, Express, MongoDB (Mongoose), JWT login.
One Node server serves both the API and the website, so there is only one thing to deploy.

## Run it on your computer

You need Node.js 22.22 or newer, and a MongoDB database (local, or a free MongoDB Atlas cluster).

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
```

Open `.env` and set `MONGODB_URI` and `JWT_SECRET`, then:

```bash
npm run dev
```

Open http://localhost:5173.

To run it the way it runs in production: `npm run build`, then `npm start`, and open http://localhost:4000.

## Put it online (MongoDB Atlas + Render)

Plan names and screens change over time, so check the current free-tier limits on both sites.

### 1. Database
1. Create an account at https://www.mongodb.com/atlas and create a free cluster.
2. Under **Database Access**, add a user with a username and password.
3. Under **Network Access**, add `0.0.0.0/0` (your host's IP address is not fixed). Use a strong database password.
4. Click **Connect > Drivers** and copy the connection string. Put your password in it and add the
   database name before the `?`, for example:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/sidequests?retryWrites=true&w=majority`

### 2. Code on GitHub
```bash
git init
git add .
git commit -m "sideQuests"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/sidequests.git
git push -u origin main
```

### 3. Web service on Render
1. At https://render.com choose **New > Blueprint** and pick your repository. `render.yaml` fills in the settings.
2. When asked for `MONGODB_URI`, paste your Atlas connection string. `JWT_SECRET` is generated for you.
3. Deploy, then open the `onrender.com` address it gives you.

Free web services usually sleep when idle, so the first visit after a break can be slow.

### Any other Node host
| Setting | Value |
| --- | --- |
| Build command | `npm install --include=dev && npm run build` |
| Start command | `npm start` |
| Environment | `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production` |

## How it works

- **Status:** a list starts as Pending, moves to In progress when a place is ticked, and can be marked
  Completed once at least one place is visited.
- **Sharing:** the owner creates an invite link. Anyone who opens it and logs in joins as an editor.
  The owner can replace or turn off the link and remove people.
- **Permissions:** editors can change the list and its places. Only the owner can delete the list or manage sharing.
- **Updates:** an open list refreshes every few seconds, so friends see each other's changes.
- **Memory card:** complete a trip, upload one photo, and download a PNG flash card or certificate.
  Only visited places are printed. The flash card lists all of them; the certificate shows as many as fit.
- **Photos** are resized in the browser and stored in MongoDB, so no separate file storage is needed.

## Not included yet

Password reset and email verification (both need an email service).

## Tests

```bash
MONGODB_URI_TEST=mongodb://127.0.0.1:27017/sidequests_test npm test
```

The test **wipes** that database, so never point it at real data.

## Folders

```
client/src/        React app (pages, components, memoryCard.js draws the PNGs)
server/src/        Express API (routes, models)
server/test/       API test
render.yaml        Render settings
```
