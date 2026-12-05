# The House of Yog

Website for **The House of Yog**, a yoga and wellness house founded in Rishikesh by Smriti Singh and Mahie Agarwal.

The page follows one day in Rishikesh: it opens at **dawn** (a breath at the threshold, then a golden-hour photograph of the Ganga and its suspension bridge), moves through **daylight** (the five sheaths of healing and the yogic daily rhythm), reaches **dusk** (the founders) and ends at **night** (twelve lamps at Ganga Aarti and the request for an invitation).

Plain HTML, CSS and JavaScript. No build step, no dependencies.

```
index.html        page content
css/style.css     all styling
js/config.js      ← the settings you edit (email, form, seats, season)
js/main.js        interactions
js/sound.js       ambient soundscape (waves, singing bowls, temple bells), generated live, no audio files
assets/           favicon; put founder photos here
```

## Before going live

1. **Receive form submissions.** Create a free form at [formspree.io](https://formspree.io), then paste its endpoint into `formEndpoint` in `js/config.js`. Until you do, the form opens the visitor's email app addressed to `email`.
2. **Set the real contact email** and Instagram link in `js/config.js`.
3. **Set the season and seats** (`season`, `seatsTotal`, `seatsLeft`, `waitlist`) in `js/config.js`. Keep these numbers truthful.
4. **Add founder photos** as `assets/smriti.jpg` and `assets/mahie.jpg` (portrait orientation, about 1000×1250 px). Until they exist, an arch with each name in Devanagari is shown.
5. **Photography.** The hero and the Ganga photo band use two openly licensed photos from Wikimedia Commons: Kaustubh Nayyar (CC BY-SA 4.0) and McKay Savage (CC BY 2.0). These licences require the credit line in the footer, so keep it. If you replace them with your own photos (same file names in `assets/`, in 1200/2400 px versions), you can remove the credit.
6. **Review the founder bios and quotes** in `index.html` (search for `founder__body`). They are drafts.

## Ambient sound

Browsers don't allow sound before a visitor interacts, so the entry screen offers **Enter with sound** or **Enter in silence**. A **Sound** toggle in the bottom-right corner turns it on or off at any time, and the site remembers the choice. To change the pitch, volume or pace, edit the constants at the top of `js/sound.js` (`BOWL_ROOT`, `MASTER_LEVEL`, `BOWL_EVERY`, `BELL_EVERY_DAY`).

## Updating the site

`index.html` loads the CSS and JS with a version tag (`style.css?v=5`, `main.js?v=5` …). **Whenever you change a CSS or JS file, raise that number** (e.g. to `?v=5`) on all four links. Otherwise visitors' browsers may keep using the old cached files, and new features will look broken or not respond.

## Preview locally

Open `index.html` in a browser, or run:

```sh
python3 -m http.server 8000   # then visit http://localhost:8000
```

To see the breathing intro again, open the site in a new tab (it shows once per session).

## Publish on GitHub Pages

```sh
git add . && git commit -m "The House of Yog website"
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

On GitHub, open **Settings → Pages → Build and deployment**, set **Source: Deploy from a branch**, choose **main** and **/ (root)**, then save. The site will be live at `https://<your-username>.github.io/<repo-name>/` within a minute or two.

For a custom domain (for example `thehouseofyog.com`), enter it under **Settings → Pages → Custom domain** and follow GitHub's DNS instructions.
