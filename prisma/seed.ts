import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const prisma = new PrismaClient();

interface SeedPlaceInput {
  slug: string;
  kind: "landmark" | "event" | "producer";
  subtype: string;
  nameBg: string;
  nameEn: string;
  shortDescBg: string;
  shortDescEn: string;
  fullDescBg: string;
  fullDescEn: string;
  bestTimeBg: string;
  bestTimeEn: string;
  bestSeasons: string[];
  eventDateRangeBg?: string;
  eventDateRangeEn?: string;
  lat: number;
  lng: number;
  addressBg: string;
  addressEn: string;
  workingHoursBg: string;
  workingHoursEn: string;
  contactUrl?: string;
  phone?: string;
  imageUrl: string;
  sortOrder: number;
  stamp: {
    code: string;
    titleBg: string;
    titleEn: string;
    collectionGroup: "thracian" | "roses" | "culture" | "nature" | "events" | "producers";
    badgeColor: string;
  };
}

const PLACES: SeedPlaceInput[] = [
  // 10 KAZANLAK LANDMARKS
  {
    slug: "kazanlak-thracian-tomb",
    kind: "landmark",
    subtype: "thracian_tomb",
    nameBg: "Казанлъшка тракийска гробница (ЮНЕСКО)",
    nameEn: "Thracian Tomb of Kazanlak (UNESCO)",
    shortDescBg:
      "Шедьовър на тракийската архитектура и стенопис от края на IV век пр.н.е., защитен от ЮНЕСКО.",
    shortDescEn:
      "UNESCO-listed Thracian brick beehive tomb from the late 4th century BC with world-famous frescoes.",
    fullDescBg:
      "Открита случайно през 1944 г. под могила в парк „Тюлбето“, Казанлъшката гробница е сред най-значимите паметници на елинистичното изкуство. За да се запазят оригиналните фрески, посетителите разглеждат точна гробница-копие в непосредствена близост.",
    fullDescEn:
      "Discovered in 1944 beneath a mound in Tyulbeto Park, the Kazanlak Tomb showcases extraordinary Hellenistic-era murals depicting a Thracian ruler's funeral feast. Visitors explore a faithful full-scale replica next to the protected original.",
    bestTimeBg: "Целогодишно; делнични сутрини (09:00–11:00) за по-спокойно посещение.",
    bestTimeEn: "Year-round; weekday mornings (09:00–11:00) for quieter visits.",
    bestSeasons: ["year_round", "spring", "autumn"],
    lat: 42.6258,
    lng: 25.3989,
    addressBg: "Парк „Тюлбето“, 6100 Казанлък",
    addressEn: "Tyulbeto Park, 6100 Kazanlak",
    workingHoursBg: "Всеки ден: 09:00 – 17:30",
    workingHoursEn: "Daily: 09:00 – 17:30",
    contactUrl: "https://muzei-kazanlak.org",
    imageUrl: "/images/cover-thracian.svg",
    sortOrder: 1,
    stamp: {
      code: "KZ-TOMB",
      titleBg: "Пазител на фреските",
      titleEn: "Guardian of Frescoes",
      collectionGroup: "thracian",
      badgeColor: "#B68328",
    },
  },
  {
    slug: "golyama-kosmatka",
    kind: "landmark",
    subtype: "thracian_tomb",
    nameBg: "Гробница „Голяма Косматка“ (Севт III)",
    nameEn: "Golyama Kosmatka Tomb (Seuthes III)",
    shortDescBg:
      "Монументален храм-гробница на тракийския владетел Севт III в Долината на тракийските царе.",
    shortDescEn:
      "Monumental royal tomb of Thracian King Seuthes III in the Valley of the Thracian Kings.",
    fullDescBg:
      "Построена през V–III век пр.н.е., гробницата впечатлява с 13-метровия си дромос, монолитната гранитна саркофагна камера и прочутата бронзова глава на Севт III, открита пред входа.",
    fullDescEn:
      "Built between the 5th and 3rd centuries BC, the mound features a 13-meter ceremonial corridor, a carved monolithic granite chamber, and the site where the iconic bronze head of Seuthes III was unearthed.",
    bestTimeBg: "Април – октомври, сутрешни часове при ясно време.",
    bestTimeEn: "April – October, morning hours in clear weather.",
    bestSeasons: ["spring", "summer", "autumn"],
    lat: 42.7003,
    lng: 25.3283,
    addressBg: "На 1 км южно от гр. Шипка, община Казанлък",
    addressEn: "1 km south of Shipka town, Kazanlak Municipality",
    workingHoursBg: "Всеки ден: 09:00 – 17:00",
    workingHoursEn: "Daily: 09:00 – 17:00",
    contactUrl: "https://muzei-kazanlak.org",
    imageUrl: "/images/cover-thracian.svg",
    sortOrder: 2,
    stamp: {
      code: "KZ-SEUTHES",
      titleBg: "Царски печат на Севт III",
      titleEn: "Royal Seal of Seuthes III",
      collectionGroup: "thracian",
      badgeColor: "#B68328",
    },
  },
  {
    slug: "museum-of-roses",
    kind: "landmark",
    subtype: "museum",
    nameBg: "Музей на розата",
    nameEn: "Museum of Roses",
    shortDescBg:
      "Единственият по рода си музей в България, посветен на 350-годишната история на маслодайната роза.",
    shortDescEn:
      "Bulgaria's dedicated museum celebrating 350 years of Rosa Damascena cultivation and distillation.",
    fullDescBg:
      "Разположен в парк „Розариум“, музеят представя автентични гюлапани (казани за розоварене), старинни съдове конкуми за съхранение на розово масло и интерактивни сетивни зали.",
    fullDescEn:
      "Set inside Rosarium Park, the museum displays historic copper stills, traditional vessels for storing rose otto, archival photographs, and aromatic sensory rooms.",
    bestTimeBg: "Май – юни (сезон на розобера и демонстрации на розоварене).",
    bestTimeEn: "May – June (rose harvest season and live distillation demos).",
    bestSeasons: ["spring", "summer"],
    lat: 42.6267,
    lng: 25.3919,
    addressBg: "Парк „Розариум“, Казанлък",
    addressEn: "Rosarium Park, Kazanlak",
    workingHoursBg: "Всеки ден: 09:00 – 17:30",
    workingHoursEn: "Daily: 09:00 – 17:30",
    contactUrl: "https://muzei-kazanlak.org",
    imageUrl: "/images/cover-roses.svg",
    sortOrder: 3,
    stamp: {
      code: "KZ-ROSE",
      titleBg: "Златна капка роза",
      titleEn: "Golden Rose Drop",
      collectionGroup: "roses",
      badgeColor: "#9E2A45",
    },
  },
  {
    slug: "historical-museum-iskra",
    kind: "landmark",
    subtype: "museum",
    nameBg: "Исторически музей „Искра“",
    nameEn: "Historical Museum Iskra",
    shortDescBg:
      "Един от най-старите музеи в страната с богата зала „Тракийско злато“ и оригинални царски находки.",
    shortDescEn:
      "One of Bulgaria's oldest regional museums, housing the Thracian Gold Vault and Seuthes III artifacts.",
    fullDescBg:
      "Основан през 1901 г., музеят съхранява над 70 000 експоната — включително оригиналната бронзова глава на Севт III, златния венец на владетеля и съкровища от Долината на тракийските царе.",
    fullDescEn:
      "Founded in 1901, the museum preserves over 70,000 artifacts, highlighted by the original bronze head of Seuthes III, royal golden wreaths, and weapons from nearby Thracian tombs.",
    bestTimeBg: "Целогодишно; чудесен избор в горещи летни следобеди или зимни дни.",
    bestTimeEn: "Year-round; ideal indoor cultural stop in peak summer or winter.",
    bestSeasons: ["year_round", "winter", "summer"],
    lat: 42.6197,
    lng: 25.3924,
    addressBg: "ул. „П. Р. Славейков“ 8, Казанлък",
    addressEn: "8 P. R. Slaveykov St, Kazanlak",
    workingHoursBg: "Всеки ден: 09:00 – 17:30",
    workingHoursEn: "Daily: 09:00 – 17:30",
    contactUrl: "https://muzei-kazanlak.org",
    imageUrl: "/images/cover-museum.svg",
    sortOrder: 4,
    stamp: {
      code: "KZ-ISKRA",
      titleBg: "Тракийско съкровище",
      titleEn: "Thracian Treasury",
      collectionGroup: "culture",
      badgeColor: "#B68328",
    },
  },
  {
    slug: "shipka-memorial-church",
    kind: "landmark",
    subtype: "monument",
    nameBg: "Храм-паметник „Рождество Христово“ (Шипка)",
    nameEn: "Shipka Memorial Church",
    shortDescBg:
      "Емблематичен златокуполен храм в подножието на Балкана, издигнат в памет на героите от 1877–1878 г.",
    shortDescEn:
      "Iconic golden-domed church at the foot of the Balkan Mountains honoring heroes of 1877–1878.",
    fullDescBg:
      "Завършен през 1902 г., храмът се извисява над град Шипка с пет позлатени купола и 12-тонна камбана. Фасадата съчетава руски храмов стил XVII век с детайлна мозайка и крипта.",
    fullDescEn:
      "Completed in 1902 above the town of Shipka, the church features five gilded onion domes, intricate mosaic work, a 12-ton main bell, and a peaceful memorial crypt.",
    bestTimeBg: "Май – октомври за ясна планинска панорама и сутрешна светлина върху куполите.",
    bestTimeEn: "May – October for crisp mountain views and morning light on the domes.",
    bestSeasons: ["spring", "summer", "autumn"],
    lat: 42.7161,
    lng: 25.3289,
    addressBg: "гр. Шипка, община Казанлък",
    addressEn: "Shipka town, Kazanlak Municipality",
    workingHoursBg: "Всеки ден: 08:30 – 17:30",
    workingHoursEn: "Daily: 08:30 – 17:30",
    imageUrl: "/images/cover-monument.svg",
    sortOrder: 5,
    stamp: {
      code: "KZ-CHURCH",
      titleBg: "Златните куполи на Шипка",
      titleEn: "Golden Domes of Shipka",
      collectionGroup: "nature",
      badgeColor: "#B68328",
    },
  },
  {
    slug: "shipka-freedom-monument",
    kind: "landmark",
    subtype: "monument",
    nameBg: "Паметник на свободата (вр. Шипка)",
    nameEn: "Shipka Freedom Monument",
    shortDescBg:
      "Историческата каменна кула на връх Св. Никола (1326 м) с 360-градусова гледка към Долината.",
    shortDescEn:
      "Historic 31.5-meter stone tower atop Mt. St. Nikola (1,326 m) overlooking the Rose Valley.",
    fullDescBg:
      "Издигнат през 1934 г. на мястото на решителните битки от Шипченската епопея, паметникът разполага с музейна експозиция на няколко етажа и панорамна площадка на върха.",
    fullDescEn:
      "Inaugurated in 1934 at the site of the 1877 battles, the monument houses multi-level historical exhibits and an open-air observation deck with sweeping vistas over Kazanlak Valley.",
    bestTimeBg: "Май – октомври (без зимни мъгли); 3 март за националните чествания.",
    bestTimeEn: "May – October for clear visibility; March 3 for national commemorations.",
    bestSeasons: ["spring", "summer", "autumn"],
    lat: 42.7486,
    lng: 25.3219,
    addressBg: "Проход Шипка, вр. Свети Никола",
    addressEn: "Shipka Pass, Mount St. Nikola",
    workingHoursBg: "09:00 – 17:30 (сезонно до 19:00)",
    workingHoursEn: "09:00 – 17:30 (summer until 19:00)",
    imageUrl: "/images/cover-monument.svg",
    sortOrder: 6,
    stamp: {
      code: "KZ-PEAK",
      titleBg: "Върхът на свободата",
      titleEn: "Summit of Freedom",
      collectionGroup: "nature",
      badgeColor: "#2E5A44",
    },
  },
  {
    slug: "ethnographic-complex-kulata",
    kind: "landmark",
    subtype: "culture",
    nameBg: "Етнографски комплекс „Кулата“",
    nameEn: "Ethnographic Complex Kulata",
    shortDescBg:
      "Възрожденски къщи от XVIII–XIX век с демонстрации на традиционно розоварене и занаяти.",
    shortDescEn:
      "Restored 18th–19th century Revival houses showcasing traditional crafts and courtyard rose distillation.",
    fullDescBg:
      "Един от най-живописните квартали на стария Казанлък, където можете да усетите възрожденския бит, да видите действащ гюлапан и да опитате сладко от рози и гюлова ракия.",
    fullDescEn:
      "Set in one of old Kazanlak's historic quarters, Kulata lets visitors step inside authentic Revival homes, observe open-hearth rose distillation, and sample rose jam.",
    bestTimeBg: "Май – септември, когато дворът оживява с демонстрации на занаяти.",
    bestTimeEn: "May – September when courtyard craft and distillation demos run.",
    bestSeasons: ["spring", "summer", "autumn"],
    lat: 42.6238,
    lng: 25.3965,
    addressBg: "ул. „Климент Охридски“ 9, квартал Кулата, Казанлък",
    addressEn: "9 Kliment Ohridski St, Kulata Quarter, Kazanlak",
    workingHoursBg: "Вторник – Неделя: 09:00 – 17:30",
    workingHoursEn: "Tue – Sun: 09:00 – 17:30",
    imageUrl: "/images/cover-roses.svg",
    sortOrder: 7,
    stamp: {
      code: "KZ-KULATA",
      titleBg: "Майсторски двор Кулата",
      titleEn: "Kulata Craft Courtyard",
      collectionGroup: "culture",
      badgeColor: "#9E2A45",
    },
  },
  {
    slug: "chudomir-museum",
    kind: "landmark",
    subtype: "museum",
    nameBg: "Литературно-художествен музей „Чудомир“",
    nameEn: "Chudomir Literary & Art Museum",
    shortDescBg:
      "Къщата на обичания писател, хуморист и художник Димитър Чорбаджийски – Чудомир.",
    shortDescEn:
      "Historic home and gallery of beloved Bulgarian satirist, writer, and painter Chudomir.",
    fullDescBg:
      "Автентичната възрожденска къща и модерната експозиционна зала пазят над 15 000 ръкописа, акварелни портрети и лични вещи на Чудомир — символ на казанлъшкото остроумие.",
    fullDescEn:
      "The preserved Revival house and adjacent gallery hold more than 15,000 manuscripts, watercolor character portraits, and personal belongings of Kazanlak's iconic humorist.",
    bestTimeBg: "Целогодишно; в края на март по време на Чудомировите празници.",
    bestTimeEn: "Year-round; late March during the annual Chudomir Cultural Days.",
    bestSeasons: ["year_round", "spring"],
    lat: 42.6211,
    lng: 25.3951,
    addressBg: "ул. „Трапезица“ 6, Казанлък",
    addressEn: "6 Trapezitsa St, Kazanlak",
    workingHoursBg: "09:00 – 17:30",
    workingHoursEn: "09:00 – 17:30",
    contactUrl: "https://chudomir.eu",
    imageUrl: "/images/cover-museum.svg",
    sortOrder: 8,
    stamp: {
      code: "KZ-CHUDO",
      titleBg: "Усмивката на Чудомир",
      titleEn: "Chudomir's Sketchbook",
      collectionGroup: "culture",
      badgeColor: "#9E2A45",
    },
  },
  {
    slug: "koprinka-dam",
    kind: "landmark",
    subtype: "nature",
    nameBg: "Язовир „Копринка“ (Древният Севтополис)",
    nameEn: "Koprinka Dam (Ancient Seuthopolis)",
    shortDescBg:
      "Спокойни водни брегове, под които лежи потопената тракийска столица Севтополис.",
    shortDescEn:
      "Scenic reservoir waters concealing the sunken ancient Thracian capital of Seuthopolis.",
    fullDescBg:
      "На 7 км западно от Казанлък, язовир „Копринка“ предлага разходки край водата, риболов, водни спортове и гледки към Стара планина, докато на дъното му почива градът на Севт III.",
    fullDescEn:
      "Seven kilometers west of town, Koprinka Dam blends serene lakeside trails and Balkan mountain reflections with the remarkable story of submerged Hellenistic Seuthopolis.",
    bestTimeBg: "Май – септември, особено по залез слънце.",
    bestTimeEn: "May – September, especially during golden hour and sunset.",
    bestSeasons: ["spring", "summer", "autumn"],
    lat: 42.6105,
    lng: 25.312,
    addressBg: "с. Копринка, община Казанлък",
    addressEn: "Koprinka village area, Kazanlak Municipality",
    workingHoursBg: "Свободен достъп 24/7",
    workingHoursEn: "Open access 24/7",
    imageUrl: "/images/cover-nature.svg",
    sortOrder: 9,
    stamp: {
      code: "KZ-KOPRINKA",
      titleBg: "Потопеният Севтополис",
      titleEn: "Sunken Seuthopolis",
      collectionGroup: "nature",
      badgeColor: "#2E5A44",
    },
  },
  {
    slug: "tyulbeto-park",
    kind: "landmark",
    subtype: "nature",
    nameBg: "Парк „Тюлбето“",
    nameEn: "Tyulbeto Park",
    shortDescBg:
      "Любим боров парк на хълма над Казанлък — зелен оазис с алеи, панорама и Тракийската гробница.",
    shortDescEn:
      "Beloved hillside pine park overlooking Kazanlak, home to walking trails and the UNESCO tomb.",
    fullDescBg:
      "Парк „Тюлбето“ съчетава прохладна борова гора, панорамни площадки към града и културно-исторически маршрути за семейства и бегачи през всеки сезон.",
    fullDescEn:
      "Tyulbeto Park offers shaded pine paths, quiet viewpoints above the town, and an easy scenic walk connecting central Kazanlak to the UNESCO Thracian Tomb.",
    bestTimeBg: "Април – октомври за следобедни разходки; прохладно убежище през лятото.",
    bestTimeEn: "April – October for afternoon walks; cool pine shade in summer.",
    bestSeasons: ["spring", "summer", "autumn"],
    lat: 42.6266,
    lng: 25.4008,
    addressBg: "ул. „Ген. Радецки“, северен Казанлък",
    addressEn: "Gen. Radetski St, North Kazanlak",
    workingHoursBg: "Свободен достъп 24/7",
    workingHoursEn: "Open access 24/7",
    imageUrl: "/images/cover-nature.svg",
    sortOrder: 10,
    stamp: {
      code: "KZ-TYULBE",
      titleBg: "Борова пътека Тюлбето",
      titleEn: "Tyulbeto Pine Trail",
      collectionGroup: "nature",
      badgeColor: "#2E5A44",
    },
  },

  // 3 SIGNATURE KAZANLAK EVENTS
  {
    slug: "rose-festival-kazanlak",
    kind: "event",
    subtype: "festival",
    nameBg: "Празник на розата – Казанлък",
    nameEn: "Kazanlak Rose Festival",
    shortDescBg:
      "Най-емблематичният празник на региона с ритуали по розобер, дефиле и избор на Царица Роза.",
    shortDescEn:
      "The region's flagship festival featuring rose-picking rituals, grand parade, and Queen Rose coronation.",
    fullDescBg:
      "Отбелязван от 1903 г., Празникът на розата превръща Казанлък и околните розови градини в сцена на фолклор, уханни базари, демонстрации на розоварене и празнично шествие.",
    fullDescEn:
      "Celebrated since 1903, the Rose Festival fills Kazanlak's streets and nearby rose fields with morning harvest rituals, artisan markets, music, and a colorful Sunday parade.",
    bestTimeBg: "Последната седмица на май и първия уикенд на юни (розобер от 07:30 сутринта).",
    bestTimeEn: "Late May – first weekend of June (morning rose-picking starts around 07:30).",
    bestSeasons: ["spring", "summer"],
    eventDateRangeBg: "Края на май – началото на юни",
    eventDateRangeEn: "Late May – Early June",
    lat: 42.6194,
    lng: 25.393,
    addressBg: "Площад „Севтополис“ и розовите масиви край Казанлък",
    addressEn: "Seuthopolis Square & surrounding rose fields",
    workingHoursBg: "Програма през целия уикенд",
    workingHoursEn: "Full weekend program",
    imageUrl: "/images/cover-event.svg",
    sortOrder: 11,
    stamp: {
      code: "KZ-FEST-ROSE",
      titleBg: "Царица Роза",
      titleEn: "Queen of Roses",
      collectionGroup: "events",
      badgeColor: "#9E2A45",
    },
  },
  {
    slug: "thracian-kings-festival",
    kind: "event",
    subtype: "festival",
    nameBg: "Празници в Долината на тракийските царе",
    nameEn: "Valley of the Thracian Kings Festival",
    shortDescBg:
      "Къснолятна културна програма с концерти на открито, исторически възстановки и арт изложби.",
    shortDescEn:
      "Late-summer cultural festival uniting open-air concerts, ancient Thracian reenactments, and exhibitions.",
    fullDescBg:
      "Ежегодният фестивал отдава почит на тракийското наследство на Казанлък със спектакли край язовир „Копринка“, изложби в музеите и научни форуми.",
    fullDescEn:
      "Honoring Kazanlak's royal Thracian heritage, the festival hosts open-air performances near Koprinka Dam, museum showcases, and historical reenactments.",
    bestTimeBg: "Края на август – началото на септември (вечерни сцени след 19:00).",
    bestTimeEn: "Late August – early September (evening open-air shows after 19:00).",
    bestSeasons: ["summer", "autumn"],
    eventDateRangeBg: "Края на август – началото на септември",
    eventDateRangeEn: "Late August – Early September",
    lat: 42.6186,
    lng: 25.3905,
    addressBg: "Площад „Севтополис“ и Парк „Тюлбето“, Казанлък",
    addressEn: "Seuthopolis Square & Tyulbeto Park, Kazanlak",
    workingHoursBg: "Вечерни събития по програма",
    workingHoursEn: "Scheduled evening events",
    imageUrl: "/images/cover-event.svg",
    sortOrder: 12,
    stamp: {
      code: "KZ-FEST-THRACE",
      titleBg: "Наследник на царете",
      titleEn: "Heir of the Kings",
      collectionGroup: "events",
      badgeColor: "#B68328",
    },
  },
  {
    slug: "chudomir-days",
    kind: "event",
    subtype: "festival",
    nameBg: "Чудомирови празници",
    nameEn: "Chudomir Cultural Days",
    shortDescBg:
      "Национален фестивал на хумора, сатирата, театъра и изобразителното изкуство в Казанлък.",
    shortDescEn:
      "Annual spring festival of humor, satire, theater, literature, and visual arts in Kazanlak.",
    fullDescBg:
      "Провеждани всяка пролет от 25 март до 1 април, Чудомировите празници обединяват театрални постановки, литературни четения, карикатури и изложби из целия град.",
    fullDescEn:
      "Held every spring from March 25 to April 1, Chudomir Days fill Kazanlak's cultural halls with stage comedies, cartoon exhibitions, and literary awards.",
    bestTimeBg: "25 март – 1 април (пролетното откриване на културния сезон).",
    bestTimeEn: "March 25 – April 1 (spring cultural opening week).",
    bestSeasons: ["spring"],
    eventDateRangeBg: "25 март – 1 април",
    eventDateRangeEn: "March 25 – April 1",
    lat: 42.6208,
    lng: 25.3945,
    addressBg: "Музей „Чудомир“ и Дом на културата „Арсенал“, Казанлък",
    addressEn: "Chudomir Museum & Arsenal Culture House, Kazanlak",
    workingHoursBg: "Дневна и вечерна програма",
    workingHoursEn: "Day & evening cultural program",
    imageUrl: "/images/cover-event.svg",
    sortOrder: 13,
    stamp: {
      code: "KZ-FEST-CHUDO",
      titleBg: "Майстор на смеха",
      titleEn: "Master of Wit",
      collectionGroup: "events",
      badgeColor: "#9E2A45",
    },
  },

  // 3 EDITABLE STARTER LOCAL PRODUCERS (ready to swap with client's exact list)
  {
    slug: "rose-distillery-valley",
    kind: "producer",
    subtype: "rose_distillery",
    nameBg: "Розоварна в Долината (Примерен производител)",
    nameEn: "Rose Valley Distillery (Starter Producer)",
    shortDescBg:
      "Производител на чисто розово масло, розова вода и натурална козметика в района на Казанлък.",
    shortDescEn:
      "Artisanal producer of pure Rosa Damascena oil, floral water, and botanical skincare.",
    fullDescBg:
      "Примерен профил за местен производител от Долината на розите — лесен за редакция или замяна с реалните данни на партньорите през Админ портала.",
    fullDescEn:
      "Editable starter profile for a local rose producer in Kazanlak — ready to update with partner photos, tasting hours, and contacts via the Admin Portal.",
    bestTimeBg: "Май – юни за наблюдение на дестилация; целогодишно за магазин и дегустация.",
    bestTimeEn: "May – June to witness live distillation; year-round for shop visits.",
    bestSeasons: ["spring", "summer", "year_round"],
    lat: 42.642,
    lng: 25.415,
    addressBg: "Район с. Енина / Казанлък (обновява се в Админ)",
    addressEn: "Enina / Kazanlak area (editable in Admin)",
    workingHoursBg: "Понеделник – Събота: 09:30 – 17:00",
    workingHoursEn: "Mon – Sat: 09:30 – 17:00",
    imageUrl: "/images/cover-producer.svg",
    sortOrder: 14,
    stamp: {
      code: "KZ-PROD-ROSE",
      titleBg: "Аромат от Долината",
      titleEn: "Scent of the Valley",
      collectionGroup: "producers",
      badgeColor: "#9E2A45",
    },
  },
  {
    slug: "enina-mountain-honey",
    kind: "producer",
    subtype: "honey_farm",
    nameBg: "Планински пчелин – Енина (Примерен производител)",
    nameEn: "Balkan Honey Apiary – Enina (Starter Producer)",
    shortDescBg:
      "Домашен балкански и липов мед, пчелен прашец и восъчни свещи от подножието на Стара планина.",
    shortDescEn:
      "Small-batch mountain and linden honey, pollen, and beeswax crafts near Enina Gorge.",
    fullDescBg:
      "Примерен профил на местен пчелар край село Енина. Подходящ за съчетаване с разходка към Енинското ждрело.",
    fullDescEn:
      "Starter profile for a local apiary near Enina village, easy to pair with a hike into Enina Gorge and fully editable in the Admin Portal.",
    bestTimeBg: "Юни – октомври за прясна реколта (с предварително обаждане).",
    bestTimeEn: "June – October for fresh harvest tastings (call ahead).",
    bestSeasons: ["summer", "autumn"],
    lat: 42.6695,
    lng: 25.408,
    addressBg: "с. Енина, община Казанлък",
    addressEn: "Enina village, Kazanlak Municipality",
    workingHoursBg: "С предварителна уговорка",
    workingHoursEn: "By prior arrangement",
    imageUrl: "/images/cover-producer.svg",
    sortOrder: 15,
    stamp: {
      code: "KZ-PROD-HONEY",
      titleBg: "Сладък Балкан",
      titleEn: "Balkan Nectar",
      collectionGroup: "producers",
      badgeColor: "#B68328",
    },
  },
  {
    slug: "kazanlak-luthiers",
    kind: "producer",
    subtype: "craft_workshop",
    nameBg: "Казанлъшки майстори лютиери (Примерен занаят)",
    nameEn: "Kazanlak Luthier Studio (Starter Craft)",
    shortDescBg:
      "Традиция в ръчната изработка на струнни инструменти — цигулки, виоли и виолончела.",
    shortDescEn:
      "Heritage workshop celebrating Kazanlak's renowned school of handmade violins and cellos.",
    fullDescBg:
      "Казанлък е известен като българската столица на лютиерството. Този примерен профил представя занаятчийско ателие, готово да бъде попълнено с точния партньор.",
    fullDescEn:
      "Kazanlak is famous as Bulgaria's violin-making capital. This starter craft profile is ready to be customized with exact studio details from the Admin Portal.",
    bestTimeBg: "Целогодишно в делнични дни.",
    bestTimeEn: "Year-round on weekdays.",
    bestSeasons: ["year_round"],
    lat: 42.6202,
    lng: 25.3885,
    addressBg: "Централна градска част, Казанлък",
    addressEn: "Central Kazanlak",
    workingHoursBg: "Понеделник – Петък: 10:00 – 17:00",
    workingHoursEn: "Mon – Fri: 10:00 – 17:00",
    imageUrl: "/images/cover-producer.svg",
    sortOrder: 16,
    stamp: {
      code: "KZ-PROD-CRAFT",
      titleBg: "Звук от Казанлък",
      titleEn: "Crafted Resonance",
      collectionGroup: "producers",
      badgeColor: "#2E5A44",
    },
  },
];

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@kazanlak365.bg").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "Kazanlak365!";
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: { passwordHash },
    create: {
      email: adminEmail,
      passwordHash,
    },
  });

  const placeIdBySlug = new Map<string, string>();

  for (const item of PLACES) {
    const savedPlace = await prisma.place.upsert({
      where: { slug: item.slug },
      update: {
        kind: item.kind,
        subtype: item.subtype,
        nameBg: item.nameBg,
        nameEn: item.nameEn,
        shortDescBg: item.shortDescBg,
        shortDescEn: item.shortDescEn,
        fullDescBg: item.fullDescBg,
        fullDescEn: item.fullDescEn,
        bestTimeBg: item.bestTimeBg,
        bestTimeEn: item.bestTimeEn,
        bestSeasonsJson: JSON.stringify(item.bestSeasons),
        eventDateRangeBg: item.eventDateRangeBg ?? null,
        eventDateRangeEn: item.eventDateRangeEn ?? null,
        lat: item.lat,
        lng: item.lng,
        addressBg: item.addressBg,
        addressEn: item.addressEn,
        workingHoursBg: item.workingHoursBg,
        workingHoursEn: item.workingHoursEn,
        contactUrl: item.contactUrl ?? null,
        phone: item.phone ?? null,
        imageUrl: item.imageUrl,
        isPublished: true,
        sortOrder: item.sortOrder,
      },
      create: {
        slug: item.slug,
        kind: item.kind,
        subtype: item.subtype,
        nameBg: item.nameBg,
        nameEn: item.nameEn,
        shortDescBg: item.shortDescBg,
        shortDescEn: item.shortDescEn,
        fullDescBg: item.fullDescBg,
        fullDescEn: item.fullDescEn,
        bestTimeBg: item.bestTimeBg,
        bestTimeEn: item.bestTimeEn,
        bestSeasonsJson: JSON.stringify(item.bestSeasons),
        eventDateRangeBg: item.eventDateRangeBg ?? null,
        eventDateRangeEn: item.eventDateRangeEn ?? null,
        lat: item.lat,
        lng: item.lng,
        addressBg: item.addressBg,
        addressEn: item.addressEn,
        workingHoursBg: item.workingHoursBg,
        workingHoursEn: item.workingHoursEn,
        contactUrl: item.contactUrl ?? null,
        phone: item.phone ?? null,
        imageUrl: item.imageUrl,
        isPublished: true,
        sortOrder: item.sortOrder,
      },
    });

    placeIdBySlug.set(item.slug, savedPlace.id);

    const existingStamp = await prisma.stamp.findUnique({
      where: { placeId: savedPlace.id },
    });

    if (!existingStamp) {
      await prisma.stamp.create({
        data: {
          placeId: savedPlace.id,
          code: item.stamp.code,
          tokenSecret: crypto.randomBytes(16).toString("hex"),
          titleBg: item.stamp.titleBg,
          titleEn: item.stamp.titleEn,
          collectionGroup: item.stamp.collectionGroup,
          badgeColor: item.stamp.badgeColor,
          active: true,
        },
      });
    } else {
      await prisma.stamp.update({
        where: { id: existingStamp.id },
        data: {
          code: item.stamp.code,
          titleBg: item.stamp.titleBg,
          titleEn: item.stamp.titleEn,
          collectionGroup: item.stamp.collectionGroup,
          badgeColor: item.stamp.badgeColor,
        },
      });
    }
  }

  // Remove legacy starter route slugs if re-seeding
  await prisma.route.deleteMany({
    where: { slug: { in: ["old-kazanlak-walk", "valley-of-thracian-kings"] } },
  });

  // 2 Curated Routes (5 locations each — ready to update when client files arrive)
  const routes = [
    {
      slug: "po-patya-na-rozata",
      nameBg: "По пътя на розата",
      nameEn: "Along the Path of the Rose",
      descBg:
        "Маршрут с 5 спирки из ароматната традиция на Казанлък — от Музея на розата и розоваренето до местни производители и паркови алеи.",
      descEn:
        "A 5-stop journey through Kazanlak's rose-oil heritage, from historic stills and Revival courtyards to local valley producers.",
      bestTimeBg: "Май – юни (сезон на розобера), както и целогодишно за музеи и дегустации.",
      bestTimeEn: "May – June (rose harvest season), or year-round for museum and producer visits.",
      mode: "walking",
      difficulty: "easy",
      distanceKm: 7.2,
      durationMin: 150,
      stopSlugs: [
        "museum-of-roses",
        "ethnographic-complex-kulata",
        "rose-distillery-valley",
        "enina-mountain-honey",
        "tyulbeto-park",
      ],
    },
    {
      slug: "po-patya-na-istoriyata",
      nameBg: "По пътя на историята",
      nameEn: "Along the Path of History",
      descBg:
        "Маршрут с 5 ключови исторически спирки — от тракийските царски гробници до Шипка и Паметника на свободата.",
      descEn:
        "A 5-stop historical route connecting Kazanlak's Thracian royal tombs, museum treasures, and the Shipka memorials.",
      bestTimeBg: "Април – октомври при ясна планинска видимост към Шипка.",
      bestTimeEn: "April – October for clear mountain visibility up to Shipka Peak.",
      mode: "driving",
      difficulty: "moderate",
      distanceKm: 24.5,
      durationMin: 210,
      stopSlugs: [
        "kazanlak-thracian-tomb",
        "historical-museum-iskra",
        "golyama-kosmatka",
        "shipka-memorial-church",
        "shipka-freedom-monument",
      ],
    },
  ];

  for (const r of routes) {
    const coords: [number, number][] = [];
    for (const s of r.stopSlugs) {
      const p = PLACES.find((item) => item.slug === s);
      if (p) coords.push([p.lat, p.lng]);
    }

    const savedRoute = await prisma.route.upsert({
      where: { slug: r.slug },
      update: {
        nameBg: r.nameBg,
        nameEn: r.nameEn,
        descBg: r.descBg,
        descEn: r.descEn,
        bestTimeBg: r.bestTimeBg,
        bestTimeEn: r.bestTimeEn,
        mode: r.mode,
        difficulty: r.difficulty,
        distanceKm: r.distanceKm,
        durationMin: r.durationMin,
        pathGeoJson: JSON.stringify(coords),
        isPublished: true,
      },
      create: {
        slug: r.slug,
        nameBg: r.nameBg,
        nameEn: r.nameEn,
        descBg: r.descBg,
        descEn: r.descEn,
        bestTimeBg: r.bestTimeBg,
        bestTimeEn: r.bestTimeEn,
        mode: r.mode,
        difficulty: r.difficulty,
        distanceKm: r.distanceKm,
        durationMin: r.durationMin,
        pathGeoJson: JSON.stringify(coords),
        isPublished: true,
      },
    });

    await prisma.routeStop.deleteMany({ where: { routeId: savedRoute.id } });

    for (let i = 0; i < r.stopSlugs.length; i++) {
      const placeId = placeIdBySlug.get(r.stopSlugs[i]);
      if (placeId) {
        await prisma.routeStop.create({
          data: {
            routeId: savedRoute.id,
            placeId,
            stopOrder: i + 1,
          },
        });
      }
    }
  }

  console.log(
    `Seeded Kazanlak 365: 10 landmarks, 3 events, 3 producers, 2 routes (5 stops each), admin (${adminEmail}).`
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
