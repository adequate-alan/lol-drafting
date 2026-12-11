// Team marks for Similar pro drafts (alan, 2026-12-11): one local, optimized logo per exact team id in the pro draft
// data, with the official variant that reads on each theme (light page, dark page). Where each file came from is in
// assets/teams/provenance.json; tests/team-marks.test.ts checks that every team the data can show has a mark and that
// the two lists agree. Never matched by a partial name. `edge` names the one theme where Riot has no variant that reads,
// so the mark gets a hairline edge on its own outline there (no box).
import type { StaticImageData } from "next/image";
import mAnyonesLegend from "@/assets/teams/anyones-legend.webp";
import mBilibiliGaming from "@/assets/teams/bilibili-gaming.webp";
import mFearx from "@/assets/teams/fearx.webp";
import mCloud9 from "@/assets/teams/cloud9.webp";
import mCtbcFlyingOyster from "@/assets/teams/ctbc-flying-oyster.webp";
import mDwgKia from "@/assets/teams/dwg-kia.webp";
import mDwgKiaDark from "@/assets/teams/dwg-kia-dark.webp";
import mFlyquest from "@/assets/teams/flyquest.webp";
import mFuria from "@/assets/teams/furia.webp";
import mG2Esports from "@/assets/teams/g2-esports.webp";
import mG2EsportsDark from "@/assets/teams/g2-esports-dark.webp";
import mGamEsports from "@/assets/teams/gam-esports.webp";
import mGengMark from "@/assets/teams/geng-mark.webp";
import mFreditBrion from "@/assets/teams/fredit-brion.webp";
import mHanwhaLifeEsports from "@/assets/teams/hanwha-life-esports.webp";
import mHanwhaLifeEsportsDark from "@/assets/teams/hanwha-life-esports-dark.webp";
import mInvictusGaming from "@/assets/teams/invictus-gaming.webp";
import mInvictusGamingDark from "@/assets/teams/invictus-gaming-dark.webp";
import mJdGaming from "@/assets/teams/jd-gaming.webp";
import mKarmineCorp from "@/assets/teams/karmine-corp.webp";
import mKtRolster from "@/assets/teams/kt-rolster.webp";
import mKtRolsterDark from "@/assets/teams/kt-rolster-dark.webp";
import mLgdGaming from "@/assets/teams/lgd-gaming.webp";
import mLgdGamingDark from "@/assets/teams/lgd-gaming-dark.webp";
import mLos from "@/assets/teams/los.webp";
import mLyonGaming from "@/assets/teams/lyon-gaming.webp";
import mMadLions from "@/assets/teams/mad-lions.webp";
import mSaigonBuffaloEsports from "@/assets/teams/saigon-buffalo-esports.webp";
import mSaigonBuffaloEsportsDark from "@/assets/teams/saigon-buffalo-esports-dark.webp";
import mNatusVincere from "@/assets/teams/natus-vincere.webp";
import mRedCanids from "@/assets/teams/red-canids.webp";
import mShopifyRebellion from "@/assets/teams/shopify-rebellion.webp";
import mShopifyRebellionDark from "@/assets/teams/shopify-rebellion-dark.webp";
import mT1 from "@/assets/teams/t1.webp";
import mTeamLiquid from "@/assets/teams/team-liquid.webp";
import mTeamSecretWhales from "@/assets/teams/team-secret-whales.webp";
import mTeamVitality from "@/assets/teams/team-vitality.webp";
import mTeamWe from "@/assets/teams/team-we.webp";
import mTopEsports from "@/assets/teams/top-esports.webp";
import mTopEsportsDark from "@/assets/teams/top-esports-dark.webp";

export type TeamMarkImages = { light: StaticImageData; dark: StaticImageData; edge?: "light" | "dark" };

export const TEAM_MARKS: Record<string, TeamMarkImages> = {
  "Anyone s Legend": { light: mAnyonesLegend, dark: mAnyonesLegend },
  "Bilibili Gaming": { light: mBilibiliGaming, dark: mBilibiliGaming },
  "BNK FearX": { light: mFearx, dark: mFearx },
  "Cloud9": { light: mCloud9, dark: mCloud9 },
  "CTBC Flying Oyster": { light: mCtbcFlyingOyster, dark: mCtbcFlyingOyster },
  "Dplus KIA": { light: mDwgKia, dark: mDwgKiaDark },
  "FlyQuest": { light: mFlyquest, dark: mFlyquest },
  "FURIA": { light: mFuria, dark: mFuria, edge: "dark" },
  "G2 Esports": { light: mG2Esports, dark: mG2EsportsDark },
  "GAM Esports": { light: mGamEsports, dark: mGamEsports },
  "Gen.G": { light: mGengMark, dark: mGengMark },
  "HANJIN BRION": { light: mFreditBrion, dark: mFreditBrion },
  "Hanwha Life Esports": { light: mHanwhaLifeEsports, dark: mHanwhaLifeEsportsDark },
  "Invictus Gaming": { light: mInvictusGaming, dark: mInvictusGamingDark },
  "JD Gaming": { light: mJdGaming, dark: mJdGaming },
  "Karmine Corp": { light: mKarmineCorp, dark: mKarmineCorp },
  "KT Rolster": { light: mKtRolster, dark: mKtRolsterDark },
  "LGD Gaming": { light: mLgdGaming, dark: mLgdGamingDark },
  "Los Grandes": { light: mLos, dark: mLos },
  "LYON": { light: mLyonGaming, dark: mLyonGaming },
  "Movistar KOI": { light: mMadLions, dark: mMadLions },
  "MVK Esports": { light: mSaigonBuffaloEsports, dark: mSaigonBuffaloEsportsDark },
  "Natus Vincere": { light: mNatusVincere, dark: mNatusVincere },
  "RED Canids": { light: mRedCanids, dark: mRedCanids },
  "Shopify Rebellion": { light: mShopifyRebellion, dark: mShopifyRebellionDark },
  "T1": { light: mT1, dark: mT1 },
  "Team Liquid": { light: mTeamLiquid, dark: mTeamLiquid, edge: "light" },
  "Team Secret Whales": { light: mTeamSecretWhales, dark: mTeamSecretWhales, edge: "light" },
  "Team Vitality": { light: mTeamVitality, dark: mTeamVitality },
  "Team WE": { light: mTeamWe, dark: mTeamWe },
  "Top Esports": { light: mTopEsports, dark: mTopEsportsDark },
};

// LCK archive short names in the pro draft data, each the same organisation as the full name in the Worlds data.
export const TEAM_ALIASES: Record<string, string> = { HLE: "Hanwha Life Esports", DK: "Dplus KIA" };

export const markOf = (team: string): TeamMarkImages | undefined => TEAM_MARKS[TEAM_ALIASES[team] ?? team];
