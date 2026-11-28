// ─────────────────────────────────────────────────────────────
//  Reklam ayarları (AdMob)
//
//  HAZIRDA Google-un rəsmi TEST ID-ləri yazılıb: reklamlar "Test Ad" yazısı ilə görünür,
//  pul qazandırmır, amma hesabı da riskə atmır. Real ID-lər AdMob-da yaradılandan sonra:
//    1) aşağıdakı rewarded / interstitial ID-lərini dəyiş,  2) testing: false et,
//    3) android/app/src/main/res/values/strings.xml → admob_app_id (App ID, "~" işarəli) dəyiş.
//  Bu ID-lər gizli deyil (tətbiqin içində açıq olur) — repoda saxlamaq olar.
// ─────────────────────────────────────────────────────────────
export const ADS = {
  testing: true,
  android: {
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
  },
  ios: {
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
  },
  // Tam ekran reklam: yalnız oyunlar arasında, nadir
  interstitial: {
    graceGames: 5, // yeni oyunçu ilk 5 oyunda heç tam ekran reklam görmür
    everyGames: 3, // hər 3 bitmiş oyundan biri
    minGapSec: 180, // iki tam ekran reklam arasında ən azı 3 dəqiqə
    afterRewardSec: 90, // mükafatlı reklamdan sonra 90 san. tam ekran yoxdur
  },
  // Mükafatlı reklamın gündəlik limitləri (oyun iqtisadiyyatı pozulmasın)
  dailyLimit: {
    free_booster: 5,
    gameover_double: 10,
  },
};
