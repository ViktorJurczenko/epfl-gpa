import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

// Lightweight in-house i18n: no external library, just a flat key -> string
// dictionary per language plus a React context so any component can call
// useTranslation() without prop-drilling. Scope is deliberately limited to
// UI chrome (labels, buttons, messages) -- EPFL data itself (bachelor names,
// course names, bloc/requirement names) is left untranslated, since those
// are catalog data/proper nouns sourced from EPFL's own study plans, not
// application text.
export type Language = 'en' | 'fr';

// `{placeholder}` tokens are substituted by `t(key, vars)`.
const translations = {
  en: {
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
  },
  fr: {
    // -- Home page --
    'home.title': 'EPFL GPA',
    'home.subtitle': 'Calculs et prévisions',
    'home.welcomeBack': 'Content de vous revoir,',
    'home.openCalculator': 'Ouvrir le calculateur',
    'home.signOut': 'Se déconnecter ({email})',
    'home.guestModeTitle': 'Mode invité',
    'home.guestModeDesc':
      "Aucun compte requis. Vos notes et scénarios sont conservés en mémoire et disparaissent lorsque vous fermez l'onglet.",
    'home.continueAsGuest': "Continuer en tant qu'invité",
    'home.epflAccountTitle': 'Compte EPFL',
    'home.epflAccountDescBefore': 'Connectez-vous ou créez un compte avec votre adresse',
    'home.epflAccountDescAfter': '. Vos notes et scénarios sont synchronisés entre les sessions.',
    'home.signInSignUp': 'Connexion / Inscription',

    // -- Auth page --
    'auth.checkInbox': 'Vérifiez votre boîte de réception',
    'auth.confirmSentBefore': 'Nous avons envoyé un lien de confirmation à',
    'auth.confirmSentAfter':
      'Cliquez dessus pour activer votre compte, puis revenez ici pour vous connecter.',
    'auth.back': 'Retour',
    'auth.signIn': 'Connexion',
    'auth.createAccount': 'Créer un compte',
    'auth.membersOnlyBefore': "Réservé aux membres de l'EPFL -- utilisez votre adresse",
    'auth.membersOnlyAfter': '.',
    'auth.emailLabel': 'E-mail EPFL',
    'auth.passwordLabel': 'Mot de passe',
    'auth.passwordPlaceholder': 'Au moins 8 caractères',
    'auth.pleaseWait': 'Veuillez patienter...',
    'auth.noAccount': "Vous n'avez pas de compte ?",
    'auth.hasAccount': 'Vous avez déjà un compte ?',
    'auth.createOne': 'En créer un',
    'auth.signInLink': 'Se connecter',
    'auth.invalidEmail': 'Veuillez saisir une adresse e-mail EPFL valide (nom.prenom@epfl.ch).',
    'auth.passwordTooShort': 'Le mot de passe doit contenir au moins 8 caractères.',

    // -- Calculator --
    'calc.selectBachelor': 'Choisir un bachelor',
    'calc.searchBachelorPlaceholder': 'Rechercher un bachelor...',
    'calc.selected': 'Sélectionné :',
    'calc.cancel': 'Annuler',
    'calc.change': 'Modifier',
    'calc.confirmChangeTitle': 'Changer de programme ?',
    'calc.confirmChangeMessage':
      'Passer de {current} à {next} supprime le(s) {count} semestre(s) ajouté(s), avec leurs notes. Cette action est irréversible.',
    'calc.confirmChangeConfirm': 'Changer et supprimer',
    'calc.bachelorProgram': 'Programme de bachelor :',
    'calc.selectSemester': 'Choisir un semestre',
    'calc.selectBachelorFirst': "Choisissez d'abord un bachelor.",
    'calc.addedSemestersTitle': 'Semestres et notes ajoutés',
    'calc.noSemestersTitle': 'Aucun semestre ajouté pour le moment.',
    'calc.noSemestersSubtitle': 'Choisissez un bachelor et un semestre ci-dessus pour commencer.',
    'calc.average': 'Moyenne',
    'calc.averageTooltip': 'Moyenne pondérée des cours actifs (non désactivés) de ce semestre',
    'calc.totCredit': 'Crédits',
    'calc.totCreditToolTip': 'Nombre de crédits des cours actifs (non désactivés) de ce semestre',
    'calc.elective': 'Option',
    'calc.addElectiveLabel': 'Ajouter une option',
    'calc.searchElectivePlaceholder': 'Rechercher des cours à option à ajouter...',
    'calc.allElectivesAdded': 'Toutes les options ont été ajoutées',
    'calc.noMatchesFound': 'Aucun résultat',
    'calc.countsToward': 'compte pour',
    'calc.removeSemester': 'Supprimer le semestre',
    'calc.removeCourse': 'Supprimer le cours',
    'calc.addElectiveAction': "Ajouter l'option",

    // -- Semester adder --
    'semesterAdder.added': 'Ajouté',
    'semesterAdder.add': 'Ajouter {semester}',

    // -- Bloc panel --
    'blocPanel.title': 'Moyennes par bloc',
    'blocPanel.subtitle': 'pondérée par crédits ECTS, cours actifs uniquement',
    'blocPanel.passed': 'Réussi',
    'blocPanel.missing': 'Manquant :',

    // -- Summary bar --
    'summary.semesters': 'Semestres',
    'summary.credits': 'Crédits',
    'summary.propedeuticCycle': 'Cycle propédeutique',
    'summary.propedeuticTooltip':
      'Crédits validés (réussis, non désactivés) sur les 60 requis pour le cycle propédeutique (BA1-BA2)',
    'summary.bachelorCycle': 'Cycle bachelor',
    'summary.bachelorCycleTooltip':
      'Crédits validés (réussis, non désactivés) sur les 120 requis pour le cycle bachelor (BA3-BA6)',
    'summary.overallAverage': 'Moyenne générale',

    // -- Grade stepper --
    'grade.decrease': 'Diminuer la note',
    'grade.increase': 'Augmenter la note',
    'grade.editLabel': 'Modifier la note',
    'grade.editTooltip': 'Cliquez pour saisir une note',

    // -- Course toggle --
    'course.enable': 'Activer le cours',
    'course.disable': 'Désactiver le cours',

    // -- Autocomplete --
    'autocomplete.clearSearch': 'Effacer la recherche',
    'autocomplete.searchDefault': 'Rechercher...',
    'autocomplete.addDefault': 'Ajouter',
    'autocomplete.noMatchesDefault': 'Aucun résultat',

    // -- App shell --
    'app.backToHome': "Retour à l'accueil",
    'app.newScenario': 'Nouveau scénario',
    'app.newScenarioBlank': 'Scénario vierge',
    'app.newScenarioDuplicate': 'Dupliquer le calcul actuel',
    'app.newScenarioDuplicateDisabled': "Ajoutez d'abord un bachelor et au moins un semestre",
    'app.saving': 'Enregistrement…',
    'app.saved': 'Enregistré',
    'app.saveFailed': 'Non enregistré, nouvel essai à la prochaine modification',
    'app.scenarioSaveFailed':
      '« {name} » n’a pas pu être enregistré dans votre compte. Il n’existe que sur cet écran et sera perdu si vous rechargez la page.',
    'app.scenarioDeleteFailed':
      '« {name} » n’a pas pu être supprimé et a été remis dans la liste. Réessayez plus tard.',
    'app.loadFailed':
      "Vos semestres et scénarios enregistrés n'ont pas pu être chargés. Rien n'a été modifié. Vérifiez votre connexion et réessayez.",
    'app.retry': 'Réessayer',
    'app.dismiss': 'Fermer',
    'app.welcome': 'Bienvenue,',
    'app.subtitle': 'Calculateur de moyenne EPFL',
    'app.savedScenarios': 'Scénarios enregistrés',
    'app.noBachelorSelected': 'Aucun bachelor sélectionné',
    'app.requirementsMet': 'exigences remplies',
    'app.editScenario': 'Modifier le scénario',
    'app.deleteScenario': 'Supprimer le scénario',
    'app.cancelScenario': 'Annuler le scénario',
    'app.editingScenario': 'Modification de « {name} »',
    'app.newScenarioTitle': 'Nouveau scénario',
    'app.saveCurrentScenario': 'Enregistrer le scénario actuel',

    // -- Scenario name modal --
    'scenarioModal.title': 'Enregistrer le scénario',
    'scenarioModal.close': 'Fermer',
    'scenarioModal.nameLabel': 'Nom du scénario',
    'scenarioModal.cancel': 'Annuler',
    'scenarioModal.overwrite': 'Écraser',
    'scenarioModal.save': 'Enregistrer',
    'scenarioModal.saveAsNew': 'Enregistrer comme nouveau',

    // -- Settings --
    'settings.openSettings': 'Paramètres',
    'settings.title': 'Paramètres',
    'settings.language': 'Langue',
    'settings.theme': 'Apparence',
    'settings.light': 'Clair',
    'settings.dark': 'Sombre',
  },
} as const;

export type TranslationKey = keyof (typeof translations)['en'];

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

// Wraps the whole app (see App.tsx) so every component can call
// useTranslation() below without prop-drilling language state through
// Calculator/BlocPanel/SummaryBar/etc. Persists the choice the same way
// App.tsx's theme state does.
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() =>
    localStorage.getItem('language') === 'fr' ? 'fr' : 'en',
  );

  useEffect(() => {
    localStorage.setItem('language', language);
    document.documentElement.lang = language;
  }, [language]);

  const t: LanguageContextValue['t'] = (key, vars) => {
    let str: string = translations[language][key] ?? translations.en[key] ?? key;
    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        str = str.replace(`{${name}}`, String(value));
      }
    }
    return str;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

// This file exports both the LanguageProvider component and this hook,
// which react-refresh's "only export components" rule flags as unsafe for
// fast refresh -- harmless here since the hook is a thin, stable wrapper
// around the context, not something that itself needs hot-reloading.
// eslint-disable-next-line react-refresh/only-export-components
export function useTranslation(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return ctx;
}
