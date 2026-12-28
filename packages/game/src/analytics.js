// Counts how many people are playing, in Google Analytics through the Firebase project of the game.
// It uses the Google tag, which the Firebase SDK also loads, because the SDK would only add more files to download.
// Only the publish workflow sets the id, so development and local builds never count as players.
const MEASUREMENT_ID = import.meta.env.FIREBASE_MEASUREMENT_ID;

function gtag() {
  // The Google tag only understands the arguments object, not an array.
  window.dataLayer.push(arguments);
}

export function initAnalytics() {
  if (!MEASUREMENT_ID) return;
  window.dataLayer = window.dataLayer || [];
  // Children play this game, so nothing is collected for ads.
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  // The first page view only follows options that come in 'set' and before 'js'. It ignores the ones given to 'config'.
  gtag('set', {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // The address may hold the code of a room, which stays between the players.
    page_location: location.origin + location.pathname,
  });
  gtag('js', new Date());
  gtag('config', MEASUREMENT_ID);
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
  document.head.append(script);
}

// Analytics takes someone as online only while events arrive, and a player may race for a long time on the same page.
export function countRace() {
  if (MEASUREMENT_ID) gtag('event', 'race_start');
}
