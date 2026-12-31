// The English texts, read through `t()` (see i18n.tsx). This dictionary defines
// the keys: fr.ts must have exactly the same ones.
// `{placeholder}` tokens are substituted by `t(key, vars)`.
export const en = {
  // -- Home page --
  'home.title': 'EPFL GPA',
  'home.subtitle': 'Calculations and Predictions',
  'home.welcomeBack': 'Welcome back,',
  'home.openCalculator': 'Open the Calculator',
  'home.signOut': 'Sign out ({email})',
  'home.guestModeTitle': 'Guest Mode',
  'home.guestModeDesc':
    'No account needed. Your grades and scenarios are kept in memory and disappear when you close the tab.',
  'home.continueAsGuest': 'Continue as Guest',
  'home.epflAccountTitle': 'EPFL Account',
  'home.epflAccountDescBefore': 'Sign in or create an account with your',
  'home.epflAccountDescAfter': 'address. Grades and scenarios sync across sessions.',
  'home.signInSignUp': 'Sign In / Sign Up',

  // -- Auth page --
  'auth.checkInbox': 'Check your inbox',
  'auth.confirmSentBefore': 'We sent a confirmation link to',
  'auth.confirmSentAfter': 'Click it to activate your account, then come back here to sign in.',
  'auth.back': 'Back',
  'auth.signIn': 'Sign In',
  'auth.createAccount': 'Create Account',
  'auth.membersOnlyBefore': 'EPFL members only -- use your',
  'auth.membersOnlyAfter': 'address.',
  'auth.emailLabel': 'EPFL Email',
  'auth.passwordLabel': 'Password',
  'auth.passwordPlaceholder': 'At least 8 characters',
  'auth.pleaseWait': 'Please wait...',
  'auth.noAccount': "Don't have an account?",
  'auth.hasAccount': 'Already have an account?',
  'auth.createOne': 'Create one',
  'auth.signInLink': 'Sign in',
  'auth.invalidEmail': 'Please enter a valid EPFL email address (name.surname@epfl.ch).',
  'auth.passwordTooShort': 'Password must be at least 8 characters.',

  // -- Calculator --
  'calc.selectBachelor': 'Select Bachelor',
  'calc.searchBachelorPlaceholder': 'Search for a Bachelor...',
  'calc.selected': 'Selected:',
  'calc.cancel': 'Cancel',
  'calc.change': 'Change',
  'calc.confirmChangeTitle': 'Change program?',
  'calc.confirmChangeMessage':
    'Switching from {current} to {next} removes the {count} semester(s) you added, with their grades. This cannot be undone.',
  'calc.confirmChangeConfirm': 'Change and remove',
  'calc.bachelorProgram': 'Bachelor program:',
  'calc.selectSemester': 'Select Semester',
  'calc.selectBachelorFirst': 'Select a Bachelor first.',
  'calc.addedSemestersTitle': 'Added Semesters and Grades',
  'calc.noSemestersTitle': 'No semesters added yet.',
  'calc.noSemestersSubtitle': 'Select a Bachelor and semester above to get started.',
  'calc.average': 'Average',
  'calc.averageTooltip': "Weighted average of this semester's active (non-disabled) courses",
  'calc.totCredit': 'Credits',
  'calc.totCreditToolTip': "Total Credits of this semester's active (non-disabled) courses",
  'calc.elective': 'Elective',
  'calc.addElectiveLabel': 'Add an elective',
  'calc.searchElectivePlaceholder': 'Search optional courses to add...',
  'calc.allElectivesAdded': 'All electives added',
  'calc.noMatchesFound': 'No matches found',
  'calc.countsToward': 'counts toward',
  'calc.removeSemester': 'Remove semester',
  'calc.removeCourse': 'Remove course',
  'calc.addElectiveAction': 'Add elective',

  // -- Semester adder --
  'semesterAdder.added': 'Added',
  'semesterAdder.add': 'Add {semester}',

  // -- Bloc panel --
  'blocPanel.title': 'Bloc Averages',
  'blocPanel.subtitle': 'weighted by ECTS, active courses only',
  'blocPanel.passed': 'Passed',
  'blocPanel.missing': 'Missing:',

  // -- Summary bar --
  'summary.semesters': 'Semesters',
  'summary.credits': 'Credits',
  'summary.propedeuticCycle': 'Propedeutic cycle',
  'summary.propedeuticTooltip':
    'Credits validated (passed, non-disabled) toward the 60 required in the propedeutic cycle (BA1-BA2)',
  'summary.bachelorCycle': 'Bachelor cycle',
  'summary.bachelorCycleTooltip':
    'Credits validated (passed, non-disabled) toward the 120 required in the Bachelor cycle (BA3-BA6)',
  'summary.overallAverage': 'Overall Average',

  // -- Grade stepper --
  'grade.decrease': 'Decrease grade',
  'grade.increase': 'Increase grade',
  'grade.editLabel': 'Edit grade',
  'grade.editTooltip': 'Click to type a grade',

  // -- Course toggle --
  'course.enable': 'Enable course',
  'course.disable': 'Disable course',

  // -- Autocomplete --
  'autocomplete.clearSearch': 'Clear search',
  'autocomplete.searchDefault': 'Search...',
  'autocomplete.addDefault': 'Add',
  'autocomplete.noMatchesDefault': 'No matches found',

  // -- App shell --
  'app.backToHome': 'Back to home',
  'app.newScenario': 'New scenario',
  'app.newScenarioBlank': 'Blank scenario',
  'app.newScenarioDuplicate': 'Duplicate current calculation',
  'app.newScenarioDuplicateDisabled': 'Add a Bachelor and at least one semester first',
  'app.saving': 'Saving…',
  'app.saved': 'Saved',
  'app.saveFailed': 'Not saved, will retry on your next change',
  'app.scenarioSaveFailed':
    '"{name}" could not be saved to your account. It is only on this screen and will be lost if you reload.',
  'app.scenarioDeleteFailed':
    '"{name}" could not be deleted and is back in the list. Try again later.',
  'app.loadFailed':
    'Your saved semesters and scenarios could not be loaded. Nothing was changed. Check your connection and try again.',
  'app.loading': 'Loading your semesters and scenarios…',
  'app.sessionCheckFailed':
    'We could not check whether you are signed in. Reload the page, or sign in again.',
  'app.signingOut': 'Signing out…',
  'app.signOutFailed':
    'You could not be signed out and are still signed in. Check your connection and try again.',
  'app.signOutUnsavedTitle': 'Sign out without saving?',
  'app.signOutUnsavedMessage':
    'Your latest changes could not be saved to your account. If you sign out now, they are lost.',
  'app.signOutUnsavedConfirm': 'Sign out anyway',
  'app.signOutUnsavedCancel': 'Stay signed in',
  'app.retry': 'Retry',
  'app.dismiss': 'Dismiss',
  'app.welcome': 'Welcome,',
  'app.subtitle': 'EPFL Grade Average Calculator',
  'app.savedScenarios': 'Saved Scenarios',
  'app.noBachelorSelected': 'No Bachelor selected',
  'app.requirementsMet': 'requirements met',
  'app.editScenario': 'Edit scenario',
  'app.deleteScenario': 'Delete scenario',
  'app.cancelScenario': 'Cancel scenario',
  'app.editingScenario': 'Editing "{name}"',
  'app.newScenarioTitle': 'New Scenario',
  'app.saveCurrentScenario': 'Save current scenario',

  // -- Scenario name modal --
  'scenarioModal.title': 'Save Scenario',
  'scenarioModal.close': 'Close',
  'scenarioModal.nameLabel': 'Scenario name',
  'scenarioModal.cancel': 'Cancel',
  'scenarioModal.overwrite': 'Overwrite',
  'scenarioModal.save': 'Save',
  'scenarioModal.saveAsNew': 'Save as New',

  // -- Settings --
  'settings.openSettings': 'Settings',
  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.theme': 'Appearance',
  'settings.light': 'Light',
  'settings.dark': 'Dark',
};
