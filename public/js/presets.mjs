// Shared Birthday Preset Templates (老婆 / 老公 / 爸爸 / 媽媽 / 朋友) & Today Date Helpers

export function getTodayDateParts(now = new Date(), timeZone = "Asia/Taipei") {
  let y = now.getFullYear();
  let m = String(now.getMonth() + 1).padStart(2, "0");
  let d = String(now.getDate()).padStart(2, "0");

  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(now);
    const py = parts.find((p) => p.type === "year")?.value;
    const pm = parts.find((p) => p.type === "month")?.value;
    const pd = parts.find((p) => p.type === "day")?.value;
    if (py && pm && pd) {
      y = py;
      m = pm;
      d = pd;
    }
  } catch (_) {}

  return {
    year: String(y),
    month: m,
    day: d,
    dotDate: `${y}.${m}.${d}`,
    slashDate: `${m}/${d}`,
    mmdd: `${m}${d}`
  };
}

export const PRESET_ROLES = [
  {
    id: "wife",
    label: "老婆",
    icon: "💕",
    themeId: "our-two-cats",
    musicStyle: "music-box",
    recipientName: "最親愛的老婆",
    senderName: "永遠愛妳的老公",
    headline: "祝全世界最可愛的老婆 生日快樂",
    subtitle: "謝謝妳走進我的生命裡，把平凡的每一天都變成溫暖的小繪本",
    candleWishText: "願妳永遠保有眼裡的光與嘴角的笑，每個願望都有我陪妳實現！",
    letterBody:
      "親愛的老婆，謝謝妳這一年來的溫柔、包容，還有總能瞬間融化我的笑容。\n\n不管是忙碌一天後一起吃頓熱騰騰的晚餐，還是窩在沙發上耍廢聊天，只要身邊是妳，就是我最嚮往的幸福日常。\n\n新的一歲，什麼都不用擔心，只管開開心心地做妳自己，剩下的大小事都有我在身後撐著。\n\n生日快樂，我最愛的老婆！",
    letterPs: "滑到下面別忘了拆開幫妳準備的生日驚喜跟專屬兌換券喔！🐾",
    giftRevealStyle: "unbox",
    mainGift: {
      badgeText: "🎁 BIRTHDAY SURPRISE",
      title: "雙人浪漫慶生大餐 ＆ 神秘禮物盒",
      description: "今天什麼都不用想，只要漂漂亮亮準備出門約會！回家還有一份實體驚喜等妳拆開～",
      clueOrUrl: "回家看看客廳最溫暖的那個角落，或直接跟老公領取抱抱解鎖線索！"
    },
    vouchers: [
      { icon: "💆‍♀️", title: "肩頸按摩 30 分鐘券", note: "隨時喊累立即生效" },
      { icon: "🍰", title: "任選甜點／大餐買單券", note: "想吃什麼老公買單" },
      { icon: "🧹", title: "家事全包一日女王券", note: "今天只負責休息耍廢" }
    ],
    demoPhotos: [
      { url: "/assets/themes/our-two-cats/hero.jpg", caption: "雙寶一起幫最愛的媽咪慶生 🎂🐾" },
      { url: "/assets/themes/our-two-cats/vignette.jpg", caption: "沙發上最療癒的日常午睡時光 💤" },
      { url: "/assets/themes/cat-atelier/hero.jpg", caption: "屬於我們的甜蜜紀念時刻 ✨" }
    ],
    foreverCodePrefix: "LOVE"
  },
  {
    id: "husband",
    label: "老公",
    icon: "💙",
    themeId: "cat-atelier",
    musicStyle: "music-box",
    recipientName: "最親愛的老公",
    senderName: "最愛你的老婆",
    headline: "祝我最可靠的神隊友老公 生日快樂",
    subtitle: "謝謝你總是默默撐起我們的小日子，有你在身邊每天都很安心",
    candleWishText: "願你身體健康、天天開心，工作順心不累，想做的事都能痛快實現！",
    letterBody:
      "親愛的老公，這一年辛苦你了！謝謝你總是把我們放在心上第一位，不管工作多忙，回到家還是願意聽我分享大小事、陪我一起笑鬧。\n\n有你在身邊當我最穩的靠山，再平凡的日子都覺得特別踏實。\n\n今天你是最大壽星，好好放鬆享受屬於你的日子吧！未來的每一年，我們都要繼續牽著手一起過。生日快樂！",
    letterPs: "下面準備了專屬你的壽星特權兌換券，記得點開收下喔！✨",
    giftRevealStyle: "unbox",
    mainGift: {
      badgeText: "🎁 BIRTHDAY SURPRISE",
      title: "壽星專屬慶生大餐 ＆ 心願禮物",
      description: "今天你說了算！帶你去吃最愛的好料，還有一份特別挑給你的驚喜禮物～",
      clueOrUrl: "禮物就藏在家裡你最常待的那個角落附近，快去找找看吧！"
    },
    vouchers: [
      { icon: "🎮", title: "打電動／追劇免打擾券", note: "壽星專屬自由放風時間" },
      { icon: "🥩", title: "指定想吃大餐請客券", note: "燒肉火鍋牛排任你挑" },
      { icon: "💆‍♂️", title: "專屬肩頸放鬆按摩券", note: "幫辛苦的老公好好充電" }
    ],
    demoPhotos: [
      { url: "/assets/themes/cat-atelier/hero.jpg", caption: "一起吹蠟燭慶祝特別的一天 🎂" },
      { url: "/assets/themes/cat-atelier/vignette.jpg", caption: "最喜歡和你窩在一起的週末日常 🐾" },
      { url: "/assets/themes/champagne-film/hero.jpg", caption: "敬我們閃閃發光的每一年 🥂" }
    ],
    foreverCodePrefix: "HERO"
  },
  {
    id: "dad",
    label: "爸爸",
    icon: "👔",
    themeId: "moonlit-garden",
    musicStyle: "starlight-waltz",
    recipientName: "最敬愛的老爸",
    senderName: "永遠愛你的孩子",
    headline: "祝全世界最帥氣的爸爸 生日快樂",
    subtitle: "謝謝您一直當全家最溫暖的靠山，願您每天都健康自在、笑口常開",
    candleWishText: "祝老爸身體健健康康、吃飽睡好沒煩惱，每天都過得充實又開心！",
    letterBody:
      "親愛的爸爸，平常比較少把感謝說出口，但心裡一直很謝謝您為這個家的付出與照顧。\n\n小時候總覺得您的肩膀好寬好穩，長大後才更明白您一路走來的辛苦與溫柔。\n\n新的一歲，希望您別太勞累，多留點時間給自己喜歡的事，健康平安就是我們最大的幸福。爸爸，生日快樂！",
    letterPs: "往下滑拆開我們為您準備的生日心意跟兌換券吧！🎂",
    giftRevealStyle: "unbox",
    mainGift: {
      badgeText: "🎁 HAPPY BIRTHDAY DAD",
      title: "全家團聚慶生宴 ＆ 專屬孝親好禮",
      description: "訂好了您喜歡的好菜，全家人一起熱熱鬧鬧幫老爸慶生！",
      clueOrUrl: "見面吃飯時親手為老爸送上專屬禮物！"
    },
    vouchers: [
      { icon: "🍵", title: "陪老爸喝茶／小酌聊天券", note: "隨時揪我們奉陪到底" },
      { icon: "🚗", title: "週末全家兜風出遊券", note: "想去哪裡走走我們當司機" },
      { icon: "💆‍♂️", title: "肩頸捶背孝親服務券", note: "不限次數隨時兌換" }
    ],
    demoPhotos: [
      { url: "/assets/themes/moonlit-garden/hero.jpg", caption: "星光滿滿的祝福送給最棒的老爸 ✨" },
      { url: "/assets/themes/champagne-film/hero.jpg", caption: "舉杯祝老爸永遠健康順心 🥂" },
      { url: "/assets/themes/cat-atelier/vignette.jpg", caption: "全家人最溫暖安心的港灣 🏡" }
    ],
    foreverCodePrefix: "PAPA"
  },
  {
    id: "mom",
    label: "媽媽",
    icon: "🌷",
    themeId: "champagne-film",
    musicStyle: "music-box",
    recipientName: "最親愛的媽媽",
    senderName: "最愛妳的孩子",
    headline: "祝永遠年輕美麗的媽咪 生日快樂",
    subtitle: "謝謝您總是把最好的留給我們，今天換我們好好寵愛您",
    candleWishText: "願媽媽永遠健康平安、青春美麗，每天都有好心情！",
    letterBody:
      "親愛的媽咪，謝謝您一直以來無微不至的關心與照顧，每次吃到您準備的飯菜、聽到您叮嚀的聲音，心裡總是滿滿的溫暖。\n\n您為家裡操心了這麼多年，新的一歲請一定要多愛自己一點，想去哪玩、想買什麼都別捨不得！\n\n願您天天開心、永遠像少女一樣閃閃發光。媽媽，生日快樂！",
    letterPs: "下面有特別準備給媽咪的禮物和休假兌換券，記得點開收下喔！💐",
    giftRevealStyle: "unbox",
    mainGift: {
      badgeText: "🎁 HAPPY BIRTHDAY MOM",
      title: "溫馨慶生聚餐 ＆ 媽咪專屬驚喜禮",
      description: "今天不下廚、不做家事，漂漂亮亮出門吃大餐、收禮物！",
      clueOrUrl: "禮物已經準備好，見面時親手獻給最愛的媽咪！"
    },
    vouchers: [
      { icon: "👑", title: "家事全免一日女王休假券", note: "今天家裡大小事全交給我們" },
      { icon: "☕", title: "精緻下午茶約會買單券", note: "陪媽咪悠閒喝茶吃甜點" },
      { icon: "💆‍♀️", title: "肩頸舒壓按摩服務券", note: "隨時喊一聲馬上服務" }
    ],
    demoPhotos: [
      { url: "/assets/themes/champagne-film/hero.jpg", caption: "獻給最溫柔美麗的媽咪 🌷" },
      { url: "/assets/themes/cat-atelier/hero.jpg", caption: "甜甜的生日蛋糕與滿滿祝福 🎂" },
      { url: "/assets/themes/our-two-cats/vignette.jpg", caption: "願媽咪每天都像這樣愜意放鬆 💕" }
    ],
    foreverCodePrefix: "MAMA"
  },
  {
    id: "friend",
    label: "朋友",
    icon: "🥂",
    themeId: "sakura-teahouse",
    musicStyle: "music-box",
    recipientName: "最罩的好朋友",
    senderName: "永遠挺你的好友",
    headline: "祝我最棒的好朋友 生日大快樂！",
    subtitle: "人生難得遇到這麼合拍的靈魂，謝謝你一直都在",
    candleWishText: "祝你新的一歲財運爆棚、煩惱清零，想做的事全都順順利利！",
    letterBody:
      "嘿！又到了屬於你的大日子啦！\n\n真的很慶幸身邊有你這麼懂我又好聊的朋友，不管是開心時一起大笑慶祝，還是累的時候互相吐槽打氣，每次跟你聚完都覺得充飽了電。\n\n新的一歲，祝你吃好睡好、快樂加倍，所有好運都往你身上靠！我們還要一起創造更多超棒的回憶，生日快樂！",
    letterPs: "滑到最下面拆禮物，還有專屬友情兌換券等你領取！🎉",
    giftRevealStyle: "unbox",
    mainGift: {
      badgeText: "🎁 BEST FRIEND SURPRISE",
      title: "壽星專屬慶生聚餐 ＆ 精選小禮物",
      description: "時間留給我，帶壽星去吃好料慶祝，禮物也幫你準備好囉！",
      clueOrUrl: "約見面那天親手交給你，敬請期待！"
    },
    vouchers: [
      { icon: "🍻", title: "生日大餐／飲料請客券", note: "壽星最大這頓算我的" },
      { icon: "📞", title: "隨傳隨到吐苦水談心券", note: "24 小時友情專線暢通" },
      { icon: "✈️", title: "說走就走小旅行召集券", note: "隨時揪團出發放鬆" }
    ],
    demoPhotos: [
      { url: "/assets/themes/sakura-teahouse/hero.jpg", caption: "祝最罩的壽星生日大快樂 🌸🎉" },
      { url: "/assets/themes/moonlit-garden/hero.jpg", caption: "願你所有願望都閃閃發光 ✨" },
      { url: "/assets/themes/champagne-film/hero.jpg", caption: "為我們的神仙友情乾杯 🥂" }
    ],
    foreverCodePrefix: "BEST"
  }
];

export function getPresetById(roleId) {
  return PRESET_ROLES.find((r) => r.id === roleId) || PRESET_ROLES[0];
}

export function pickRandomPreset() {
  const idx = Math.floor(Math.random() * PRESET_ROLES.length);
  return PRESET_ROLES[idx];
}

export function buildPresetPayload(roleIdOrPreset, { now = new Date(), includeDemoPhotos = false } = {}) {
  const preset = typeof roleIdOrPreset === "string" ? getPresetById(roleIdOrPreset) : roleIdOrPreset || PRESET_ROLES[0];
  const dateParts = getTodayDateParts(now);

  return {
    presetId: preset.id,
    foreverCode: `${preset.foreverCodePrefix}-${dateParts.mmdd}`,
    payload: {
      presetId: preset.id,
      themeId: preset.themeId,
      recipientName: preset.recipientName,
      senderName: preset.senderName,
      celebrationDate: dateParts.dotDate,
      headline: preset.headline,
      subtitle: preset.subtitle,
      musicStyle: preset.musicStyle,
      candleWishText: preset.candleWishText,
      photos: includeDemoPhotos
        ? preset.demoPhotos.map((p, idx) => ({
            url: p.url,
            caption: p.caption,
            dateTag: idx === 0 ? dateParts.dotDate : "MEMORIES"
          }))
        : [],
      video: null,
      letterBody: preset.letterBody,
      letterPs: preset.letterPs,
      giftRevealStyle: preset.giftRevealStyle,
      mainGift: {
        ...preset.mainGift,
        imageUrl: ""
      },
      vouchers: preset.vouchers.map((v) => ({ ...v }))
    }
  };
}
