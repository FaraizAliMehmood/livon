export const LEVEL_ICON_URLS: string[] = [
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/3ptohhu7zx4m8lq4w6sk9.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/8e1h0e99r2n1wetv3rbby.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/z3382p5uomi1zu4vqyvgk.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/hog1jcdnrkfs4fg02r0yn.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4au7xdqth286nsm0uhk8b.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4zt54kwhool5y92efcc2g.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/7i308g3zl8nxa4xo4zcrl.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4rzo8uc5ztz5oteunji8q.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/1gq9804uscix4uukwtyem.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4haae914ojms3v6ya18kn.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/emw89hah8srm6jr9wxub5.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/ewa76mejomskulipvsp8h.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/gw16jmrcgj6lmo1x8ii3u.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/fkl9givejmlbfoxj6jte5.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/9b4p9m6ks4m1383v2a8sa.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/grxa99epxhxr8zz3jjbl1.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/fgb9bv7sj5lylnrzhdrg0.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/52r28jwj5tm7laeiaj2g1.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/a5n1ticmh5w5fqs4am8x2.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/5yn9dp17j6x1y4e08xo1m.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/3qwtgzj4zmm1a0zwgu5z8.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/i8cehxwos7925xhuhcipl.png',
  'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/qcvnjcbxbeli790feucaq.png',
];

export function getLevelIconUrl(level: number): string {
  const safeLevel = Math.max(1, Math.floor(level));
  return LEVEL_ICON_URLS[(safeLevel - 1) % LEVEL_ICON_URLS.length];
}
