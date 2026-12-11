// Team marks for Similar pro drafts (alan, 2026-12-11): one local, optimized logo per exact team id in the pro draft
// data, with its tile. Where each file came from is in assets/teams/provenance.json; tests/team-marks.test.ts checks that
// every team the data can show has a mark and that the two lists agree. Never matched by a partial name.
import geng from "@/assets/teams/geng.webp";
import blg from "@/assets/teams/blg.webp";
import logoAnyonesLegend from "@/assets/teams/anyones-legend.webp";
import logoFearx from "@/assets/teams/fearx.webp";
import logoCloud9 from "@/assets/teams/cloud9.webp";
import logoCtbcFlyingOyster from "@/assets/teams/ctbc-flying-oyster.webp";
import logoDwgKia from "@/assets/teams/dwg-kia.webp";
import logoFlyquest from "@/assets/teams/flyquest.webp";
import logoFuria from "@/assets/teams/furia.webp";
import logoG2Esports from "@/assets/teams/g2-esports.webp";
import logoGamEsports from "@/assets/teams/gam-esports.webp";
import logoFreditBrion from "@/assets/teams/fredit-brion.webp";
import logoHanwhaLifeEsports from "@/assets/teams/hanwha-life-esports.webp";
import logoInvictusGaming from "@/assets/teams/invictus-gaming.webp";
import logoJdGaming from "@/assets/teams/jd-gaming.webp";
import logoKarmineCorp from "@/assets/teams/karmine-corp.webp";
import logoKtRolster from "@/assets/teams/kt-rolster.webp";
import logoLgdGaming from "@/assets/teams/lgd-gaming.webp";
import logoLos from "@/assets/teams/los.webp";
import logoLyonGaming from "@/assets/teams/lyon-gaming.webp";
import logoMadLions from "@/assets/teams/mad-lions.webp";
import logoSaigonBuffaloEsports from "@/assets/teams/saigon-buffalo-esports.webp";
import logoNatusVincere from "@/assets/teams/natus-vincere.webp";
import logoRedCanids from "@/assets/teams/red-canids.webp";
import logoShopifyRebellion from "@/assets/teams/shopify-rebellion.webp";
import logoT1 from "@/assets/teams/t1.webp";
import logoTeamLiquid from "@/assets/teams/team-liquid.webp";
import logoTeamSecretWhales from "@/assets/teams/team-secret-whales.webp";
import logoTeamVitality from "@/assets/teams/team-vitality.webp";
import logoTeamWe from "@/assets/teams/team-we.webp";
import logoTopEsports from "@/assets/teams/top-esports.webp";

type Img = { src: string; width: number; height: number };
export type Mark = { img: Img; tile: "light" | "dark" };
/** Exact team ids as the pro draft data spells them (Gol.gg names; LCK archive short names as aliases). */
export const TEAM_MARKS: Record<string, Mark> = {
  "Gen.G": { img: geng, tile: "light" },
  "Bilibili Gaming": { img: blg, tile: "light" },
  "Anyone s Legend": { img: logoAnyonesLegend, tile: "light" },
  "BNK FearX": { img: logoFearx, tile: "light" },
  "Cloud9": { img: logoCloud9, tile: "light" },
  "CTBC Flying Oyster": { img: logoCtbcFlyingOyster, tile: "light" },
  "Dplus KIA": { img: logoDwgKia, tile: "light" },
  "FlyQuest": { img: logoFlyquest, tile: "light" },
  "FURIA": { img: logoFuria, tile: "light" },
  "G2 Esports": { img: logoG2Esports, tile: "light" },
  "GAM Esports": { img: logoGamEsports, tile: "light" },
  "HANJIN BRION": { img: logoFreditBrion, tile: "light" },
  "Hanwha Life Esports": { img: logoHanwhaLifeEsports, tile: "light" },
  "Invictus Gaming": { img: logoInvictusGaming, tile: "light" },
  "JD Gaming": { img: logoJdGaming, tile: "light" },
  "Karmine Corp": { img: logoKarmineCorp, tile: "light" },
  "KT Rolster": { img: logoKtRolster, tile: "light" },
  "LGD Gaming": { img: logoLgdGaming, tile: "light" },
  "Los Grandes": { img: logoLos, tile: "light" },
  "LYON": { img: logoLyonGaming, tile: "light" },
  "Movistar KOI": { img: logoMadLions, tile: "light" },
  "MVK Esports": { img: logoSaigonBuffaloEsports, tile: "light" },
  "Natus Vincere": { img: logoNatusVincere, tile: "light" },
  "RED Canids": { img: logoRedCanids, tile: "light" },
  "Shopify Rebellion": { img: logoShopifyRebellion, tile: "light" },
  "T1": { img: logoT1, tile: "light" },
  "Team Liquid": { img: logoTeamLiquid, tile: "dark" },
  "Team Secret Whales": { img: logoTeamSecretWhales, tile: "dark" },
  "Team Vitality": { img: logoTeamVitality, tile: "light" },
  "Team WE": { img: logoTeamWe, tile: "light" },
  "Top Esports": { img: logoTopEsports, tile: "light" },
};
/** LCK 2026 playoffs archive short names: the same organisations in the same season. */
export const TEAM_ALIASES: Record<string, string> = { HLE: "Hanwha Life Esports", DK: "Dplus KIA" };
export const markOf = (team: string): Mark | undefined => TEAM_MARKS[team] ?? TEAM_MARKS[TEAM_ALIASES[team] ?? ""];
