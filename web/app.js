const LANG_KEY = "kazanlak365_lang";
let state = { places: [], routes: [], passport: [], strictGpsMode: true, demoLocation: { enabled: false, label: "", radiusM: 300 }, adminAuthenticated: false, lang: localStorage.getItem(LANG_KEY) || "bg", kind: "all", season: "all", q: "", routesMapView: "r1", activeLegIdx: -1, routeProgress: 0, routePlaying: false, selectedPlaceId: null, passportFilter: "all", scannerOpen: false };

const TEXT = {
  bg: {
    region: "Община Казанлък",
    title: "Казанлък 365",
    subtitle: "Забележителности, сезонни събития, 2 туристически маршрута и дигитален паспорт с QR печати.",
    nav: { discover: "Открий", map: "Карта", routes: "Маршрути", passport: "Паспорт", admin: "Админ", download: "Изтегли" },
    ctaMap: "Разгледай картата", ctaPassport: "Моят паспорт", collected: "Събрани печати",
    all: "Всички", landmark: "Забележителности", event: "Събития", producer: "Партньори и производители",
    seasons: { all: "Всички сезони", spring: "Пролет", summer: "Лято", autumn: "Есен", winter: "Зима", year_round: "Целогодишно" },
    search: "Търси обект, събитие или партньор...",
    bestTime: "Най-добро време за посещение",
    hours: "Работно време", address: "Локация", back: "Назад",
    directions: "Отвори в Google Maps",
    detailsBtn: "Детайли", directionsBtn: "Навигация",
    stampUnlocked: "Печатът е потвърден и добавен във вашия Дигитален паспорт!",
    stampAlready: "Този печат вече е потвърден във вашия паспорт.",
    stampInvalid: "Невалиден или подправен QR токен. Печатът не може да бъде добавен.",
    stampTooFar: "Намирате се твърде далеч от обекта (~DIST м / макс. MAX м). За този печат трябва да сте физически на място.",
    stampGpsRequired: "Изисква се реална GPS локация от устройството, за да се потвърди, че сте на място.",
    stampAccuracyLow: "GPS сигналът е твърде неточен (активирайте „Точно местоположение“ на телефона си и опитайте пак).",
    stampImpossibleTravel: "Отчетено е невъзможно бързо придвижване между два различни обекта.",
    stampChallengeInvalid: "Сесията за проверка изтече или вече е използвана. Сканирайте QR кода отново.",
    stampLockedHint: "Дигитален печат: сканирайте физическия QR код на място.",
    routesTitle: "Туристически маршрути (2 маршрута по 5 спирки)",
    stops: "Спирки по маршрута",
    kmUnit: "км", minUnit: "мин", mUnit: "м",
    modes: { walking: "Пеша", cycling: "С колело", driving: "С кола", combined: "Кола + пеша" },
    demoPhotoCaption: "Демонстрационна снимка",
    contactInfo: "Контакти",
    phone: "Телефон",
    email: "Имейл",
    bookingInfo: "Достъп и организация",
    officialBookingLink: "Официална страница / билети (URBO)",
    roseRulesTitle: "Правила за опазване на розовите масиви",
    roseRulesList: [
      "Не чупете клонки и не тъпчете розовите храсти извън указаните пътеки.",
      "Не оставяйте отпадъци в масивите — пазете природата и реколтата чисти.",
      "Спазвайте указанията на домакините и уважавайте частната собственост."
    ],
    visitRequestTitle: "Заявка за посещение",
    visitRequestNote: "Тази форма изпраща директна заявка за посещение или група (приложението не продава билети и не обработва плащания).",
    visitorName: "Вашето име / Организация",
    visitorContact: "Телефон или имейл за връзка",
    preferredDate: "Предпочитана дата",
    groupSize: "Брой посетители",
    visitNote: "Бележка (желани дейности, превод на EN, дегустация...)",
    sendRequest: "Изпрати заявка за посещение",
    requestSent: "Заявката за посещение е записана успешно! За бързо потвърждение използвайте и посочените официални контакти на обекта.",
    passportTitle: "Дигитален паспорт",
    scanQrBtn: "Сканирай QR код на място",
    stopScanBtn: "Затвори камерата",
    scannerHint: "Насочете камерата към физическата QR табела на обекта — или сканирайте директно с камерата на телефона си.",
    scannerDenied: "Няма достъп до камера в този браузър. Можете да сканирате QR табелата директно с камерата на телефона си.",
    passportAntiCheatNote: "За да е честно, печатите не могат да се отмятат ръчно — всеки се отключва само след сканиране на QR кода на място и потвърждаване на местоположението.",
    qrVerifiedBadge: "✓ Потвърден QR",
    qrGpsVerifiedBadge: "✓ QR + GPS на място",
    lockedScanHint: "Сканирайте QR табелата на място",
    collectedStatus: "✓ Събран",
    lockedStatus: "Несъбран",
    viewPlace: "Виж обекта",
    rankLabel: "Текущ ранг",
    ranks: [
      { min: 0, title: "Пътешественик" },
      { min: 3, title: "Откривател на Долината" },
      { min: 8, title: "Приятел на Розата" },
      { min: 13, title: "Посланик на Казанлък 365" },
    ],
    filterAll: "Всички", filterCollected: "Събрани", filterRemaining: "Оставащи",
    resetPassport: "Нулирай паспорта",
    resetConfirm: "Сигурни ли сте, че искате да изчистите събраните печати от това устройство?",
    mapTitle: "Карта на обектите в Община Казанлък",
    mapSub: "Всички забележителности, събития и партньори — кликнете маркер за детайли",
    noOverlay: "Без маршрут",
    footerNote: "Казанлък 365 — Туристически пътеводител за Община Казанлък",
    adminPortal: "Админ портал",
    docTitle: "Казанлък 365 | Туристически пътеводител",
    readMore: "Прочети повече",
    locationOnMap: "Локация на картата (OpenStreetMap)",
    aboutTitle: "История и информация",
    allPlacesTab: "Всички обекти",
    route1Short: "Маршрут 1: История",
    route2Short: "Маршрут 2: Музеи и Шипка",
    bothRoutesTab: "И двата маршрута",
    driveFullRoute: "Навигирай целия маршрут в Google Maps",
    driveStageGmaps: "Навигирай етапа в Google Maps",
    openStopGmaps: "Google Maps",
    wazeBtn: "Waze",
    shareBtn: "Сподели",
    copiedLink: "Линкът е копиран!",
    uploadQrPhotoBtn: "📸 Снимай / качи QR снимка",
    sliderTitle: "Плъзнете показалеца по маршрута",
    playRouteBtn: "▶ Пусни",
    pauseRouteBtn: "⏸ Пауза",
    demoVenueBadge: "Демо режим за презентация",
    showOnRouteMap: "Покажи на картата",
    routeExplorerTitle: "Интерактивна карта на маршрутите",
    routeExplorerSub: "Изберете маршрут и етап (1→2, 2→3...), за да видите посоката и инструкциите за завои.",
    bothRoutesInfo: "Изберете маршрут от бутоните или кликнете маркер на картата, за да разгледате спирките и завоите.",
    clickStopHint: "Изберете етап за завои или кликнете спирка:",
    openStopPage: "Отвори",
    fullRouteLabel: "Цял маршрут",
    stageLabel: "Етап",
    walkBadge: "Пеша",
    driveBadge: "С кола",
    turnsTitle: "Инструкции по маршрута",
    loadingTurns: "Зареждане на уличните завои...",
    backToAllStops: "← Обратно към всички спирки",
    roundTripLabel: "кръгово общо",
    navThisLegBtn: "Навигирай етапа ↗",
    gpsRequiredPill: "📍 Изисква GPS на място",
    qrPhotoChecking: "Проверяване на QR снимката...",
    qrVerifying: "📍 Проверяване на QR кода и GPS локацията...",
    profileBadgeLabel: "Профилна значка",
    profileBadgeUpdated: "Профилната значка на Казанлък 365 е обновена!",
    setAsProfileBtn: "⭐ За профил",
    activeProfileBtn: "✓ Активна профилна",
    activeProfilePrefix: "Профилна значка: ",
    defaultProfileLabel: "Дигитален туристически паспорт (сканирайте обект за значка)",
    stampUnlockedProfileHint: "Значката е отключена и зададена като профилна снимка на Казанлък 365!",
    stampNetworkError: "Сървърът не отговаря в момента (възможно е да се събужда или да сте офлайн). Вашият QR код е запазен.",
    retryCheckInBtn: "↻ Опитай верификацията отново",
    networkFailToast: "Няма връзка със сървъра. Опитайте отново след малко.",
    errTitle: "Възникна неочаквана грешка",
    errBody: "Интерфейсът се възстанови безопасно. Можете да презаредите или да изчистите кеша (събраните печати се пазят).",
    errReload: "Презареди приложението",
    errClearCache: "Изчисти кеша",
    errCopyDiag: "Копирай код на грешката",
    errCopiedDiag: "Кодът е копиран!",
    downloadApp: "⬇ Изтегли приложението",
    adm: {
      loginTitle: "Админ вход",
      loginSub: "Влезте с администраторския акаунт за добавяне/редакция/премахване на обекти, демо GPS настройки и печат на физически QR табели.",
      emailPh: "Имейл",
      passPh: "Парола",
      loginBtn: "Вход",
      loginInvalid: "Грешен имейл или парола.",
      portalTitle: "Админ портал и QR студио за печат",
      portalSub: "Добавяйте, редактирайте или премахвайте обекти на живо, настройвайте GPS защита и принтирайте физически или 3 примерни демо QR табели.",
      printExamplesBtn: "🖨 Принтирай 3-те примерни QR кода",
      printAllBtn: "🖨 Всички табели (A4)",
      logoutBtn: "Изход",
      strictGpsTitle: "Задължителна GPS верификация на място (Anti-fake защита)",
      strictGpsSub: "Предотвратява фалшифициране — проверява еднократен токен, точност на GPS, скорост на придвижване и разстояние (500–1200 м).",
      gpsActiveBadge: "Активен (реална GPS верификация на място)",
      gpsRelaxedBadge: "Само подписан QR токен (без GPS)",
      demoLocTitle: "Демо локация за презентация (напр. УНСС / зала в София)",
      demoLocSub: "Когато е включена, 3-те примерни QR табели се отключват само при реална GPS локация в посочения радиус около вас.",
      demoLocEnable: "Активирай демо локация",
      dlLatPh: "Ширина (lat)",
      dlLngPh: "Дължина (lng)",
      dlRadiusPh: "Радиус (м)",
      dlLabelPh: "Място (напр. УНСС София)",
      getMyGpsBtn: "📍 Вземи моята GPS локация",
      saveSettingsBtn: "Запази настройките",
      dlActiveMsg: "✓ Демо локацията е активна!",
      dlOffMsg: "✓ Демо локацията е изключена (реални координати).",
      saveErrMsg: "Грешка при запис.",
      gpsUnsupported: "GPS не се поддържа от този браузър.",
      gpsLoading: "Определяне на текущата локация...",
      gpsLoadedPrefix: "✓ Заредени координати (±",
      gpsLoadedSuffix: " м)",
      gpsDenied: "Моля разрешете достъп до локация.",
      visitReqsTitle: "Заявки за посещение",
      visitReqsEmpty: "Все още няма заявки.",
      guestsUnit: "души",
      addCardTitle: "Добавяне на нов обект на живо в Казанлък 365",
      restoreBtn: "↩ Възстанови изтритите",
      nameBgPh: "Име (BG) *",
      nameEnPh: "Name (EN) *",
      kindLandmark: "Забележителност",
      kindEvent: "Събитие",
      kindProducer: "Партньор",
      slugPh: "slug (по избор, напр. nov-obekt)",
      addrBgPh: "Адрес (BG)",
      descBgPh: "Кратко описание (BG)",
      hoursBgPh: "Работно време (напр. 09:00 – 17:30)",
      phonePh: "Телефон (по избор)",
      emailFieldPh: "Имейл (по избор)",
      imgPlaceholder: "URL на снимка (/photos/... или https://... по избор)",
      bestBgPh: "Най-добро време (BG)",
      bestEnPh: "Best time (EN)",
      addSubmitBtn: "+ Добави обекта на живо",
      myLocationBtn: "📍 Моята локация",
      filterPlaques: "🔍 Търси обект, код или slug...",
      scansUnit: "сканирания",
      plaqueHead: "КАЗАНЛЪК 365 • ДИГИТАЛЕН ПАСПОРТ",
      plaqueFoot: "Сканирайте QR табелата на място, за да потвърдите посещението и да отключите печата.",
      pngBtn: "PNG",
      printBtn: "Принт",
      testBtn: "Тест",
      copyBtn: "Копирай",
      copiedBtn: "✓ Копирано",
      editBtn: "Редактирай",
      deleteBtn: "Изтрий",
      confirmDeletePrefix: "Сигурни ли сте, че искате да премахнете",
      editModalTitle: "Редакция на обект",
      saveChangesBtn: "Запази промените",
      cancelBtn: "Отказ",
      savedOk: "Промените са запазени!",
      addedOk: "Обектът е добавен на живо!",
      deletedOk: "Обектът е премахнат.",
      restoredOk: "Изтритите обекти са възстановени.",
      backupTitle: "Локална база и резервни копия (JSON)",
      backupSub: "Атомен запис със схема v1, автоматични ротиращи копия (до 10) и ръчен експорт/възстановяване за сигурно запазване при рестарт.",
      backupSchemaLabel: "Схема",
      backupUpdatedLabel: "Последна промяна",
      backupCountLabel: "Локални бекъпи",
      backupDownloadBtn: "⬇ Изтегли JSON бекъп",
      backupRestoreBtn: "⬆ Възстанови от JSON файл",
      backupConfirmRestore: "Сигурни ли сте, че искате да възстановите базата от избрания JSON файл? Ще бъде направен автоматичен бекъп преди промяната.",
      backupRestoredOk: "Базата данни е възстановена успешно!",
      backupInvalidErr: "Невалиден или повреден JSON бекъп файл.",
    },
  },
  en: {
    region: "Kazanlak Municipality",
    title: "Kazanlak 365",
    subtitle: "Landmarks, seasonal events, 2 curated routes, and a collectible QR digital passport.",
    nav: { discover: "Discover", map: "Map", routes: "Routes", passport: "Passport", admin: "Admin", download: "Download" },
    ctaMap: "Explore Map", ctaPassport: "My Passport", collected: "Stamps collected",
    all: "All", landmark: "Landmarks", event: "Events", producer: "Producers & Partners",
    seasons: { all: "All seasons", spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter", year_round: "Year-round" },
    search: "Search landmark, event, or partner...",
    bestTime: "Best Time to Visit",
    hours: "Opening Hours", address: "Location", back: "Back",
    directions: "Open in Google Maps",
    detailsBtn: "Details", directionsBtn: "Directions",
    stampUnlocked: "Stamp verified and unlocked in your Digital Passport!",
    stampAlready: "This stamp is already verified in your passport.",
    stampInvalid: "Invalid or forged QR token. Stamp could not be verified.",
    stampTooFar: "You are too far from the landmark (~DIST m / max MAX m). Physical on-site presence is required.",
    stampGpsRequired: "Real device GPS location is required to verify on-site presence.",
    stampAccuracyLow: "GPS accuracy is too coarse (enable Precise Location on your phone and retry).",
    stampImpossibleTravel: "Impossible travel speed detected between consecutive check-ins.",
    stampChallengeInvalid: "Verification challenge expired or already used. Please scan the QR code again.",
    stampLockedHint: "Digital stamp: scan the physical QR code on site.",
    routesTitle: "Tourist Routes (2 routes, 5 stops each)",
    stops: "Route Stops",
    kmUnit: "km", minUnit: "min", mUnit: "m",
    modes: { walking: "Walking", cycling: "Cycling", driving: "Driving", combined: "Car + Walk" },
    demoPhotoCaption: "Illustrative photo",
    contactInfo: "Contact Details",
    phone: "Phone",
    email: "Email",
    bookingInfo: "Access & Organization",
    officialBookingLink: "Official Website / Tickets (URBO)",
    roseRulesTitle: "Rose Field Etiquette & Protection",
    roseRulesList: [
      "Do not break branches or trample rose bushes outside marked rows.",
      "Leave no litter in the fields — keep the valley harvest clean.",
      "Follow host instructions and respect private agricultural property."
    ],
    visitRequestTitle: "Request a Visit",
    visitRequestNote: "This form submits an inquiry/visit request only (the app does not sell tickets or process payments).",
    visitorName: "Your Name / Organization",
    visitorContact: "Phone or Email",
    preferredDate: "Preferred Date",
    groupSize: "Group Size",
    visitNote: "Note (requested activity, English translation, tasting...)",
    sendRequest: "Send Visit Request",
    requestSent: "Your visit request has been saved! For quick confirmation, you can also reach the host via the official contact details above.",
    passportTitle: "Digital Passport",
    scanQrBtn: "Scan On-Site QR Code",
    stopScanBtn: "Close Camera",
    scannerHint: "Point your camera at the physical QR plaque on site — or scan directly with your phone's camera app.",
    scannerDenied: "Camera access is unavailable. You can also scan the plaque with your phone's camera app.",
    passportAntiCheatNote: "To keep the passport fair, stamps can't be checked off by hand — each one unlocks only after you scan the QR code at the site and your location is confirmed.",
    qrVerifiedBadge: "✓ Verified QR",
    qrGpsVerifiedBadge: "✓ QR + GPS on site",
    lockedScanHint: "Scan physical QR plaque on site",
    collectedStatus: "✓ Collected",
    lockedStatus: "Locked",
    viewPlace: "View place",
    rankLabel: "Current rank",
    ranks: [
      { min: 0, title: "Traveler" },
      { min: 3, title: "Valley Explorer" },
      { min: 8, title: "Friend of the Rose" },
      { min: 13, title: "Kazanlak 365 Ambassador" },
    ],
    filterAll: "All", filterCollected: "Collected", filterRemaining: "Remaining",
    resetPassport: "Reset Passport",
    resetConfirm: "Clear your collected stamps from this device?",
    mapTitle: "Kazanlak Places Map",
    mapSub: "All landmarks, events, and partners in Kazanlak Municipality — click any pin for details",
    noOverlay: "No route overlay",
    footerNote: "Kazanlak 365 — Regional Tourism Guide for Kazanlak Municipality",
    adminPortal: "Admin Portal",
    docTitle: "Kazanlak 365 | Regional Tourism Guide",
    readMore: "Read more",
    locationOnMap: "Location on Map (OpenStreetMap)",
    aboutTitle: "About & History",
    allPlacesTab: "All Places",
    route1Short: "Route 1: History",
    route2Short: "Route 2: Museums & Shipka",
    bothRoutesTab: "Both Routes",
    driveFullRoute: "Navigate Full Route in Google Maps",
    driveStageGmaps: "Navigate Stage in Google Maps",
    openStopGmaps: "Google Maps",
    wazeBtn: "Waze",
    shareBtn: "Share",
    copiedLink: "Link copied!",
    uploadQrPhotoBtn: "📸 Take / Upload QR Photo",
    sliderTitle: "Slide route pointer",
    playRouteBtn: "▶ Play",
    pauseRouteBtn: "⏸ Pause",
    demoVenueBadge: "Presentation Demo Venue",
    showOnRouteMap: "Show on Map",
    routeExplorerTitle: "Interactive Route Map",
    routeExplorerSub: "Pick a route and stage (1→2, 2→3...) to view travel direction and turn-by-turn directions.",
    bothRoutesInfo: "Choose Route 1 or Route 2 above, or click any numbered pin on the map for details.",
    clickStopHint: "Pick a stage for turns or click a stop:",
    openStopPage: "Open",
    fullRouteLabel: "Full Route",
    stageLabel: "Stage",
    walkBadge: "Walk",
    driveBadge: "Drive",
    turnsTitle: "Turn-by-Turn Directions",
    loadingTurns: "Loading street turns...",
    backToAllStops: "← Back to all stops",
    roundTripLabel: "full loop",
    navThisLegBtn: "Navigate leg ↗",
    gpsRequiredPill: "📍 On-site GPS required",
    qrPhotoChecking: "Scanning QR photo...",
    qrVerifying: "📍 Verifying QR code and GPS location...",
    profileBadgeLabel: "Profile badge",
    profileBadgeUpdated: "Kazanlak 365 profile picture updated!",
    setAsProfileBtn: "⭐ Set as avatar",
    activeProfileBtn: "✓ Active avatar",
    activeProfilePrefix: "Profile badge: ",
    defaultProfileLabel: "Digital Tourist Passport (scan a landmark to earn a badge)",
    stampUnlockedProfileHint: "Badge unlocked and set as your Kazanlak 365 profile picture!",
    stampNetworkError: "Could not reach the verification server right now (it may be waking up or offline). Your scanned QR code is preserved.",
    retryCheckInBtn: "↻ Retry Verification",
    networkFailToast: "Could not reach the server. Please try again shortly.",
    errTitle: "Unexpected Error",
    errBody: "The interface recovered safely. You can reload or clear cached guide data (your collected stamps stay safe).",
    errReload: "Reload App",
    errClearCache: "Clear Cache",
    errCopyDiag: "Copy Error ID",
    errCopiedDiag: "Diagnostic ID copied!",
    downloadApp: "⬇ Download App",
    adm: {
      loginTitle: "Admin Login",
      loginSub: "Sign in with the admin account to add/edit/remove places, configure presentation demo GPS, and print QR plaques.",
      emailPh: "Email",
      passPh: "Password",
      loginBtn: "Sign in",
      loginInvalid: "Invalid email or password.",
      portalTitle: "Admin Portal & QR Print Studio",
      portalSub: "Add, edit, or remove places live, configure strict GPS verification, and print physical or 3 demo QR plaques.",
      printExamplesBtn: "🖨 Print 3 Example QR Plaques",
      printAllBtn: "🖨 All Plaques (A4)",
      logoutBtn: "Log out",
      strictGpsTitle: "Mandatory On-Site GPS Verification (Anti-fake protection)",
      strictGpsSub: "Prevents spoofing by checking single-use challenge nonces, GPS accuracy, travel speed, and distance (500–1200 m).",
      gpsActiveBadge: "Active (real on-site GPS verification)",
      gpsRelaxedBadge: "Signed QR token only (no GPS)",
      demoLocTitle: "Presentation Demo Venue Override (e.g. UNSS / Sofia hall)",
      demoLocSub: "When enabled, the 3 example QR plaques unlock only when the phone's real GPS is within the configured radius around you.",
      demoLocEnable: "Enable demo venue location",
      dlLatPh: "Latitude (lat)",
      dlLngPh: "Longitude (lng)",
      dlRadiusPh: "Radius (m)",
      dlLabelPh: "Venue label (e.g. UNSS Sofia)",
      getMyGpsBtn: "📍 Use My GPS Location",
      saveSettingsBtn: "Save Settings",
      dlActiveMsg: "✓ Demo venue location is active!",
      dlOffMsg: "✓ Demo venue location disabled (real landmark coordinates).",
      saveErrMsg: "Failed to save settings.",
      gpsUnsupported: "Geolocation is not supported in this browser.",
      gpsLoading: "Detecting current location...",
      gpsLoadedPrefix: "✓ Coordinates loaded (±",
      gpsLoadedSuffix: " m)",
      gpsDenied: "Please allow location access.",
      visitReqsTitle: "Visit Requests",
      visitReqsEmpty: "No visit requests yet.",
      guestsUnit: "guests",
      addCardTitle: "Add New Live Place to Kazanlak 365",
      restoreBtn: "↩ Restore Built-in Places",
      nameBgPh: "Name (BG) *",
      nameEnPh: "Name (EN) *",
      kindLandmark: "Landmark",
      kindEvent: "Event",
      kindProducer: "Partner / Producer",
      slugPh: "slug (optional, e.g. new-spot)",
      addrBgPh: "Address (BG)",
      descBgPh: "Short description (BG)",
      hoursBgPh: "Opening hours (e.g. 09:00 – 17:30)",
      phonePh: "Phone (optional)",
      emailFieldPh: "Email (optional)",
      imgPlaceholder: "Image URL (/photos/... or https://... optional)",
      bestBgPh: "Best time (BG)",
      bestEnPh: "Best time (EN)",
      addSubmitBtn: "+ Add Place Live",
      myLocationBtn: "📍 My Location",
      filterPlaques: "🔍 Filter by name, code, or slug...",
      scansUnit: "scans",
      plaqueHead: "KAZANLAK 365 • DIGITAL PASSPORT",
      plaqueFoot: "Scan the physical QR plaque on site to verify your visit and unlock the stamp.",
      pngBtn: "PNG",
      printBtn: "Print",
      testBtn: "Test",
      copyBtn: "Copy",
      copiedBtn: "✓ Copied",
      editBtn: "Edit",
      deleteBtn: "Delete",
      confirmDeletePrefix: "Are you sure you want to remove",
      editModalTitle: "Edit Place",
      saveChangesBtn: "Save Changes",
      cancelBtn: "Cancel",
      savedOk: "Changes saved!",
      addedOk: "Place added live!",
      deletedOk: "Place removed.",
      restoredOk: "Built-in places restored.",
      backupTitle: "Local JSON Database & Backups",
      backupSub: "Atomic writes with schema v1, rotating local snapshots (up to 10), and manual export/restore to preserve edits across container restarts.",
      backupSchemaLabel: "Schema",
      backupUpdatedLabel: "Last updated",
      backupCountLabel: "Local snapshots",
      backupDownloadBtn: "⬇ Download JSON Backup",
      backupRestoreBtn: "⬆ Restore from JSON Backup",
      backupConfirmRestore: "Restore database from the selected JSON file? A pre-restore safety snapshot will be created automatically.",
      backupRestoredOk: "Database restored successfully!",
      backupInvalidErr: "Invalid or corrupted JSON backup file.",
    },
  }
};

function getRankTitle(count) {
  const ranks = TEXT[state.lang].ranks;
  let current = ranks[0].title;
  for (const r of ranks) {
    if (count >= r.min) current = r.title;
  }
  return current;
}

function getPassport() {
  return Array.isArray(state.passport) ? state.passport : [];
}
const vendorCache = new Map();
function loadVendorScript(src) {
  if (vendorCache.has(src)) return vendorCache.get(src);
  const p = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
  vendorCache.set(src, p);
  return p;
}
function setLang(l) {
  state.lang = l;
  window.state = state;
  window.K365Bridge.secureSet(LANG_KEY, l);
  window.K365Store.renderConnBanner();
  render();
}
function navigate(url) {
  history.pushState({}, "", url);
  window.scrollTo({ top: 0, behavior: "instant" });
  handleRoute();
}
window.addEventListener("popstate", () => handleRoute());

function applyStatePayload(data, options = {}) {
  if (!data || !Array.isArray(data.places) || !Array.isArray(data.routes)) return;
  state.places = data.places;
  state.routes = data.routes;
  if (Array.isArray(data.passport)) {
    state.passport = data.passport;
  } else if (options.preservePassport !== true) {
    state.passport = [];
  }
  state.strictGpsMode = Boolean(data.strictGpsMode);
  state.demoLocation = data.demoLocation || { enabled: false, label: "", radiusM: 300 };
  if (data.adminAuthenticated !== undefined) {
    state.adminAuthenticated = Boolean(data.adminAuthenticated);
  }
  if (!state.selectedPlaceId && state.places[0]) state.selectedPlaceId = state.places[0].id;
}

let swrStarted = false;
async function loadState(forceFetch) {
  window.state = state;
  if (!forceFetch && window.__INITIAL_STATE__) {
    const ssr = window.__INITIAL_STATE__;
    window.__INITIAL_STATE__ = null;
    applyStatePayload(ssr);
    window.K365Store.writeCachedState(ssr);
    return;
  }

  if (!forceFetch) {
    const cached = window.K365Store.readCachedState();
    const boot = window.__K365_BOOTSTRAP_STATE__;
    const localSeed = cached || boot;
    if (localSeed) {
      applyStatePayload(localSeed, { preservePassport: true });
      if (!swrStarted) {
        swrStarted = true;
        window.K365Store.apiFetch("/api/demo/state", { retryOnWake: true, timeoutMs: 12000 })
          .then(async (res) => {
            if (!res.ok) return;
            const live = await res.json();
            if (live.passportToken) window.K365Store.setPassportToken(live.passportToken);
            applyStatePayload(live);
            window.K365Store.writeCachedState(live);
            const curPath = normPath(location.pathname);
            if (!curPath.startsWith("/admin")) {
              renderNav(curPath);
              render();
            } else {
              renderNav(curPath);
            }
          })
          .catch(() => {});
      }
      return;
    }
  }

  try {
    const res = await window.K365Store.apiFetch("/api/demo/state", { retryOnWake: true, timeoutMs: 12000 });
    if (!res.ok) throw new Error("State HTTP " + res.status);
    const data = await res.json();
    if (data.passportToken) window.K365Store.setPassportToken(data.passportToken);
    applyStatePayload(data);
    window.K365Store.writeCachedState(data);
  } catch (err) {
    window.K365Bridge.recordDiagnostic("loadState", err);
    const fallback = window.K365Store.readCachedState() || window.__K365_BOOTSTRAP_STATE__;
    if (fallback) {
      applyStatePayload(fallback, { preservePassport: true });
    } else {
      throw err;
    }
  }
}

function tObj(p, bgKey, enKey) { return state.lang === "bg" ? p[bgKey] : p[enKey]; }
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}
function formatTelHref(rawNum) {
  const clean = String(rawNum || "").replace(/[^+0-9]/g, "");
  if (clean.startsWith("0") && clean.length >= 8) return "+359" + clean.slice(1);
  return clean;
}
let toastTimer = null;
function showToast(msg, variant) {
  const host = document.getElementById("k365-toast");
  if (!host) return;
  if (toastTimer) clearTimeout(toastTimer);
  const cls = variant === "ok" ? "toast-pill toast-ok" : variant === "err" ? "toast-pill toast-err" : "toast-pill";
  host.innerHTML = '<div class="' + cls + '">' + esc(msg) + '</div>';
  host.classList.add("show");
  toastTimer = setTimeout(() => { host.classList.remove("show"); }, 2600);
}
async function shareLink(title, url, btnEl) {
  const targetUrl = url || (window.K365Bridge.getPublicWebOrigin() + location.pathname + location.search);
  const res = await window.K365Bridge.share({ title: title || "Казанлък 365", url: targetUrl });
  if (res && res.shared) return;
  showToast(TEXT[state.lang].copiedLink, "ok");
  if (btnEl) {
    const orig = btnEl.textContent;
    btnEl.textContent = TEXT[state.lang].copiedLink;
    setTimeout(() => { btnEl.textContent = orig; }, 1600);
  }
}

const PROFILE_BADGE_KEY = "kazanlak365_profile_badge";
const DEFAULT_BRAND_SVG = '<svg width="26" height="26" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" stroke="#C69214" stroke-width="1.2" stroke-dasharray="2.5 2"/><path d="M16 7.5C19.2 10 21 12.8 21 15.6C21 18.7 18.8 20.8 16 20.8C13.2 20.8 11 18.7 11 15.6C11 12.8 12.8 10 16 7.5Z" fill="#B31B2C"/><path d="M16 10.6C17.8 12.2 18.6 14 18 15.8C17.5 17.2 16.5 17.8 16 17.8C15.5 17.8 14.5 17.2 14 15.8C13.4 14 14.2 12.2 16 10.6Z" fill="#FCEAEC" opacity="0.55"/><path d="M16 20.8V25.5" stroke="#2B6249" stroke-width="1.8" stroke-linecap="round"/><path d="M16 23.2C18 22 19.8 22.3 20.5 23.8C19 24.7 17.4 24.4 16 23.2Z" fill="#2B6249"/><path d="M16 23.2C14 22 12.2 22.3 11.5 23.8C13 24.7 14.6 24.4 16 23.2Z" fill="#2B6249"/></svg>';
function getBadgeUrl(place) {
  const u = (place && place.badgeUrl) ? place.badgeUrl : "/icon.svg";
  return u.startsWith("/badges/") ? u + "?v=2" : u;
}
function getActiveProfilePlace() {
  const passport = getPassport();
  if (!passport.length) return null;
  const unlockedSlugs = new Set(passport.map(s => s.slug));
  const pref = localStorage.getItem(PROFILE_BADGE_KEY);
  if (pref && unlockedSlugs.has(pref)) {
    const match = state.places.find(p => p.slug === pref);
    if (match) return match;
  }
  for (const s of passport) {
    const match = state.places.find(p => p.slug === s.slug);
    if (match) return match;
  }
  return null;
}
function setProfileBadge(slug, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  const passport = getPassport();
  if (!passport.some(s => s.slug === slug)) return;
  localStorage.setItem(PROFILE_BADGE_KEY, slug);
  renderNav(normPath(location.pathname));
  render();
  showToast(TEXT[state.lang].profileBadgeUpdated, "ok");
}

function renderNav(pathname) {
  const t = TEXT[state.lang];
  document.title = t.docTitle;
  document.documentElement.lang = state.lang;
  document.getElementById("brand-name").textContent = t.title;
  document.getElementById("brand-sub").textContent = t.region;
  document.getElementById("footer-note").textContent = t.footerNote;
  const footerAdmin = document.querySelector("footer button");
  if (footerAdmin) footerAdmin.textContent = t.adminPortal;
  const footerDl = document.getElementById("footer-download-link");
  if (footerDl) {
    footerDl.textContent = t.downloadApp;
    footerDl.style.display = window.K365Bridge && window.K365Bridge.isNative() ? "none" : "";
  }
  document.getElementById("btn-bg").className = "lang-btn" + (state.lang === "bg" ? " active" : "");
  document.getElementById("btn-en").className = "lang-btn" + (state.lang === "en" ? " active" : "");

  const brandMark = document.querySelector(".brand-mark");
  if (brandMark) {
    const activePlace = getActiveProfilePlace();
    if (activePlace) {
      brandMark.style.borderColor = "#C69214";
      brandMark.title = t.activeProfilePrefix + tObj(activePlace, "nameBg", "nameEn");
      brandMark.innerHTML = '<img src="' + esc(getBadgeUrl(activePlace)) + '" alt="' + esc(tObj(activePlace, "nameBg", "nameEn")) + '" style="width:100%;height:100%;object-fit:cover;border-radius:999px;display:block;" />';
    } else {
      brandMark.style.borderColor = "var(--rose)";
      brandMark.title = t.title;
      brandMark.innerHTML = DEFAULT_BRAND_SVG;
    }
  }

  const items = [
    { path: "/", label: t.nav.discover },
    { path: "/map", label: t.nav.map },
    { path: "/routes", label: t.nav.routes },
    { path: "/passport", label: t.nav.passport },
  ];
  document.getElementById("nav-links").innerHTML = items.map(it => {
    const active = it.path === "/" ? pathname === "/" : pathname.startsWith(it.path);
    return `<button class="nav-btn ${active ? "active" : ""}" onclick="navigate('${it.path}')">${it.label}</button>`;
  }).join("") + (window.K365Bridge && window.K365Bridge.isNative() ? "" :
    `<a class="nav-btn nav-dl" id="nav-download" href="/download?lang=${state.lang}" aria-label="${t.nav.download}" title="${t.nav.download}">⬇<span class="nav-dl-label">${t.nav.download}</span></a>`);
}

function getFilteredPlaces() {
  return state.places.filter(p => {
    if (state.kind !== "all" && p.kind !== state.kind) return false;
    if (state.season !== "all" && !p.bestSeasons.includes(state.season) && !p.bestSeasons.includes("year_round")) return false;
    if (state.q) {
      const hay = (p.nameBg + " " + p.nameEn + " " + p.shortDescBg + " " + p.shortDescEn).toLowerCase();
      if (!hay.includes(state.q.toLowerCase())) return false;
    }
    return true;
  });
}

function renderDiscoverCardsHtml() {
  const t = TEXT[state.lang];
  const collectedSet = new Set(getPassport().map(s => s.code));
  const filtered = getFilteredPlaces();
  return filtered.map((p, idx) => {
    const got = p.stamp && collectedSet.has(p.stamp.code);
    const badgeClass = p.kind === "event" ? "pill-gold" : p.kind === "producer" ? "pill-royal" : "pill-rose";
    const fb = p.fallbackImage || "/images/cover-museum.svg";
    const thumb = p.thumbUrl || p.imageUrl;
    const loadAttrs = idx < 6 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
    return `
      <article class="card place-card" onclick="navigate('/places/${p.slug}')">
        <div class="cover-wrap">
          <img src="${thumb}" alt="${esc(tObj(p,'nameBg','nameEn'))}" ${loadAttrs} decoding="async" onerror="this.onerror=null;this.src='${fb}';" />
          <span class="pill ${badgeClass}" style="position:absolute;top:12px;left:12px;">${t[p.kind]}</span>
          ${got ? `<span class="pill pill-pine" style="position:absolute;top:12px;right:12px;">✓</span>` : ""}
        </div>
        <div class="card-body">
          ${p.demoPhoto ? `<div style="font-size:11px;font-weight:600;color:var(--ink-muted);">${t.demoPhotoCaption}</div>` : ""}
          ${p.eventDateRangeBg ? `<div style="font-size:12px;font-weight:700;color:var(--gold);">${esc(tObj(p,'eventDateRangeBg','eventDateRangeEn'))}</div>` : ""}
          <h2 style="font-size:20px;">${esc(tObj(p,'nameBg','nameEn'))}</h2>
          <p style="font-size:14px;color:var(--ink-muted);margin:0;">${esc(tObj(p,'shortDescBg','shortDescEn'))}</p>
          ${!p.eventDateRangeBg ? `<div class="best-time">${esc(tObj(p,'bestTimeBg','bestTimeEn'))}</div>` : `<div class="best-time">${esc(tObj(p,'addressBg','addressEn'))}</div>`}
        </div>
      </article>
    `;
  }).join("");
}

function updateDiscoverGrid() {
  const grid = document.getElementById("discover-grid");
  if (grid) grid.innerHTML = renderDiscoverCardsHtml();
  else render();
}

function renderDiscover() {
  const t = TEXT[state.lang];
  const collectedSet = new Set(getPassport().map(s => s.code));

  return `
    <section class="card hero">
      <div style="flex:1 1 340px;max-width:640px;">
        <span class="pill pill-rose">${t.region}</span>
        <h1 style="font-size:clamp(28px,4vw,44px);margin-top:12px;">${t.title}</h1>
        <p style="color:var(--ink-muted);margin:12px 0 18px;">${t.subtitle}</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-primary" onclick="navigate('/map')">${t.ctaMap}</button>
          <button class="btn btn-secondary" onclick="navigate('/passport')">${t.ctaPassport}</button>
        </div>
      </div>
      <div class="card" style="padding:16px 22px;background:var(--bg-limestone);cursor:pointer;flex:0 1 auto;" onclick="navigate('/passport')">
        <div style="font-size:12px;color:var(--ink-muted);">${t.collected}</div>
        <div style="font-family:var(--font-display);font-size:28px;font-weight:700;">${collectedSet.size} / ${state.places.length}</div>
      </div>
    </section>

    <div class="filters-bar">
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${["all","landmark","event","producer"].map(k => `
          <button class="chip ${state.kind === k ? "active" : ""}" onclick="state.kind='${k}';render();">${t[k]}</button>
        `).join("")}
      </div>
      <input class="input" style="min-width:220px;flex:1 1 260px;max-width:100%;" type="search" value="${esc(state.q)}" placeholder="${t.search}" oninput="state.q=this.value;updateDiscoverGrid();" />
    </div>

    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
      ${["all","spring","summer","autumn","winter","year_round"].map(s => `
        <button class="chip season ${state.season === s ? "active" : ""}" onclick="state.season='${s}';render();">${t.seasons[s]}</button>
      `).join("")}
    </div>

    <section id="discover-grid" class="grid">
      ${renderDiscoverCardsHtml()}
    </section>
  `;
}

function projectCoord(lat, lng) {
  const x = ((lng - 25.12) / (25.62 - 25.12)) * 740 + 30;
  const y = ((42.82 - lat) / (42.82 - 42.50)) * 440 + 30;
  return [Math.round(x), Math.round(y)];
}

let leafletMap = null;
let routesLeafletMap = null;
let detailLeafletMap = null;
let routesMarkerBySlug = new Map();
const routeLegsCache = new Map();
let activeRouteTrack = null;
let routePastLayer = null;
let routeFutureLayer = null;
let routePatchHalo = null;
let routePatchCore = null;
let routePatchArrow = null;
let routePointerMarker = null;
let routePlayTimer = null;

function stopRoutePlay() {
  if (routePlayTimer) {
    clearInterval(routePlayTimer);
    routePlayTimer = null;
  }
  state.routePlaying = false;
  const btn = document.getElementById("route-play-btn");
  if (btn) btn.textContent = TEXT[state.lang].playRouteBtn;
}

function destroyMaps() {
  stopRoutePlay();
  activeRouteTrack = null;
  routePastLayer = null;
  routeFutureLayer = null;
  routePatchHalo = null;
  routePatchCore = null;
  routePatchArrow = null;
  routePointerMarker = null;
  if (leafletMap) { try { leafletMap.stop(); leafletMap.remove(); } catch {} leafletMap = null; }
  if (routesLeafletMap) { try { routesLeafletMap.stop(); routesLeafletMap.remove(); } catch {} routesLeafletMap = null; }
  if (detailLeafletMap) { try { detailLeafletMap.stop(); detailLeafletMap.remove(); } catch {} detailLeafletMap = null; }
  routesMarkerBySlug = new Map();
}

function kindPinColor(kind) {
  if (kind === "event") return "#C69214";
  if (kind === "producer") return "#1B4B8A";
  return "#B31B2C";
}

function routeColor(routeId) {
  return routeId === "r2" ? "#1B4B8A" : "#B31B2C";
}

function buildRouteGoogleMapsUrl(stops) {
  if (!stops || stops.length === 0) return "https://www.google.com/maps";
  const dest = stops[stops.length - 1].lat + "," + stops[stops.length - 1].lng;
  const waypoints = stops.slice(0, -1).map(s => s.lat + "," + s.lng).join("|");
  return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(dest) + (waypoints ? "&waypoints=" + encodeURIComponent(waypoints) : "") + "&travelmode=driving&dir_action=navigate";
}

function buildLegGoogleMapsUrl(leg) {
  if (!leg || !leg.from || !leg.to) return "https://www.google.com/maps";
  return "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(leg.from.lat + "," + leg.from.lng) + "&destination=" + encodeURIComponent(leg.to.lat + "," + leg.to.lng) + "&travelmode=" + (leg.isWalk ? "walking" : "driving") + "&dir_action=navigate";
}

function createNumberedPinIcon(num, color, got) {
  const ring = got ? "#C69214" : "#FFFFFF";
  return L.divIcon({
    className: "k365-pin-wrap",
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `<div style="width:32px;height:32px;border-radius:999px;background:${color};border:3px solid ${ring};box-shadow:0 3px 10px rgba(0,0,0,0.32);display:flex;align-items:center;justify-content:center;color:#FFF;font-weight:700;font-size:13px;">${num}</div>`,
  });
}

function renderCompactPopupHtml(p, badgeLabel, badgeColor) {
  const t = TEXT[state.lang];
  return `
    <div style="font-family:var(--font-sans);padding:11px 12px;">
      ${badgeLabel ? `<div style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;color:#FFF;background:${badgeColor || '#B31B2C'};margin-bottom:5px;">${esc(badgeLabel)}</div>` : ""}
      <div style="font-weight:700;font-size:13.5px;color:#221E1C;line-height:1.3;">${esc(tObj(p,'nameBg','nameEn'))}</div>
      <div style="font-size:11.5px;color:#625A53;margin:4px 0 8px;line-height:1.35;">${esc(tObj(p,'addressBg','addressEn'))}</div>
      <div style="display:flex;gap:6px;">
        <button class="btn btn-primary" style="flex:1;padding:6px 10px;font-size:12px;" onclick="navigate('/places/${p.slug}')">${t.readMore} →</button>
        <a class="btn btn-gmaps" style="padding:6px 9px;font-size:11.5px;" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&dir_action=navigate">Maps ↗</a>
      </div>
    </div>
  `;
}

function formatDist(meters) {
  const t = TEXT[state.lang];
  if (!Number.isFinite(meters) || meters <= 0) return "";
  if (meters >= 1000) return (meters / 1000).toFixed(1) + " " + t.kmUnit;
  return Math.round(meters / 10) * 10 + " " + t.mUnit;
}

function formatOsrmStep(step) {
  const man = step.maneuver || {};
  const typ = man.type || "turn";
  const mod = man.modifier || "straight";
  const street = step.name ? step.name.trim() : "";
  const exitNum = man.exit || 1;
  let icon = "↑";
  let bg = "Продължете направо";
  let en = "Continue straight";

  if (typ === "depart") {
    icon = "▶";
    bg = "Тръгнете";
    en = "Start driving";
  } else if (typ === "arrive") {
    icon = "⚑";
    bg = "Пристигане на спирката";
    en = "Arrive at stop";
  } else if (typ === "roundabout" || typ === "rotary") {
    icon = "↻";
    bg = "На кръговото излезте на " + exitNum + "-ия изход";
    en = "At the roundabout take exit " + exitNum;
  } else if (mod === "left") {
    icon = "↰";
    bg = typ === "fork" ? "Дръжте вляво" : "Завийте наляво";
    en = typ === "fork" ? "Keep left at fork" : "Turn left";
  } else if (mod === "slight left") {
    icon = "↖";
    bg = "Завийте леко наляво";
    en = "Keep slight left";
  } else if (mod === "sharp left") {
    icon = "↰";
    bg = "Остър завой наляво";
    en = "Sharp left turn";
  } else if (mod === "right") {
    icon = "↱";
    bg = typ === "fork" ? "Дръжте вдясно" : "Завийте надясно";
    en = typ === "fork" ? "Keep right at fork" : "Turn right";
  } else if (mod === "slight right") {
    icon = "↗";
    bg = "Завийте леко надясно";
    en = "Keep slight right";
  } else if (mod === "sharp right") {
    icon = "↱";
    bg = "Остър завой надясно";
    en = "Sharp right turn";
  } else if (mod === "uturn") {
    icon = "↶";
    bg = "Обратен завой";
    en = "Make a U-turn";
  }

  if (street && typ !== "arrive") {
    bg += " по „" + street + "“";
    en += " onto " + street;
  }
  return { icon, textBg: bg, textEn: en, distM: step.distance || 0 };
}

function extractLegCoordsAndSteps(osrmLeg, fallbackFrom, fallbackTo) {
  const coords = [];
  const steps = [];
  (osrmLeg.steps || []).forEach((st, i, arr) => {
    const raw = (st.geometry && st.geometry.coordinates) || [];
    raw.forEach(c => {
      const pt = [c[1], c[0]];
      const last = coords[coords.length - 1];
      if (!last || last[0] !== pt[0] || last[1] !== pt[1]) coords.push(pt);
    });
    if (st.distance >= 25 || (st.maneuver && st.maneuver.type === "arrive" && i === arr.length - 1)) {
      steps.push(formatOsrmStep(st));
    }
  });
  if (coords.length < 2) {
    coords.push([fallbackFrom.lat, fallbackFrom.lng], [fallbackTo.lat, fallbackTo.lng]);
  }
  return { coords, steps, distanceM: osrmLeg.distance || 0, durationSec: osrmLeg.duration || 0 };
}

async function fetchOsrmSegment(stopsArr) {
  if (navigator.onLine === false) return null;
  const coordStr = stopsArr.map(p => p.lng + "," + p.lat).join(";");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch("https://router.project-osrm.org/route/v1/driving/" + coordStr + "?overview=full&geometries=geojson&steps=true", {
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    return data && data.routes && data.routes[0] ? data.routes[0] : null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function hydratePrecomputedLegs(rawLegs, stops) {
  if (!Array.isArray(rawLegs) || rawLegs.length === 0) return null;
  return rawLegs.map((leg, idx) => {
    const from = stops.find(s => s.slug === leg.fromSlug) || stops[idx] || stops[0];
    const to = stops.find(s => s.slug === leg.toSlug) || stops[idx + 1] || stops[stops.length - 1];
    return {
      idx: Number.isInteger(leg.idx) ? leg.idx : idx,
      from,
      to,
      isWalk: Boolean(leg.isWalk),
      distanceM: Number(leg.distanceM || 0),
      durationSec: Number(leg.durationSec || 0),
      coords: Array.isArray(leg.coords) && leg.coords.length >= 2 ? leg.coords : [[from.lat, from.lng], [to.lat, to.lng]],
      steps: Array.isArray(leg.steps) ? leg.steps : [],
    };
  });
}

async function ensureRouteLegs(route) {
  if (routeLegsCache.has(route.id)) return routeLegsCache.get(route.id);
  const stops = route.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean);
  let legs = [];
  let osrmFailed = false;

  if (route.id === "r1" && stops.length === 5) {
    // Split Route 1 around pedestrian downtown (Art Gallery -> Iskra) to prevent downtown 1-way car loops
    const [partA, partB] = await Promise.all([
      fetchOsrmSegment([stops[0], stops[1], stops[2]]),
      fetchOsrmSegment([stops[3], stops[4]]),
    ]);
    if (!partA || !partB) osrmFailed = true;
    if (!osrmFailed) {
      const leg0Data = extractLegCoordsAndSteps(partA.legs[0], stops[0], stops[1]);
      leg0Data.steps.unshift({
        icon: "🥾",
        textBg: "Слезте пеша от Мегалита до с. Бузовград (2.4 км), след което потеглете с кола към Казанлък.",
        textEn: "Walk 2.4 km down from Buzovgrad Megalith to your car, then drive toward Kazanlak.",
        distM: 2400,
      });
      legs.push({ idx: 0, from: stops[0], to: stops[1], isWalk: false, ...leg0Data });

      const leg1Data = extractLegCoordsAndSteps(partA.legs[1], stops[1], stops[2]);
      legs.push({ idx: 1, from: stops[1], to: stops[2], isWalk: false, ...leg1Data });

      // Pedestrian leg 3 -> 4 (Kazanlak Art Gallery -> Iskra Museum)
      legs.push({
        idx: 2,
        from: stops[2],
        to: stops[3],
        isWalk: true,
        distanceM: 220,
        durationSec: 180,
        coords: [[stops[2].lat, stops[2].lng], [stops[3].lat, stops[3].lng]],
        steps: [{
          icon: "🚶",
          textBg: "Оставете автомобила паркиран в центъра и минете пеша (~220 м, 3 мин.) от Художествената галерия до Исторически музей „Искра“.",
          textEn: "Leave the car parked centrally and walk (~220 m, 3 min) along the pedestrian zone from the Art Gallery to Iskra Museum.",
          distM: 220,
        }],
      });

      const leg3Data = extractLegCoordsAndSteps(partB.legs[0], stops[3], stops[4]);
      legs.push({ idx: 3, from: stops[3], to: stops[4], isWalk: false, ...leg3Data });
    }
  } else {
    const osrmRoute = await fetchOsrmSegment(stops);
    if (!osrmRoute || !Array.isArray(osrmRoute.legs) || osrmRoute.legs.length < stops.length - 1) {
      osrmFailed = true;
    } else {
      for (let i = 0; i < stops.length - 1; i++) {
        const osrmLeg = osrmRoute.legs[i];
        const data = extractLegCoordsAndSteps(osrmLeg, stops[i], stops[i + 1]);
        legs.push({ idx: i, from: stops[i], to: stops[i + 1], isWalk: false, ...data });
      }
    }
  }

  if (osrmFailed) {
    const pre = await window.K365Store.getPrecomputedRoutes();
    const preRouteLegs = pre && pre.routes && pre.routes[route.id];
    const hydrated = hydratePrecomputedLegs(preRouteLegs, stops);
    if (hydrated) {
      legs = hydrated;
    } else {
      legs = [];
      for (let i = 0; i < stops.length - 1; i++) {
        legs.push({
          idx: i,
          from: stops[i],
          to: stops[i + 1],
          isWalk: route.id === "r1" && i === 2,
          coords: [[stops[i].lat, stops[i].lng], [stops[i + 1].lat, stops[i + 1].lng]],
          steps: [],
          distanceM: 0,
          durationSec: 0,
        });
      }
    }
  }

  routeLegsCache.set(route.id, legs);
  return legs;
}

function addDirectionArrow(mapInstance, latlngs, color, opacity) {
  if (!latlngs || latlngs.length < 2) return null;
  const midIdx = Math.max(0, Math.min(latlngs.length - 2, Math.floor((latlngs.length - 1) * 0.52)));
  const p1 = latlngs[midIdx];
  const p2 = latlngs[midIdx + 1];
  const dx = (p2[1] - p1[1]) * Math.cos((p1[0] * Math.PI) / 180);
  const dy = p2[0] - p1[0];
  if (Math.abs(dx) < 1e-7 && Math.abs(dy) < 1e-7) return null;
  const deg = (Math.atan2(-dy, dx) * 180) / Math.PI;
  const midLat = (p1[0] + p2[0]) / 2;
  const midLng = (p1[1] + p2[1]) / 2;
  const icon = L.divIcon({
    className: "k365-pin-wrap",
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:22px;height:22px;border-radius:999px;background:#FFF;border:2px solid ${color};opacity:${opacity};display:flex;align-items:center;justify-content:center;box-shadow:0 2px 5px rgba(0,0,0,0.22);transform:rotate(${deg.toFixed(1)}deg);"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"></polyline></svg></div>`,
  });
  return L.marker([midLat, midLng], { icon, interactive: false }).addTo(mapInstance);
}

function focusRouteStop(slug) {
  const entry = routesMarkerBySlug.get(slug);
  if (!entry || !routesLeafletMap) return;
  routesLeafletMap.setView(entry.marker.getLatLng(), Math.max(routesLeafletMap.getZoom(), 14), { animate: false });
  entry.marker.openPopup();
}

function selectRouteLeg(idx) {
  stopRoutePlay();
  state.activeLegIdx = idx;
  if (idx >= 0 && activeRouteTrack && activeRouteTrack.legStartFracs[idx] != null) {
    state.routeProgress = activeRouteTrack.legStartFracs[idx];
  }
  render();
}

function haversineM(a, b) {
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const s = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 6371000 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function headingDeg(a, b) {
  const dx = (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180);
  const dy = b[0] - a[0];
  if (Math.abs(dx) < 1e-8 && Math.abs(dy) < 1e-8) return 0;
  return (Math.atan2(-dy, dx) * 180) / Math.PI;
}

function buildRouteTrack(route, legs) {
  const baseColor = routeColor(route.id);
  const pts = [];
  const legRanges = [];
  let cumM = 0;
  legs.forEach((leg, li) => {
    const coords = leg.coords && leg.coords.length >= 2 ? leg.coords : [[leg.from.lat, leg.from.lng], [leg.to.lat, leg.to.lng]];
    const startIdx = pts.length;
    const startM = cumM;
    const clr = leg.isWalk ? "#2B6249" : baseColor;
    for (let i = 0; i < coords.length; i++) {
      const cur = coords[i];
      if (i > 0) cumM += haversineM(coords[i - 1], cur);
      pts.push({ lat: cur[0], lng: cur[1], cumM, legIdx: li, color: clr, isWalk: Boolean(leg.isWalk) });
    }
    legRanges.push({ legIdx: li, leg, startIdx, endIdx: pts.length - 1, startM, endM: cumM, color: clr });
  });
  const totalM = Math.max(1, cumM);
  const legStartFracs = legRanges.map(r => r.startM / totalM);
  const stopFracs = legStartFracs.concat([1]);
  return { pts, legRanges, legStartFracs, stopFracs, totalM, baseColor, routeDistanceKm: Number(route.distanceKm) || 0 };
}

function updateRoutePointer(frac) {
  if (!activeRouteTrack || !routesLeafletMap) return;
  const clamped = Math.max(0, Math.min(1, Number(frac) || 0));
  state.routeProgress = clamped;
  const track = activeRouteTrack;
  const pts = track.pts;
  if (pts.length < 2) return;
  const targetM = clamped * track.totalM;

  let segIdx = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    if (pts[i].cumM <= targetM) segIdx = i;
    else break;
  }
  const pA = pts[segIdx];
  const pB = pts[segIdx + 1] || pA;
  const segSpan = Math.max(0.0001, pB.cumM - pA.cumM);
  const localT = Math.max(0, Math.min(1, (targetM - pA.cumM) / segSpan));
  const pLat = pA.lat + (pB.lat - pA.lat) * localT;
  const pLng = pA.lng + (pB.lng - pA.lng) * localT;
  const deg = headingDeg([pA.lat, pA.lng], [pB.lat, pB.lng]);

  const curRange = track.legRanges[pA.legIdx] || track.legRanges[track.legRanges.length - 1];
  const patchColor = curRange ? curRange.color : track.baseColor;

  const pastCoords = pts.slice(0, segIdx + 1).map(pt => [pt.lat, pt.lng]);
  pastCoords.push([pLat, pLng]);

  const patchEnd = curRange ? curRange.endIdx : pts.length - 1;
  const patchCoords = [[pLat, pLng]];
  for (let i = segIdx + 1; i <= patchEnd; i++) {
    patchCoords.push([pts[i].lat, pts[i].lng]);
  }

  const futureCoords = [];
  for (let i = patchEnd; i < pts.length; i++) {
    futureCoords.push([pts[i].lat, pts[i].lng]);
  }

  if (routePastLayer) routePastLayer.setLatLngs(pastCoords);
  if (routeFutureLayer) routeFutureLayer.setLatLngs(futureCoords);
  if (routePatchHalo) routePatchHalo.setLatLngs(patchCoords);
  if (routePatchCore) {
    routePatchCore.setStyle({ color: patchColor });
    routePatchCore.setLatLngs(patchCoords);
  }

  if (routePatchArrow) {
    try { routesLeafletMap.removeLayer(routePatchArrow); } catch {}
    routePatchArrow = null;
  }
  if (patchCoords.length >= 2) {
    routePatchArrow = addDirectionArrow(routesLeafletMap, patchCoords, patchColor, 1);
  }

  if (routePointerMarker) {
    routePointerMarker.setLatLng([pLat, pLng]);
    const el = routePointerMarker.getElement();
    const arrowEl = el ? el.querySelector(".ptr-rot") : null;
    if (arrowEl) {
      arrowEl.style.background = patchColor;
      arrowEl.style.transform = "rotate(" + deg.toFixed(1) + "deg)";
    }
  }

  if (routesLeafletMap && routesLeafletMap.getBounds && !routesLeafletMap.getBounds().pad(-0.12).contains([pLat, pLng])) {
    routesLeafletMap.panTo([pLat, pLng], { animate: false });
  }

  const t = TEXT[state.lang];
  const pct = Math.round(clamped * 100);
  const kmNow = (targetM / 1000).toFixed(1);
  const kmAll = (track.totalM / 1000).toFixed(1);
  const hudStage = document.getElementById("route-hud-stage");
  const hudFromTo = document.getElementById("route-hud-from-to");
  const hudDist = document.getElementById("route-hud-dist");
  const hudLegGmaps = document.getElementById("route-hud-leg-gmaps");
  if (hudStage && curRange) {
    hudStage.textContent = t.stageLabel + " " + (curRange.legIdx + 1) + "→" + (curRange.legIdx + 2) + " • " + (curRange.leg.isWalk ? t.walkBadge : t.driveBadge);
    hudStage.className = "pill " + (curRange.leg.isWalk ? "pill-pine" : track.baseColor === "#1B4B8A" ? "pill-royal" : "pill-rose");
  }
  if (hudFromTo && curRange) {
    hudFromTo.textContent = tObj(curRange.leg.from, "nameBg", "nameEn") + " → " + tObj(curRange.leg.to, "nameBg", "nameEn");
  }
  if (hudDist) {
    let distText = kmNow + " / " + kmAll + " " + t.kmUnit + " (" + pct + "%)";
    if (track.routeDistanceKm && Math.abs(track.routeDistanceKm - Number(kmAll)) > 3) {
      distText += " • " + t.roundTripLabel + ": " + track.routeDistanceKm + " " + t.kmUnit;
    }
    hudDist.textContent = distText;
  }
  if (hudLegGmaps && curRange) {
    hudLegGmaps.href = "https://www.google.com/maps/dir/?api=1&origin=" + curRange.leg.from.lat + "," + curRange.leg.from.lng + "&destination=" + curRange.leg.to.lat + "," + curRange.leg.to.lng + "&travelmode=" + (curRange.leg.isWalk ? "walking" : "driving") + "&dir_action=navigate";
  }
}

function onRouteSliderInput(val) {
  stopRoutePlay();
  updateRoutePointer(Number(val) / 1000);
}

function jumpRouteStop(dir) {
  stopRoutePlay();
  if (!activeRouteTrack) return;
  const fracs = activeRouteTrack.stopFracs;
  const cur = state.routeProgress || 0;
  let target = cur;
  if (dir > 0) {
    const next = fracs.find(f => f > cur + 0.015);
    target = next !== undefined ? next : 1;
  } else {
    const prev = fracs.slice().reverse().find(f => f < cur - 0.015);
    target = prev !== undefined ? prev : 0;
  }
  const slider = document.getElementById("route-progress-slider");
  if (slider) slider.value = String(Math.round(target * 1000));
  updateRoutePointer(target);
}

function toggleRoutePlay() {
  if (state.routePlaying) {
    stopRoutePlay();
    return;
  }
  if (!activeRouteTrack) return;
  if ((state.routeProgress || 0) >= 0.995) state.routeProgress = 0;
  state.routePlaying = true;
  const btn = document.getElementById("route-play-btn");
  if (btn) btn.textContent = TEXT[state.lang].pauseRouteBtn;
  routePlayTimer = setInterval(() => {
    if (!state.routePlaying || !activeRouteTrack) { stopRoutePlay(); return; }
    let next = (state.routeProgress || 0) + 0.008;
    if (next >= 1) {
      next = 1;
      updateRoutePointer(1);
      const slider = document.getElementById("route-progress-slider");
      if (slider) slider.value = "1000";
      stopRoutePlay();
      return;
    }
    const slider = document.getElementById("route-progress-slider");
    if (slider) slider.value = String(Math.round(next * 1000));
    updateRoutePointer(next);
  }, 65);
}

function renderMapPreviewHtml(selected) {
  if (!selected) return "";
  const t = TEXT[state.lang];
  const collectedSet = new Set(getPassport().map(s => s.code));
  const got = selected.stamp && collectedSet.has(selected.stamp.code);
  const fb = selected.fallbackImage || "/images/cover-museum.svg";
  return `
    <div class="cover-wrap" style="border-radius:12px;">
      <img src="${selected.thumbUrl || selected.imageUrl}" alt="${esc(tObj(selected,'nameBg','nameEn'))}" decoding="async" onerror="this.onerror=null;this.src='${fb}';" />
    </div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <span class="pill ${selected.kind === 'event' ? 'pill-gold' : selected.kind === 'producer' ? 'pill-royal' : 'pill-rose'}">${t[selected.kind]}</span>
      ${got ? `<span class="pill pill-pine">${t.collectedStatus}</span>` : ""}
    </div>
    <h2 style="font-size:21px;">${esc(tObj(selected,'nameBg','nameEn'))}</h2>
    <p style="font-size:14px;color:var(--ink-muted);margin:0;">${esc(tObj(selected,'shortDescBg','shortDescEn'))}</p>
    <div style="background:var(--gold-soft);padding:10px 12px;border-radius:10px;font-size:12px;">
      <strong>${t.bestTime}:</strong> ${esc(tObj(selected,'bestTimeBg','bestTimeEn'))}
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
      <button class="btn btn-primary" style="flex:1 1 120px;" onclick="navigate('/places/${selected.slug}')">${t.readMore}</button>
      <a class="btn btn-gmaps" style="padding:10px 14px;" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}&dir_action=navigate">🧭 ${t.directionsBtn}</a>
      <a class="btn btn-secondary" style="padding:10px 12px;" target="_blank" rel="noopener" href="https://waze.com/ul?ll=${selected.lat},${selected.lng}&navigate=yes">${t.wazeBtn} ↗</a>
    </div>
  `;
}

function attachTileFallback(tileLayer, container) {
  if (!tileLayer || !container) return;
  let errors = 0;
  if (navigator.onLine === false) {
    container.classList.add("k365-map-offline");
  }
  tileLayer.on("tileerror", () => {
    errors += 1;
    if (errors >= 3) {
      container.classList.add("k365-map-offline");
    }
  });
  tileLayer.on("tileload", () => {
    if (errors > 0) errors = 0;
    container.classList.remove("k365-map-offline");
  });
}

function initMainLeafletMap() {
  const container = document.getElementById("kazanlak-leaflet-map");
  if (!container) return;
  const collectedSet = new Set(getPassport().map(s => s.code));
  const mapPlaces = state.places.filter(p => state.kind === "all" || p.kind === state.kind);

  if (!window.L) {
    container.innerHTML = renderFallbackSvgMap(mapPlaces, null, collectedSet);
    return;
  }

  const bounds = L.latLngBounds([42.40, 25.05], [42.92, 25.70]);
  leafletMap = L.map(container, {
    center: [42.65, 25.38],
    zoom: 12,
    minZoom: 11,
    maxZoom: 17,
    maxBounds: bounds,
    maxBoundsViscosity: 0.85,
    zoomAnimation: false,
  });

  const mainTiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 18,
  }).addTo(leafletMap);
  attachTileFallback(mainTiles, container);

  mapPlaces.forEach(p => {
    const color = kindPinColor(p.kind);
    const got = p.stamp && collectedSet.has(p.stamp.code);
    const isSel = state.selectedPlaceId === p.id;
    const size = isSel ? 32 : 26;
    const ring = got ? "#C69214" : "#FFFFFF";
    const inner = got
      ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#FFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>'
      : '<span style="width:7px;height:7px;border-radius:999px;background:#FFF;display:block;"></span>';

    const icon = L.divIcon({
      className: "k365-pin-wrap",
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      html: `<div style="width:${size}px;height:${size}px;border-radius:999px;background:${color};border:3px solid ${ring};box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;">${inner}</div>`,
    });

    const marker = L.marker([p.lat, p.lng], { icon }).addTo(leafletMap);
    marker.bindPopup(renderCompactPopupHtml(p, "", ""), { maxWidth: 230, autoPanPaddingTopLeft: [24, 56], autoPanPaddingBottomRight: [24, 24] });
    marker.on("click", () => {
      state.selectedPlaceId = p.id;
      const panel = document.getElementById("map-preview-panel");
      if (panel) panel.innerHTML = renderMapPreviewHtml(p);
    });
  });

  if (mapPlaces.length >= 2) {
    leafletMap.fitBounds(L.latLngBounds(mapPlaces.map(p => [p.lat, p.lng])), { padding: [36, 36], animate: false });
  }
}

function renderFallbackSvgMap(mapPlaces, activeRoute, collectedSet) {
  let polyline = "";
  if (activeRoute) {
    const pts = activeRoute.stopSlugs
      .map(sl => state.places.find(p => p.slug === sl))
      .filter(Boolean)
      .map(p => projectCoord(p.lat, p.lng).join(","))
      .join(" ");
    if (pts) polyline = `<polyline points="${pts}" fill="none" stroke="#B31B2C" stroke-width="4" stroke-dasharray="8 6" />`;
  }
  const [kopX, kopY] = projectCoord(42.6105, 25.312);
  const [kazX, kazY] = projectCoord(42.6194, 25.393);
  const [enX, enY] = projectCoord(42.6695, 25.408);
  const [shX, shY] = projectCoord(42.7486, 25.3219);
  return `<svg viewBox="0 0 800 500" style="width:100%;height:100%;display:block;">
    <rect width="800" height="500" fill="#E9EFE7"/>
    <path d="M0 130 Q260 65 520 115 T800 95 L800 0 L0 0 Z" fill="#D4E0D2"/>
    <ellipse cx="${kopX}" cy="${kopY}" rx="42" ry="18" fill="#8CC0D8" opacity="0.7"/>
    <text x="${kopX}" y="${kopY + 30}" text-anchor="middle" font-size="11" fill="#5F564F">Копринка</text>
    <text x="${kazX + 14}" y="${kazY + 22}" font-size="12" fill="#221E1C" font-weight="700">Казанлък</text>
    <text x="${enX + 14}" y="${enY + 4}" font-size="11" fill="#5F564F">Енина</text>
    <text x="${shX + 14}" y="${shY + 4}" font-size="11" fill="#5F564F" font-weight="600">връх Шипка</text>
    ${polyline}
    ${mapPlaces.map(p => {
      const [cx, cy] = projectCoord(p.lat, p.lng);
      const color = kindPinColor(p.kind);
      const got = p.stamp && collectedSet.has(p.stamp.code);
      return `<circle style="cursor:pointer;" onclick="state.selectedPlaceId='${p.id}';const el=document.getElementById('map-preview-panel');if(el)el.innerHTML=renderMapPreviewHtml(state.places.find(x=>x.id==='${p.id}'));" cx="${cx}" cy="${cy}" r="11" fill="${color}" stroke="${got ? '#C69214' : '#FFF'}" stroke-width="3"/>`;
    }).join("")}
  </svg>`;
}

function renderMap() {
  const t = TEXT[state.lang];
  const mapPlaces = state.places.filter(p => state.kind === "all" || p.kind === state.kind);
  const selected = mapPlaces.find(p => p.id === state.selectedPlaceId) || mapPlaces[0] || state.places[0];

  return `
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:14px;align-items:flex-end;">
      <div>
        <h1 style="font-size:32px;">${t.mapTitle}</h1>
        <p style="margin:4px 0 0;color:var(--ink-muted);font-size:14px;">${t.mapSub}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${["all","landmark","event","producer"].map(k => {
          const dotClr = k === "landmark" ? "#B31B2C" : k === "event" ? "#C69214" : k === "producer" ? "#1B4B8A" : "";
          return `
            <button class="chip ${state.kind === k ? "active" : ""}" style="display:inline-flex;align-items:center;gap:7px;" onclick="state.kind='${k}';render();">
              ${dotClr ? `<span class="route-dot" style="background:${state.kind === k ? '#FFF' : dotClr};"></span>` : ""}${t[k]}
            </button>
          `;
        }).join("")}
      </div>
    </div>

    <div class="map-grid">
      <div id="kazanlak-leaflet-map" class="map-canvas"></div>
      <aside id="map-preview-panel" class="card" style="padding:18px;display:flex;flex-direction:column;gap:12px;">
        ${renderMapPreviewHtml(selected)}
      </aside>
    </div>
  `;
}

function renderTurnsPanelHtml(route) {
  const t = TEXT[state.lang];
  const legs = routeLegsCache.get(route.id);
  if (!legs) return `<div style="font-size:13px;color:var(--ink-muted);padding:12px 0;">${t.loadingTurns}</div>`;
  const leg = legs[state.activeLegIdx];
  if (!leg) return "";
  const color = routeColor(route.id);
  const durMin = Math.max(1, Math.round(leg.durationSec / 60));
  return `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <span class="pill ${leg.isWalk ? 'pill-pine' : route.id === 'r2' ? 'pill-royal' : 'pill-rose'}">${t.stageLabel} ${leg.idx + 1}→${leg.idx + 2} • ${leg.isWalk ? t.walkBadge : t.driveBadge}</span>
      <span style="font-size:12px;font-weight:700;color:var(--ink-muted);">${formatDist(leg.distanceM)} • ~${durMin} ${t.minUnit}</span>
    </div>
    <div style="font-size:13px;font-weight:700;color:${color};line-height:1.35;">
      ${esc(tObj(leg.from,'nameBg','nameEn'))} → ${esc(tObj(leg.to,'nameBg','nameEn'))}
    </div>
    <div class="turn-list">
      ${leg.steps.map(st => `
        <div class="turn-item">
          <span class="turn-icon">${st.icon}</span>
          <div style="flex:1;min-width:0;">${esc(state.lang === 'bg' ? st.textBg : st.textEn)}</div>
          ${st.distM > 0 ? `<span style="font-size:11px;font-weight:700;color:var(--ink-muted);flex-shrink:0;">${formatDist(st.distM)}</span>` : ""}
        </div>
      `).join("")}
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
      <a class="btn btn-gmaps" style="flex:1;font-size:12.5px;padding:8px 12px;" target="_blank" rel="noopener" href="${buildLegGoogleMapsUrl(leg)}">🧭 ${t.driveStageGmaps} ↗</a>
      <button class="chip" style="font-size:12px;" onclick="selectRouteLeg(-1)">${t.backToAllStops}</button>
    </div>
  `;
}

async function initRoutesLeafletMap() {
  const container = document.getElementById("routes-leaflet-map");
  if (!container || !window.L) return;
  const mapRef = container;
  const collectedSet = new Set(getPassport().map(s => s.code));
  const activeRoutes =
    state.routesMapView === "both"
      ? state.routes
      : state.routes.filter(r => r.id === state.routesMapView);

  const bounds = L.latLngBounds([42.40, 25.05], [42.92, 25.70]);
  routesLeafletMap = L.map(container, {
    center: [42.65, 25.38],
    zoom: 12,
    minZoom: 11,
    maxZoom: 17,
    maxBounds: bounds,
    maxBoundsViscosity: 0.85,
    zoomAnimation: false,
  });

  const routesTiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 18,
  }).addTo(routesLeafletMap);
  attachTileFallback(routesTiles, container);

  routesMarkerBySlug = new Map();
  const allStopCoords = [];
  const slugUseCount = new Map();
  if (state.routesMapView === "both") {
    activeRoutes.forEach(rt => (rt.stopSlugs || []).forEach(sl => slugUseCount.set(sl, (slugUseCount.get(sl) || 0) + 1)));
  }
  activeRoutes.forEach(route => {
    const color = routeColor(route.id);
    const stops = route.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean);
    stops.forEach((p, idx) => {
      allStopCoords.push([p.lat, p.lng]);
      const got = p.stamp && collectedSet.has(p.stamp.code);
      const icon = createNumberedPinIcon(idx + 1, color, got);
      const routeNumLabel = (state.lang === "bg" ? "Маршрут " : "Route ") + (route.id === "r2" ? "2" : "1") + " • #" + (idx + 1);
      const isSharedBoth = state.routesMapView === "both" && (slugUseCount.get(p.slug) || 0) > 1;
      const pinLng = isSharedBoth ? p.lng + (route.id === "r2" ? 0.0018 : -0.0018) : p.lng;
      const marker = L.marker([p.lat, pinLng], { icon }).addTo(routesLeafletMap);
      marker.bindPopup(renderCompactPopupHtml(p, routeNumLabel, color), { maxWidth: 230, autoPanPaddingTopLeft: [24, 56], autoPanPaddingBottomRight: [24, 24] });
      routesMarkerBySlug.set(p.slug, { marker, routeId: route.id });
    });
  });

  const legLayers = [];
  // Render instant straight fallback lines first while OSRM legs load
  activeRoutes.forEach(route => {
    const color = routeColor(route.id);
    const stops = route.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean);
    for (let i = 0; i < stops.length - 1; i++) {
      const isFocused = state.routesMapView === "both" || state.activeLegIdx === -1 || state.activeLegIdx === i;
      const lyr = L.polyline([[stops[i].lat, stops[i].lng], [stops[i + 1].lat, stops[i + 1].lng]], {
        color, weight: isFocused ? 4 : 2.5, opacity: isFocused ? 0.72 : 0.2, dashArray: "6 6",
      }).addTo(routesLeafletMap);
      legLayers.push(lyr);
    }
  });
  if (allStopCoords.length >= 2) {
    routesLeafletMap.fitBounds(L.latLngBounds(allStopCoords), { padding: [52, 52], animate: false });
  }

  const legsByRoute = await Promise.all(activeRoutes.map(r => ensureRouteLegs(r)));
  if (!routesLeafletMap || routesLeafletMap._container !== mapRef || !document.body.contains(mapRef)) return;

  legLayers.forEach(l => routesLeafletMap.removeLayer(l));
  let focusCoords = null;

  if (state.routesMapView === "both") {
    activeRoutes.forEach((route, rIdx) => {
      const color = routeColor(route.id);
      const legs = legsByRoute[rIdx] || [];
      legs.forEach(leg => {
        L.polyline(leg.coords, { color: leg.isWalk ? "#2B6249" : color, weight: 4, opacity: 0.85, dashArray: leg.isWalk ? "5 7" : null }).addTo(routesLeafletMap);
        addDirectionArrow(routesLeafletMap, leg.coords, leg.isWalk ? "#2B6249" : color, 0.92);
      });
    });
  } else {
    const activeSingle = activeRoutes[0];
    const legs = legsByRoute[0] || [];
    if (activeSingle && legs.length) {
      activeRouteTrack = buildRouteTrack(activeSingle, legs);
      const clr = activeRouteTrack.baseColor;
      routePastLayer = L.polyline([], { color: clr, weight: 3.2, opacity: 0.3, dashArray: "4 7" }).addTo(routesLeafletMap);
      routeFutureLayer = L.polyline([], { color: clr, weight: 2.6, opacity: 0.16, dashArray: "6 6" }).addTo(routesLeafletMap);
      routePatchHalo = L.polyline([], { color: "#FFFFFF", weight: 10, opacity: 0.95, lineCap: "round" }).addTo(routesLeafletMap);
      routePatchCore = L.polyline([], { color: clr, weight: 5.8, opacity: 1, lineCap: "round" }).addTo(routesLeafletMap);

      const ptrIcon = L.divIcon({
        className: "k365-pin-wrap",
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        html: '<div class="ptr-rot" style="width:34px;height:34px;border-radius:999px;background:' + clr + ';border:3px solid #FFFFFF;box-shadow:0 3px 12px rgba(0,0,0,0.42);display:flex;align-items:center;justify-content:center;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 5 16 12 9 19"></polyline></svg></div>',
      });
      const p0 = activeRouteTrack.pts[0];
      routePointerMarker = L.marker([p0.lat, p0.lng], { icon: ptrIcon, zIndexOffset: 900 }).addTo(routesLeafletMap);

      const initFrac = state.activeLegIdx >= 0 && activeRouteTrack.legStartFracs[state.activeLegIdx] != null
        ? activeRouteTrack.legStartFracs[state.activeLegIdx]
        : (state.routeProgress || 0);
      const slider = document.getElementById("route-progress-slider");
      if (slider) slider.value = String(Math.round(initFrac * 1000));
      updateRoutePointer(initFrac);

      if (state.activeLegIdx !== -1 && legs[state.activeLegIdx]) {
        focusCoords = legs[state.activeLegIdx].coords;
      }
    }
  }

  if (focusCoords && focusCoords.length >= 2) {
    routesLeafletMap.fitBounds(L.latLngBounds(focusCoords), { padding: [54, 54], maxZoom: 15, animate: false });
  }

  if (state.routesMapView !== "both" && state.activeLegIdx !== -1) {
    const turnBox = document.getElementById("routes-turns-box");
    const activeSingle = activeRoutes[0];
    if (turnBox && activeSingle) turnBox.innerHTML = renderTurnsPanelHtml(activeSingle);
  }
}

function renderRoutes() {
  const t = TEXT[state.lang];
  const collectedSet = new Set(getPassport().map(s => s.code));
  const r1 = state.routes.find(r => r.id === "r1");
  const r2 = state.routes.find(r => r.id === "r2");
  const activeSingle = state.routesMapView === "both" ? null : state.routes.find(r => r.id === state.routesMapView) || r1;
  const activeStops = activeSingle ? activeSingle.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean) : [];
  const activeColor = activeSingle ? routeColor(activeSingle.id) : "#B31B2C";
  const isBlue = activeSingle && activeSingle.id === "r2";

  return `
    <div class="routes-top-bar" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
      <h1 style="font-size:32px;">${t.routesTitle}</h1>
      ${activeSingle ? `
        <div style="display:flex;gap:8px;flex-wrap:wrap;flex:1 1 auto;justify-content:flex-end;">
          <a class="btn btn-gmaps btn-gmaps-top" target="_blank" rel="noopener" href="${buildRouteGoogleMapsUrl(activeStops)}">🧭 ${t.driveFullRoute} ↗</a>
          <button class="btn btn-secondary" data-title="${esc(tObj(activeSingle,'nameBg','nameEn'))}" onclick="shareLink(this.dataset.title, location.href, this)">📤 ${t.shareBtn}</button>
        </div>
      ` : ""}
    </div>

    <section class="card route-explorer-card">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
        <div>
          <h2 style="font-size:21px;">${t.routeExplorerTitle}</h2>
          <p style="margin:4px 0 0;color:var(--ink-muted);font-size:13px;">${t.routeExplorerSub}</p>
        </div>
        <div class="route-tabs">
          <button class="route-tab ${state.routesMapView === 'r1' ? 'active-r1' : ''}" onclick="state.routesMapView='r1';state.activeLegIdx=-1;state.routeProgress=0;render();">
            <span class="route-dot" style="background:${state.routesMapView === 'r1' ? '#FFF' : '#B31B2C'};"></span>${t.route1Short}
          </button>
          <button class="route-tab ${state.routesMapView === 'r2' ? 'active-r2' : ''}" onclick="state.routesMapView='r2';state.activeLegIdx=-1;state.routeProgress=0;render();">
            <span class="route-dot" style="background:${state.routesMapView === 'r2' ? '#FFF' : '#1B4B8A'};"></span>${t.route2Short}
          </button>
          <button class="route-tab ${state.routesMapView === 'both' ? 'active-dark' : ''}" onclick="state.routesMapView='both';state.activeLegIdx=-1;state.routeProgress=0;render();">
            <span class="route-dot" style="background:#B31B2C;"></span><span class="route-dot" style="background:#1B4B8A;margin-left:-4px;"></span>${t.bothRoutesTab}
          </button>
        </div>
      </div>

      <div class="map-grid" style="margin-top:16px;">
        <div>
          <div id="routes-leaflet-map" class="map-canvas"></div>
          ${activeSingle ? `
            <div class="route-slider-card">
              <div class="route-hud-row">
                <span id="route-hud-stage" class="pill ${isBlue ? 'pill-royal' : 'pill-rose'}">${t.stageLabel} 1→2</span>
                <span id="route-hud-dist" style="font-size:12.5px;font-weight:700;color:var(--ink-muted);">0.0 / ${activeSingle.distanceKm} ${t.kmUnit} (0%)</span>
              </div>
              <div class="route-hud-row">
                <div id="route-hud-from-to" style="font-size:13px;font-weight:600;color:var(--ink);flex:1;min-width:180px;">${activeStops.length >= 2 ? esc(tObj(activeStops[0],'nameBg','nameEn')) + " → " + esc(tObj(activeStops[1],'nameBg','nameEn')) : ""}</div>
                ${activeStops.length >= 2 ? `<a id="route-hud-leg-gmaps" class="chip" style="padding:4px 10px;font-size:12px;text-decoration:none;flex-shrink:0;color:var(--royal);border-color:var(--royal);" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${activeStops[0].lat},${activeStops[0].lng}&destination=${activeStops[1].lat},${activeStops[1].lng}&travelmode=driving&dir_action=navigate">🧭 ${t.navThisLegBtn}</a>` : ""}
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <button id="route-play-btn" class="chip" style="padding:6px 12px;font-size:12.5px;flex-shrink:0;" onclick="toggleRoutePlay()">${t.playRouteBtn}</button>
                <button class="chip" style="padding:6px 10px;font-size:12.5px;flex-shrink:0;" onclick="jumpRouteStop(-1)" title="Prev stop">⏮</button>
                <input id="route-progress-slider" class="route-range" type="range" min="0" max="1000" value="${Math.round((state.routeProgress || 0) * 1000)}" oninput="onRouteSliderInput(this.value)" aria-label="${t.sliderTitle}" />
                <button class="chip" style="padding:6px 10px;font-size:12.5px;flex-shrink:0;" onclick="jumpRouteStop(1)" title="Next stop">⏭</button>
              </div>
            </div>
          ` : ""}
        </div>
        <aside class="card" style="padding:18px;display:flex;flex-direction:column;gap:12px;background:var(--bg-surface);">
          ${state.routesMapView === 'both' ? `
            <div style="font-size:13.5px;color:var(--ink-muted);">${t.bothRoutesInfo}</div>
            ${[r1, r2].filter(Boolean).map(rt => {
              const clr = routeColor(rt.id);
              const stp = rt.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean);
              return `
                <div style="padding:14px;border-radius:12px;border:1px solid var(--border);border-left:4px solid ${clr};background:var(--bg-limestone);display:flex;flex-direction:column;gap:8px;">
                  <div style="font-weight:700;font-size:15px;">${esc(tObj(rt,'nameBg','nameEn'))}</div>
                  <div style="font-size:12px;color:var(--ink-muted);">${t.modes[rt.mode] || rt.mode} • ${rt.distanceKm} ${t.kmUnit} • ${rt.durationMin} ${t.minUnit}</div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                    <button class="chip" style="font-size:12px;padding:6px 12px;" onclick="state.routesMapView='${rt.id}';state.activeLegIdx=-1;render();">${t.showOnRouteMap}</button>
                    <a class="btn btn-gmaps" style="font-size:12px;padding:6px 12px;" target="_blank" rel="noopener" href="${buildRouteGoogleMapsUrl(stp)}">🧭 ${t.openStopGmaps} ↗</a>
                  </div>
                </div>
              `;
            }).join("")}
          ` : activeSingle ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <span class="pill ${isBlue ? 'pill-royal' : 'pill-rose'}">${t.modes[activeSingle.mode] || activeSingle.mode}</span>
              <span class="pill pill-muted">${activeSingle.distanceKm} ${t.kmUnit}</span>
              <span class="pill pill-muted">${activeSingle.durationMin} ${t.minUnit}</span>
            </div>
            <h3 style="font-size:20px;">${esc(tObj(activeSingle,'nameBg','nameEn'))}</h3>
            <a class="btn btn-gmaps" style="width:100%;" target="_blank" rel="noopener" href="${buildRouteGoogleMapsUrl(activeStops)}">🧭 ${t.driveFullRoute} ↗</a>
            <div style="font-size:12px;color:var(--ink-muted);">${t.clickStopHint}</div>
            <div class="leg-pills">
              <button class="leg-pill ${state.activeLegIdx === -1 ? (isBlue ? 'active-r2' : 'active-r1') : ''}" onclick="selectRouteLeg(-1)">${t.fullRouteLabel}</button>
              ${Array.from({ length: Math.max(0, activeStops.length - 1) }, (_, li) => `
                <button class="leg-pill ${state.activeLegIdx === li ? (isBlue ? 'active-r2' : 'active-r1') : ''}" onclick="selectRouteLeg(${li})">${li + 1}→${li + 2}</button>
              `).join("")}
            </div>
            ${state.activeLegIdx !== -1 ? `
              <div id="routes-turns-box" style="display:flex;flex-direction:column;gap:10px;">
                ${renderTurnsPanelHtml(activeSingle)}
              </div>
            ` : `
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${activeStops.map((p, idx) => `
                  <div class="route-stop-row" onclick="focusRouteStop('${p.slug}')">
                    <span class="route-stop-num" style="background:${activeColor};">${idx + 1}</span>
                    <div style="flex:1;min-width:0;font-size:13px;font-weight:600;line-height:1.3;">${esc(tObj(p,'nameBg','nameEn'))}</div>
                    <button class="chip" style="padding:4px 10px;font-size:11px;flex-shrink:0;" onclick="event.stopPropagation();navigate('/places/${p.slug}')">${t.openStopPage}</button>
                  </div>
                `).join("")}
              </div>
            `}
          ` : ""}
        </aside>
      </div>
    </section>

    ${activeSingle ? `
      <section class="card" style="padding:22px;margin-top:20px;display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <h2 style="font-size:20px;">${esc(tObj(activeSingle,'nameBg','nameEn'))}</h2>
          <span class="pill pill-gold">${activeStops.filter(p => p.stamp && collectedSet.has(p.stamp.code)).length} / ${activeStops.length}</span>
        </div>
        <p style="color:var(--ink-muted);font-size:14px;margin:0;">${esc(tObj(activeSingle,'descBg','descEn'))}</p>
        <div style="background:var(--gold-soft);padding:10px 14px;border-radius:10px;font-size:13px;"><strong>${t.bestTime}:</strong> ${esc(tObj(activeSingle,'bestTimeBg','bestTimeEn'))}</div>
      </section>
    ` : `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%, 300px),1fr));gap:16px;margin-top:20px;">
        ${state.routes.map(r => {
          const stp = r.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean);
          return `
            <section class="card" style="padding:20px;display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:18px;">${esc(tObj(r,'nameBg','nameEn'))}</strong>
                <span class="pill ${r.id === 'r2' ? 'pill-royal' : 'pill-rose'}">${r.distanceKm} ${t.kmUnit} • ${r.durationMin} ${t.minUnit}</span>
              </div>
              <p style="color:var(--ink-muted);font-size:13.5px;margin:0;">${esc(tObj(r,'descBg','descEn'))}</p>
              <div style="background:var(--gold-soft);padding:8px 12px;border-radius:10px;font-size:12.5px;"><strong>${t.bestTime}:</strong> ${esc(tObj(r,'bestTimeBg','bestTimeEn'))}</div>
              <a class="btn btn-gmaps" style="align-self:flex-start;margin-top:auto;" target="_blank" rel="noopener" href="${buildRouteGoogleMapsUrl(stp)}">🧭 ${t.driveFullRoute} ↗</a>
            </section>
          `;
        }).join("")}
      </div>
    `}
  `;
}

function initDetailLeafletMap(place) {
  const container = document.getElementById("detail-leaflet-map");
  if (!container || !window.L || !place) return;
  detailLeafletMap = L.map(container, {
    center: [place.lat, place.lng],
    zoom: 14,
    minZoom: 11,
    maxZoom: 17,
  });
  const detailTiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 18,
  }).addTo(detailLeafletMap);
  attachTileFallback(detailTiles, container);
  const color = kindPinColor(place.kind);
  const icon = L.divIcon({
    className: "k365-pin-wrap",
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div style="width:34px;height:34px;border-radius:999px;background:${color};border:3px solid #FFF;box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><span style="width:8px;height:8px;border-radius:999px;background:#FFF;display:block;"></span></div>`,
  });
  L.marker([place.lat, place.lng], { icon }).addTo(detailLeafletMap);
}

function renderPlaceDetail(slug, stampResult) {
  const t = TEXT[state.lang];
  const p = state.places.find(x => x.slug === slug);
  if (!p) return `<div class="card" style="padding:30px;">Place not found. <button class="btn btn-secondary" onclick="navigate('/')">${t.back}</button></div>`;
  const passport = getPassport();
  const got = p.stamp && passport.find(s => s.code === p.stamp.code);
  const fb = p.fallbackImage || "/images/cover-museum.svg";
  const hideVisitRequest = ["buzovgrad-megalith", "koprinka-dam", "tyulbeto-park", "shipka-memorial-church", "lvova-cheshma"].includes(p.slug);

  let banner = "";
  if (stampResult === "unlocked") banner = `<div class="banner" style="background:var(--pine-soft);color:var(--pine);border:1px solid var(--pine);"><span>✓ ${t.stampUnlocked}</span><button class="btn btn-primary" onclick="navigate('/passport')">${t.ctaPassport}</button></div>`;
  if (stampResult === "already") banner = `<div class="banner" style="background:var(--pine-soft);color:var(--pine);border:1px solid var(--pine);"><span>✓ ${t.stampAlready}</span><button class="btn btn-primary" onclick="navigate('/passport')">${t.ctaPassport}</button></div>`;
  if (stampResult === "invalid") banner = `<div class="banner" style="background:var(--rose-soft);color:var(--rose);border:1px solid var(--rose);"><span>${t.stampInvalid}</span></div>`;

  return `
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
      <button class="btn btn-secondary" onclick="navigate('/')">← ${t.back}</button>
      <button class="btn btn-secondary" onclick="navigate('/map')">${t.nav.map}</button>
      <button class="btn btn-secondary" onclick="navigate('/routes')">${t.nav.routes}</button>
    </div>
    ${banner}
    <article class="card">
      <div class="detail-hero-stage">
        <img class="detail-hero-backdrop" src="${p.imageUrl}" alt="" aria-hidden="true" decoding="async" onerror="this.onerror=null;this.src='${fb}';" />
        <img class="detail-hero-photo" src="${p.imageUrl}" alt="${esc(tObj(p,'nameBg','nameEn'))}" decoding="async" fetchpriority="high" onerror="this.onerror=null;this.src='${fb}';" />
        ${p.demoPhoto ? `<span style="position:absolute;bottom:14px;left:16px;z-index:2;background:rgba(34,30,28,0.82);color:#FAF7F2;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:600;">${t.demoPhotoCaption}</span>` : ""}
      </div>
      <div class="detail-body">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <span class="pill ${p.kind === 'event' ? 'pill-gold' : p.kind === 'producer' ? 'pill-royal' : 'pill-rose'}">${t[p.kind]}</span>
          <span class="pill pill-royal">${t.region}</span>
          ${p.eventDateRangeBg ? `<span class="pill pill-gold">${esc(tObj(p,'eventDateRangeBg','eventDateRangeEn'))}</span>` : ""}
        </div>
        <h1 style="font-size:34px;">${esc(tObj(p,'nameBg','nameEn'))}</h1>
        <div style="background:var(--gold-soft);padding:16px 18px;border-radius:12px;border-left:4px solid var(--gold);">
          <div style="font-weight:700;font-size:14px;">${t.bestTime}</div>
          <div style="font-size:14px;margin-top:4px;">${esc(tObj(p,'bestTimeBg','bestTimeEn'))}</div>
        </div>
        <div>
          <h2 style="font-size:20px;margin-bottom:8px;">${t.aboutTitle}</h2>
          <p style="font-size:16px;color:var(--ink-muted);margin:0;line-height:1.7;">${esc(tObj(p,'fullDescBg','fullDescEn'))}</p>
        </div>
        ${p.roseFieldRules ? `
          <div style="background:var(--pine-soft);padding:16px 18px;border-radius:12px;border-left:4px solid var(--pine);">
            <div style="font-weight:700;font-size:14px;color:var(--pine);">${t.roseRulesTitle}</div>
            <ul style="margin:8px 0 0;padding-left:18px;font-size:14px;color:var(--ink);display:flex;flex-direction:column;gap:4px;">
              ${t.roseRulesList.map(rule => `<li>${esc(rule)}</li>`).join("")}
            </ul>
          </div>
        ` : ""}
        <div class="meta-grid-2" style="border-top:1px solid var(--border);padding-top:16px;">
          <div><strong>${t.hours}:</strong><div style="color:var(--ink-muted);font-size:14px;">${esc(tObj(p,'workingHoursBg','workingHoursEn'))}</div></div>
          <div><strong>${t.address}:</strong><div style="color:var(--ink-muted);font-size:14px;">${esc(tObj(p,'addressBg','addressEn'))}</div></div>
          ${(p.phone || p.email || p.contactUrl) ? `
            <div>
              <strong>${t.contactInfo}:</strong>
              <div style="color:var(--ink-muted);font-size:14px;display:flex;flex-direction:column;gap:3px;margin-top:2px;">
                ${p.phone ? `<span>${t.phone}: ${String(p.phone).split("/").map(n => n.trim()).filter(Boolean).map(n => `<a href="tel:${esc(formatTelHref(n))}" style="color:var(--royal);font-weight:600;">${esc(n)}</a>`).join(" / ")}</span>` : ""}
                ${p.email ? `<span>${t.email}: <a href="mailto:${esc(p.email)}?subject=Kazanlak%20365" style="color:var(--royal);font-weight:600;">${esc(p.email)}</a></span>` : ""}
                ${p.contactUrl ? `<a target="_blank" rel="noopener" href="${esc(p.contactUrl)}" style="color:var(--rose);font-weight:600;">${t.officialBookingLink} ↗</a>` : ""}
              </div>
            </div>
          ` : ""}
          ${p.bookingNoteBg ? `
            <div><strong>${t.bookingInfo}:</strong><div style="color:var(--ink-muted);font-size:14px;">${esc(tObj(p,'bookingNoteBg','bookingNoteEn'))}</div></div>
          ` : ""}
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;border-top:1px solid var(--border);padding-top:16px;">
          <a class="btn btn-gmaps" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&dir_action=navigate">🧭 ${t.directions} ↗</a>
          <a class="btn btn-secondary" target="_blank" rel="noopener" href="https://waze.com/ul?ll=${p.lat},${p.lng}&navigate=yes">${t.wazeBtn} ↗</a>
          <button class="btn btn-secondary" data-title="${esc(tObj(p,'nameBg','nameEn'))}" data-slug="${esc(p.slug)}" onclick="shareLink(this.dataset.title, window.K365Bridge.getPublicWebOrigin() + '/places/' + this.dataset.slug, this)">📤 ${t.shareBtn}</button>
          ${p.stamp ? `
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <div class="badge-medallion ${got ? 'unlocked' : 'locked'}" style="width:44px;height:44px;">
                <img src="${esc(getBadgeUrl(p))}" alt="" />
              </div>
              <span class="pill ${got ? "pill-pine" : "pill-muted"}">${got ? "✓ " + tObj(p.stamp,'titleBg','titleEn') : t.stampLockedHint}</span>
            </div>
          ` : ""}
        </div>
      </div>
    </article>
    ${!hideVisitRequest ? `
      <section class="card" style="margin-top:20px;padding:24px;">
        <h2 style="font-size:20px;margin-bottom:6px;">${t.visitRequestTitle}</h2>
        <p style="font-size:13px;color:var(--ink-muted);margin:0 0 14px;">${t.visitRequestNote}</p>
        <form onsubmit="submitVisitRequest(event, '${p.slug}')" class="form-grid-2">
          <div>
            <label class="field-label" for="vr-name">${t.visitorName}</label>
            <input class="input" style="width:100%;" id="vr-name" placeholder="${t.visitorName}" required />
          </div>
          <div>
            <label class="field-label" for="vr-contact">${t.visitorContact}</label>
            <input class="input" style="width:100%;" id="vr-contact" placeholder="${t.visitorContact}" required />
          </div>
          <div>
            <label class="field-label" for="vr-date">${t.preferredDate}</label>
            <input class="input" style="width:100%;" id="vr-date" type="date" required />
          </div>
          <div>
            <label class="field-label" for="vr-size">${t.groupSize}</label>
            <input class="input" style="width:100%;" id="vr-size" type="number" min="1" max="120" value="4" required />
          </div>
          <div style="grid-column:1/-1;">
            <label class="field-label" for="vr-note">${t.visitNote}</label>
            <textarea class="input" id="vr-note" rows="2" style="width:100%;resize:vertical;" placeholder="${t.visitNote}"></textarea>
          </div>
          <div style="grid-column:1/-1;display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <button class="btn btn-primary" type="submit">${t.sendRequest}</button>
            <div id="vr-feedback" style="font-size:13px;font-weight:600;"></div>
          </div>
        </form>
      </section>
    ` : ""}
    <section class="card" style="margin-top:20px;padding:20px;">
      <h2 style="font-size:20px;margin-bottom:12px;">${t.locationOnMap}</h2>
      <div id="detail-leaflet-map" style="height:280px;width:100%;border-radius:12px;border:1px solid var(--border);overflow:hidden;"></div>
    </section>
  `;
}

let qrStream = null;
let qrRaf = 0;

function stopQrScanner() {
  if (qrRaf) { cancelAnimationFrame(qrRaf); qrRaf = 0; }
  if (qrStream) {
    qrStream.getTracks().forEach(tr => tr.stop());
    qrStream = null;
  }
  state.scannerOpen = false;
}

function parseScannedQr(raw) {
  try {
    const str = String(raw || "").trim();
    if (!str) return null;
    if (str.startsWith("kazanlak365://")) {
      const normalized = str.replace(/^kazanlak365:\/\//i, "https://kazanlak-365.onrender.com/");
      const du = new URL(normalized);
      if (du.pathname === "/passport" && du.searchParams.get("checkin") && du.searchParams.get("t")) {
        return du.pathname + du.search;
      }
      if (du.pathname.startsWith("/places/") && du.searchParams.get("stamp")) {
        return du.pathname + du.search;
      }
      return null;
    }
    const u = /^https?:\/\//i.test(str) ? new URL(str) : new URL(str, location.origin);
    const publicOrigin = window.K365Bridge.getPublicWebOrigin();
    if (u.origin !== location.origin && u.origin !== publicOrigin) return null;
    if (u.pathname === "/passport" && u.searchParams.get("checkin") && u.searchParams.get("t")) {
      return u.pathname + u.search;
    }
    if (u.pathname.startsWith("/places/") && u.searchParams.get("stamp")) {
      return u.pathname + u.search;
    }
    return null;
  } catch {
    return null;
  }
}

async function toggleQrScanner() {
  if (state.scannerOpen) {
    stopQrScanner();
    render();
    return;
  }
  window.K365Store.warmServer();
  state.scannerOpen = true;
  render();
  const statusEl = document.getElementById("qr-scan-status");
  const video = document.getElementById("qr-scan-video");
  const t = TEXT[state.lang];
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !video) {
    if (statusEl) statusEl.textContent = t.scannerDenied;
    return;
  }
  try {
    qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    video.srcObject = qrStream;
    await video.play();
    let detector = null;
    if (window.BarcodeDetector) {
      try { detector = new window.BarcodeDetector({ formats: ["qr_code"] }); } catch {}
    }
    if (!detector) {
      await loadVendorScript("/vendor/jsQR.min.js");
    }
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const tick = async () => {
      if (!state.scannerOpen || !qrStream) return;
      if (video.readyState >= 2 && video.videoWidth > 0) {
        let decoded = null;
        if (detector) {
          try {
            const hits = await detector.detect(video);
            if (hits && hits[0] && hits[0].rawValue) decoded = hits[0].rawValue;
          } catch {}
        } else if (window.jsQR) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const hit = window.jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: "dontInvert" });
          if (hit && hit.data) decoded = hit.data;
        }
        if (decoded) {
          const targetPath = parseScannedQr(decoded);
          if (targetPath) {
            stopQrScanner();
            navigate(targetPath);
            return;
          }
        }
      }
      qrRaf = requestAnimationFrame(tick);
    };
    qrRaf = requestAnimationFrame(tick);
  } catch {
    if (statusEl) statusEl.textContent = t.scannerDenied;
  }
}

async function decodeQrFromFile(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  const statusEl = document.getElementById("qr-scan-status");
  const t = TEXT[state.lang];
  showToast(t.qrPhotoChecking);
  try {
    await loadVendorScript("/vendor/jsQR.min.js");
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = objUrl;
    });
    const maxDim = 1000;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(objUrl);
    const imgData = ctx.getImageData(0, 0, w, h);
    const hit = window.jsQR ? window.jsQR(imgData.data, w, h, { inversionAttempts: "attemptBoth" }) : null;
    if (hit && hit.data) {
      const targetPath = parseScannedQr(hit.data);
      if (targetPath) {
        stopQrScanner();
        navigate(targetPath);
        return;
      }
    }
    if (statusEl) statusEl.textContent = t.stampInvalid;
    showToast(t.stampInvalid, "err");
  } catch {
    if (statusEl) statusEl.textContent = t.scannerDenied;
    showToast(t.scannerDenied, "err");
  }
  if (input) input.value = "";
}

async function resetPassport() {
  const t = TEXT[state.lang];
  if (!confirm(t.resetConfirm)) return;
  try {
    const res = await window.K365Store.apiFetch("/api/passport/reset", { method: "POST" });
    if (res.ok) {
      state.passport = [];
      lastStampBanner = null;
      window.K365Store.setPassportToken("");
      window.K365Bridge.secureRemove(PROFILE_BADGE_KEY);
      renderNav(normPath(location.pathname));
      render();
    } else {
      showToast(t.networkFailToast, "err");
    }
  } catch {
    showToast(t.networkFailToast, "err");
  }
}

function renderPassport() {
  const t = TEXT[state.lang];
  const passport = getPassport();
  const collectedMap = new Map(passport.map(s => [s.code, s]));
  const stampable = state.places.filter(p => p.stamp);
  const count = stampable.filter(p => collectedMap.has(p.stamp.code)).length;
  const pct = stampable.length ? Math.round((count / stampable.length) * 100) : 0;
  const rankTitle = getRankTitle(count);
  const activeProfile = getActiveProfilePlace();
  const visible = stampable.filter(p => {
    const got = collectedMap.has(p.stamp.code);
    if (state.passportFilter === "collected") return got;
    if (state.passportFilter === "remaining") return !got;
    return true;
  });

  let checkBanner = "";
  if (lastStampBanner) {
    const b = lastStampBanner;
    if (b.status === "unlocked" || b.status === "already") {
      const msg = b.status === "unlocked" ? t.stampUnlocked : t.stampAlready;
      checkBanner = `
        <div class="banner" style="background:var(--pine-soft);color:var(--pine);border:1px solid var(--pine);">
          <div style="display:flex;align-items:center;gap:14px;">
            ${b.badgeUrl ? `<div class="badge-medallion unlocked" style="width:62px;height:62px;"><img src="${esc(b.badgeUrl)}" alt="${esc(b.placeName)}" /></div>` : ""}
            <div>
              <div>✓ ${esc(msg)}</div>
              <div style="font-size:12.5px;margin-top:3px;"><strong>${esc(b.placeName)}</strong> ${b.gpsVerified ? " • " + t.qrGpsVerifiedBadge : ""}</div>
              ${b.status === "unlocked" ? `<div style="font-size:12px;margin-top:2px;color:var(--ink-muted);">${esc(t.stampUnlockedProfileHint)}</div>` : ""}
            </div>
          </div>
          <button class="btn btn-secondary" style="font-size:12px;padding:6px 12px;" onclick="lastStampBanner=null;render();">OK</button>
        </div>
      `;
    } else {
      let errMsg = t.stampInvalid;
      if (b.status === "too_far") {
        errMsg = t.stampTooFar.replace("DIST", String(b.distanceM ?? "?")).replace("MAX", String(b.maxMeters ?? 500));
      } else if (b.status === "gps_required") errMsg = t.stampGpsRequired;
      else if (b.status === "accuracy_too_low") errMsg = t.stampAccuracyLow;
      else if (b.status === "impossible_travel") errMsg = t.stampImpossibleTravel;
      else if (b.status === "challenge_invalid") errMsg = t.stampChallengeInvalid;
      else if (b.status === "network_error") errMsg = t.stampNetworkError;
      checkBanner = `
        <div class="banner" style="background:var(--rose-soft);color:var(--rose);border:1px solid var(--rose);">
          <div>✕ ${esc(errMsg)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${b.status === "network_error" && b.retryPath ? `<button class="btn btn-primary" style="font-size:12px;padding:6px 12px;" onclick="navigate('${esc(b.retryPath)}')">${esc(t.retryCheckInBtn)}</button>` : ""}
            <button class="btn btn-secondary" style="font-size:12px;padding:6px 12px;" onclick="lastStampBanner=null;render();">OK</button>
          </div>
        </div>
      `;
    }
  }

  return `
    ${checkBanner}
    <section class="card" style="padding:26px;">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px;align-items:center;">
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;">
          <div class="profile-avatar-ring" title="${esc(activeProfile ? tObj(activeProfile,'nameBg','nameEn') : t.passportTitle)}">
            ${activeProfile ? `<img src="${esc(getBadgeUrl(activeProfile))}" alt="${esc(tObj(activeProfile,'nameBg','nameEn'))}" style="width:100%;height:100%;object-fit:cover;display:block;" />` : `<img src="/images/passport-emblem.png" alt="${esc(t.passportTitle)}" style="width:100%;height:100%;object-fit:cover;display:block;" />`}
          </div>
          <div>
            <h1 style="font-size:30px;">${t.passportTitle}</h1>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;">
              <span class="pill pill-gold">${t.rankLabel}: ${rankTitle}</span>
              <span style="color:var(--ink-muted);font-size:14px;font-weight:600;">${count} / ${stampable.length} (${pct}%)</span>
              ${state.demoLocation && state.demoLocation.enabled ? `<span class="pill pill-royal">${t.demoVenueBadge}${state.demoLocation.label ? ": " + esc(state.demoLocation.label) : ""}</span>` : (state.strictGpsMode ? `<span class="pill pill-pine">${t.gpsRequiredPill}</span>` : "")}
            </div>
            <div style="font-size:12.5px;color:var(--ink-muted);margin-top:6px;">
              <strong>${esc(t.profileBadgeLabel)}:</strong> ${esc(activeProfile ? tObj(activeProfile,'nameBg','nameEn') : t.defaultProfileLabel)}
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button class="btn btn-primary" onclick="toggleQrScanner()">📷 ${state.scannerOpen ? t.stopScanBtn : t.scanQrBtn}</button>
          <label class="btn btn-secondary" style="font-size:13px;cursor:pointer;">
            ${t.uploadQrPhotoBtn}
            <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="decodeQrFromFile(this)" />
          </label>
          ${count > 0 ? `<button class="btn btn-secondary" style="font-size:13px;" onclick="resetPassport()">${t.resetPassport}</button>` : ""}
        </div>
      </div>
      <div class="progress-track" style="margin-top:16px;"><div class="progress-fill" style="width:${pct}%;"></div></div>
      <p style="font-size:12.5px;color:var(--ink-muted);margin:12px 0 0;">🔒 ${t.passportAntiCheatNote}</p>

      ${state.scannerOpen ? `
        <div class="scanner-box">
          <video id="qr-scan-video" class="scanner-video" playsinline muted autoplay></video>
          <div id="qr-scan-status" style="font-size:13px;color:var(--ink-muted);text-align:center;">${t.scannerHint}</div>
        </div>
      ` : ""}
    </section>

    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px;">
      ${["all","collected","remaining"].map(f => {
        const lbl = f === "all" ? t.filterAll : f === "collected" ? t.filterCollected : t.filterRemaining;
        return `<button class="chip ${state.passportFilter === f ? "active" : ""}" onclick="state.passportFilter='${f}';render();">${lbl}</button>`;
      }).join("")}
    </div>

    <section class="grid">
      ${visible.map(p => {
        const rec = collectedMap.get(p.stamp.code);
        const isAvatar = activeProfile && activeProfile.slug === p.slug;
        return `
          <div class="card" style="padding:20px;cursor:pointer;display:flex;flex-direction:column;border-style:${rec?'solid':'dashed'};border-color:${rec?'#B68328':'var(--border)'};opacity:${rec?'1':'0.9'};" onclick="navigate('/places/${p.slug}')">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
              <div class="badge-medallion ${rec ? 'unlocked' : 'locked'}">
                <img src="${esc(getBadgeUrl(p))}" alt="${esc(tObj(p.stamp,'titleBg','titleEn'))}" loading="lazy" />
                <span class="badge-corner" style="background:${rec?'var(--pine)':'var(--bg-muted)'};color:${rec?'#FFF':'var(--ink-muted)'};">${rec ? '✓' : '🔒'}</span>
              </div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;">
                <span class="pill ${rec?'pill-pine':'pill-muted'}">${rec ? (rec.gps ? t.qrGpsVerifiedBadge : t.qrVerifiedBadge) : t.lockedStatus}</span>
                ${rec ? `<button class="chip ${isAvatar ? 'active' : ''}" style="font-size:11px;padding:4px 10px;" onclick="setProfileBadge('${esc(p.slug)}', event)">${esc(isAvatar ? t.activeProfileBtn : t.setAsProfileBtn)}</button>` : ""}
              </div>
            </div>
            <h3 style="margin-top:14px;font-size:18px;">${esc(tObj(p.stamp,'titleBg','titleEn'))}</h3>
            <p style="font-size:13px;color:var(--ink-muted);margin:6px 0 0;">${esc(tObj(p,'nameBg','nameEn'))}</p>
            <div style="margin-top:auto;padding-top:12px;display:flex;justify-content:space-between;font-size:12px;color:var(--ink-muted);">
              <span style="font-weight:600;color:var(--rose);">${t.viewPlace} →</span>
              <span>${rec ? (rec.at ? rec.at.slice(0, 10) : p.stamp.code) : t.lockedScanHint}</span>
            </div>
          </div>
        `;
      }).join("")}
    </section>
  `;
}

function makeQrSvg(fullUrl) {
  if (!window.qrcode) return '<div style="font-size:12px;color:var(--ink-muted);">QR loading...</div>';
  const qr = window.qrcode(0, "Q");
  qr.addData(fullUrl);
  qr.make();
  const n = qr.getModuleCount();
  const pad = 2;
  const total = n + pad * 2;
  let rects = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) {
        rects += '<rect x="' + (c + pad) + '" y="' + (r + pad) + '" width="1" height="1"/>';
      }
    }
  }
  return '<svg viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges"><rect width="' + total + '" height="' + total + '" fill="#FFFFFF"/><g fill="#221E1C">' + rects + '</g></svg>';
}

async function downloadPlaquePng(slug, nameBg, addressBg, code, scanPath) {
  await loadVendorScript("/vendor/qrcode.min.js");
  const fullUrl = window.K365Bridge.getPublicWebOrigin() + scanPath;
  const qr = window.qrcode(0, "Q");
  qr.addData(fullUrl);
  qr.make();
  const n = qr.getModuleCount();
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1120;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#FAF7F2";
  ctx.fillRect(0, 0, 900, 1120);
  ctx.strokeStyle = "#B31B2C";
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 852, 1072);

  ctx.fillStyle = "#B31B2C";
  ctx.font = "bold 26px Segoe UI, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("КАЗАНЛЪК 365 • ДИГИТАЛЕН ПАСПОРТ", 450, 82);

  const titleStr = String(nameBg || "");
  const isLongTitle = titleStr.length > 36;
  const lineStep = isLongTitle ? 34 : 40;
  ctx.fillStyle = "#221E1C";
  ctx.font = (isLongTitle ? "bold 27px" : "bold 33px") + " Segoe UI, Arial, sans-serif";
  const words = titleStr.split(/\s+/);
  let line = "", y = 136, linesCount = 0;
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > 770 && linesCount < 2) {
      ctx.fillText(line, 450, y);
      line = w;
      y += lineStep;
      linesCount += 1;
    } else {
      line = test;
    }
  }
  if (line) { ctx.fillText(line, 450, y); y += lineStep; }

  const addrY = Math.max(216, y + 4);
  ctx.fillStyle = "#625A53";
  ctx.font = "21px Segoe UI, Arial, sans-serif";
  ctx.fillText(String(addressBg || "").slice(0, 66), 450, addrY);

  const qrTop = Math.max(264, addrY + 26);
  const qrBox = 560;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(170, qrTop, qrBox, qrBox);
  ctx.strokeStyle = "#E5DDD0";
  ctx.lineWidth = 3;
  ctx.strokeRect(170, qrTop, qrBox, qrBox);

  const boxSize = 500;
  const cell = boxSize / n;
  const ox = 200, oy = qrTop + 30;
  ctx.fillStyle = "#221E1C";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) {
        ctx.fillRect(Math.floor(ox + c * cell), Math.floor(oy + r * cell), Math.ceil(cell), Math.ceil(cell));
      }
    }
  }

  const codeY = qrTop + qrBox + 52;
  ctx.fillStyle = "#221E1C";
  ctx.font = "bold 25px Segoe UI, Arial, sans-serif";
  ctx.fillText("Код на печат: " + code, 450, codeY);
  ctx.fillStyle = "#625A53";
  ctx.font = "21px Segoe UI, Arial, sans-serif";
  ctx.fillText("Сканирайте QR кода с камерата си на място,", 450, codeY + 46);
  ctx.fillText("за да отключите печата в своя паспорт.", 450, codeY + 76);

  await window.K365Bridge.saveFile({
    filename: slug + "-qr-plaque.png",
    mimeType: "image/png",
    dataUrl: canvas.toDataURL("image/png"),
  });
}

function printSinglePlaque(slug) {
  const el = document.getElementById("plaque-" + slug);
  if (!el) return;
  document.body.classList.add("printing-one");
  el.classList.add("print-selected");
  const cleanup = () => {
    document.body.classList.remove("printing-one");
    el.classList.remove("print-selected");
  };
  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 1500);
}

async function toggleStrictGps(checked) {
  const a = TEXT[state.lang].adm;
  try {
    const res = await window.K365Store.apiFetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ strictGpsMode: Boolean(checked) }),
    });
    if (res.ok) {
      state.strictGpsMode = Boolean(checked);
      const badge = document.getElementById("gps-mode-status");
      if (badge) badge.textContent = state.strictGpsMode ? a.gpsActiveBadge : a.gpsRelaxedBadge;
      showToast(state.strictGpsMode ? a.gpsActiveBadge : a.gpsRelaxedBadge, "ok");
    } else {
      showToast(a.saveErrMsg, "err");
    }
  } catch {
    showToast(TEXT[state.lang].networkFailToast, "err");
  }
}

async function saveDemoLocation(e) {
  if (e) e.preventDefault();
  const a = TEXT[state.lang].adm;
  const enabled = document.getElementById("dl-enabled")?.checked;
  const lat = document.getElementById("dl-lat")?.value;
  const lng = document.getElementById("dl-lng")?.value;
  const radiusM = Number(document.getElementById("dl-radius")?.value || 300);
  const label = document.getElementById("dl-label")?.value || "";
  const fb = document.getElementById("dl-feedback");
  try {
    const res = await window.K365Store.apiFetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demoLocation: { enabled, lat, lng, radiusM, label } }),
    });
    if (res.ok) {
      const d = await res.json();
      state.demoLocation = d.settings?.demoLocation || state.demoLocation;
      const msg = state.demoLocation.enabled ? a.dlActiveMsg : a.dlOffMsg;
      if (fb) fb.textContent = msg;
      showToast(msg, "ok");
    } else {
      if (fb) fb.textContent = a.saveErrMsg;
      showToast(a.saveErrMsg, "err");
    }
  } catch {
    if (fb) fb.textContent = TEXT[state.lang].networkFailToast;
    showToast(TEXT[state.lang].networkFailToast, "err");
  }
}

async function fillGpsInputs(latId, lngId, fbId) {
  const a = TEXT[state.lang].adm;
  const fb = fbId ? document.getElementById(fbId) : null;
  if (fb) fb.textContent = a.gpsLoading;
  const loc = await window.K365Bridge.getCurrentPosition({ enableHighAccuracy: true, timeout: 6000, maximumAge: 0 });
  if (loc.ok && loc.coords) {
    const latEl = document.getElementById(latId);
    const lngEl = document.getElementById(lngId);
    if (latEl) latEl.value = loc.coords.lat.toFixed(6);
    if (lngEl) lngEl.value = loc.coords.lng.toFixed(6);
    const okMsg = a.gpsLoadedPrefix + Math.round(loc.coords.accuracy || 0) + a.gpsLoadedSuffix;
    if (fb) fb.textContent = okMsg;
    showToast(okMsg, "ok");
  } else {
    const msg = loc.code === "unsupported" ? a.gpsUnsupported : a.gpsDenied;
    if (fb) fb.textContent = msg;
    showToast(msg, "err");
  }
}

function printExamplePlaques() {
  const demoSlugs = ["kazanlak-thracian-tomb", "museum-of-photography", "shipka-freedom-monument"];
  const cards = demoSlugs.map(s => document.getElementById("plaque-" + s)).filter(Boolean);
  if (!cards.length) { window.print(); return; }
  document.body.classList.add("printing-one");
  cards.forEach(c => c.classList.add("print-selected"));
  const cleanup = () => {
    document.body.classList.remove("printing-one");
    cards.forEach(c => c.classList.remove("print-selected"));
  };
  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 1500);
}

async function restoreBuiltInPlaces() {
  const a = TEXT[state.lang].adm;
  try {
    const res = await window.K365Store.apiFetch("/api/admin/places/restore", { method: "POST" });
    if (res.ok) {
      await loadState(true);
      showToast(a.restoredOk, "ok");
      render();
    } else {
      showToast(a.saveErrMsg, "err");
    }
  } catch {
    showToast(TEXT[state.lang].networkFailToast, "err");
  }
}

let cachedQrItems = [];
let cachedDeletedCount = 0;
let adminFilterText = "";

function filterAdminPlaques(val) {
  adminFilterText = String(val || "").trim().toLowerCase();
  document.querySelectorAll(".qr-plaque").forEach(el => {
    const hay = String(el.getAttribute("data-search") || "").toLowerCase();
    el.style.display = !adminFilterText || hay.includes(adminFilterText) ? "flex" : "none";
  });
}

function onModalEscape(e) {
  if (e.key === "Escape") closeEditPlaceModal();
}

function closeEditPlaceModal() {
  window.removeEventListener("keydown", onModalEscape);
  const mr = document.getElementById("k365-modal-root");
  if (mr) mr.innerHTML = "";
}

function openEditPlaceModal(placeId) {
  const a = TEXT[state.lang].adm;
  const mr = document.getElementById("k365-modal-root");
  const p = state.places.find(x => x.id === placeId);
  if (!mr || !p) return;
  const previewSrc = p.imageUrl || p.thumbUrl || p.fallbackImage || "/images/cover-museum.svg";
  mr.innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeEditPlaceModal()">
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="${esc(a.editModalTitle)}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;">
          <h2 style="font-size:21px;margin:0;">${esc(a.editModalTitle)}</h2>
          <button class="chip" type="button" onclick="closeEditPlaceModal()" aria-label="Close">✕</button>
        </div>
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:14px;padding:10px;border:1px solid var(--border);border-radius:12px;background:var(--bg-limestone);">
          <img id="ep-preview" src="${esc(previewSrc)}" alt="" style="width:78px;height:58px;object-fit:cover;border-radius:8px;background:var(--bg-muted);flex-shrink:0;" onerror="this.src='/images/cover-museum.svg';" />
          <div style="min-width:0;font-size:12.5px;color:var(--ink-muted);">
            <div style="font-weight:700;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(tObj(p,'nameBg','nameEn'))}</div>
            <div>slug: ${esc(p.slug)}</div>
          </div>
        </div>
        <form onsubmit="saveEditPlace(event, '${esc(p.id)}')" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">
          <input class="input" id="ep-nameBg" placeholder="${esc(a.nameBgPh)}" value="${esc(p.nameBg)}" required />
          <input class="input" id="ep-nameEn" placeholder="${esc(a.nameEnPh)}" value="${esc(p.nameEn)}" required />
          <select class="input" id="ep-kind">
            <option value="landmark" ${p.kind === 'landmark' ? 'selected' : ''}>${esc(a.kindLandmark)}</option>
            <option value="event" ${p.kind === 'event' ? 'selected' : ''}>${esc(a.kindEvent)}</option>
            <option value="producer" ${p.kind === 'producer' ? 'selected' : ''}>${esc(a.kindProducer)}</option>
          </select>
          <input class="input" id="ep-addrBg" placeholder="${esc(a.addrBgPh)}" value="${esc(p.addressBg)}" />
          <input class="input" id="ep-descBg" placeholder="${esc(a.descBgPh)}" value="${esc(p.shortDescBg)}" />
          <input class="input" id="ep-hoursBg" placeholder="${esc(a.hoursBgPh)}" value="${esc(p.workingHoursBg)}" />
          <input class="input" id="ep-phone" placeholder="${esc(a.phonePh)}" value="${esc(p.phone || '')}" />
          <input class="input" id="ep-email" placeholder="${esc(a.emailFieldPh)}" value="${esc(p.email || '')}" />
          <input class="input" id="ep-bestBg" placeholder="${esc(a.bestBgPh)}" value="${esc(p.bestTimeBg)}" />
          <input class="input" id="ep-bestEn" placeholder="${esc(a.bestEnPh)}" value="${esc(p.bestTimeEn)}" />
          <input class="input" id="ep-imageUrl" style="grid-column:1/-1;" placeholder="${esc(a.imgPlaceholder)}" value="${esc(p.imageUrl || '')}" oninput="const pr=document.getElementById('ep-preview');if(pr && this.value)pr.src=this.value;" />
          <input class="input" id="ep-lat" type="number" step="0.000001" value="${p.lat}" required />
          <input class="input" id="ep-lng" type="number" step="0.000001" value="${p.lng}" required />
          <div id="ep-err" style="grid-column:1/-1;color:var(--rose);font-size:13px;"></div>
          <div style="grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center;margin-top:4px;">
            <button class="btn btn-secondary" type="button" onclick="fillGpsInputs('ep-lat','ep-lng','ep-err')">${esc(a.myLocationBtn)}</button>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-secondary" type="button" onclick="closeEditPlaceModal()">${esc(a.cancelBtn)}</button>
              <button class="btn btn-primary" type="submit">${esc(a.saveChangesBtn)}</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  `;
  window.addEventListener("keydown", onModalEscape);
}

async function saveEditPlace(e, placeId) {
  e.preventDefault();
  const a = TEXT[state.lang].adm;
  const errEl = document.getElementById("ep-err");
  try {
    const res = await window.K365Store.apiFetch("/api/admin/places/" + encodeURIComponent(placeId), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nameBg: document.getElementById("ep-nameBg").value,
        nameEn: document.getElementById("ep-nameEn").value,
        kind: document.getElementById("ep-kind").value,
        addressBg: document.getElementById("ep-addrBg").value,
        shortDescBg: document.getElementById("ep-descBg").value,
        workingHoursBg: document.getElementById("ep-hoursBg").value,
        phone: document.getElementById("ep-phone").value,
        email: document.getElementById("ep-email").value,
        bestTimeBg: document.getElementById("ep-bestBg").value,
        bestTimeEn: document.getElementById("ep-bestEn").value,
        imageUrl: document.getElementById("ep-imageUrl").value,
        lat: Number(document.getElementById("ep-lat").value),
        lng: Number(document.getElementById("ep-lng").value),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (errEl) errEl.textContent = data.error || a.saveErrMsg;
      showToast(data.error || a.saveErrMsg, "err");
      return;
    }
    await loadState(true);
    closeEditPlaceModal();
    showToast(a.savedOk, "ok");
    render();
  } catch {
    if (errEl) errEl.textContent = TEXT[state.lang].networkFailToast;
    showToast(TEXT[state.lang].networkFailToast, "err");
  }
}

async function downloadAdminBackup() {
  const a = TEXT[state.lang].adm;
  try {
    const res = await window.K365Store.apiFetch("/api/admin/backup/export", { retryOnWake: true });
    if (!res.ok) {
      showToast(a.saveErrMsg, "err");
      return;
    }
    const text = await res.text();
    const dateStr = new Date().toISOString().slice(0, 10);
    await window.K365Bridge.saveFile({
      filename: "kazanlak-365-backup-" + dateStr + ".json",
      mimeType: "application/json; charset=utf-8",
      content: text,
    });
    showToast(a.backupDownloadBtn, "ok");
  } catch {
    showToast(TEXT[state.lang].networkFailToast, "err");
  }
}

async function restoreAdminBackup(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  const a = TEXT[state.lang].adm;
  const fb = document.getElementById("adm-backup-feedback");
  try {
    const text = await file.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      if (fb) { fb.style.color = "var(--rose)"; fb.textContent = a.backupInvalidErr; }
      showToast(a.backupInvalidErr, "err");
      input.value = "";
      return;
    }
    if (!confirm(a.backupConfirmRestore)) {
      input.value = "";
      return;
    }
    const res = await window.K365Store.apiFetch("/api/admin/backup/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed),
    });
    const data = await res.json();
    if (!res.ok) {
      const errMsg = data.error || (Array.isArray(data.errors) && data.errors[0]) || a.backupInvalidErr;
      if (fb) { fb.style.color = "var(--rose)"; fb.textContent = errMsg; }
      showToast(errMsg, "err");
      input.value = "";
      return;
    }
    await loadState(true);
    showToast(a.backupRestoredOk, "ok");
    render();
  } catch {
    if (fb) { fb.style.color = "var(--rose)"; fb.textContent = TEXT[state.lang].networkFailToast; }
    showToast(TEXT[state.lang].networkFailToast, "err");
  } finally {
    if (input) input.value = "";
  }
}

async function renderAdmin() {
  const a = TEXT[state.lang].adm;
  if (!state.adminAuthenticated) {
    return `
      <section class="card" style="max-width:420px;margin:40px auto;padding:28px;">
        <h1 style="font-size:26px;">${esc(a.loginTitle)}</h1>
        <p style="font-size:13px;color:var(--ink-muted);">${esc(a.loginSub)}</p>
        <form id="login-form" style="display:flex;flex-direction:column;gap:12px;margin-top:16px;" onsubmit="submitLogin(event)">
          <input class="input" type="email" id="adm-email" placeholder="${esc(a.emailPh)}" required />
          <input class="input" type="password" id="adm-pass" placeholder="${esc(a.passPh)}" required />
          <div id="adm-err" style="color:var(--rose);font-size:13px;"></div>
          <button class="btn btn-primary" type="submit">${esc(a.loginBtn)}</button>
        </form>
      </section>
    `;
  }

  let qrRes, reqRes, bkRes;
  try {
    [qrRes, reqRes, bkRes] = await Promise.all([
      window.K365Store.apiFetch("/api/admin/qr"),
      window.K365Store.apiFetch("/api/admin/visit-requests"),
      window.K365Store.apiFetch("/api/admin/backup/status").catch(() => null),
      loadVendorScript("/vendor/qrcode.min.js").catch(() => null),
    ]);
  } catch {
    return `<section class="card" style="padding:26px;max-width:520px;margin:36px auto;text-align:center;">
      <p style="font-weight:700;color:var(--rose);margin-top:0;">${esc(TEXT[state.lang].networkFailToast)}</p>
      <button class="btn btn-primary" onclick="render()">↻ ${esc(TEXT[state.lang].errReload)}</button>
    </section>`;
  }
  if (qrRes.status === 401 || reqRes.status === 401) {
    state.adminAuthenticated = false;
    window.K365Store.setAdminToken("");
    return renderAdmin();
  }
  const qrData = await qrRes.json();
  const reqData = await reqRes.json();
  const bkData = bkRes && bkRes.ok ? await bkRes.json() : null;
  cachedQrItems = Array.isArray(qrData.items) ? qrData.items : [];
  cachedDeletedCount = Number(qrData.deletedCount || 0);
  if (qrData.settings) {
    state.strictGpsMode = Boolean(qrData.settings.strictGpsMode);
    if (qrData.settings.demoLocation) state.demoLocation = qrData.settings.demoLocation;
  }
  const dl = state.demoLocation || {};
  const visitReqs = Array.isArray(reqData.items) ? reqData.items : [];

  return `
    <div class="no-print" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
      <div>
        <h1 style="font-size:30px;">${esc(a.portalTitle)}</h1>
        <p style="margin:4px 0 0;color:var(--ink-muted);font-size:14px;">${esc(a.portalSub)}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary" onclick="printExamplePlaques()">${esc(a.printExamplesBtn)}</button>
        <button class="btn btn-secondary" onclick="window.print()">${esc(a.printAllBtn)}</button>
        <button class="btn btn-secondary" onclick="logoutAdmin()">${esc(a.logoutBtn)}</button>
      </div>
    </div>

    <section id="adm-settings-card" class="card no-print" style="padding:18px 22px;margin-top:18px;display:flex;flex-direction:column;gap:16px;">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
        <div>
          <strong>${esc(a.strictGpsTitle)}</strong>
          <div style="font-size:13px;color:var(--ink-muted);margin-top:2px;">${esc(a.strictGpsSub)}</div>
        </div>
        <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-size:13.5px;font-weight:600;">
          <input type="checkbox" ${state.strictGpsMode ? "checked" : ""} onchange="toggleStrictGps(this.checked)" style="width:18px;height:18px;" />
          <span id="gps-mode-status">${esc(state.strictGpsMode ? a.gpsActiveBadge : a.gpsRelaxedBadge)}</span>
        </label>
      </div>

      <form onsubmit="saveDemoLocation(event)" style="border-top:1px solid var(--border);padding-top:14px;display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center;">
          <div>
            <strong>${esc(a.demoLocTitle)}</strong>
            <div style="font-size:12.5px;color:var(--ink-muted);">${esc(a.demoLocSub)}</div>
          </div>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:600;">
            <input type="checkbox" id="dl-enabled" ${dl.enabled ? "checked" : ""} style="width:18px;height:18px;" />
            <span>${esc(a.demoLocEnable)}</span>
          </label>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
          <input class="input" id="dl-lat" type="number" step="0.000001" placeholder="${esc(a.dlLatPh)}" value="${dl.lat ?? ''}" />
          <input class="input" id="dl-lng" type="number" step="0.000001" placeholder="${esc(a.dlLngPh)}" value="${dl.lng ?? ''}" />
          <input class="input" id="dl-radius" type="number" min="50" max="2000" placeholder="${esc(a.dlRadiusPh)}" value="${dl.radiusM || 300}" />
          <input class="input" id="dl-label" placeholder="${esc(a.dlLabelPh)}" value="${esc(dl.label || '')}" />
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button class="btn btn-secondary" type="button" onclick="fillGpsInputs('dl-lat','dl-lng','dl-feedback')">${esc(a.getMyGpsBtn)}</button>
          <button class="btn btn-primary" type="submit">${esc(a.saveSettingsBtn)}</button>
          <span id="dl-feedback" style="font-size:12.5px;font-weight:600;color:var(--pine);"></span>
        </div>
      </form>
    </section>

    <section id="adm-reqs-card" class="card no-print" style="padding:22px;margin-top:20px;">
      <h2 style="font-size:20px;margin-bottom:12px;">${esc(a.visitReqsTitle)} (${visitReqs.length})</h2>
      ${visitReqs.length === 0 ? `<p style="font-size:13px;color:var(--ink-muted);margin:0;">${esc(a.visitReqsEmpty)}</p>` : `
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${visitReqs.map(vr => `
            <div style="padding:10px 12px;border:1px solid var(--border);border-radius:10px;font-size:13px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
              <div><strong>${esc(vr.placeName)}</strong> — ${esc(vr.visitorName)} (${esc(vr.contact)})</div>
              <div style="color:var(--ink-muted);">${esc(vr.preferredDate)} • ${esc(vr.groupSize)} ${esc(a.guestsUnit)} ${vr.note ? '• ' + esc(vr.note) : ''}</div>
            </div>
          `).join("")}
        </div>
      `}
    </section>

    <section id="adm-backup-card" class="card no-print" style="padding:22px;margin-top:20px;display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center;">
        <div>
          <h2 style="font-size:20px;">${esc(a.backupTitle)}</h2>
          <p style="font-size:13px;color:var(--ink-muted);margin:4px 0 0;">${esc(a.backupSub)}</p>
        </div>
        <span class="pill pill-pine">${esc(a.backupSchemaLabel)} v${esc(bkData ? bkData.schemaVersion : 1)}</span>
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12.5px;color:var(--ink-muted);">
        <span><strong>${esc(a.backupUpdatedLabel)}:</strong> ${esc(bkData && bkData.updatedAt ? bkData.updatedAt.slice(0, 19).replace("T", " ") : "—")}</span>
        <span>•</span>
        <span><strong>${esc(a.backupCountLabel)}:</strong> ${esc(bkData ? bkData.backupCount : 0)} / ${esc(bkData ? bkData.maxBackups : 10)}</span>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <button class="btn btn-primary" type="button" onclick="downloadAdminBackup()">${esc(a.backupDownloadBtn)}</button>
        <label class="btn btn-secondary" style="cursor:pointer;">
          ${esc(a.backupRestoreBtn)}
          <input type="file" accept=".json,application/json" style="display:none;" onchange="restoreAdminBackup(this)" />
        </label>
        <span id="adm-backup-feedback" style="font-size:12.5px;font-weight:600;"></span>
      </div>
    </section>

    <section id="adm-add-card" class="card no-print" style="padding:22px;margin-top:20px;">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px;">
        <h2 style="font-size:20px;">${esc(a.addCardTitle)}</h2>
        ${cachedDeletedCount > 0 ? `<button class="btn btn-secondary" type="button" style="font-size:12.5px;" onclick="restoreBuiltInPlaces()">${esc(a.restoreBtn)} (${cachedDeletedCount})</button>` : ""}
      </div>
      <form onsubmit="createPlace(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%, 240px),1fr));gap:10px;">
        <input class="input" id="np-nameBg" placeholder="${esc(a.nameBgPh)}" required />
        <input class="input" id="np-nameEn" placeholder="${esc(a.nameEnPh)}" required />
        <select class="input" id="np-kind"><option value="landmark">${esc(a.kindLandmark)}</option><option value="event">${esc(a.kindEvent)}</option><option value="producer">${esc(a.kindProducer)}</option></select>
        <input class="input" id="np-slug" placeholder="${esc(a.slugPh)}" />
        <input class="input" id="np-addrBg" placeholder="${esc(a.addrBgPh)}" />
        <input class="input" id="np-descBg" placeholder="${esc(a.descBgPh)}" />
        <input class="input" id="np-hoursBg" placeholder="${esc(a.hoursBgPh)}" />
        <input class="input" id="np-phone" placeholder="${esc(a.phonePh)}" />
        <input class="input" id="np-bestBg" placeholder="${esc(a.bestBgPh)}" />
        <input class="input" id="np-bestEn" placeholder="${esc(a.bestEnPh)}" />
        <input class="input" id="np-imageUrl" placeholder="${esc(a.imgPlaceholder)}" />
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <input class="input" id="np-lat" type="number" step="0.0001" value="42.6210" style="width:100%;min-width:0;" required />
          <input class="input" id="np-lng" type="number" step="0.0001" value="25.3940" style="width:100%;min-width:0;" required />
        </div>
        <div style="grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button class="btn btn-primary" type="submit">${esc(a.addSubmitBtn)}</button>
          <button class="btn btn-secondary" type="button" onclick="fillGpsInputs('np-lat','np-lng','np-err')">${esc(a.myLocationBtn)}</button>
        </div>
      </form>
      <div id="np-err" style="color:var(--rose);font-size:13px;margin-top:8px;"></div>
    </section>

    <div class="no-print" style="margin-top:20px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center;">
      <input id="adm-qr-filter" class="input" style="width:min(100%, 380px);" placeholder="${esc(a.filterPlaques)}" value="${esc(adminFilterText)}" oninput="filterAdminPlaques(this.value)" />
    </div>

    <section class="admin-grid" style="margin-top:14px;">
      ${cachedQrItems.map((item, idx) => {
        const hay = (item.nameBg + " " + item.nameEn + " " + item.slug + " " + item.code).toLowerCase();
        const hidden = adminFilterText && !hay.includes(adminFilterText);
        return `
          <div id="plaque-${esc(item.slug)}" class="card qr-plaque" data-search="${esc(hay)}" style="padding:18px;display:${hidden ? 'none' : 'flex'};flex-direction:column;gap:10px;text-align:center;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <div style="display:flex;align-items:center;gap:6px;">
                <img src="${esc(getBadgeUrl(item))}" alt="" style="width:28px;height:28px;border-radius:999px;object-fit:cover;border:1.5px solid var(--border);background:#FDF6F0;" />
                <span class="pill pill-rose">${esc(item.code)}</span>
              </div>
              <span class="no-print" style="font-size:12px;color:var(--ink-muted);">${item.scanCount} ${esc(a.scansUnit)}</span>
            </div>
            <div class="qr-plaque-head">${esc(a.plaqueHead)}</div>
            <strong style="font-size:15px;line-height:1.3;">${esc(state.lang === 'bg' ? item.nameBg : (item.nameEn || item.nameBg))}</strong>
            <div class="qr-svg-box">${makeQrSvg(window.K365Bridge.getPublicWebOrigin() + item.scanPath)}</div>
            <div class="qr-plaque-foot">${esc(a.plaqueFoot)}</div>
            <div class="qr-preview no-print">${esc(item.scanPath)}</div>
            <div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
              <button class="btn btn-primary" style="padding:7px 11px;font-size:12px;" onclick="downloadPlaquePng(cachedQrItems[${idx}].slug, cachedQrItems[${idx}].nameBg, cachedQrItems[${idx}].addressBg, cachedQrItems[${idx}].code, cachedQrItems[${idx}].scanPath)">${esc(a.pngBtn)}</button>
              <button class="btn btn-secondary" style="padding:7px 11px;font-size:12px;" onclick="printSinglePlaque('${esc(item.slug)}')">${esc(a.printBtn)}</button>
              <button class="btn btn-secondary" style="padding:7px 11px;font-size:12px;" onclick="navigate('${item.scanPath}&adm=1')">${esc(a.testBtn)}</button>
              <button class="btn btn-secondary" style="padding:7px 10px;font-size:12px;" onclick="navigator.clipboard.writeText(window.K365Bridge.getPublicWebOrigin() + '${item.scanPath}');showToast(TEXT[state.lang].adm.copiedBtn,'ok');">${esc(a.copyBtn)}</button>
              <button class="btn btn-secondary" style="padding:7px 10px;font-size:12px;color:var(--royal);" onclick="openEditPlaceModal('${esc(item.placeId)}')">${esc(a.editBtn)}</button>
              <button class="btn btn-secondary" style="padding:7px 10px;font-size:12px;color:var(--rose);" onclick="deletePlace('${esc(item.placeId)}', cachedQrItems[${idx}].nameBg)">${esc(a.deleteBtn)}</button>
            </div>
          </div>
        `;
      }).join("")}
    </section>
  `;
}

async function submitVisitRequest(e, placeSlug) {
  e.preventDefault();
  const t = TEXT[state.lang];
  const fb = document.getElementById("vr-feedback");
  try {
    const res = await window.K365Store.apiFetch("/api/visit-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        placeSlug,
        visitorName: document.getElementById("vr-name").value.trim(),
        contact: document.getElementById("vr-contact").value.trim(),
        preferredDate: document.getElementById("vr-date").value,
        groupSize: Number(document.getElementById("vr-size").value || 1),
        note: document.getElementById("vr-note").value.trim(),
      })
    });
    const data = await res.json();
    if (!res.ok) {
      if (fb) { fb.style.color = "var(--rose)"; fb.textContent = data.error || "Error"; }
      return;
    }
    if (fb) { fb.style.color = "var(--pine)"; fb.textContent = "✓ " + t.requestSent; }
    e.target.reset();
  } catch {
    if (fb) { fb.style.color = "var(--rose)"; fb.textContent = t.networkFailToast; }
    showToast(t.networkFailToast, "err");
  }
}

async function deletePlace(id, label) {
  const a = TEXT[state.lang].adm;
  if (label && !confirm(a.confirmDeletePrefix + " „" + label + "“?")) return;
  try {
    const res = await window.K365Store.apiFetch("/api/admin/places/" + encodeURIComponent(id), { method: "DELETE" });
    if (res.ok) {
      await loadState(true);
      showToast(a.deletedOk, "ok");
      render();
    } else {
      showToast(a.saveErrMsg, "err");
    }
  } catch {
    showToast(TEXT[state.lang].networkFailToast, "err");
  }
}

async function submitLogin(e) {
  e.preventDefault();
  try {
    const res = await window.K365Store.apiFetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: document.getElementById("adm-email").value, password: document.getElementById("adm-pass").value })
    });
    if (!res.ok) {
      document.getElementById("adm-err").textContent = TEXT[state.lang].adm.loginInvalid;
      return;
    }
    const data = await res.json();
    if (data && data.adminToken) {
      window.K365Store.setAdminToken(data.adminToken);
    }
    await loadState(true);
    state.adminAuthenticated = true;
    render();
  } catch {
    document.getElementById("adm-err").textContent = TEXT[state.lang].networkFailToast;
    showToast(TEXT[state.lang].networkFailToast, "err");
  }
}

async function logoutAdmin() {
  try {
    await window.K365Store.apiFetch("/api/admin/logout", { method: "POST" });
  } catch {
    // clear local token even if network fails
  }
  window.K365Store.setAdminToken("");
  state.adminAuthenticated = false;
  await loadState(true).catch(() => {});
  render();
}

async function createPlace(e) {
  e.preventDefault();
  const a = TEXT[state.lang].adm;
  try {
    const res = await window.K365Store.apiFetch("/api/admin/places", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: document.getElementById("np-slug").value,
        kind: document.getElementById("np-kind").value,
        nameBg: document.getElementById("np-nameBg").value,
        nameEn: document.getElementById("np-nameEn").value,
        addressBg: document.getElementById("np-addrBg")?.value || "",
        shortDescBg: document.getElementById("np-descBg")?.value || "",
        workingHoursBg: document.getElementById("np-hoursBg")?.value || "",
        phone: document.getElementById("np-phone")?.value || "",
        imageUrl: document.getElementById("np-imageUrl")?.value || "",
        bestTimeBg: document.getElementById("np-bestBg").value,
        bestTimeEn: document.getElementById("np-bestEn").value,
        lat: Number(document.getElementById("np-lat").value),
        lng: Number(document.getElementById("np-lng").value),
      })
    });
    const data = await res.json();
    if (!res.ok) {
      document.getElementById("np-err").textContent = data.error || "Error";
      showToast(data.error || "Error", "err");
      return;
    }
    await loadState(true);
    showToast(a.addedOk, "ok");
    render();
  } catch {
    document.getElementById("np-err").textContent = TEXT[state.lang].networkFailToast;
    showToast(TEXT[state.lang].networkFailToast, "err");
  }
}

async function tryGetCoords() {
  const res = await window.K365Bridge.getCurrentPosition({ enableHighAccuracy: true, timeout: 6200, maximumAge: 30000 });
  return res.ok ? res.coords : null;
}

let lastStampBanner = null;
function normPath(p) {
  let s = String(p || "/");
  while (s.length > 1 && s.endsWith("/")) s = s.slice(0, -1);
  return s;
}
async function requestChallenge(slug) {
  const chRes = await window.K365Store.apiFetch("/api/stamps/challenge", {
    method: "POST",
    retryOnWake: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug })
  });
  if (!chRes.ok) return "";
  const chData = await chRes.json();
  return chData.challenge || "";
}
async function submitStampVerify(payload) {
  const res = await window.K365Store.apiFetch("/api/stamps/verify", {
    method: "POST",
    retryOnWake: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  return { res, data };
}
async function handleRoute() {
  stopQrScanner();
  const url = new URL(location.href);
  const pathname = normPath(url.pathname);
  const checkinSlug = url.searchParams.get("checkin");
  const checkinToken = url.searchParams.get("t");
  const legacyStampToken = pathname.startsWith("/places/") ? url.searchParams.get("stamp") : null;
  const targetSlug = checkinSlug || (legacyStampToken ? pathname.replace("/places/", "") : null);
  const targetToken = checkinToken || legacyStampToken;

  if (targetSlug && targetToken) {
    renderNav("/passport");
    window.K365Store.warmServer();
    const rootEl = document.getElementById("app");
    if (rootEl) {
      rootEl.innerHTML = `<section class="card" style="padding:28px;max-width:520px;margin:28px auto;text-align:center;"><div style="font-size:16px;font-weight:700;">${esc(TEXT[state.lang].qrVerifying)}</div></section>`;
    }
    const retryPath = "/passport?checkin=" + encodeURIComponent(targetSlug) + "&t=" + encodeURIComponent(targetToken);
    try {
      let challenge = "";
      try { challenge = await requestChallenge(targetSlug); } catch {}
      const coords = state.strictGpsMode ? await tryGetCoords() : null;
      const isAdminTestClick = Boolean(state.adminAuthenticated && url.searchParams.get("adm") === "1");
      const payload = { slug: targetSlug, token: targetToken, challenge, adminTest: isAdminTestClick };
      if (coords) {
        payload.lat = coords.lat;
        payload.lng = coords.lng;
        if (coords.accuracy != null) payload.accuracy = coords.accuracy;
      }
      let { res, data } = await submitStampVerify(payload);
      // Silent automatic single retry if 90s challenge expired during slow GPS/wake
      if (!res.ok && data && data.reason === "challenge_invalid" && !isAdminTestClick) {
        const freshChallenge = await requestChallenge(targetSlug).catch(() => "");
        if (freshChallenge) {
          payload.challenge = freshChallenge;
          const retryOut = await submitStampVerify(payload);
          res = retryOut.res;
          data = retryOut.data;
        }
      }
      const placeObj = state.places.find(x => x.slug === targetSlug);
      const placeName = placeObj ? tObj(placeObj, "nameBg", "nameEn") : targetSlug;
      if (res.ok && data.valid) {
        if (data.passportToken) window.K365Store.setPassportToken(data.passportToken);
        if (Array.isArray(data.passport)) state.passport = data.passport;
        if (!data.already) {
          window.K365Bridge.secureSet(PROFILE_BADGE_KEY, targetSlug);
          window.K365Bridge.hapticTick();
        }
        lastStampBanner = {
          status: data.already ? "already" : "unlocked",
          slug: targetSlug,
          placeName,
          badgeUrl: getBadgeUrl(placeObj),
          gpsVerified: Boolean(data.gpsVerified),
          distanceM: data.distanceM,
        };
        await loadState(true).catch(() => {});
      } else {
        lastStampBanner = {
          status: ["too_far", "gps_required", "accuracy_too_low", "impossible_travel", "challenge_invalid"].includes(data.reason) ? data.reason : "invalid",
          placeName,
          distanceM: data.distanceM,
          maxMeters: data.maxMeters,
        };
      }
      history.replaceState({}, "", "/passport");
    } catch (err) {
      window.K365Bridge.recordDiagnostic("handleRouteCheckin", err);
      lastStampBanner = { status: "network_error", retryPath };
      history.replaceState({}, "", "/passport");
    }
  } else {
    lastStampBanner = null;
  }
  await render();
}

function renderFatalBoundary(diagEntry) {
  const t = TEXT[state.lang] || TEXT.bg;
  const root = document.getElementById("app");
  if (!root) return;
  const diagId = diagEntry ? diagEntry.id : "K365-ERR";
  root.innerHTML = `
    <section class="error-boundary-card">
      <h2 style="font-size:22px;color:var(--rose);">${esc(t.errTitle)}</h2>
      <p style="font-size:14px;color:var(--ink-muted);margin:0;">${esc(t.errBody)}</p>
      <div style="font-size:12px;color:var(--ink-muted);font-family:monospace;">ID: ${esc(diagId)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary" onclick="location.reload()">${esc(t.errReload)}</button>
        <button class="btn btn-secondary" onclick="window.K365Store.clearDisposableCache();location.reload();">${esc(t.errClearCache)}</button>
        <button class="btn btn-secondary" onclick="navigator.clipboard&&navigator.clipboard.writeText('${esc(diagId)}');showToast('${esc(t.errCopiedDiag)}','ok');">${esc(t.errCopyDiag)}</button>
      </div>
    </section>
  `;
}

async function render() {
  try {
    destroyMaps();
    const pathname = normPath(location.pathname);
    renderNav(pathname);
    window.K365Store.renderConnBanner();
    const root = document.getElementById("app");
    if (pathname === "/map") {
      root.innerHTML = renderMap();
      requestAnimationFrame(() => initMainLeafletMap());
    } else if (pathname === "/routes") {
      root.innerHTML = renderRoutes();
      requestAnimationFrame(() => initRoutesLeafletMap());
    } else if (pathname === "/passport") {
      root.innerHTML = renderPassport();
    } else if (pathname.startsWith("/places/")) {
      const slug = pathname.replace("/places/", "");
      root.innerHTML = renderPlaceDetail(slug, null);
      const placeObj = state.places.find(x => x.slug === slug);
      requestAnimationFrame(() => initDetailLeafletMap(placeObj));
    } else if (pathname.startsWith("/admin")) {
      root.innerHTML = await renderAdmin();
    } else {
      root.innerHTML = renderDiscover();
    }
  } catch (err) {
    const diag = window.K365Bridge.recordDiagnostic("render", err);
    renderFatalBoundary(diag);
  }
}

window.addEventListener("error", (ev) => {
  window.K365Bridge.recordDiagnostic("window.error", ev.error || ev.message);
});
window.addEventListener("unhandledrejection", (ev) => {
  window.K365Bridge.recordDiagnostic("unhandledrejection", ev.reason);
});

if (!window.K365Bridge.isNative() && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

// Links that open the installed app: QR check-ins, plus shared place, map, routes and passport pages.
function parseAppLink(raw) {
  const checkIn = parseScannedQr(raw);
  if (checkIn) return checkIn;
  try {
    const origin = window.K365Bridge.getPublicWebOrigin();
    const u = new URL(String(raw || "").trim().replace(/^kazanlak365:\/\//i, origin + "/"));
    if (u.origin !== origin && u.origin !== location.origin) return null;
    const p = normPath(u.pathname);
    if (/^\/places\/[\w-]+$/.test(p) || ["/", "/map", "/routes", "/passport"].includes(p)) return p;
  } catch {}
  return null;
}

window.handleNativeDeepLink = (rawUrl) => {
  const target = parseAppLink(rawUrl);
  if (target) navigate(target);
};

const UPDATE_TEXT = {
  bg: {
    title: "Налична е нова версия",
    body: (v) => `Казанлък 365 ${v} е готова за инсталиране. Приложението ще се рестартира.`,
    install: "Инсталирай и рестартирай",
    later: "По-късно",
    installing: "Изтегляне и инсталиране…",
    failed: "Обновяването не бе успешно. Опитайте отново по-късно.",
  },
  en: {
    title: "A new version is available",
    body: (v) => `Kazanlak 365 ${v} is ready to install. The app will restart.`,
    install: "Install & restart",
    later: "Later",
    installing: "Downloading and installing…",
    failed: "Update failed. Please try again later.",
  },
};
const UPDATE_DISMISS_KEY = "k365_update_dismissed";

async function promptDesktopUpdate() {
  const platform = window.K365Bridge.getPlatform();
  if (!window.K365Bridge.isNative() || !["windows", "macos", "linux"].includes(platform)) return;
  const res = await window.K365Bridge.checkAppUpdate();
  if (!res || !res.available || !res.version) return;
  try {
    if (sessionStorage.getItem(UPDATE_DISMISS_KEY) === res.version) return;
  } catch {}
  const u = UPDATE_TEXT[state.lang] || UPDATE_TEXT.bg;
  const card = document.createElement("div");
  card.className = "update-card";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-live", "polite");
  card.innerHTML = `<strong>${esc(u.title)}</strong><p>${esc(u.body(res.version))}</p>
    <div class="update-actions">
      <button class="btn btn-secondary" data-act="later">${esc(u.later)}</button>
      <button class="btn btn-primary" data-act="install">${esc(u.install)}</button>
    </div>`;
  card.querySelector('[data-act="later"]').onclick = () => {
    try { sessionStorage.setItem(UPDATE_DISMISS_KEY, res.version); } catch {}
    card.remove();
  };
  card.querySelector('[data-act="install"]').onclick = async (ev) => {
    ev.currentTarget.disabled = true;
    card.querySelector("p").textContent = u.installing;
    const out = await window.K365Bridge.installAppUpdate();
    if (!out.ok) {
      card.remove();
      showToast(u.failed, "err");
    }
  };
  document.body.appendChild(card);
}

window.K365Bridge.initNative()
  .then(() => {
    const savedLang = window.K365Bridge.secureGet(LANG_KEY);
    if (savedLang === "bg" || savedLang === "en") state.lang = savedLang;
    return loadState();
  })
  .then(() => handleRoute())
  .then(() => {
    setTimeout(() => {
      promptDesktopUpdate().catch((err) => window.K365Bridge.recordDiagnostic("updatePrompt", err));
    }, 4000);
  })
  .catch((err) => {
    const diag = window.K365Bridge.recordDiagnostic("boot", err);
    renderFatalBoundary(diag);
  });
