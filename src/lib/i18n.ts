export type Locale = "en" | "th";

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE_NAME = "movie-diary-locale";

export function normalizeLocale(raw?: string | null): Locale {
  return raw?.trim().toLowerCase() === "th" ? "th" : "en";
}

export interface Dictionary {
  nav: {
    brand: string;
    diary: string;
    explore: string;
    watchlist: string;
    stats: string;
    settings: string;
    tmdbAttribution: string;
    tagline: string;
  };
  profileMenu: {
    profileMenu: string;
    profileSettings: string;
    appSettings: string;
    darkMode: string;
    lightMode: string;
    languageLabel: string;
    switchToThai: string;
    switchToEnglish: string;
    signOut: string;
    account: string;
  };
  home: {
    title: string;
    subtitle: string;
    logMovie: string;
    onThisDay: string;
    yearAgo: string;
    yearsAgo: string;
    searchLabel: string;
    searchPlaceholder: string;
    searchBtn: string;
    yearLabel: string;
    allYears: string;
    genreLabel: string;
    allGenres: string;
    minScore: string;
    maxScore: string;
    higherBy: string;
    anyone: string;
    me: string;
    otherMember: string;
    tie: string;
    clearFilters: string;
    filtersButton: string;
    filtersHeading: string;
    gridView: string;
    listView: string;
    showingFilms: (shown: number, total: number) => string;
    noEntriesFilteredTitle: string;
    noEntriesFilteredDesc: string;
    noEntriesEmptyTitle: string;
    noEntriesEmptyDesc: string;
    emptyCta: string;
    previous: string;
    next: string;
    pageOf: (page: number, totalPages: number) => string;
    unknownDate: string;
  };
  entryCard: {
    hidden: string;
    member1: string;
    member2: string;
    seriesBadge: string;
  };
  entryDetail: {
    backToDiary: string;
    edit: string;
    delete: string;
    synopsis: string;
    watchedOn: string;
    where: string;
    occasion: string;
    notRatedYet: string;
    waitingForRating: string;
    hiddenUntilYouRate: string;
    together: string;
    avg: string;
    soFar: string;
    exactAgreement: string;
    ptDifference: string;
    rateToReveal: string;
    waitingForSecondRating: string;
    noScoresYet: string;
    sharedMemory: string;
    noSharedNote: string;
    myPersonalNote: string;
    othersNote: (name: string) => string;
    hiddenNotePrompt: string;
    noPersonalNoteYet: string;
    noPersonalNoteAddedYet: string;
    memoriesAndPhotos: string;
    noPhotosAdded: string;
    min: string;
    youFallback: string;
    coViewerFallback: string;
  };
  ratingForm: {
    rateNow: string;
    editYourRating: string;
    editMyRating: string;
    close: string;
    revisePrompt: string;
    blindPrompt: string;
    regularPrompt: string;
    yourScore: string;
    yourPersonalNote: string;
    notePlaceholder: string;
    saveMyRating: string;
    updateMyRating: string;
    ratingSaved: string;
    chooseScoreError: string;
    rateZeroLabel: (max: number) => string;
    rateScoreLabel: (score: string, max: number) => string;
    decreaseLabel: string;
    increaseLabel: string;
    clear: string;
  };
  entryForm: {
    logTitle: string;
    logSubtitle: string;
    editTitle: string;
    editSubtitle: string;
    step1Title: string;
    step1Desc: string;
    searchPlaceholder: string;
    searchBtn: string;
    searching: string;
    enterManually: string;
    manualModeNotice: string;
    selectedFilm: string;
    changeFilm: string;
    movieTitleLabel: string;
    yearLabel: string;
    runtimeLabel: string;
    genresLabel: string;
    overviewLabel: string;
    overviewPlaceholder: string;
    customPosterLabel: string;
    customPosterDesc: string;
    step2Title: string;
    watchedOnLabel: string;
    watchedWhereLabel: string;
    watchedWherePlaceholder: string;
    occasionLabel: string;
    occasionPlaceholder: string;
    sharedNoteLabel: string;
    sharedNotePlaceholder: string;
    blindRatingLabel: string;
    blindRatingDesc: string;
    step3Title: string;
    step3Desc: string;
    step4Title: string;
    step4Desc: string;
    saveEntry: string;
    saveChanges: string;
    saving: string;
    cancel: string;
    noTmdbResults: string;
    deleteEntryTitle: string;
    deleteEntryDesc: string;
    confirmDelete: string;
    deleting: string;
    synopsisPrefix: string;
  };
  watchlist: {
    title: string;
    subtitle: string;
    filmSingular: string;
    filmPlural: string;
    addTitle: string;
    addDesc: string;
    searchPlaceholder: string;
    noteLabel: string;
    notePlaceholder: string;
    addToWatchlist: string;
    adding: string;
    addedBy: string;
    markAsWatched: string;
    remove: string;
    emptyTitle: string;
    emptyDesc: string;
  };
  settings: {
    title: string;
    subtitle: string;
    profileTab: string;
    appTab: string;
    profileTitle: string;
    profileDesc: string;
    displayName: string;
    avatarLabel: string;
    avatarDesc: string;
    removePhoto: string;
    accentColor: string;
    saveProfile: string;
    saving: string;
    profileSaved: string;
    accountTitle: string;
    accountDesc: string;
    emailLabel: string;
    accountNameLabel: string;
    accountNamePlaceholder: string;
    accountNameDesc: string;
    accountNameInvalid: string;
    saveAccountName: string;
    accountNameSaved: string;
    accountNameTaken: string;
    accountNameNotSet: string;
    allowlistedSession: string;
    signOut: string;
    changePasswordTitle: string;
    changePasswordDesc: string;
    currentPasswordLabel: string;
    newPasswordLabel: string;
    confirmPasswordLabel: string;
    updatePasswordBtn: string;
    updatingPassword: string;
    passwordUpdated: string;
    passwordMismatch: string;
    passwordTooShort: string;
    passwordTooLong: string;
    passwordSameAsCurrent: string;
    incorrectCurrentPassword: string;
    languageTitle: string;
    languageDesc: string;
    appearanceTitle: string;
    appearanceDesc: string;
    light: string;
    dark: string;
    system: string;
    exportTitle: string;
    exportDesc: string;
    exportJson: string;
    exportCsv: string;
  };
  stats: {
    title: string;
    subtitle: string;
    backToDiary: string;
    viewRecap: (year: number) => string;
    totalMovies: string;
    hoursWatched: string;
    totalMinutes: (mins: string) => string;
    tasteMatch: string;
    withinOnePt: string;
    rateSameToCalc: string;
    averageScores: string;
    moviesPerMonth: string;
    monthlyRhythm: string;
    favoriteGenres: string;
    mostWatchedGenres: string;
    topTogether: string;
    topTogetherDesc: string;
    biggestDisagreements: string;
    biggestDisagreementsDesc: string;
    favoritePlaces: string;
    favoritePlacesDesc: string;
    emptyTitle: string;
    emptyDesc: string;
    filmsCount: (count: number) => string;
    avgPrefix: string;
  };
  recap: {
    title: (year: number) => string;
    subtitle: (year: number) => string;
    viewAllTimeStats: string;
    filmsWatched: string;
    hoursTogether: string;
    tasteMatch: string;
    averageScores: string;
    topPick: string;
    combinedScore: (score: string) => string;
    crownFavorite: string;
    firstScreening: string;
    lastScreening: string;
    busiestMonth: string;
    screenings: (count: number) => string;
    topOfYear: (year: number) => string;
  };
  login: {
    title: string;
    subtitle: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    forgotPasswordLink: string;
    signIn: string;
    signingIn: string;
  };
  forgotPassword: {
    title: string;
    subtitle: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    sendResetLink: string;
    sending: string;
    sentMessage: string;
    backToLogin: string;
    expiredLinkError: string;
  };
  resetPassword: {
    title: string;
    subtitle: (email: string) => string;
    newPasswordLabel: string;
    confirmPasswordLabel: string;
    saveNewPassword: string;
    saving: string;
    successMessage: string;
    goToDiary: string;
  };
  explore: {
    title: string;
    subtitle: string;
    mediaAll: string;
    mediaMovies: string;
    mediaSeries: string;
    seriesBadge: string;
    trending: string;
    nowPlaying: string;
    topRated: string;
    upcoming: string;
    searchPlaceholder: string;
    searchBtn: string;
    clearSearch: string;
    allGenres: string;
    sortLabel: string;
    sortPopular: string;
    sortTopRated: string;
    sortNewest: string;
    watchedBadge: string;
    addWatchlist: string;
    addingWatchlist: string;
    inWatchlist: string;
    logMovie: string;
    detailsFor: (title: string) => string;
    noSynopsis: string;
    loadMore: string;
    loading: string;
    emptyTitle: string;
    emptyDesc: string;
    unavailableError: string;
    addedToWatchlistToast: (title: string) => string;
  };
  crop: {
    title: string;
    desc: string;
    aspect: string;
    originalAspect: string;
    zoom: string;
    maxSize: string;
    originalSize: string;
    uploadOriginal: string;
    applyUpload: string;
  };
}

const en: Dictionary = {
  nav: {
    brand: "Movie Diary",
    diary: "Diary",
    explore: "Explore",
    watchlist: "Watchlist",
    stats: "Stats",
    settings: "Settings",
    tmdbAttribution:
      "This product uses the TMDB API but is not endorsed or certified by TMDB.",
    tagline: "Private Cinema Journal",
  },
  profileMenu: {
    profileMenu: "Profile menu",
    profileSettings: "Profile Settings",
    appSettings: "App Settings",
    darkMode: "Dark Mode",
    lightMode: "Light Mode",
    languageLabel: "Language",
    switchToThai: "ภาษาไทย (TH)",
    switchToEnglish: "English (EN)",
    signOut: "Sign Out",
    account: "Account",
  },
  home: {
    title: "Movie Diary",
    subtitle: "A private cinema journal for the films we watch together.",
    logMovie: "+ Log a movie",
    onThisDay: "On this day",
    yearAgo: "1 year ago",
    yearsAgo: "years ago",
    searchLabel: "Search movies",
    searchPlaceholder: "Search by film title...",
    searchBtn: "Search",
    yearLabel: "Watched year",
    allYears: "All years",
    genreLabel: "Genre",
    allGenres: "All genres",
    minScore: "Min score",
    maxScore: "Max score",
    higherBy: "Who rated higher",
    anyone: "Anyone",
    me: "Me",
    otherMember: "Other member",
    tie: "Exact tie",
    clearFilters: "Clear filters",
    filtersButton: "Filters",
    filtersHeading: "Filter diary",
    gridView: "Grid view",
    listView: "List view",
    showingFilms: (shown, total) =>
      `Showing ${shown} of ${total} ${total === 1 ? "film" : "films"}`,
    noEntriesFilteredTitle: "No matching movies found",
    noEntriesFilteredDesc:
      "No screenings match your active search or filters.",
    noEntriesEmptyTitle: "No movies logged yet",
    noEntriesEmptyDesc:
      "Start your private cinema journal by logging the next film you watch together, along with where you watched it and your ratings.",
    emptyCta: "Log your first movie",
    previous: "Previous",
    next: "Next",
    pageOf: (page, totalPages) => `Page ${page} of ${totalPages}`,
    unknownDate: "Unknown Date",
  },
  entryCard: {
    hidden: "Hidden",
    member1: "Member 1",
    member2: "Member 2",
    seriesBadge: "Series",
  },
  entryDetail: {
    backToDiary: "Back to diary",
    edit: "Edit",
    delete: "Delete",
    synopsis: "Synopsis",
    watchedOn: "Watched on",
    where: "Where",
    occasion: "Occasion",
    notRatedYet: "Not rated yet",
    waitingForRating: "Waiting for rating",
    hiddenUntilYouRate: "Hidden until you rate",
    together: "Together",
    avg: "avg",
    soFar: "so far",
    exactAgreement: "Exact agreement!",
    ptDifference: "pt difference",
    rateToReveal: "Rate to reveal combined score.",
    waitingForSecondRating: "Waiting for second rating",
    noScoresYet: "No scores yet",
    sharedMemory: "Shared memory",
    noSharedNote: "No shared memory was recorded for this screening.",
    myPersonalNote: "My personal note",
    othersNote: (name) => `${name}'s note`,
    hiddenNotePrompt:
      "Hidden until you submit your own rating for this entry.",
    noPersonalNoteYet: "No personal note yet.",
    noPersonalNoteAddedYet: "No personal note added yet.",
    memoriesAndPhotos: "Memories & photos",
    noPhotosAdded: "No photos added for this screening yet.",
    min: "min",
    youFallback: "You",
    coViewerFallback: "Co-viewer",
  },
  ratingForm: {
    rateNow: "Rate now",
    editYourRating: "Edit your rating",
    editMyRating: "Edit my rating",
    close: "Close",
    revisePrompt: "Want to revise your score or personal thoughts?",
    blindPrompt:
      "Submit your rating to unlock and reveal each other's score and note.",
    regularPrompt: "Your score and personal note are saved under your own profile.",
    yourScore: "Your score",
    yourPersonalNote: "Your personal note",
    notePlaceholder: "Share what worked or didn't work for you...",
    saveMyRating: "Save my rating",
    updateMyRating: "Update my rating",
    ratingSaved: "Your rating has been saved.",
    chooseScoreError: "Please choose a rating score.",
    rateZeroLabel: (max) => `Rate 0.0 out of ${max}`,
    rateScoreLabel: (score, max) => `Rate ${score} out of ${max}`,
    decreaseLabel: "Decrease rating (-)",
    increaseLabel: "Increase rating (+)",
    clear: "Clear",
  },
  entryForm: {
    logTitle: "Log a movie",
    logSubtitle: "Record when you watched it, where you were, and your ratings.",
    editTitle: "Edit entry",
    editSubtitle: "Update watch details, shared memories, and photos.",
    step1Title: "1. Choose the film",
    step1Desc: "Search TMDB for poster & runtime, or enter the film manually.",
    searchPlaceholder: "Search movie title (e.g. In the Mood for Love)...",
    searchBtn: "Search",
    searching: "Searching...",
    enterManually: "Enter manually",
    manualModeNotice:
      "Manual entry mode — fill in the film details below.",
    selectedFilm: "Selected film",
    changeFilm: "Change film",
    movieTitleLabel: "Movie title",
    yearLabel: "Release year",
    runtimeLabel: "Runtime (minutes)",
    genresLabel: "Genres (comma separated)",
    overviewLabel: "Synopsis / Overview",
    overviewPlaceholder: "Brief plot summary...",
    customPosterLabel: "Custom poster (optional)",
    customPosterDesc: "Upload a private poster image if not using TMDB.",
    step2Title: "2. Screening details",
    watchedOnLabel: "Watched on",
    watchedWhereLabel: "Where",
    watchedWherePlaceholder: "Living room, House Samyan...",
    occasionLabel: "Occasion",
    occasionPlaceholder: "Friday film night, Birthday...",
    sharedNoteLabel: "Shared memory",
    sharedNotePlaceholder: "Write a shared memory about this screening...",
    blindRatingLabel: "Blind rating",
    blindRatingDesc:
      "Hide each other's score and note until you both submit a rating.",
    step3Title: "3. Memories & photos (optional)",
    step3Desc: "Add up to 5 private photos from the screening.",
    step4Title: "4. Your rating (optional)",
    step4Desc: "Rate now or leave blank and score it after discussing.",
    saveEntry: "Save entry",
    saveChanges: "Save changes",
    saving: "Saving...",
    cancel: "Cancel",
    noTmdbResults: "No matching films found on TMDB.",
    deleteEntryTitle: "Delete this diary entry?",
    deleteEntryDesc:
      "This permanently deletes the entry along with all ratings and notes. This action cannot be undone.",
    confirmDelete: "Delete entry",
    deleting: "Deleting...",
    synopsisPrefix: "Synopsis",
  },
  watchlist: {
    title: "Watchlist",
    subtitle:
      "Films you both want to watch next — mark any item watched in one tap.",
    filmSingular: "film",
    filmPlural: "films",
    addTitle: "Add a film to watch together",
    addDesc: "Search TMDB or add a movie manually to your shared queue.",
    searchPlaceholder: "Search movie title to add...",
    noteLabel: "Why watch this? (optional)",
    notePlaceholder: "Saw the trailer, friend recommended...",
    addToWatchlist: "Add to watchlist",
    adding: "Adding...",
    addedBy: "Added by",
    markAsWatched: "Mark as watched",
    remove: "Remove",
    emptyTitle: "Your shared watchlist is empty",
    emptyDesc:
      "Search for a film above or add one manually to queue it up for your next movie night.",
  },
  settings: {
    title: "Settings",
    subtitle:
      "Manage your profile identity separately from your app appearance and archive exports.",
    profileTab: "Profile",
    appTab: "App Settings",
    profileTitle: "Profile",
    profileDesc:
      "Customize your photo, name, and accent color shown beside your ratings and stats.",
    displayName: "Display name",
    avatarLabel: "Profile picture",
    avatarDesc: "Upload a custom portrait photo shown beside your ratings.",
    removePhoto: "Remove photo",
    accentColor: "Accent color",
    saveProfile: "Save profile",
    saving: "Saving...",
    profileSaved: "Profile updated.",
    accountTitle: "Account",
    accountDesc: "Signed in to your private two-person Movie Diary.",
    emailLabel: "Email",
    accountNameLabel: "Account name",
    accountNamePlaceholder: "e.g. tnk",
    accountNameDesc:
      "Used to sign in instead of email (2–40 characters: letters, numbers, ., _, -). Separate from your display name.",
    accountNameInvalid:
      "Account name must be 2–40 characters using only letters, numbers, ., _, or -.",
    saveAccountName: "Save account name",
    accountNameSaved: "Account name updated.",
    accountNameTaken: "This account name is already taken.",
    accountNameNotSet: "Not set yet",
    allowlistedSession: "Allowlisted account session",
    signOut: "Sign out",
    changePasswordTitle: "Password",
    changePasswordDesc:
      "Update your sign-in password. Enter your current password first to confirm.",
    currentPasswordLabel: "Current password",
    newPasswordLabel: "New password",
    confirmPasswordLabel: "Confirm new password",
    updatePasswordBtn: "Update password",
    updatingPassword: "Updating...",
    passwordUpdated: "Password updated.",
    passwordMismatch: "New passwords do not match.",
    passwordTooShort: "Password must be at least 8 characters.",
    passwordTooLong: "Password must be 128 characters or fewer.",
    passwordSameAsCurrent:
      "New password must be different from your current password.",
    incorrectCurrentPassword: "Current password is incorrect.",
    languageTitle: "Language",
    languageDesc:
      "Switch the interface and TMDB movie search/synopsis language between English and Thai.",
    appearanceTitle: "Appearance",
    appearanceDesc:
      "Choose between warm cream paper, cozy cinema dark mode, or your device's system setting.",
    light: "Light",
    dark: "Dark",
    system: "System",
    exportTitle: "Data Export",
    exportDesc:
      "Download a complete copy of your diary entries and watchlist at any time. Hidden blind ratings remain redacted until you submit your own score.",
    exportJson: "Export JSON",
    exportCsv: "Export CSV",
  },
  stats: {
    title: "Diary Stats",
    subtitle: "Totals, averages, cadence charts, and your shared top 10.",
    backToDiary: "Back to diary",
    viewRecap: (year) => `${year} Recap`,
    totalMovies: "Total Movies",
    hoursWatched: "Hours Watched",
    totalMinutes: (mins) => `${mins} total minutes`,
    tasteMatch: "Taste Match",
    withinOnePt: "Both scores within 1.0 point",
    rateSameToCalc: "Rate the same film together to calculate",
    averageScores: "Average Scores",
    moviesPerMonth: "Movies per Month",
    monthlyRhythm: "Your screening rhythm over time",
    favoriteGenres: "Favorite Genres",
    mostWatchedGenres: "Most-watched genres in your shared diary",
    topTogether: "Top 10 Together",
    topTogetherDesc: "Highest-rated films by combined visible score",
    biggestDisagreements: "Biggest Disagreements",
    biggestDisagreementsDesc: "Films where your ratings drifted furthest apart",
    favoritePlaces: "Favorite Screening Places",
    favoritePlacesDesc: "Where you watched the most films",
    emptyTitle: "No diary entries yet",
    emptyDesc: "Log your first screening to unlock stats and charts.",
    filmsCount: (count) => `${count} ${count === 1 ? "film" : "films"}`,
    avgPrefix: "Avg",
  },
  recap: {
    title: (year) => `${year} in Film`,
    subtitle: (year) =>
      `Your shared screening recap, top picks, and highlights from ${year}.`,
    viewAllTimeStats: "View all-time stats",
    filmsWatched: "Films Watched",
    hoursTogether: "Hours Together",
    tasteMatch: "Taste Match",
    averageScores: "Average Scores",
    topPick: "Top Pick",
    combinedScore: (score) => `Combined score ${score}`,
    crownFavorite: "Score a film to crown a favorite",
    firstScreening: "First Screening",
    lastScreening: "Last Screening",
    busiestMonth: "Busiest Month",
    screenings: (count) => `${count} ${count === 1 ? "screening" : "screenings"}`,
    topOfYear: (year) => `Top 10 of ${year}`,
  },
  login: {
    title: "Movie Diary",
    subtitle: "Private cinema journal for two. Sign in to continue.",
    identifierLabel: "Account name / Username or Email",
    identifierPlaceholder: "account name or you@example.com",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    forgotPasswordLink: "Forgot password?",
    signIn: "Sign in",
    signingIn: "Signing in...",
  },
  forgotPassword: {
    title: "Reset your password",
    subtitle:
      "Enter your account name or email and we will send a recovery link to your inbox.",
    identifierLabel: "Account name / Username or Email",
    identifierPlaceholder: "account name or you@example.com",
    sendResetLink: "Send reset link",
    sending: "Sending...",
    sentMessage:
      "If an allowlisted account matches, we sent a password reset link to its email inbox.",
    backToLogin: "Back to sign in",
    expiredLinkError:
      "That reset link is invalid or has expired. Please request a new one.",
  },
  resetPassword: {
    title: "Set a new password",
    subtitle: (email) => `Choose a new password for ${email}.`,
    newPasswordLabel: "New password",
    confirmPasswordLabel: "Confirm new password",
    saveNewPassword: "Save new password",
    saving: "Saving...",
    successMessage: "Password updated. Taking you back to your diary...",
    goToDiary: "Go to diary",
  },
  explore: {
    title: "Explore Movies",
    subtitle:
      "Browse trending films, series, theater releases, and genres — save to Watchlist or log a screening in one tap.",
    mediaAll: "All",
    mediaMovies: "Movies",
    mediaSeries: "Series",
    seriesBadge: "Series",
    trending: "Trending",
    nowPlaying: "Now Playing",
    topRated: "Top Rated",
    upcoming: "Upcoming",
    searchPlaceholder: "Search movies on TMDB...",
    searchBtn: "Search",
    clearSearch: "Clear",
    allGenres: "All genres",
    sortLabel: "Sort",
    sortPopular: "Most popular",
    sortTopRated: "Highest rated",
    sortNewest: "Newest",
    watchedBadge: "Watched",
    addWatchlist: "+ Watchlist",
    addingWatchlist: "Adding...",
    inWatchlist: "In Watchlist",
    logMovie: "Log movie",
    detailsFor: (title) => `Details for ${title}`,
    noSynopsis: "No synopsis available on TMDB yet.",
    loadMore: "Load more",
    loading: "Loading...",
    emptyTitle: "No matching movies found",
    emptyDesc: "Try switching categories, clearing the genre filter, or searching another title.",
    unavailableError: "Could not load movies from TMDB right now. Please try again.",
    addedToWatchlistToast: (title) => `Added "${title}" to your watchlist.`,
  },
  crop: {
    title: "Crop & resize image",
    desc: "Drag the preview or adjust zoom and size before uploading.",
    aspect: "Aspect",
    originalAspect: "Original",
    zoom: "Zoom",
    maxSize: "Max size",
    originalSize: "Original size",
    uploadOriginal: "Upload original",
    applyUpload: "Apply & upload",
  },
};

const th: Dictionary = {
  nav: {
    brand: "Movie Diary",
    diary: "ไดอารี่",
    explore: "สำรวจ",
    watchlist: "อยากดู",
    stats: "สถิติ",
    settings: "ตั้งค่า",
    tmdbAttribution:
      "ผลิตภัณฑ์นี้ใช้ TMDB API แต่ไม่ได้รับการรับรองหรือยืนยันโดย TMDB",
    tagline: "บันทึกดูหนังส่วนตัว",
  },
  profileMenu: {
    profileMenu: "เมนูโปรไฟล์",
    profileSettings: "ตั้งค่าโปรไฟล์",
    appSettings: "ตั้งค่าแอป",
    darkMode: "โหมดมืด",
    lightMode: "โหมดสว่าง",
    languageLabel: "ภาษา",
    switchToThai: "ภาษาไทย (TH)",
    switchToEnglish: "English (EN)",
    signOut: "ออกจากระบบ",
    account: "บัญชีผู้ใช้",
  },
  home: {
    title: "สมุดบันทึกหนัง",
    subtitle: "บันทึกความทรงจำและคะแนนหนังที่เราดูด้วยกัน",
    logMovie: "+ บันทึกหนัง",
    onThisDay: "วันนี้ในปีก่อน",
    yearAgo: "1 ปีที่แล้ว",
    yearsAgo: "ปีที่แล้ว",
    searchLabel: "ค้นหาหนัง",
    searchPlaceholder: "ค้นหาจากชื่อเรื่อง...",
    searchBtn: "ค้นหา",
    yearLabel: "ปีที่ดู",
    allYears: "ทุกปี",
    genreLabel: "แนวหนัง",
    allGenres: "ทุกแนว",
    minScore: "คะแนนต่ำสุด",
    maxScore: "คะแนนสูงสุด",
    higherBy: "ใครให้คะแนนสูงกว่า",
    anyone: "ทุกคน",
    me: "ฉัน",
    otherMember: "อีกคน",
    tie: "คะแนนเท่ากัน",
    clearFilters: "ล้างตัวกรอง",
    filtersButton: "ตัวกรอง",
    filtersHeading: "กรองไดอารี่",
    gridView: "มุมมองตาราง",
    listView: "มุมมองรายการ",
    showingFilms: (shown, total) => `แสดง ${shown} จากทั้งหมด ${total} เรื่อง`,
    noEntriesFilteredTitle: "ไม่พบหนังที่ตรงกับตัวกรอง",
    noEntriesFilteredDesc: "ลองปรับคำค้นหา ช่วงคะแนน หรือปีที่ดูใหม่ครับ",
    noEntriesEmptyTitle: "ยังไม่มีบันทึกหนังในไดอารี่",
    noEntriesEmptyDesc:
      "เริ่มบันทึกหนังเรื่องแรกที่ดูด้วยกัน พร้อมให้คะแนน รูปความทรงจำ และโน้ตสั้นๆ",
    emptyCta: "บันทึกหนังเรื่องแรก",
    previous: "ก่อนหน้า",
    next: "ถัดไป",
    pageOf: (page, totalPages) => `หน้า ${page} จาก ${totalPages}`,
    unknownDate: "ไม่ทราบวันที่",
  },
  entryCard: {
    hidden: "ซ่อนอยู่",
    member1: "คนที่ 1",
    member2: "คนที่ 2",
    seriesBadge: "ซีรีส์",
  },
  entryDetail: {
    backToDiary: "กลับไปหน้าไดอารี่",
    edit: "แก้ไข",
    delete: "ลบ",
    synopsis: "เรื่องย่อ",
    watchedOn: "วันที่ดู",
    where: "สถานที่ดู",
    occasion: "โอกาสพิเศษ",
    notRatedYet: "ยังไม่ได้ให้คะแนน",
    waitingForRating: "รอให้คะแนน",
    hiddenUntilYouRate: "ซ่อนไว้จนกว่าคุณจะให้คะแนน",
    together: "คะแนนรวม",
    avg: "เฉลี่ย",
    soFar: "ตอนนี้",
    exactAgreement: "ใจตรงกันเป๊ะ!",
    ptDifference: "ต่างกัน (คะแนน)",
    rateToReveal: "ให้คะแนนเพื่อเปิดดูคะแนนเฉลี่ย",
    waitingForSecondRating: "รอคะแนนจากอีกคน",
    noScoresYet: "ยังไม่มีคะแนน",
    sharedMemory: "ความทรงจำร่วมกัน",
    noSharedNote: "ยังไม่ได้เขียนความทรงจำร่วมกันสำหรับรอบนี้",
    myPersonalNote: "โน้ตส่วนตัวของฉัน",
    othersNote: (name) => `โน้ตของ ${name}`,
    hiddenNotePrompt: "ซ่อนไว้จนกว่าคุณจะให้คะแนนเรื่องนี้",
    noPersonalNoteYet: "ยังไม่มีโน้ตส่วนตัว",
    noPersonalNoteAddedYet: "ยังไม่ได้เพิ่มโน้ตส่วนตัว",
    memoriesAndPhotos: "รูปความทรงจำ",
    noPhotosAdded: "ยังไม่มีรูปภาพสำหรับเรื่องนี้",
    min: "นาที",
    youFallback: "ฉัน",
    coViewerFallback: "อีกคน",
  },
  ratingForm: {
    rateNow: "ให้คะแนนเลย",
    editYourRating: "แก้ไขคะแนนของคุณ",
    editMyRating: "แก้ไขคะแนนของฉัน",
    close: "ปิด",
    revisePrompt: "อยากปรับคะแนนหรือความรู้สึกส่วนตัวไหม?",
    blindPrompt: "ให้คะแนนของคุณเพื่อปลดล็อกดูคะแนนและโน้ตของอีกฝั่ง",
    regularPrompt: "คะแนนและโน้ตส่วนตัวจะบันทึกไว้ใต้โปรไฟล์ของคุณ",
    yourScore: "คะแนนของคุณ",
    yourPersonalNote: "โน้ตส่วนตัวของคุณ",
    notePlaceholder: "เล่าความรู้สึกว่าชอบหรือไม่ชอบตรงไหน...",
    saveMyRating: "บันทึกคะแนน",
    updateMyRating: "อัปเดตคะแนน",
    ratingSaved: "บันทึกคะแนนเรียบร้อยแล้ว",
    chooseScoreError: "กรุณาเลือกคะแนนก่อนบันทึก",
    rateZeroLabel: (max) => `ให้ 0.0 เต็ม ${max}`,
    rateScoreLabel: (score, max) => `ให้ ${score} เต็ม ${max}`,
    decreaseLabel: "ลดคะแนน (-)",
    increaseLabel: "เพิ่มคะแนน (+)",
    clear: "ล้าง",
  },
  entryForm: {
    logTitle: "บันทึกหนัง",
    logSubtitle: "จดวันที่ดู สถานที่ และให้คะแนนความประทับใจ",
    editTitle: "แก้ไขบันทึก",
    editSubtitle: "อัปเดตรายละเอียดการดู ความทรงจำ และรูปภาพ",
    step1Title: "1. ค้นหาหนัง",
    step1Desc: "ค้นหาจาก TMDB เพื่อดึงโปสเตอร์ เรื่องย่อ และเวลา หรือกรอกเอง",
    searchPlaceholder: "ค้นหาชื่อหนัง (เช่น In the Mood for Love หรือ ฉลาดเกมส์โกง)...",
    searchBtn: "ค้นหา",
    searching: "กำลังค้นหา...",
    enterManually: "กรอกข้อมูลเอง",
    manualModeNotice: "โหมดกรอกเอง — ใส่รายละเอียดหนังด้านล่างได้เลย",
    selectedFilm: "หนังที่เลือก",
    changeFilm: "เปลี่ยนเรื่อง",
    movieTitleLabel: "ชื่อเรื่อง",
    yearLabel: "ปีที่ฉาย",
    runtimeLabel: "ความยาว (นาที)",
    genresLabel: "แนวหนัง (คั่นด้วยจุลภาค)",
    overviewLabel: "เรื่องย่อ",
    overviewPlaceholder: "สรุปเนื้อเรื่องสั้นๆ...",
    customPosterLabel: "โปสเตอร์ที่อัปโหลดเอง (ไม่บังคับ)",
    customPosterDesc: "อัปโหลดรูปโปสเตอร์ส่วนตัวหากไม่ได้ใช้จาก TMDB",
    step2Title: "2. รายละเอียดการดู",
    watchedOnLabel: "วันที่ดู",
    watchedWhereLabel: "ดูที่ไหน",
    watchedWherePlaceholder: "ห้องนั่งเล่น, House Samyan...",
    occasionLabel: "โอกาส",
    occasionPlaceholder: "คืนวันศุกร์, วันเกิด...",
    sharedNoteLabel: "ความทรงจำร่วมกัน",
    sharedNotePlaceholder: "เขียนบันทึกความประทับใจหรือเหตุการณ์ตอนดู...",
    blindRatingLabel: "ซ่อนคะแนนไว้ก่อน (Blind rating)",
    blindRatingDesc: "ซ่อนคะแนนและโน้ตของกันและกันจนกว่าทั้งคู่จะให้คะแนนครบ",
    step3Title: "3. รูปความทรงจำ (ไม่บังคับ)",
    step3Desc: "เพิ่มรูปส่วนตัวจากรอบที่ดูได้สูงสุด 5 รูป",
    step4Title: "4. คะแนนของคุณ (ไม่บังคับ)",
    step4Desc: "ให้คะแนนเลย หรือเว้นว่างไว้แล้วค่อยคุยกันก่อนค่อยมาให้ก็ได้",
    saveEntry: "บันทึกเรื่องนี้",
    saveChanges: "บันทึกการแก้ไข",
    saving: "กำลังบันทึก...",
    cancel: "ยกเลิก",
    noTmdbResults: "ไม่พบหนังที่ตรงกันใน TMDB",
    deleteEntryTitle: "ลบบันทึกหนังเรื่องนี้?",
    deleteEntryDesc:
      "การลบจะลบบันทึก คะแนน และโน้ตทั้งหมดของเรื่องนี้อย่างถาวร ไม่สามารถกู้คืนได้",
    confirmDelete: "ยืนยันการลบ",
    deleting: "กำลังลบ...",
    synopsisPrefix: "เรื่องย่อ",
  },
  watchlist: {
    title: "ลิสต์หนังที่อยากดู",
    subtitle: "หนังที่อยากดูด้วยกัน — กดปุ่มเดียวเพื่อย้ายไปบันทึกเมื่อดูจบแล้ว",
    filmSingular: "เรื่อง",
    filmPlural: "เรื่อง",
    addTitle: "เพิ่มหนังเข้าลิสต์อยากดู",
    addDesc: "ค้นหาจาก TMDB หรือกรอกชื่อหนังเองเพื่อเก็บไว้ดูรอบหน้า",
    searchPlaceholder: "ค้นหาชื่อหนังเพื่อเพิ่มเข้าลิสต์...",
    noteLabel: "ทำไมถึงอยากดูเรื่องนี้? (ไม่บังคับ)",
    notePlaceholder: "เห็นตัวอย่างน่าดู เพื่อนแนะนำมา...",
    addToWatchlist: "เพิ่มเข้าลิสต์",
    adding: "กำลังเพิ่ม...",
    addedBy: "เพิ่มโดย",
    markAsWatched: "ดูแล้ว • บันทึกเลย",
    remove: "ลบออก",
    emptyTitle: "ลิสต์อยากดูยังว่างอยู่",
    emptyDesc: "ค้นหาหนังด้านบนหรือกรอกเองเพื่อเก็บไว้ดูคืนถัดไปครับ",
  },
  settings: {
    title: "ตั้งค่า",
    subtitle: "จัดการโปรไฟล์ส่วนตัวแยกจากการตั้งค่าแอปและการส่งออกข้อมูล",
    profileTab: "โปรไฟล์",
    appTab: "ตั้งค่าแอป",
    profileTitle: "โปรไฟล์",
    profileDesc:
      "ตั้งค่ารูปโปรไฟล์ ชื่อที่แสดง และสีประจำตัวที่จะปรากฏข้างคะแนนและสถิติของคุณ",
    displayName: "ชื่อที่แสดง",
    avatarLabel: "รูปโปรไฟล์",
    avatarDesc: "อัปโหลดรูปโปรไฟล์ที่จะแสดงข้างคะแนนของคุณ",
    removePhoto: "ลบรูปโปรไฟล์",
    accentColor: "สีประจำตัว",
    saveProfile: "บันทึกโปรไฟล์",
    saving: "กำลังบันทึก...",
    profileSaved: "อัปเดตโปรไฟล์เรียบร้อยแล้ว",
    accountTitle: "บัญชีผู้ใช้",
    accountDesc: "เข้าสู่ระบบในสมุดบันทึกหนังส่วนตัวสำหรับ 2 คน",
    emailLabel: "อีเมล",
    accountNameLabel: "ชื่อบัญชี (Account name)",
    accountNamePlaceholder: "เช่น tnk",
    accountNameDesc:
      "ใช้สำหรับเข้าสู่ระบบแทนอีเมล (2–40 ตัวอักษร: a-z, 0-9, ., _, -) แยกจากชื่อที่แสดงในไดอารี่",
    accountNameInvalid:
      "ชื่อบัญชีต้องยาว 2–40 ตัวอักษร และใช้ได้เฉพาะตัวอักษรภาษาอังกฤษ ตัวเลข จุด (.) ขีดล่าง (_) หรือขีดกลาง (-)",
    saveAccountName: "บันทึกชื่อบัญชี",
    accountNameSaved: "อัปเดตชื่อบัญชีเรียบร้อยแล้ว",
    accountNameTaken: "ชื่อบัญชีนี้ถูกใช้งานแล้ว",
    accountNameNotSet: "ยังไม่ได้ตั้งชื่อบัญชี",
    allowlistedSession: "บัญชีที่ได้รับอนุญาต",
    signOut: "ออกจากระบบ",
    changePasswordTitle: "รหัสผ่าน",
    changePasswordDesc:
      "เปลี่ยนรหัสผ่านสำหรับเข้าสู่ระบบ โดยกรอกรหัสผ่านปัจจุบันเพื่อยืนยันก่อน",
    currentPasswordLabel: "รหัสผ่านปัจจุบัน",
    newPasswordLabel: "รหัสผ่านใหม่",
    confirmPasswordLabel: "ยืนยันรหัสผ่านใหม่",
    updatePasswordBtn: "เปลี่ยนรหัสผ่าน",
    updatingPassword: "กำลังอัปเดต...",
    passwordUpdated: "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว",
    passwordMismatch: "รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน",
    passwordTooShort: "รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร",
    passwordTooLong: "รหัสผ่านใหม่ต้องยาวไม่เกิน 128 ตัวอักษร",
    passwordSameAsCurrent: "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านปัจจุบัน",
    incorrectCurrentPassword: "รหัสผ่านปัจจุบันไม่ถูกต้อง",
    languageTitle: "ภาษา",
    languageDesc:
      "สลับภาษาของหน้าเว็บและผลค้นหา/เรื่องย่อจาก TMDB ระหว่างภาษาไทยและภาษาอังกฤษ",
    appearanceTitle: "ธีมสีหน้าจอ",
    appearanceDesc: "เลือกโหมดสว่าง โหมดมืด หรือให้เปลี่ยนตามการตั้งค่าเครื่อง",
    light: "สว่าง",
    dark: "มืด",
    system: "ตามระบบ",
    exportTitle: "ส่งออกข้อมูล",
    exportDesc:
      "ดาวน์โหลดข้อมูลบันทึกและลิสต์อยากดูทั้งหมดได้ตลอดเวลา คะแนนที่ซ่อนแบบ Blind rating จะยังถูกซ่อนจนกว่าคุณจะให้คะแนน",
    exportJson: "ส่งออก JSON",
    exportCsv: "ส่งออก CSV",
  },
  stats: {
    title: "สถิติการดูหนัง",
    subtitle: "จำนวนเรื่อง คะแนนเฉลี่ย กราฟรายเดือน และ Top 10 ของทั้งคู่",
    backToDiary: "กลับไปหน้าไดอารี่",
    viewRecap: (year) => `สรุปปี ${year}`,
    totalMovies: "จำนวนเรื่องทั้งหมด",
    hoursWatched: "ชั่วโมงที่ดูด้วยกัน",
    totalMinutes: (mins) => `รวมทั้งหมด ${mins} นาที`,
    tasteMatch: "ความตรงใจ",
    withinOnePt: "คะแนนต่างกันไม่เกิน 1.0 ดาว",
    rateSameToCalc: "ให้คะแนนเรื่องเดียวกันทั้งคู่เพื่อคำนวณ",
    averageScores: "คะแนนเฉลี่ย",
    moviesPerMonth: "จำนวนหนังต่อเดือน",
    monthlyRhythm: "จังหวะการดูหนังในแต่ละเดือน",
    favoriteGenres: "แนวหนังที่ดูบ่อย",
    mostWatchedGenres: "แนวหนังยอดนิยมในไดอารี่ของเรา",
    topTogether: "Top 10 เรื่องโปรด",
    topTogetherDesc: "หนังที่คะแนนเฉลี่ยรวมสูงสุด",
    biggestDisagreements: "เรื่องที่เห็นต่างที่สุด",
    biggestDisagreementsDesc: "หนังที่คะแนนของทั้งสองคนต่างกันมากที่สุด",
    favoritePlaces: "สถานที่ดูหนังประจำ",
    favoritePlacesDesc: "สถานที่ที่ไปดูหนังบ่อยที่สุด",
    emptyTitle: "ยังไม่มีบันทึกหนัง",
    emptyDesc: "บันทึกหนังเรื่องแรกเพื่อดูสถิติและกราฟ",
    filmsCount: (count) => `${count} เรื่อง`,
    avgPrefix: "เฉลี่ย",
  },
  recap: {
    title: (year) => `สรุปหนังประจำปี ${year}`,
    subtitle: (year) => `ไฮไลต์ หนังเรื่องโปรด และความทรงจำตลอดปี ${year}`,
    viewAllTimeStats: "ดูสถิติทั้งหมด",
    filmsWatched: "จำนวนเรื่องที่ดู",
    hoursTogether: "ชั่วโมงที่ดูด้วยกัน",
    tasteMatch: "ความตรงใจ",
    averageScores: "คะแนนเฉลี่ย",
    topPick: "เรื่องโปรดอันดับ 1",
    combinedScore: (score) => `คะแนนรวม ${score}`,
    crownFavorite: "ให้คะแนนหนังเพื่อเลือกเรื่องโปรดประจำปี",
    firstScreening: "เรื่องแรกของปี",
    lastScreening: "เรื่องล่าสุดของปี",
    busiestMonth: "เดือนที่ดูเยอะที่สุด",
    screenings: (count) => `${count} เรื่อง`,
    topOfYear: (year) => `Top 10 ปี ${year}`,
  },
  login: {
    title: "Movie Diary",
    subtitle: "สมุดบันทึกหนังส่วนตัวสำหรับ 2 คน เข้าสู่ระบบเพื่อใช้งานต่อ",
    identifierLabel: "ชื่อบัญชี (Account name) หรือ Email",
    identifierPlaceholder: "ชื่อบัญชี หรือ you@example.com",
    passwordLabel: "รหัสผ่าน",
    passwordPlaceholder: "กรอกรหัสผ่านของคุณ",
    forgotPasswordLink: "ลืมรหัสผ่าน?",
    signIn: "เข้าสู่ระบบ",
    signingIn: "กำลังเข้าสู่ระบบ...",
  },
  forgotPassword: {
    title: "รีเซ็ตรหัสผ่าน",
    subtitle:
      "กรอกชื่อบัญชี (Account name) หรืออีเมล เพื่อส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปยังอีเมลของคุณ",
    identifierLabel: "ชื่อบัญชี (Account name) หรือ Email",
    identifierPlaceholder: "ชื่อบัญชี หรือ you@example.com",
    sendResetLink: "ส่งลิงก์รีเซ็ตรหัสผ่าน",
    sending: "กำลังส่ง...",
    sentMessage:
      "หากมีบัญชีนี้อยู่ในระบบ เราได้ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปยังอีเมลของคุณแล้วครับ",
    backToLogin: "กลับไปหน้าเข้าสู่ระบบ",
    expiredLinkError:
      "ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุแล้ว กรุณาขอลิงก์ใหม่อีกครั้ง",
  },
  resetPassword: {
    title: "ตั้งรหัสผ่านใหม่",
    subtitle: (email) => `ตั้งรหัสผ่านใหม่สำหรับบัญชี ${email}`,
    newPasswordLabel: "รหัสผ่านใหม่",
    confirmPasswordLabel: "ยืนยันรหัสผ่านใหม่",
    saveNewPassword: "บันทึกรหัสผ่านใหม่",
    saving: "กำลังบันทึก...",
    successMessage: "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว กำลังพาไปหน้าหลัก...",
    goToDiary: "ไปหน้าไดอารี่",
  },
  explore: {
    title: "สำรวจหนังและซีรีส์",
    subtitle:
      "ส่องหนังและซีรีส์มาแรง กำลังฉาย คะแนนสูง หรือเลือกตามแนว — กดเก็บเข้าลิสต์อยากดูหรือบันทึกหลังดูจบได้เลย",
    mediaAll: "ทั้งหมด",
    mediaMovies: "หนัง",
    mediaSeries: "ซีรีส์",
    seriesBadge: "ซีรีส์",
    trending: "กำลังฮิต",
    nowPlaying: "กำลังฉาย",
    topRated: "คะแนนสูง",
    upcoming: "เร็ว ๆ นี้",
    searchPlaceholder: "ค้นหาชื่อหนังบน TMDB...",
    searchBtn: "ค้นหา",
    clearSearch: "ล้าง",
    allGenres: "ทุกแนว",
    sortLabel: "เรียงตาม",
    sortPopular: "ความนิยม",
    sortTopRated: "คะแนนสูงสุด",
    sortNewest: "เข้าฉายล่าสุด",
    watchedBadge: "ดูแล้ว",
    addWatchlist: "+ อยากดู",
    addingWatchlist: "กำลังเพิ่ม...",
    inWatchlist: "อยู่ในอยากดู",
    logMovie: "บันทึกเลย",
    detailsFor: (title) => `รายละเอียดเรื่อง ${title}`,
    noSynopsis: "ยังไม่มีเรื่องย่อบน TMDB",
    loadMore: "โหลดเพิ่ม",
    loading: "กำลังโหลด...",
    emptyTitle: "ไม่พบหนังที่ตรงกับเงื่อนไข",
    emptyDesc: "ลองเปลี่ยนหมวดหมู่ ล้างตัวกรองแนวหนัง หรือค้นหาชื่อเรื่องอื่นดูครับ",
    unavailableError: "ไม่สามารถโหลดข้อมูลจาก TMDB ได้ชั่วคราว กรุณาลองใหม่อีกครั้ง",
    addedToWatchlistToast: (title) => `เพิ่ม "${title}" เข้าลิสต์อยากดูแล้ว`,
  },
  crop: {
    title: "ครอบตัดและปรับขนาดรูป",
    desc: "ลากปรับตำแหน่งภาพ ซูม หรือเลือกขนาดก่อนอัปโหลด",
    aspect: "สัดส่วน",
    originalAspect: "ต้นฉบับ",
    zoom: "ซูม",
    maxSize: "ขนาดสูงสุด",
    originalSize: "ขนาดเดิม",
    uploadOriginal: "อัปโหลดรูปเดิม",
    applyUpload: "ใช้รูปนี้และอัปโหลด",
  },
};

const DICTIONARIES: Record<Locale, Dictionary> = { en, th };

export function getDictionary(locale: Locale = DEFAULT_LOCALE): Dictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES.en;
}
