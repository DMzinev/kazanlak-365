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
    workingHoursBg: "Зима: 09:00 – 17:00 | Лято: 09:00 – 17:30",
    workingHoursEn: "Winter: 09:00 – 17:00 | Summer: 09:00 – 17:30",
    contactUrl: "https://kazanlakmuseum.com/",
    phone: "0431 63762 / 0431 62755",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Kazanlak-tomb_9.jpg?width=1400",
    sortOrder: 1,
    stamp: {
      code: "KZ-TOMB",
      titleBg: "Пазител на фреските",
      titleEn: "Guardian of Frescoes",
      collectionGroup: "thracian",
      badgeColor: "#C69214",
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
    contactUrl: "https://kazanlakmuseum.com/",
    phone: "0431 63762 / 0431 62755",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/The_Thracian_tomb_Goliama_Kosmatka,_Bulgaria_01.jpg?width=1400",
    sortOrder: 2,
    stamp: {
      code: "KZ-SEUTHES",
      titleBg: "Царски печат на Севт III",
      titleEn: "Royal Seal of Seuthes III",
      collectionGroup: "thracian",
      badgeColor: "#C69214",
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
    addressBg: "ул. „Войнишка“ 1, парк „Розариум“, Казанлък",
    addressEn: "1 Voynishka St, Rosarium Park, Kazanlak",
    workingHoursBg: "Всеки ден: 09:00 – 17:30 (целогодишно)",
    workingHoursEn: "Daily: 09:00 – 17:30 (year-round)",
    contactUrl: "https://kazanlakmuseum.com/",
    phone: "0431 64057",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Museum_of_the_Rose_Kazanlak.jpg?width=1400",
    sortOrder: 3,
    stamp: {
      code: "KZ-ROSE",
      titleBg: "Златна капка роза",
      titleEn: "Golden Rose Drop",
      collectionGroup: "roses",
      badgeColor: "#B31B2C",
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
    contactUrl: "https://kazanlakmuseum.com/",
    phone: "0431 63762 / 0431 62755",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/History_Museum_Kazanlak_1.jpg?width=1400",
    sortOrder: 4,
    stamp: {
      code: "KZ-ISKRA",
      titleBg: "Тракийско съкровище",
      titleEn: "Thracian Treasury",
      collectionGroup: "culture",
      badgeColor: "#1B4B8A",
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
    workingHoursBg: "Лято: 08:00 – 18:00 | Зима: 09:00 – 16:00 (вход свободен)",
    workingHoursEn: "Summer: 08:00 – 18:00 | Winter: 09:00 – 16:00 (free admission)",
    contactUrl: "https://www.rozdestvohristovoshipka.com/poseti-ni",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Shipka_Memorial_Church_(23343081802).jpg?width=1400",
    sortOrder: 5,
    stamp: {
      code: "KZ-CHURCH",
      titleBg: "Златните куполи на Шипка",
      titleEn: "Golden Domes of Shipka",
      collectionGroup: "nature",
      badgeColor: "#C69214",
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
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/%D0%9F%D0%B0%D0%BC%D0%B5%D1%82%D0%BD%D0%B8%D0%BA_%22%D0%A8%D0%B8%D0%BF%D0%BA%D0%B0%22.jpg?width=1400",
    sortOrder: 6,
    stamp: {
      code: "KZ-PEAK",
      titleBg: "Върхът на свободата",
      titleEn: "Summit of Freedom",
      collectionGroup: "nature",
      badgeColor: "#1B4B8A",
    },
  },
  {
    slug: "ethnographic-complex-kulata",
    kind: "landmark",
    subtype: "culture",
    nameBg: "Етнографски комплекс „Кулата“",
    nameEn: "Ethnographic Complex Kulata",
    shortDescBg:
      "Възрожденски къщи от XVIII–XIX в. с розоварене и дегустация на сладко и ликьор от рози при заявка.",
    shortDescEn:
      "Restored 18th–19th century Revival houses showcasing rose distillation and rose jam & liqueur tastings on request.",
    fullDescBg:
      "Живописен квартал в стария Казанлък (част от обектите на ИМ „Искра“) с действащ гюлапан, розоварене през май–юни, занаятчийски дворове и дегустация на сладко и ликьор от рози при предварителна заявка.",
    fullDescEn:
      "Set in old Kazanlak (part of Iskra Museum), letting visitors explore Revival homes, rose distillation in May–June, and tastings of rose jam and rose liqueur upon prior request.",
    bestTimeBg: "Май – септември (розоварене през май–юни; целогодишно при заявка).",
    bestTimeEn: "May – September (rose distillation in May–June; year-round on request).",
    bestSeasons: ["spring", "summer", "autumn", "year_round"],
    lat: 42.6238,
    lng: 25.3965,
    addressBg: "ул. „Никола Петков“ 18, кв. „Кулата“ (до парк „Тюлбето“), Казанлък",
    addressEn: "18 Nikola Petkov St, Kulata Quarter (near Tyulbeto Park), Kazanlak",
    workingHoursBg: "Вторник – Неделя: 09:00 – 17:30",
    workingHoursEn: "Tue – Sun: 09:00 – 17:30",
    contactUrl: "mailto:museum.iskra.kz@abv.bg",
    phone: "0431 65733 / 0431 64247",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Kazan%C5%82yk_H17-29.jpg?width=1400",
    sortOrder: 7,
    stamp: {
      code: "KZ-KULATA",
      titleBg: "Майсторски двор Кулата",
      titleEn: "Kulata Craft Courtyard",
      collectionGroup: "culture",
      badgeColor: "#B31B2C",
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
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/%D0%9A%D0%B0%D0%B7%D0%B0%D0%BD%D0%BB%D1%8A%D0%BA,_%D0%BA%D1%8A%D1%89%D0%B0-%D0%BC%D1%83%D0%B7%D0%B5%D0%B9_%D0%A7%D1%83%D0%B4%D0%BE%D0%BC%D0%B8%D1%80.jpg?width=1400",
    sortOrder: 8,
    stamp: {
      code: "KZ-CHUDO",
      titleBg: "Усмивката на Чудомир",
      titleEn: "Chudomir's Sketchbook",
      collectionGroup: "culture",
      badgeColor: "#B31B2C",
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
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Koprinka_dam.jpg?width=1400",
    sortOrder: 9,
    stamp: {
      code: "KZ-KOPRINKA",
      titleBg: "Потопеният Севтополис",
      titleEn: "Sunken Seuthopolis",
      collectionGroup: "nature",
      badgeColor: "#1B4B8A",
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
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Tulbeto.jpg?width=1400",
    sortOrder: 10,
    stamp: {
      code: "KZ-TYULBE",
      titleBg: "Борова пътека Тюлбето",
      titleEn: "Tyulbeto Pine Trail",
      collectionGroup: "nature",
      badgeColor: "#2B6249",
    },
  },
  {
    slug: "buzovgrad-megalith",
    kind: "landmark",
    subtype: "thracian_sanctuary",
    nameBg: "Мегалитът край Бузовград („Вратата на богинята“)",
    nameEn: "Buzovgrad Megalith (Gate of the Goddess)",
    shortDescBg:
      "Древно тракийско скално светилище от II хил. пр.н.е. с панорамна гледка към Розовата долина.",
    shortDescEn:
      "Ancient Thracian rock sanctuary from the 2nd millennium BC overlooking the Rose Valley.",
    fullDescBg:
      "Разположен високо в Средна гора над с. Бузовград, мегалитът е ориентиран към слънчевите изгреви и залези и предлага незабравима гледка към Долината на розите. До обекта се стига по маркирана екопътека (2.4 км в посока, ~65 мин общо ходене).",
    fullDescEn:
      "Set high in Sredna Gora above Buzovgrad village, this ancient rock portal aligns with solar solstices and commands sweeping views over the Rose Valley via a 2.4 km marked eco-trail each way (~65 min round-trip walk).",
    bestTimeBg: "Април – октомври при сухо време и ясна видимост (особено по залез).",
    bestTimeEn: "April – October in dry weather and clear visibility (especially at sunset).",
    bestSeasons: ["spring", "summer", "autumn", "year_round"],
    lat: 42.5675,
    lng: 25.3775,
    addressBg: "с. Бузовград, община Казанлък (2.4 км пешеходна екопътека от селото)",
    addressEn: "Buzovgrad village, Kazanlak Municipality (2.4 km eco-trail from village)",
    workingHoursBg: "Свободен достъп 24/7",
    workingHoursEn: "Open access 24/7",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Buzovgrad_Megalith.jpg?width=1400",
    sortOrder: 11,
    stamp: {
      code: "KZ-MEGALITH",
      titleBg: "Вратата на богинята",
      titleEn: "Gate of the Goddess",
      collectionGroup: "thracian",
      badgeColor: "#2B6249",
    },
  },
  {
    slug: "kazanlak-art-gallery",
    kind: "landmark",
    subtype: "museum",
    nameBg: "Художествена галерия – Казанлък",
    nameEn: "Kazanlak Art Gallery",
    shortDescBg:
      "Най-старата извънстолична художествена галерия в България с богата сбирка от български майстори.",
    shortDescEn:
      "Bulgaria's oldest regional art gallery, housing masterpieces of classic Bulgarian painting.",
    fullDescBg:
      "Основана през 1901 г., Художествената галерия в Казанлък съхранява хиляди живописни, графични и скулптурни творби на Дечко Узунов, Ненко Балкански, Иван Милев, Чудомир и др.",
    fullDescEn:
      "Founded in 1901, the gallery preserves thousands of paintings, graphics, and sculptures by Dechko Uzunov, Nenko Balkanski, Ivan Milev, Chudomir, and other icons.",
    bestTimeBg: "Целогодишно; отлична културна спирка в центъра на Казанлък.",
    bestTimeEn: "Year-round; a calm indoor cultural stop in central Kazanlak.",
    bestSeasons: ["year_round", "winter", "autumn"],
    lat: 42.6203,
    lng: 25.3947,
    addressBg: "ул. „Св. св. Кирил и Методий“ 9, Казанлък",
    addressEn: "9 St. St. Cyril and Methodius St, Kazanlak",
    workingHoursBg: "Всеки ден: 09:00 – 17:30",
    workingHoursEn: "Daily: 09:00 – 17:30",
    imageUrl:
      "https://commons.wikimedia.org/wiki/Special:FilePath/%D0%A5%D1%83%D0%B4%D0%BE%D0%B6%D0%B5%D1%81%D1%82%D0%B2%D0%B5%D0%BD%D0%B0_%D0%B3%D0%B0%D0%BB%D0%B5%D1%80%D0%B8%D1%8F_-_%D0%9A%D0%B0%D0%B7%D0%B0%D0%BD%D0%BB%D1%8A%D0%BA_Art_gallery-Kazanlak_Front_gallery_Statuja_Hr.Pesev.JPG?width=1400",
    sortOrder: 12,
    stamp: {
      code: "KZ-GALLERY",
      titleBg: "Палитра на Долината",
      titleEn: "Valley Palette",
      collectionGroup: "culture",
      badgeColor: "#1B4B8A",
    },
  },
  {
    slug: "valley-thracian-kings-complex",
    kind: "landmark",
    subtype: "culture",
    nameBg: "Археокомплекс „Долината на тракийските царе“",
    nameEn: "Valley of the Thracian Kings Archeocomplex",
    shortDescBg:
      "Модерен посетителски комплекс в гр. Шипка с восъчни фигури, тронната зала и макет на Севтополис.",
    shortDescEn:
      "Modern visitor complex in Shipka with wax figures, the throne hall of Seuthopolis, and an ancient city model.",
    fullDescBg:
      "Стопанисван от Община Казанлък, археокомплексът представя бита и архитектурата на одриските владетели чрез восъчни фигури, възстановка на тронната зала на Севтополис и макет на древния град. Онлайн билети и график: https://kazanlak.urboapp.com/",
    fullDescEn:
      "Managed by Kazanlak Municipality, the complex recreates Odrysian royal heritage through life-size wax figures, the throne hall of Seuthopolis, and a scale model of the ancient city. Online tickets & schedule: https://kazanlak.urboapp.com/",
    bestTimeBg: "Целогодишно; удобно се съчетава с гробница „Голяма Косматка“ и гр. Шипка.",
    bestTimeEn: "Year-round; easy to pair with Golyama Kosmatka Tomb and Shipka town.",
    bestSeasons: ["spring", "summer", "autumn", "year_round"],
    lat: 42.7106,
    lng: 25.3328,
    addressBg: "гр. Шипка, ул. „Стефан Орешков“ 2Е, община Казанлък",
    addressEn: "2E Stefan Oreshkov St, Shipka, Kazanlak Municipality",
    workingHoursBg: "Според сезонния график на Община Казанлък",
    workingHoursEn: "Per Kazanlak Municipality seasonal schedule",
    contactUrl: "https://kazanlak.urboapp.com/",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/SeuthIIIHeroon_SM.jpg?width=1400",
    sortOrder: 13,
    stamp: {
      code: "KZ-COMPLEX",
      titleBg: "Царска долина",
      titleEn: "Royal Valley Complex",
      collectionGroup: "thracian",
      badgeColor: "#C69214",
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
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Bulgarian_Beauty.jpg?width=1400",
    sortOrder: 14,
    stamp: {
      code: "KZ-FEST-ROSE",
      titleBg: "Царица Роза",
      titleEn: "Queen of Roses",
      collectionGroup: "events",
      badgeColor: "#B31B2C",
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
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Golden_mask_Shipka_Bulgaria.jpg?width=1400",
    sortOrder: 15,
    stamp: {
      code: "KZ-FEST-THRACE",
      titleBg: "Наследник на царете",
      titleEn: "Heir of the Kings",
      collectionGroup: "events",
      badgeColor: "#C69214",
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
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Lyubomir_Kabakchiev_Theatre_Kazanlak.jpg?width=1400",
    sortOrder: 16,
    stamp: {
      code: "KZ-FEST-CHUDO",
      titleBg: "Майстор на смеха",
      titleEn: "Master of Wit",
      collectionGroup: "events",
      badgeColor: "#B31B2C",
    },
  },

  // 4 CONFIRMED LOCAL PARTNERS & PRODUCERS (Participant 3 interviews, Kazanlak Municipality only)
  {
    slug: "rose-distillery-lema",
    kind: "producer",
    subtype: "rose_distillery",
    nameBg: "Розоварна „Лема“",
    nameEn: "Lema Rose Distillery",
    shortDescBg:
      "Целогодишна розоварна в Казанлък с ~1 ха розови насаждения, модерна дестилерия, 100-годишен меден казан и магазин.",
    shortDescEn:
      "Year-round Kazanlak distillery featuring ~1 ha rose fields, modern equipment, a 100-year-old copper still, and shop.",
    fullDescBg:
      "Разположена на Южния околовръстен път в Казанлък, Розоварна „Лема“ посреща посетители целогодишно (досегашен вход ~5 €, цената за следващия сезон подлежи на уточнение). Предлага разходка край собствените розови насаждения (~1 ха), съпоставка между съвременна дестилация и 100-годишен меден казан, цветна образователна схема и магазин. (Демонстрационна снимка.)",
    fullDescEn:
      "Located on Kazanlak's South Ring Road, Lema Distillery welcomes guests year-round (entry so far ~5 EUR, next season price TBD) with ~1 ha rose fields, modern distillation alongside a 100-year-old copper still, process infographics, and boutique shop. (Illustrative photo.)",
    bestTimeBg: "Май – юни за активна дестилация; целогодишно 08:00 – 18:00 за обиколки и магазин.",
    bestTimeEn: "May – June for active distillation; open year-round 08:00 – 18:00 for tours and shop.",
    bestSeasons: ["year_round", "spring", "summer", "autumn", "winter"],
    lat: 42.6058,
    lng: 25.3945,
    addressBg: "Южен околовръстен път, Казанлък",
    addressEn: "South Ring Road, Kazanlak",
    workingHoursBg: "Целогодишно: 08:00 – 18:00",
    workingHoursEn: "Year-round: 08:00 – 18:00",
    contactUrl: "mailto:info@lemabg.com",
    phone: "0898 627140 / 0431 99160",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/19th_c._Distillation_of_Rose_Oil.jpg?width=1400",
    sortOrder: 17,
    stamp: {
      code: "KZ-LEMA",
      titleBg: "Медният казан на Лема",
      titleEn: "Lema Copper Still",
      collectionGroup: "producers",
      badgeColor: "#B31B2C",
    },
  },
  {
    slug: "chitalishte-ovoshtnik",
    kind: "producer",
    subtype: "community_partner",
    nameBg: "НЧ „Просвета-1908“ – с. Овощник",
    nameEn: "Prosveta-1908 Community Center – Ovoshtnik",
    shortDescBg:
      "Автентичен ритуал по розобер в Овощник с кошници, венци от рози, гюлапана, баници, хоро и двуезичен превод (BG/EN).",
    shortDescEn:
      "Authentic Ovoshtnik rose-picking ritual with baskets, rose garlands, rose-water still, banitsa, horo dance, and EN translation.",
    fullDescBg:
      "Народно читалище „Просвета-1908“ организира традиционен майско-юнски розобер с кошници, конкурс за „най-работна мома“, плетене на гердани от рози, варене на розова вода в гюлапана, домашни баници и българско хоро, с превод на BG и EN. Празникът на селото е на 15 август; билетите за общинския розобер са чрез Община Казанлък. (Демонстрационна снимка.)",
    fullDescEn:
      "Prosveta-1908 hosts traditional May–June rose picking with wicker baskets, 'most diligent maiden' contest, rose garlands, rose-water distillation, homemade banitsa, and horo dancing with BG/EN translation. Village holiday: Aug 15; municipal rose-picking tickets are via Kazanlak Municipality. (Illustrative photo.)",
    bestTimeBg: "Май – юни (ритуален розобер) и 15 август (празник на селото); с предварителна заявка.",
    bestTimeEn: "May – June (ritual rose harvest) and August 15 (village festival); by prior request.",
    bestSeasons: ["spring", "summer"],
    eventDateRangeBg: "Май – юни | 15 август",
    eventDateRangeEn: "May – June | August 15",
    lat: 42.5924,
    lng: 25.4426,
    addressBg: "с. Овощник, община Казанлък",
    addressEn: "Ovoshtnik village, Kazanlak Municipality",
    workingHoursBg: "Розобер: май – юни | Празник на селото: 15 август | По заявка",
    workingHoursEn: "Rose harvest: May – June | Village holiday: Aug 15 | By request",
    contactUrl: "mailto:chitalishteprosvetaovoshtnik@abv.bg",
    phone: "0884 543039",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Roses_pickers_in_roses_vally,_kazanlak,_bulgaria.jpg?width=1400",
    sortOrder: 18,
    stamp: {
      code: "KZ-OVOSHTNIK",
      titleBg: "Розобер в Овощник",
      titleEn: "Ovoshtnik Rose Harvest",
      collectionGroup: "producers",
      badgeColor: "#2B6249",
    },
  },
  {
    slug: "chitalishte-kanchevo",
    kind: "producer",
    subtype: "community_partner",
    nameBg: "НЧ „Хаджи Димитър-1927“ – с. Кънчево",
    nameEn: "Hadzhi Dimitar-1927 Community Center – Kanchevo",
    shortDescBg:
      "Ритуали по розобер („царица Кънчево“), питка с шарена сол, сладко и ликьор от рози + зимна декемврийска програма.",
    shortDescEn:
      "Rose-picking rituals ('Queen Kanchevo'), warm bread & salt, rose jam/liqueur tastings, plus a Dec 5–12 cultural week.",
    fullDescBg:
      "С домакин Иванка Димитрова читалището посреща гости с питка и шарена сол, майско-юнски розобер с награждаване за „най-пъргава розоберачка“ и „царица Кънчево“, сладко и ликьор от рози, варене на розова вода и хоро. Извън сезона предлага седмична декемврийска програма (5–12.12) и празник на селото на 12 декември. Вход директно към читалището. (Демонстрационна снимка.)",
    fullDescEn:
      "Guided by Ivanka Dimitrova, Kanchevo welcomes guests with bread and salt, May–June rose picking ('Queen Kanchevo'), rose jam and liqueur tastings, rose-water distillation, and horo dancing, plus a week-long December program (Dec 5–12). Admission handled directly by the chitalishte. (Illustrative photo.)",
    bestTimeBg: "Май – юни (розобер) и 5 – 12 декември (празнична зимна седмица).",
    bestTimeEn: "May – June (rose harvest) and December 5 – 12 (festive winter cultural week).",
    bestSeasons: ["spring", "summer", "winter", "year_round"],
    eventDateRangeBg: "Май – юни | 5 – 12 декември",
    eventDateRangeEn: "May – June | Dec 5 – 12",
    lat: 42.5644,
    lng: 25.4482,
    addressBg: "с. Кънчево, община Казанлък",
    addressEn: "Kanchevo village, Kazanlak Municipality",
    workingHoursBg: "Розобер: май – юни | Зимна програма: 5 – 12 декември | По заявка",
    workingHoursEn: "Rose harvest: May – June | Winter program: Dec 5 – 12 | By request",
    contactUrl: "mailto:sdr_jeni_kan4evo@abv.bg",
    phone: "0884 543043",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Bulgarians_dancing_Horo_in_folk_costumes.jpg?width=1400",
    sortOrder: 19,
    stamp: {
      code: "KZ-KANCHEVO",
      titleBg: "Традиции от Кънчево",
      titleEn: "Kanchevo Traditions",
      collectionGroup: "producers",
      badgeColor: "#C69214",
    },
  },
  {
    slug: "chitalishte-shipka",
    kind: "producer",
    subtype: "community_partner",
    nameBg: "НЧ „Светлина-1861“ и Етнографски музей „Чирпанлиева къща“ – гр. Шипка",
    nameEn: "Svetlina-1861 & Chirpanlieva House Museum – Shipka",
    shortDescBg:
      "Активен културен център и автентична възрожденска къща-музей в сърцето на град Шипка.",
    shortDescEn:
      "Active cultural center and authentic Bulgarian Revival ethnographic house-museum in Shipka town.",
    fullDescBg:
      "Препоръчана алтернатива за град Шипка — НЧ „Светлина-1861“ стопанисва Етнографски музей „Чирпанлиева къща“ и посреща туристи целогодишно (през зимата с предварително обаждане) с възрожденски експозиции и местни занаяти. (Демонстрационна снимка.)",
    fullDescEn:
      "Recommended local partner in Shipka town — Svetlina-1861 curates the Chirpanlieva House Ethnographic Museum and welcomes visitors year-round (please call ahead in winter) with Revival heritage displays. (Illustrative photo.)",
    bestTimeBg: "Целогодишно; през зимата с предварително обаждане по телефон.",
    bestTimeEn: "Year-round; in winter please call ahead before visiting.",
    bestSeasons: ["year_round", "spring", "summer", "autumn", "winter"],
    lat: 42.7117,
    lng: 25.3316,
    addressBg: "ул. „Боян Чомаков“ 4, гр. Шипка, община Казанлък",
    addressEn: "4 Boyan Chomakov St, Shipka, Kazanlak Municipality",
    workingHoursBg: "Целогодишно (през зимата с предварително обаждане)",
    workingHoursEn: "Year-round (in winter by prior phone call)",
    contactUrl: "mailto:svetlina1861@abv.bg",
    phone: "0884 543040 / 0897 208038",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Ethnographic_museum,_Shipka,_%D0%95%D1%82%D0%BD%D0%BE%D0%B3%D1%80%D0%B0%D1%84%D1%81%D0%BA%D0%B8_%D0%BC%D1%83%D0%B7%D0%B5%D0%B9,_%D0%A8%D0%B8%D0%BF%D0%BA%D0%B0.jpg?width=1400",
    sortOrder: 20,
    stamp: {
      code: "KZ-SHIPKA-CH",
      titleBg: "Чирпанлиева къща – Шипка",
      titleEn: "Chirpanlieva House Shipka",
      collectionGroup: "producers",
      badgeColor: "#1B4B8A",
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

  // Remove starter placeholder producers if re-seeding
  await prisma.place.deleteMany({
    where: { slug: { in: ["rose-distillery-valley", "enina-mountain-honey", "kazanlak-luthiers"] } },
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
    where: {
      slug: {
        in: [
          "old-kazanlak-walk",
          "valley-of-thracian-kings",
          "po-patya-na-rozata",
          "po-patya-na-istoriyata",
        ],
      },
    },
  });

  // 2 Curated Routes (5 locations each — Participant 2 > Participant 3 > Participant 4)
  const routes = [
    {
      slug: "po-sledite-na-istoriyata",
      nameBg: "По следите на историята",
      nameEn: "In the Footsteps of History",
      descBg:
        "Кръгов еднодневен маршрут с 5 спирки от Казанлък (36 км с автомобил + 4.8 км пешеходно до Мегалита и обратно): 3 ч. разглеждане, 2 ч. 25 мин. придвижване, 45 мин. почивка и обяд.",
      descEn:
        "Circular day route with 5 stops from Kazanlak (36 km by car + 4.8 km walking to Buzovgrad Megalith and back): 3h sightseeing, 2h 25m transit, 45m rest & lunch.",
      bestTimeBg:
        "Целогодишно; най-комфортно април – октомври за пешеходния преход към Мегалита.",
      bestTimeEn:
        "Year-round; most comfortable April – October for the hike to Buzovgrad Megalith.",
      mode: "driving",
      difficulty: "moderate",
      distanceKm: 40.8,
      durationMin: 375,
      stopSlugs: [
        "buzovgrad-megalith",
        "kazanlak-thracian-tomb",
        "kazanlak-art-gallery",
        "historical-museum-iskra",
        "golyama-kosmatka",
      ],
    },
    {
      slug: "ot-rozata-do-proizvoditelya",
      nameBg: "От розата до местния производител",
      nameEn: "From the Rose to the Local Producer",
      descBg:
        "Маршрут с 5 потвърдени спирки из Община Казанлък (Казанлък – Овощник – Кънчево), съчетаващ целогодишни музеи и розоварна „Лема“ с живите читалищни традиции по розобер и декемврийски празници.",
      descEn:
        "A 5-stop route across Kazanlak Municipality (Kazanlak – Ovoshtnik – Kanchevo) uniting year-round museums and Lema Rose Distillery with authentic chitalishte rose-harvest and winter traditions.",
      bestTimeBg:
        "Май – юни за розобер; целогодишно чрез Музея на розата, Розоварна „Лема“, „Кулата“ и декемврийската програма в Кънчево (5–12.12).",
      bestTimeEn:
        "May – June for rose picking; year-round via Museum of Roses, Lema Distillery, Kulata, and Kanchevo's Dec 5–12 program.",
      mode: "driving",
      difficulty: "easy",
      distanceKm: 26.0,
      durationMin: 210,
      stopSlugs: [
        "museum-of-roses",
        "ethnographic-complex-kulata",
        "rose-distillery-lema",
        "chitalishte-ovoshtnik",
        "chitalishte-kanchevo",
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
    `Seeded Kazanlak 365: 13 landmarks, 3 events, 4 local partners, 2 routes (5 stops each), admin (${adminEmail}).`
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
