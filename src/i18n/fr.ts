import type { en } from './en';

// The French texts, read through `t()` (see i18n.tsx). Typed on the English
// keys, so a missing or extra key doesn't compile.
export const fr: Record<keyof typeof en, string> = {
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
  'auth.invalidEmail': 'Veuillez saisir une adresse e-mail EPFL valide (prenom.nom@epfl.ch).',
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
  'app.loading': 'Chargement de vos semestres et scénarios…',
  'app.sessionCheckFailed':
    'Impossible de vérifier si vous êtes connecté. Rechargez la page ou connectez-vous à nouveau.',
  'app.signingOut': 'Déconnexion…',
  'app.signOutFailed':
    'La déconnexion a échoué et vous êtes toujours connecté. Vérifiez votre connexion et réessayez.',
  'app.signOutUnsavedTitle': 'Se déconnecter sans enregistrer ?',
  'app.signOutUnsavedMessage':
    "Vos dernières modifications n'ont pas pu être enregistrées dans votre compte. Si vous vous déconnectez maintenant, elles seront perdues.",
  'app.signOutUnsavedConfirm': 'Se déconnecter quand même',
  'app.signOutUnsavedCancel': 'Rester connecté',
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
};
