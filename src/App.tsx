import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import "./App.css";
import { auth, db, googleProvider, hasFirebaseConfig } from "./lib/firebase";

type EstablishmentSuggestion = {
  id: string;
  name: string;
  type: string;
  city: string;
  postalCode: string;
};

type UserProfile = {
  firstName: string;
  lastName: string;
  age: string;
  schoolYear: string;
  establishmentName: string;
  establishmentCity: string;
  establishmentType: string;
  interestTags: string[];
  interests: string;
  desiredCareerTags: string[];
  desiredCareers: string;
  updatedAt?: string;
};

type Formation = {
  id: string;
  title: string;
  institution: string;
  city: string;
  region: string;
  domain: string;
  level: string;
  duration: string;
  mode: string;
  summary: string;
  url: string;
};

const emptyProfile: UserProfile = {
  firstName: "",
  lastName: "",
  age: "",
  schoolYear: "",
  establishmentName: "",
  establishmentCity: "",
  establishmentType: "",
  interestTags: [],
  interests: "",
  desiredCareerTags: [],
  desiredCareers: "",
};

const schoolYearOptions = [
  "College - 6e",
  "College - 5e",
  "College - 4e",
  "College - 3e",
  "Lycee - Seconde",
  "Lycee - Premiere generale",
  "Lycee - Premiere technologique",
  "Lycee - Terminale generale",
  "Lycee - Terminale technologique",
  "CAP - 1re annee",
  "CAP - 2e annee",
  "Bac pro - Seconde",
  "Bac pro - Premiere",
  "Bac pro - Terminale",
  "BTS - 1re annee",
  "BTS - 2e annee",
  "BUT - 1re annee",
  "BUT - 2e annee",
  "BUT - 3e annee",
  "Licence - L1",
  "Licence - L2",
  "Licence - L3",
  "Master - M1",
  "Master - M2",
  "Autre",
];

const interestOptions = [
  "Sciences",
  "Technologie",
  "Informatique",
  "Design",
  "Art",
  "Psychologie",
  "Economie",
  "Entrepreneuriat",
  "Sport",
  "Communication",
  "Sante",
  "Environnement",
];

const careerOptions = [
  "Ingenieur logiciel",
  "UX designer",
  "Psychologue",
  "Medecin",
  "Avocat",
  "Architecte",
  "Data analyst",
  "Chef de projet",
  "Professeur",
  "Journaliste",
  "Entrepreneur",
  "Chercheur",
];

const onboardingSteps = [
  {
    title: "Identite",
    subtitle: "Les informations de base pour personnaliser tes conseils.",
  },
  {
    title: "Etudes",
    subtitle: "Ton niveau actuel et ton etablissement.",
  },
  {
    title: "Interets",
    subtitle: "Ce que tu aimes apprendre, explorer ou pratiquer.",
  },
  {
    title: "Projection",
    subtitle: "Les metiers et pistes qui t’attirent deja.",
  },
] as const;

const formationsCatalog: Formation[] = [
  {
    id: "for-dev-web-lyon",
    title: "BUT Informatique",
    institution: "IUT Lyon 1",
    city: "Villeurbanne",
    region: "Auvergne-Rhone-Alpes",
    domain: "Informatique",
    level: "Bac + 3",
    duration: "3 ans",
    mode: "Initial",
    summary: "Developpement web, algorithmique, data et gestion de projet numerique.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-cyber-paris",
    title: "Bachelor cybersécurité",
    institution: "Campus Numerique Paris",
    city: "Paris",
    region: "Ile-de-France",
    domain: "Informatique",
    level: "Bac + 3",
    duration: "3 ans",
    mode: "Alternance",
    summary: "Systemes, reseaux, securite offensive et gouvernance cyber.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-ux-nantes",
    title: "DN MADE Numerique, mention experience interactive",
    institution: "Lycee Leonard de Vinci",
    city: "Nantes",
    region: "Pays de la Loire",
    domain: "Design",
    level: "Bac + 3",
    duration: "3 ans",
    mode: "Initial",
    summary: "UX, interfaces, direction artistique et prototypage interactif.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-infirmier-lille",
    title: "Diplome d'Etat d'infirmier",
    institution: "IFSI du CHU de Lille",
    city: "Lille",
    region: "Hauts-de-France",
    domain: "Sante",
    level: "Bac + 3",
    duration: "3 ans",
    mode: "Initial",
    summary: "Sciences infirmieres, stages hospitaliers et accompagnement du patient.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-kine-marseille",
    title: "Diplome d'Etat de masseur-kinesitherapeute",
    institution: "IFMK Marseille",
    city: "Marseille",
    region: "Provence-Alpes-Cote d'Azur",
    domain: "Sante",
    level: "Bac + 5",
    duration: "5 ans",
    mode: "Initial",
    summary: "Anatomie, reeducation fonctionnelle et prise en charge therapeutique.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-droit-strasbourg",
    title: "Licence Droit",
    institution: "Universite de Strasbourg",
    city: "Strasbourg",
    region: "Grand Est",
    domain: "Droit",
    level: "Bac + 3",
    duration: "3 ans",
    mode: "Initial",
    summary: "Droit public, droit prive, methodologie juridique et expression ecrite.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-bts-mco-bordeaux",
    title: "BTS Management Commercial Operationnel",
    institution: "Lycee Gustave Eiffel",
    city: "Bordeaux",
    region: "Nouvelle-Aquitaine",
    domain: "Commerce",
    level: "Bac + 2",
    duration: "2 ans",
    mode: "Alternance",
    summary: "Relation client, animation commerciale et pilotage d'activite.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-agro-rennes",
    title: "BTSA Agronomie et cultures durables",
    institution: "Lycée agricole de Rennes",
    city: "Rennes",
    region: "Bretagne",
    domain: "Environnement",
    level: "Bac + 2",
    duration: "2 ans",
    mode: "Initial",
    summary: "Production vegetale, transition agricole et analyse de terrain.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-ingenieur-toulouse",
    title: "Diplome d'ingenieur en genie industriel",
    institution: "INSA Toulouse",
    city: "Toulouse",
    region: "Occitanie",
    domain: "Ingenierie",
    level: "Bac + 5",
    duration: "5 ans",
    mode: "Initial",
    summary: "Optimisation des systemes, production, data industrielle et qualite.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-bio-montpellier",
    title: "Licence Sciences de la vie",
    institution: "Universite de Montpellier",
    city: "Montpellier",
    region: "Occitanie",
    domain: "Sciences",
    level: "Bac + 3",
    duration: "3 ans",
    mode: "Initial",
    summary: "Biologie cellulaire, genetique, experimentation et analyse scientifique.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-data-grenoble",
    title: "Master Data et intelligence artificielle",
    institution: "Universite Grenoble Alpes",
    city: "Grenoble",
    region: "Auvergne-Rhone-Alpes",
    domain: "Informatique",
    level: "Bac + 5",
    duration: "2 ans",
    mode: "Initial",
    summary: "Machine learning, ingenierie des donnees et mise en production IA.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-archi-lille",
    title: "Diplome d'Etat d'architecte",
    institution: "ENSAPL",
    city: "Villeneuve-d'Ascq",
    region: "Hauts-de-France",
    domain: "Architecture",
    level: "Bac + 5",
    duration: "5 ans",
    mode: "Initial",
    summary: "Conception architecturale, urbanisme, maquette et culture du projet.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-animation-angouleme",
    title: "Bachelor Animation 2D/3D",
    institution: "Ecole des metiers de l'image",
    city: "Angouleme",
    region: "Nouvelle-Aquitaine",
    domain: "Art",
    level: "Bac + 3",
    duration: "3 ans",
    mode: "Initial",
    summary: "Storyboard, character design, pipeline 3D et narration visuelle.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-psy-rouen",
    title: "Licence Psychologie",
    institution: "Universite de Rouen Normandie",
    city: "Rouen",
    region: "Normandie",
    domain: "Psychologie",
    level: "Bac + 3",
    duration: "3 ans",
    mode: "Initial",
    summary: "Psychologie cognitive, clinique, statistique et observation de terrain.",
    url: "https://www.onisep.fr",
  },
  {
    id: "for-tourisme-nice",
    title: "BTS Tourisme",
    institution: "Lycee Paul Augier",
    city: "Nice",
    region: "Provence-Alpes-Cote d'Azur",
    domain: "Tourisme",
    level: "Bac + 2",
    duration: "2 ans",
    mode: "Alternance",
    summary: "Accueil, production de voyages, marketing destination et langues.",
    url: "https://www.onisep.fr",
  },
];

const allFilterValue = "all";
const regionOptions = Array.from(new Set(formationsCatalog.map((formation) => formation.region))).sort();
const domainOptions = Array.from(new Set(formationsCatalog.map((formation) => formation.domain))).sort();
const levelOptions = Array.from(new Set(formationsCatalog.map((formation) => formation.level))).sort();

export default function App() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(emptyProfile);
  const [profileComplete, setProfileComplete] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [establishmentQuery, setEstablishmentQuery] = useState("");
  const deferredEstablishmentQuery = useDeferredValue(establishmentQuery);
  const [establishmentSuggestions, setEstablishmentSuggestions] = useState<EstablishmentSuggestion[]>([]);
  const [establishmentLoading, setEstablishmentLoading] = useState(false);
  const [formationSearch, setFormationSearch] = useState("");
  const deferredFormationSearch = useDeferredValue(formationSearch);
  const [selectedRegion, setSelectedRegion] = useState(allFilterValue);
  const [selectedDomain, setSelectedDomain] = useState(allFilterValue);
  const [selectedLevel, setSelectedLevel] = useState(allFilterValue);
  const shouldSearchEstablishments =
    Boolean(user) && !profileComplete && deferredEstablishmentQuery.trim().length >= 2;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setError(null);

      if (!nextUser) {
        setProfile(emptyProfile);
        setProfileComplete(false);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);

      try {
        const snapshot = await getDoc(doc(db, "users", nextUser.uid));
        const data = snapshot.data() as Partial<UserProfile & { onboardingCompleted?: boolean }> | undefined;
        const identity = inferIdentityFromUser(nextUser);

        if (!data) {
          setProfile({
            ...emptyProfile,
            firstName: identity.firstName,
            lastName: identity.lastName,
          });
          setProfileComplete(false);
          setStepIndex(0);
          return;
        }

        const nextProfile: UserProfile = {
          firstName: preferFilledString(data.firstName, identity.firstName),
          lastName: preferFilledString(data.lastName, identity.lastName),
          age: String(data.age ?? ""),
          schoolYear: String(data.schoolYear ?? ""),
          establishmentName: String(data.establishmentName ?? ""),
          establishmentCity: String(data.establishmentCity ?? ""),
          establishmentType: String(data.establishmentType ?? ""),
          interestTags: normalizeStringArray(data.interestTags),
          interests: String(data.interests ?? ""),
          desiredCareerTags: normalizeStringArray(data.desiredCareerTags),
          desiredCareers: String(data.desiredCareers ?? ""),
          updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : undefined,
        };

        setProfile(nextProfile);
        setEstablishmentQuery(nextProfile.establishmentName);
        const completed = hasCompletedProfile(nextProfile) && data.onboardingCompleted === true;
        setProfileComplete(completed);
        setStepIndex(completed ? onboardingSteps.length - 1 : findFirstIncompleteStep(nextProfile));
      } finally {
        setProfileLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    const query = deferredEstablishmentQuery.trim();
    if (!shouldSearchEstablishments) {
      return;
    }

    let cancelled = false;

    const timeoutId = window.setTimeout(async () => {
      setEstablishmentLoading(true);

      try {
        const response = await fetch(`/api/education/establishments?q=${encodeURIComponent(query)}`);
        const data = (await response.json()) as {
          ok: boolean;
          results?: EstablishmentSuggestion[];
          error?: string;
        };

        if (cancelled) {
          return;
        }

        if (!response.ok || !data.ok) {
          throw new Error(data.error ?? `Suggestions failed with status ${response.status}.`);
        }

        setEstablishmentSuggestions(data.results ?? []);
      } catch (suggestionError) {
        if (!cancelled) {
          setEstablishmentSuggestions([]);
          setError(
            suggestionError instanceof Error
              ? suggestionError.message
              : "Impossible de charger les suggestions d'etablissement.",
          );
        }
      } finally {
        if (!cancelled) {
          setEstablishmentLoading(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [deferredEstablishmentQuery, shouldSearchEstablishments]);

  const currentStep = onboardingSteps[stepIndex];
  const canGoNext = useMemo(() => validateStep(stepIndex, profile), [profile, stepIndex]);
  const progress = `${stepIndex + 1}/${onboardingSteps.length}`;
  const filteredFormations = useMemo(() => {
    const query = normalizeSearch(deferredFormationSearch);

    return formationsCatalog.filter((formation) => {
      const matchesQuery =
        query.length === 0 ||
        normalizeSearch(
          [
            formation.title,
            formation.institution,
            formation.city,
            formation.region,
            formation.domain,
            formation.level,
            formation.mode,
            formation.summary,
          ].join(" "),
        ).includes(query);

      const matchesRegion =
        selectedRegion === allFilterValue || formation.region === selectedRegion;
      const matchesDomain =
        selectedDomain === allFilterValue || formation.domain === selectedDomain;
      const matchesLevel =
        selectedLevel === allFilterValue || formation.level === selectedLevel;

      return matchesQuery && matchesRegion && matchesDomain && matchesLevel;
    });
  }, [deferredFormationSearch, selectedDomain, selectedLevel, selectedRegion]);

  const saveBasicProfile = async (targetUser: User, nextDisplayName: string) => {
    await setDoc(
      doc(db, "users", targetUser.uid),
      {
        displayName: nextDisplayName,
        email: targetUser.email ?? "",
        providerId: targetUser.providerData[0]?.providerId ?? "password",
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  };

  const resetError = () => {
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    resetError();
    setLoading(true);

    try {
      if (mode === "register") {
        const credentials = await createUserWithEmailAndPassword(auth, email, password);
        const nextDisplayName = displayName.trim();

        if (nextDisplayName) {
          await updateProfile(credentials.user, { displayName: nextDisplayName });
        }

        await saveBasicProfile(
          credentials.user,
          nextDisplayName || credentials.user.email?.split("@")[0] || "Student",
        );
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Impossible de se connecter.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    resetError();
    setLoading(true);

    try {
      const credentials = await signInWithPopup(auth, googleProvider);
      await saveBasicProfile(
        credentials.user,
        credentials.user.displayName ||
          credentials.user.email?.split("@")[0] ||
          "Student",
      );
    } catch (signInError) {
      const message =
        signInError instanceof Error ? signInError.message : "Connexion Google impossible.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    resetError();
    setLoading(true);

    try {
      await signOut(auth);
    } catch (signOutError) {
      setError(
        signOutError instanceof Error ? signOutError.message : "Deconnexion impossible.",
      );
    } finally {
      setLoading(false);
    }
  };

  const updateProfileField = (field: keyof UserProfile, value: string) => {
    setProfile((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const toggleProfileTag = (field: "interestTags" | "desiredCareerTags", value: string) => {
    setProfile((current) => {
      const existing = current[field];
      return {
        ...current,
        [field]: existing.includes(value)
          ? existing.filter((item) => item !== value)
          : [...existing, value],
      };
    });
  };

  const handleEstablishmentChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setEstablishmentQuery(value);
    setEstablishmentLoading(false);
    setProfile((current) => ({
      ...current,
      establishmentName: value,
      establishmentCity: "",
      establishmentType: "",
    }));
  };

  const handleSelectEstablishment = (suggestion: EstablishmentSuggestion) => {
    setEstablishmentQuery(suggestion.name);
    setEstablishmentSuggestions([]);
    setEstablishmentLoading(false);
    setProfile((current) => ({
      ...current,
      establishmentName: suggestion.name,
      establishmentCity: suggestion.city,
      establishmentType: suggestion.type,
    }));
  };

  const handleNext = () => {
    if (!canGoNext) {
      setError("Complète cette etape avant de continuer.");
      return;
    }

    resetError();
    setStepIndex((current) => Math.min(current + 1, onboardingSteps.length - 1));
  };

  const handleBack = () => {
    resetError();
    setStepIndex((current) => Math.max(current - 1, 0));
  };

  const handleCompleteOnboarding = async () => {
    if (!user || !hasCompletedProfile(profile)) {
      setError("Le profil n'est pas encore complet.");
      return;
    }

    resetError();
    setProfileSaving(true);

    try {
      await setDoc(
        doc(db, "users", user.uid),
        {
          ...profile,
          email: user.email ?? "",
          onboardingCompleted: true,
          updatedAt: new Date().toISOString(),
          serverUpdatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      await updateProfile(user, {
        displayName: `${profile.firstName} ${profile.lastName}`.trim(),
      });

      setProfileComplete(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Impossible d'enregistrer le profil.");
    } finally {
      setProfileSaving(false);
    }
  };

  if (user && profileLoading) {
    return (
      <main className="workspace-shell workspace-loading">
        <p>Chargement du profil...</p>
      </main>
    );
  }

  if (user && !profileComplete) {
    return (
      <main className="workspace-shell onboarding-shell">
        <div className="workspace-topbar">
          <div>
            <p className="eyebrow">Profil etudiant</p>
            <h1 className="workspace-title">Avant de continuer, complete ton profil.</h1>
          </div>
          <button className="ghost-button" disabled={loading || profileSaving} onClick={handleSignOut} type="button">
            Sign out
          </button>
        </div>

        <section className="wizard-frame">
          <aside className="wizard-sidebar">
            <span className="step-pill">Etape {progress}</span>
            <h2>{currentStep.title}</h2>
            <p>{currentStep.subtitle}</p>
            <div className="step-list">
              {onboardingSteps.map((step, index) => (
                <article className={`step-card ${index === stepIndex ? "active" : ""}`} key={step.title}>
                  <span>0{index + 1}</span>
                  <strong>{step.title}</strong>
                </article>
              ))}
            </div>
          </aside>

          <section className="wizard-card">
            {stepIndex === 0 ? (
              <div className="fields-grid">
                <label>
                  Prenom
                  <input
                    onChange={(event) => updateProfileField("firstName", event.target.value)}
                    placeholder="Nabil"
                    value={profile.firstName}
                  />
                </label>
                <label>
                  Nom
                  <input
                    onChange={(event) => updateProfileField("lastName", event.target.value)}
                    placeholder="Khouani"
                    value={profile.lastName}
                  />
                </label>
                <label>
                  Age
                  <input
                    inputMode="numeric"
                    onChange={(event) => updateProfileField("age", event.target.value)}
                    placeholder="17"
                    value={profile.age}
                  />
                </label>
              </div>
            ) : null}

            {stepIndex === 1 ? (
              <div className="fields-grid">
                <label>
                  Annee / niveau
                  <select
                    onChange={(event) => updateProfileField("schoolYear", event.target.value)}
                    value={profile.schoolYear}
                  >
                    <option value="">Choisir un niveau</option>
                    {schoolYearOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="full-width">
                  Etablissement
                  <input
                    onChange={handleEstablishmentChange}
                    placeholder="Commence a taper ton etablissement..."
                    value={establishmentQuery}
                  />
                  {shouldSearchEstablishments && establishmentLoading ? (
                    <small className="helper-text">Recherche en cours...</small>
                  ) : null}
                  {shouldSearchEstablishments && establishmentSuggestions.length > 0 ? (
                    <div className="suggestions-list">
                      {establishmentSuggestions.map((suggestion) => (
                        <button
                          className="suggestion-item"
                          key={`${suggestion.id}-${suggestion.name}`}
                          onClick={() => handleSelectEstablishment(suggestion)}
                          type="button"
                        >
                          <strong>{suggestion.name}</strong>
                          <span>
                            {suggestion.type} · {suggestion.city} {suggestion.postalCode}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </label>
                <div className="meta-row">
                  {profile.establishmentType ? <span>{profile.establishmentType}</span> : null}
                  {profile.establishmentCity ? <span>{profile.establishmentCity}</span> : null}
                </div>
              </div>
            ) : null}

            {stepIndex === 2 ? (
              <div className="fields-grid">
                <div className="full-width">
                  <span className="field-title">Choix rapides</span>
                  <div className="chips-row">
                    {interestOptions.map((option) => (
                      <button
                        className={`choice-chip ${profile.interestTags.includes(option) ? "active" : ""}`}
                        key={option}
                        onClick={() => toggleProfileTag("interestTags", option)}
                        type="button"
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="full-width">
                  Centres d'interet
                  <textarea
                    onChange={(event) => updateProfileField("interests", event.target.value)}
                    placeholder="Sciences, design, code, sport, economie, psychologie..."
                    rows={5}
                    value={profile.interests}
                  />
                </label>
              </div>
            ) : null}

            {stepIndex === 3 ? (
              <div className="fields-grid">
                <div className="full-width">
                  <span className="field-title">Metiers proposes</span>
                  <div className="chips-row">
                    {careerOptions.map((option) => (
                      <button
                        className={`choice-chip ${profile.desiredCareerTags.includes(option) ? "active" : ""}`}
                        key={option}
                        onClick={() => toggleProfileTag("desiredCareerTags", option)}
                        type="button"
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="full-width">
                  Metiers ou pistes qui t'attirent
                  <textarea
                    onChange={(event) => updateProfileField("desiredCareers", event.target.value)}
                    placeholder="UX designer, psychologue, ingenieur logiciel, avocat..."
                    rows={6}
                    value={profile.desiredCareers}
                  />
                </label>
              </div>
            ) : null}

            <div className="wizard-actions">
              <button className="secondary-button" disabled={stepIndex === 0 || profileSaving} onClick={handleBack} type="button">
                Retour
              </button>

              {stepIndex < onboardingSteps.length - 1 ? (
                <button className="primary-button inline-button" disabled={!canGoNext || profileSaving} onClick={handleNext} type="button">
                  Suivant
                </button>
              ) : (
                <button
                  className="primary-button inline-button"
                  disabled={!hasCompletedProfile(profile) || profileSaving}
                  onClick={handleCompleteOnboarding}
                  type="button"
                >
                  {profileSaving ? "Enregistrement..." : "Terminer"}
                </button>
              )}
            </div>

            {error ? <p className="feedback error">{translateFirebaseError(error)}</p> : null}
          </section>
        </section>
      </main>
    );
  }

  if (user) {
    return (
      <main className="workspace-shell">
        <div className="workspace-topbar">
          <div>
            <p className="eyebrow">Study Guide</p>
            <h1 className="workspace-title">Espace principal</h1>
          </div>
          <button className="ghost-button" disabled={loading} onClick={handleSignOut} type="button">
            Sign out
          </button>
        </div>

        <section className="main-placeholder formations-layout">
          <article className="placeholder-card formations-hero">
            <p className="eyebrow">Catalogue</p>
            <h2>{profile.firstName ? `Bonjour ${profile.firstName},` : "Bonjour,"} explore les formations.</h2>
            <p>
              Commence par chercher une formation, puis affine avec les filtres par region,
              domaine et niveau.
            </p>
          </article>

          <section className="placeholder-card formations-toolbar" aria-label="Recherche de formations">
            <label className="search-field">
              Recherche
              <input
                onChange={(event) => setFormationSearch(event.target.value)}
                placeholder="Ex. informatique, design, BTS, Lyon..."
                value={formationSearch}
              />
            </label>

            <div className="filters-grid">
              <label>
                Region
                <select onChange={(event) => setSelectedRegion(event.target.value)} value={selectedRegion}>
                  <option value={allFilterValue}>Toutes les regions</option>
                  {regionOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Domaine
                <select onChange={(event) => setSelectedDomain(event.target.value)} value={selectedDomain}>
                  <option value={allFilterValue}>Tous les domaines</option>
                  {domainOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Niveau
                <select onChange={(event) => setSelectedLevel(event.target.value)} value={selectedLevel}>
                  <option value={allFilterValue}>Tous les niveaux</option>
                  {levelOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="formations-meta">
              <span>{filteredFormations.length} formation(s)</span>
              <button
                className="secondary-button inline-button"
                onClick={() => {
                  setFormationSearch("");
                  setSelectedRegion(allFilterValue);
                  setSelectedDomain(allFilterValue);
                  setSelectedLevel(allFilterValue);
                }}
                type="button"
              >
                Reinitialiser
              </button>
            </div>
          </section>

          <section className="formations-grid" aria-label="Liste des formations">
            {filteredFormations.length > 0 ? (
              filteredFormations.map((formation) => (
                <article className="placeholder-card formation-card" key={formation.id}>
                  <div className="formation-card-top">
                    <span className="step-pill">{formation.domain}</span>
                    <span className="formation-mode">{formation.mode}</span>
                  </div>
                  <h3>{formation.title}</h3>
                  <p className="formation-school">{formation.institution}</p>
                  <p className="formation-summary">{formation.summary}</p>
                  <div className="formation-tags">
                    <span>{formation.region}</span>
                    <span>{formation.city}</span>
                    <span>{formation.level}</span>
                    <span>{formation.duration}</span>
                  </div>
                  <a className="formation-link" href={formation.url} rel="noreferrer" target="_blank">
                    Voir la fiche
                  </a>
                </article>
              ))
            ) : (
              <article className="placeholder-card formation-empty">
                <h3>Aucune formation ne correspond aux filtres.</h3>
                <p>Elargis la recherche ou retire un filtre pour afficher plus de resultats.</p>
              </article>
            )}
          </section>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <p className="eyebrow">Study Guide</p>
        <h1>{mode === "login" ? "Se connecter" : "Creer un compte"}</h1>
        <p className="auth-copy">
          Une base propre pour construire l&apos;app de conseils d&apos;orientation et d&apos;etudes.
        </p>

        <button
          className="google-button"
          disabled={loading || !hasFirebaseConfig}
          onClick={handleGoogleSignIn}
          type="button"
        >
          Continuer avec Google
        </button>

        <div className="divider">
          <span>ou</span>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "register" ? (
            <label>
              Nom visible
              <input
                autoComplete="name"
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Nabil"
                value={displayName}
              />
            </label>
          ) : null}

          <label>
            Email
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              type="email"
              value={email}
            />
          </label>

          <label>
            Mot de passe
            <input
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              minLength={6}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimum 6 caracteres"
              type="password"
              value={password}
            />
          </label>

          <button className="primary-button" disabled={loading || !hasFirebaseConfig} type="submit">
            {loading ? "Chargement..." : mode === "login" ? "Connexion" : "Creer mon compte"}
          </button>
        </form>

        <p className="auth-switch">
          {mode === "login" ? "Pas encore de compte ?" : "Deja un compte ?"}{" "}
          <button
            className="link-button"
            onClick={() => {
              resetError();
              setMode(mode === "login" ? "register" : "login");
            }}
            type="button"
          >
            {mode === "login" ? "Creer un compte" : "Se connecter"}
          </button>
        </p>

        {error ? <p className="feedback error">{translateFirebaseError(error)}</p> : null}
      </section>
    </main>
  );
}

function hasCompletedProfile(profile: UserProfile) {
  return (
    profile.firstName.trim().length > 0 &&
    profile.lastName.trim().length > 0 &&
    profile.age.trim().length > 0 &&
    profile.schoolYear.trim().length > 0 &&
    profile.establishmentName.trim().length > 0 &&
    (profile.interestTags.length > 0 || profile.interests.trim().length > 0) &&
    (profile.desiredCareerTags.length > 0 || profile.desiredCareers.trim().length > 0)
  );
}

function findFirstIncompleteStep(profile: UserProfile) {
  if (!validateStep(0, profile)) {
    return 0;
  }

  if (!validateStep(1, profile)) {
    return 1;
  }

  if (!validateStep(2, profile)) {
    return 2;
  }

  return 3;
}

function validateStep(stepIndex: number, profile: UserProfile) {
  switch (stepIndex) {
    case 0:
      return (
        profile.firstName.trim().length > 0 &&
        profile.lastName.trim().length > 0 &&
        profile.age.trim().length > 0
      );
    case 1:
      return (
        profile.schoolYear.trim().length > 0 &&
        profile.establishmentName.trim().length > 0
      );
    case 2:
      return profile.interestTags.length > 0 || profile.interests.trim().length > 0;
    case 3:
      return profile.desiredCareerTags.length > 0 || profile.desiredCareers.trim().length > 0;
    default:
      return false;
  }
}

function inferIdentityFromUser(user: User) {
  const source = user.displayName?.trim();
  if (!source) {
    return {
      firstName: "",
      lastName: "",
    };
  }

  const parts = source.split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] ?? "",
    lastName: parts.slice(1).join(" "),
  };
}

function normalizeStringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function preferFilledString(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim().length > 0 ? value : fallback;
}

function translateFirebaseError(message: string) {
  if (message.includes("auth/account-exists-with-different-credential")) {
    return "Un compte existe deja avec une autre methode de connexion.";
  }

  if (message.includes("auth/popup-closed-by-user")) {
    return "La fenetre Google a ete fermee avant la connexion.";
  }

  if (message.includes("auth/invalid-credential")) {
    return "Identifiants invalides.";
  }

  if (message.includes("auth/invalid-email")) {
    return "Adresse email invalide.";
  }

  if (message.includes("auth/email-already-in-use")) {
    return "Cette adresse email est deja utilisee.";
  }

  if (message.includes("auth/user-not-found") || message.includes("auth/wrong-password")) {
    return "Email ou mot de passe incorrect.";
  }

  if (message.includes("auth/too-many-requests")) {
    return "Trop de tentatives. Reessaie plus tard.";
  }

  return message;
}

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
