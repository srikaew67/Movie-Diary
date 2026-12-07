export type Locale = "en";

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE_NAME = "movie-diary-locale";

export function normalizeLocale(_raw?: string | null): Locale {
  void _raw;
  return DEFAULT_LOCALE;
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
    signOut: string;
    account: string;
  };
  home: {
    title: string;
    subtitle: string;
    logMovie: string;
    onThisDay: string;
    onThisDaySubtitle: string;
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
    logRewatch: string;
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
    addSharedMemory: string;
    noSharedNote: string;
    myPersonalNote: string;
    othersNote: (name: string) => string;
    hiddenNotePrompt: string;
    noPersonalNoteYet: string;
    noPersonalNoteAddedYet: string;
    memoriesAndPhotos: string;
    managePhotos: string;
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
    addFormTitle: string;
    addFormDesc: string;
    enterManually: string;
    searchTmdb: string;
    manualTitleLabel: string;
    manualYearLabel: string;
    manualGenresLabel: string;
    noTmdbResults: string;
    tmdbUnavailableNotice: string;
    tmdbReachError: string;
    selectOrManualError: string;
    enterTitleError: string;
    searchErrorFallback: string;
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
    monthsChartEmpty: string;
    genresChartEmpty: string;
    topTogetherEmpty: string;
    disagreementsEmpty: string;
    filmsCount: (count: number) => string;
    avgPrefix: string;
  };
  recap: {
    eyebrow: string;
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
    emptyTitle: (year: number) => string;
    emptyDesc: (year: number) => string;
    backToAllTimeStats: string;
    topTogetherEmpty: (year: number) => string;
    disagreementsEmpty: (year: number) => string;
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
    signOut: "Sign Out",
    account: "Account",
  },
  home: {
    title: "Movie Diary",
    subtitle: "A private cinema journal for the films we watch together.",
    logMovie: "Save a memory",
    onThisDay: "On this day",
    onThisDaySubtitle: "Memories from this date in years past",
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
    clearFilters: "Clear filters",
    filtersButton: "Filters",
    filtersHeading: "Filter diary",
    gridView: "Grid view",
    listView: "List view",
    showingFilms: (shown, total) =>
      `Showing ${shown} of ${total} ${total === 1 ? "film" : "films"}`,
    noEntriesFilteredTitle: "No matching movies found",
    noEntriesFilteredDesc:
      "No memories match your active search or filters.",
    noEntriesEmptyTitle: "No movies logged yet",
    noEntriesEmptyDesc:
      "Start your private cinema journal by saving your next movie night together — where you watched it, the occasion, and both of your ratings.",
    emptyCta: "Save your first memory",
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
    logRewatch: "Save a rewatch",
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
    addSharedMemory: "Add one",
    noSharedNote: "No shared memory added for this watch yet.",
    myPersonalNote: "My personal note",
    othersNote: (name) => `${name}'s note`,
    hiddenNotePrompt:
      "Hidden until you submit your own rating for this entry.",
    noPersonalNoteYet: "No personal note yet.",
    noPersonalNoteAddedYet: "No personal note added yet.",
    memoriesAndPhotos: "Memories & photos",
    managePhotos: "Manage photos",
    noPhotosAdded: "No photos added for this memory yet.",
    min: "min",
    youFallback: "You",
    coViewerFallback: "Partner",
  },
  ratingForm: {
    rateNow: "Rate now",
    editYourRating: "Edit your rating",
    editMyRating: "Edit my rating",
    close: "Close",
    revisePrompt: "Want to revisit your score or personal thoughts?",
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
    logTitle: "Save a memory",
    logSubtitle:
      "Capture when and where you watched it together, along with your thoughts.",
    editTitle: "Edit entry",
    editSubtitle: "Update memory details, notes, and photos.",
    step1Title: "1. What did you watch?",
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
    step2Title: "2. Memory details",
    watchedOnLabel: "Watched on",
    watchedWhereLabel: "Where",
    watchedWherePlaceholder: "Living room, House Samyan...",
    occasionLabel: "Occasion",
    occasionPlaceholder: "Friday film night, Birthday...",
    sharedNoteLabel: "Shared memory",
    sharedNotePlaceholder: "Write a shared memory from this night together...",
    blindRatingLabel: "Blind rating",
    blindRatingDesc:
      "Hide each other's score and note until you both submit a rating.",
    step3Title: "3. Memories & photos (optional)",
    step3Desc: "Add up to 5 private photos from this watch.",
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
      "Movies & series for your upcoming nights together — turn any pick into a memory in one tap.",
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
    addFormTitle: "Add to watchlist",
    addFormDesc:
      "Search TMDB or add a title manually for your next movie night.",
    enterManually: "Enter manually",
    searchTmdb: "Search TMDB",
    manualTitleLabel: "Movie title",
    manualYearLabel: "Release year",
    manualGenresLabel: "Genres (comma-separated)",
    noTmdbResults:
      "No matching movies found on TMDB. Try another search or enter the details manually.",
    tmdbUnavailableNotice:
      "TMDB search is unavailable right now — enter the movie details manually below.",
    tmdbReachError:
      "Could not reach TMDB search — enter the movie details manually below.",
    selectOrManualError:
      "Please select a movie from search results or switch to manual entry.",
    enterTitleError: "Please enter a movie title.",
    searchErrorFallback: "Could not search TMDB right now.",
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
    accountDesc: "Signed in to your private diary for two.",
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
    rateSameToCalc: "Rate the same title together to calculate",
    averageScores: "Average Scores",
    moviesPerMonth: "Movies per Month",
    monthlyRhythm: "Your movie nights over time",
    favoriteGenres: "Favorite Genres",
    mostWatchedGenres: "Most-watched genres in your shared diary",
    topTogether: "Top 10 Together",
    topTogetherDesc: "Highest-rated picks by combined visible score",
    biggestDisagreements: "Biggest Disagreements",
    biggestDisagreementsDesc:
      "Movies & series where your ratings drifted furthest apart",
    favoritePlaces: "Favorite Watch Spots",
    favoritePlacesDesc: "Where you watched together most often",
    emptyTitle: "No diary entries yet",
    emptyDesc: "Save your first memory together to unlock stats and charts.",
    monthsChartEmpty:
      "Save memories with watch dates to see your monthly cadence.",
    genresChartEmpty:
      "Genre breakdowns appear once saved memories include genres.",
    topTogetherEmpty: "Score a few watched titles to build your shared top 10.",
    disagreementsEmpty:
      "No disagreements yet — titles rated differently by both of you will show up here.",
    filmsCount: (count) => `${count} ${count === 1 ? "film" : "films"}`,
    avgPrefix: "Avg",
  },
  recap: {
    eyebrow: "Yearly Recap",
    title: (year) => `${year} in Film`,
    subtitle: (year) =>
      `Your shared movie memories, top picks, and highlights from ${year}.`,
    viewAllTimeStats: "View all-time stats",
    filmsWatched: "Films Watched",
    hoursTogether: "Hours Together",
    tasteMatch: "Taste Match",
    averageScores: "Average Scores",
    topPick: "Top Pick",
    combinedScore: (score) => `Combined score ${score}`,
    crownFavorite: "Score a film to crown a favorite",
    firstScreening: "First Watch",
    lastScreening: "Latest Watch",
    busiestMonth: "Busiest Month",
    screenings: (count) => `${count} ${count === 1 ? "watch" : "watches"}`,
    topOfYear: (year) => `Top 10 of ${year}`,
    emptyTitle: (year) => `No memories saved for ${year} yet`,
    emptyDesc: (year) =>
      `Once you save a movie or series watched in ${year}, your highlights, monthly cadence, and shared rankings will appear here.`,
    backToAllTimeStats: "Back to all-time stats",
    topTogetherEmpty: (year) =>
      `Score watched titles from ${year} to build your top 10.`,
    disagreementsEmpty: (year) =>
      `No disagreements recorded for ${year} yet.`,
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
    title: "Explore",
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
    logMovie: "Save memory",
    detailsFor: (title) => `Details for ${title}`,
    noSynopsis: "No synopsis available on TMDB yet.",
    loadMore: "Load more",
    loading: "Loading...",
    emptyTitle: "No matching titles found",
    emptyDesc: "Try switching categories, clearing the genre filter, or searching another title.",
    unavailableError: "Could not load titles from TMDB right now. Please try again.",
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

export function getDictionary(_locale: Locale = DEFAULT_LOCALE): Dictionary {
  void _locale;
  return en;
}
