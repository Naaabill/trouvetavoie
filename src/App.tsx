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
  academicRecords: AcademicRecord[];
  updatedAt?: string;
};

type AcademicRecord = {
  yearLabel: string;
  grades: Record<string, string>;
};

type AcademicRecordTemplate = {
  yearLabel: string;
  subjects: string[];
};

type Formation = {
  id: string;
  title: string;
  institution: string;
  city: string;
  department?: string;
  region: string;
  domain: string;
  level: string;
  duration: string;
  mode: string;
  summary: string;
  admission: string;
  highlights: string[];
  careers: string[];
  keywords: string[];
  targetStages: AcademicStage[];
  latitude: number;
  longitude: number;
  sourceUrl?: string;
  establishmentUrl?: string;
  trackLabels?: string[];
  certificationLabels?: string[];
};

type AcademicStage =
  | "college"
  | "lycee"
  | "bac-pro-cap"
  | "bts"
  | "but-licence"
  | "master"
  | "general";

type FormationRecommendation = {
  formation: Formation;
  score: number;
  reasons: string[];
};

type FormationSearchResponse = {
  ok: boolean;
  formations?: Formation[];
  totalCount?: number;
  year?: string;
  error?: string;
};

type FormationDetailResponse = {
  ok: boolean;
  formation?: Formation;
  error?: string;
};

type ChatMessage = {
  role: "user" | "model";
  text: string;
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
  academicRecords: [],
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
    title: "Resultats",
    subtitle: "Tes notes recentes pour mieux ajuster les recommandations.",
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
    admission: "Accessible apres le bac. Bon choix pour un profil lycee ou bac techno qui veut un cadre concret et professionnalisant.",
    highlights: ["Programmation web", "Bases de donnees", "Algorithmique", "Gestion de projet"],
    careers: ["Ingenieur logiciel", "Data analyst", "Chef de projet"],
    keywords: ["informatique", "technologie", "code", "developpement", "data"],
    targetStages: ["college", "lycee", "bac-pro-cap", "bts"],
    latitude: 45.7832,
    longitude: 4.8796,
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
    admission: "Accessible apres le bac, avec un bon fit pour les profils attirés par les reseaux, la securite et l'alternance.",
    highlights: ["Reseaux", "Audit de securite", "Systemes", "Gestion des risques"],
    careers: ["Ingenieur logiciel", "Chef de projet", "Data analyst"],
    keywords: ["informatique", "technologie", "cyber", "reseaux", "securite"],
    targetStages: ["lycee", "bac-pro-cap", "bts"],
    latitude: 48.8566,
    longitude: 2.3522,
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
    admission: "Formation creative apres le bac, ideale pour un profil qui aime le design, le numerique et les usages.",
    highlights: ["UX research", "Prototype d'interface", "Design visuel", "Culture numerique"],
    careers: ["UX designer", "Chef de projet", "Journaliste"],
    keywords: ["design", "art", "ux", "interface", "communication", "numerique"],
    targetStages: ["lycee", "bac-pro-cap", "college"],
    latitude: 47.2184,
    longitude: -1.5536,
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
    admission: "Accessible apres le bac avec une forte dimension terrain, pour des profils empathiques et a l'aise avec le soin.",
    highlights: ["Sciences infirmieres", "Stages cliniques", "Relation patient", "Protocoles de soin"],
    careers: ["Medecin", "Professeur", "Chercheur"],
    keywords: ["sante", "medecin", "soin", "patient", "biologie"],
    targetStages: ["lycee", "bac-pro-cap", "college"],
    latitude: 50.6292,
    longitude: 3.0573,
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
    admission: "Parcours long, conseille pour un profil attire par la sante, le mouvement et la relation d'accompagnement.",
    highlights: ["Anatomie", "Reeducation", "Biomecanique", "Pratique clinique"],
    careers: ["Medecin", "Chercheur", "Professeur"],
    keywords: ["sante", "sport", "medecin", "corps", "reeducation"],
    targetStages: ["lycee", "but-licence"],
    latitude: 43.2965,
    longitude: 5.3698,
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
    admission: "Bonne porte d'entree apres le bac pour un profil qui aime argumenter, analyser et structurer sa pensee.",
    highlights: ["Droit public", "Droit prive", "Methodologie", "Expression ecrite"],
    careers: ["Avocat", "Professeur", "Journaliste"],
    keywords: ["droit", "avocat", "argumentation", "redaction", "societe"],
    targetStages: ["lycee", "college", "bac-pro-cap"],
    latitude: 48.5734,
    longitude: 7.7521,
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
    admission: "Format court et concret, tres pertinent pour un profil qui vise rapidement l'emploi ou l'alternance.",
    highlights: ["Relation client", "Management", "Pilotage commercial", "Analyse des ventes"],
    careers: ["Entrepreneur", "Chef de projet", "Journaliste"],
    keywords: ["economie", "entrepreneuriat", "commerce", "vente", "management"],
    targetStages: ["lycee", "bac-pro-cap", "college"],
    latitude: 44.8378,
    longitude: -0.5792,
  },
  {
    id: "for-agro-rennes",
    title: "BTSA Agronomie et cultures durables",
    institution: "Lycee agricole de Rennes",
    city: "Rennes",
    region: "Bretagne",
    domain: "Environnement",
    level: "Bac + 2",
    duration: "2 ans",
    mode: "Initial",
    summary: "Production vegetale, transition agricole et analyse de terrain.",
    admission: "Formation adaptee a un profil sensible aux questions de terrain, de nature et de transition environnementale.",
    highlights: ["Agronomie", "Developpement durable", "Analyse de terrain", "Cultures durables"],
    careers: ["Chercheur", "Entrepreneur", "Professeur"],
    keywords: ["environnement", "sciences", "nature", "agronomie", "durable"],
    targetStages: ["lycee", "bac-pro-cap", "college"],
    latitude: 48.1173,
    longitude: -1.6778,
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
    admission: "Parcours exigeant, adapte a un profil solide en sciences ou technologie qui vise de l'expertise technique.",
    highlights: ["Production", "Optimisation", "Qualite", "Data industrielle"],
    careers: ["Ingenieur logiciel", "Chef de projet", "Chercheur"],
    keywords: ["sciences", "technologie", "ingenierie", "production", "industrie"],
    targetStages: ["lycee", "but-licence"],
    latitude: 43.6047,
    longitude: 1.4442,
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
    admission: "Formation universitaire generaliste pour un profil curieux, scientifique et a l'aise avec l'analyse.",
    highlights: ["Biologie", "Genetique", "Experimentation", "Analyse scientifique"],
    careers: ["Chercheur", "Medecin", "Professeur"],
    keywords: ["sciences", "sante", "biologie", "laboratoire", "chercheur"],
    targetStages: ["lycee", "college", "bac-pro-cap"],
    latitude: 43.611,
    longitude: 3.8767,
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
    admission: "Master specialise, surtout pertinent pour un profil deja engage dans un cursus informatique ou mathematique.",
    highlights: ["Machine learning", "Data engineering", "MLOps", "IA appliquee"],
    careers: ["Data analyst", "Ingenieur logiciel", "Chercheur"],
    keywords: ["data", "ia", "informatique", "sciences", "algorithmique"],
    targetStages: ["bts", "but-licence", "master"],
    latitude: 45.1885,
    longitude: 5.7245,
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
    admission: "Parcours long qui convient a un profil visuel, creatif et rigoureux, interesse par la conception d'espaces.",
    highlights: ["Conception", "Urbanisme", "Maquette", "Culture architecturale"],
    careers: ["Architecte", "UX designer", "Chef de projet"],
    keywords: ["architecture", "design", "art", "espace", "projet"],
    targetStages: ["lycee", "college", "bac-pro-cap"],
    latitude: 50.6109,
    longitude: 3.1422,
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
    admission: "Tres coherent pour un profil creatif attire par l'image, l'illustration et la narration numerique.",
    highlights: ["Storyboard", "Animation 2D/3D", "Character design", "Narration visuelle"],
    careers: ["UX designer", "Journaliste", "Entrepreneur"],
    keywords: ["art", "design", "animation", "image", "creation"],
    targetStages: ["lycee", "bac-pro-cap", "college"],
    latitude: 45.6484,
    longitude: 0.1562,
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
    admission: "Bonne piste pour un profil a l'ecoute, curieux du comportement humain et a l'aise avec l'analyse.",
    highlights: ["Psychologie cognitive", "Clinique", "Statistiques", "Observation"],
    careers: ["Psychologue", "Professeur", "Chercheur"],
    keywords: ["psychologie", "comportement", "ecoute", "relation", "sante"],
    targetStages: ["lycee", "college", "bac-pro-cap"],
    latitude: 49.4431,
    longitude: 1.0993,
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
    admission: "Formation courte et tres operationnelle pour un profil communicant, a l'aise dans la relation et l'organisation.",
    highlights: ["Accueil", "Marketing destination", "Langues", "Production touristique"],
    careers: ["Journaliste", "Entrepreneur", "Chef de projet"],
    keywords: ["communication", "tourisme", "voyage", "langues", "relation client"],
    targetStages: ["lycee", "bac-pro-cap", "college"],
    latitude: 43.7102,
    longitude: 7.262,
  },
];

const allFilterValue = "all";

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
  const [formations, setFormations] = useState<Formation[]>([]);
  const [formationsTotalCount, setFormationsTotalCount] = useState(0);
  const [formationsYear, setFormationsYear] = useState("");
  const [formationsLoading, setFormationsLoading] = useState(false);
  const [formationsLoadingMore, setFormationsLoadingMore] = useState(false);
  const [selectedFormationId, setSelectedFormationId] = useState<string | null>(getSelectedFormationIdFromHash);
  const [fetchedFormationDetail, setFetchedFormationDetail] = useState<Formation | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: "model",
      text: "Je peux t'aider a comparer des formations, comprendre un BUT, ou preparer ton orientation.",
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const shouldSearchEstablishments =
    Boolean(user) && !profileComplete && deferredEstablishmentQuery.trim().length >= 2;

  useEffect(() => {
    const syncSelectedFormation = () => {
      setSelectedFormationId(getSelectedFormationIdFromHash());
    };

    syncSelectedFormation();
    window.addEventListener("hashchange", syncSelectedFormation);

    return () => {
      window.removeEventListener("hashchange", syncSelectedFormation);
    };
  }, []);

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
          academicRecords: syncAcademicRecords(
            normalizeAcademicRecords(data.academicRecords),
            getAcademicRecordTemplate(String(data.schoolYear ?? "")),
          ),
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

  useEffect(() => {
    if (!user || !profileComplete) {
      return;
    }

    let cancelled = false;

    const loadFormations = async () => {
      setFormationsLoading(true);

      try {
        const response = await fetch(
          `/api/education/formations?${new URLSearchParams({
            q: deferredFormationSearch.trim(),
            region: selectedRegion === allFilterValue ? "" : selectedRegion,
            domain: selectedDomain === allFilterValue ? "" : selectedDomain,
            level: selectedLevel === allFilterValue ? "" : selectedLevel,
            offset: "0",
            limit: "24",
          }).toString()}`,
        );

        const data = (await response.json()) as FormationSearchResponse;

        if (cancelled) {
          return;
        }

        if (!response.ok || !data.ok) {
          throw new Error(data.error ?? `Formation search failed with status ${response.status}.`);
        }

        setFormations(data.formations ?? []);
        setFormationsTotalCount(data.totalCount ?? 0);
        setFormationsYear(data.year ?? "");
      } catch (formationError) {
        if (!cancelled) {
          setFormations(formationsCatalog);
          setFormationsTotalCount(formationsCatalog.length);
          setFormationsYear("");
          setError(
            formationError instanceof Error
              ? formationError.message
              : "Impossible de charger les formations.",
          );
        }
      } finally {
        if (!cancelled) {
          setFormationsLoading(false);
        }
      }
    };

    void loadFormations();

    return () => {
      cancelled = true;
    };
  }, [deferredFormationSearch, profileComplete, selectedDomain, selectedLevel, selectedRegion, user]);

  useEffect(() => {
    if (!selectedFormationId) {
      return;
    }

    const existingFormation = formations.find((formation) => formation.id === selectedFormationId);
    if (existingFormation || fetchedFormationDetail?.id === selectedFormationId) {
      return;
    }

    let cancelled = false;

    const loadFormationDetail = async () => {
      try {
        const response = await fetch(
          `/api/education/formation-detail?id=${encodeURIComponent(selectedFormationId)}`,
        );
        const data = (await response.json()) as FormationDetailResponse;

        if (cancelled) {
          return;
        }

        if (!response.ok || !data.ok || !data.formation) {
          throw new Error(data.error ?? `Formation detail failed with status ${response.status}.`);
        }

        setFetchedFormationDetail(data.formation);
      } catch (detailError) {
        if (!cancelled) {
          setError(
            detailError instanceof Error
              ? detailError.message
              : "Impossible de charger cette fiche formation.",
          );
        }
      }
    };

    void loadFormationDetail();

    return () => {
      cancelled = true;
    };
  }, [fetchedFormationDetail?.id, formations, selectedFormationId]);

  const currentStep = onboardingSteps[stepIndex];
  const academicRecordTemplate = useMemo(
    () => getAcademicRecordTemplate(profile.schoolYear),
    [profile.schoolYear],
  );
  const canGoNext = useMemo(() => validateStep(stepIndex, profile), [profile, stepIndex]);
  const progress = `${stepIndex + 1}/${onboardingSteps.length}`;
  const regionOptions = useMemo(
    () => Array.from(new Set(formations.map((formation) => formation.region))).filter(Boolean).sort(),
    [formations],
  );
  const domainOptions = useMemo(
    () => Array.from(new Set(formations.map((formation) => formation.domain))).filter(Boolean).sort(),
    [formations],
  );
  const levelOptions = useMemo(
    () => Array.from(new Set(formations.map((formation) => formation.level))).filter(Boolean).sort(),
    [formations],
  );

  const rankedFormations = useMemo(
    () =>
      formations
        .map((formation) => scoreFormationForProfile(formation, profile))
        .sort(
          (left, right) =>
            right.score - left.score ||
            left.formation.title.localeCompare(right.formation.title, "fr"),
        ),
    [formations, profile],
  );

  const filteredFormations = rankedFormations;

  const selectedFormationDetail = useMemo(() => {
    if (!selectedFormationId) {
      return null;
    }

    return (
      formations.find((formation) => formation.id === selectedFormationId) ??
      (fetchedFormationDetail?.id === selectedFormationId ? fetchedFormationDetail : null)
    );
  }, [fetchedFormationDetail, formations, selectedFormationId]);

  const selectedFormationRecommendation = useMemo(
    () =>
      selectedFormationDetail
        ? scoreFormationForProfile(selectedFormationDetail, profile)
        : null,
    [profile, selectedFormationDetail],
  );

  const recommendedFormations = useMemo(
    () => rankedFormations.filter((item) => item.score > 0).slice(0, 3),
    [rankedFormations],
  );

  const profileFocus = useMemo(() => buildProfileFocus(profile), [profile]);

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

  const handleSchoolYearChange = (value: string) => {
    setProfile((current) => ({
      ...current,
      schoolYear: value,
      academicRecords: syncAcademicRecords(current.academicRecords, getAcademicRecordTemplate(value)),
    }));
  };

  const handleAcademicGradeChange = (yearLabel: string, subject: string, value: string) => {
    setProfile((current) => ({
      ...current,
      academicRecords: current.academicRecords.map((record) =>
        record.yearLabel === yearLabel
          ? {
              ...record,
              grades: {
                ...record.grades,
                [subject]: value,
              },
            }
          : record,
      ),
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

  const handleResetFilters = () => {
    setFormationSearch("");
    setSelectedRegion(allFilterValue);
    setSelectedDomain(allFilterValue);
    setSelectedLevel(allFilterValue);
  };

  const handleLoadMoreFormations = async () => {
    if (formationsLoadingMore || formations.length >= formationsTotalCount) {
      return;
    }

    setFormationsLoadingMore(true);

    try {
      const nextOffset = formations.length;
      const response = await fetch(
        `/api/education/formations?${new URLSearchParams({
          q: deferredFormationSearch.trim(),
          region: selectedRegion === allFilterValue ? "" : selectedRegion,
          domain: selectedDomain === allFilterValue ? "" : selectedDomain,
          level: selectedLevel === allFilterValue ? "" : selectedLevel,
          offset: String(nextOffset),
          limit: "24",
        }).toString()}`,
      );
      const data = (await response.json()) as FormationSearchResponse;

      if (!response.ok || !data.ok) {
        throw new Error(data.error ?? `Formation search failed with status ${response.status}.`);
      }

      setFormations((current) => [...current, ...(data.formations ?? [])]);
      setFormationsTotalCount(data.totalCount ?? formationsTotalCount);
      setFormationsYear(data.year ?? formationsYear);
    } catch (loadMoreError) {
      setError(
        loadMoreError instanceof Error
          ? loadMoreError.message
          : "Impossible de charger plus de formations.",
      );
    } finally {
      setFormationsLoadingMore(false);
    }
  };

  const handleBackToCatalog = () => {
    window.history.pushState({}, "", `${window.location.pathname}${window.location.search}`);
    setSelectedFormationId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSendChatMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const prompt = chatInput.trim();
    if (!prompt || chatLoading) {
      return;
    }

    const nextMessages = [...chatMessages, { role: "user" as const, text: prompt }];
    setChatMessages(nextMessages);
    setChatInput("");
    setChatLoading(true);
    resetError();

    try {
      const response = await fetch("/api/chat/gemini", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: nextMessages,
          profile: {
            firstName: profile.firstName,
            schoolYear: profile.schoolYear,
            establishmentName: profile.establishmentName,
            establishmentCity: profile.establishmentCity,
            interestTags: profile.interestTags,
            interests: profile.interests,
            desiredCareerTags: profile.desiredCareerTags,
            desiredCareers: profile.desiredCareers,
          },
          formation: selectedFormationRecommendation
            ? {
                title: selectedFormationRecommendation.formation.title,
                institution: selectedFormationRecommendation.formation.institution,
                city: selectedFormationRecommendation.formation.city,
                region: selectedFormationRecommendation.formation.region,
                domain: selectedFormationRecommendation.formation.domain,
                level: selectedFormationRecommendation.formation.level,
                summary: selectedFormationRecommendation.formation.summary,
              }
            : null,
        }),
      });

      const data = (await response.json()) as {
        ok: boolean;
        reply?: string;
        error?: string;
      };

      if (!response.ok || !data.ok || !data.reply) {
        throw new Error(data.error ?? `Chat request failed with status ${response.status}.`);
      }

      setChatMessages((current) => [...current, { role: "model", text: data.reply! }]);
    } catch (chatError) {
      setError(
        chatError instanceof Error ? chatError.message : "Impossible de contacter le chatbot.",
      );
    } finally {
      setChatLoading(false);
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
                    onChange={(event) => handleSchoolYearChange(event.target.value)}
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
              <div className="academic-records">
                <p className="helper-text">
                  Renseigne tes notes sur 20. Pour le lycee, on demande 2 annees recentes.
                  Pour une licence ou un BUT, on demande 3 annees.
                </p>

                {academicRecordTemplate.map((recordTemplate) => {
                  const record = profile.academicRecords.find(
                    (item) => item.yearLabel === recordTemplate.yearLabel,
                  );

                  return (
                    <article className="grade-card" key={recordTemplate.yearLabel}>
                      <div className="grade-card-header">
                        <h3>{recordTemplate.yearLabel}</h3>
                        <span>Moyennes /20</span>
                      </div>

                      <div className="grade-grid">
                        {recordTemplate.subjects.map((subject) => (
                          <label key={`${recordTemplate.yearLabel}-${subject}`}>
                            {subject}
                            <input
                              inputMode="decimal"
                              onChange={(event) =>
                                handleAcademicGradeChange(
                                  recordTemplate.yearLabel,
                                  subject,
                                  event.target.value,
                                )
                              }
                              placeholder="14.5"
                              value={record?.grades[subject] ?? ""}
                            />
                          </label>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}

            {stepIndex === 3 ? (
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

            {stepIndex === 4 ? (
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
            <h1 className="workspace-title">
              {selectedFormationRecommendation ? "Fiche formation" : "Espace principal"}
            </h1>
          </div>
          <button className="ghost-button" disabled={loading} onClick={handleSignOut} type="button">
            Sign out
          </button>
        </div>

        {selectedFormationRecommendation ? (
          <section className="main-placeholder formations-layout">
            <button className="secondary-button inline-button detail-back-button" onClick={handleBackToCatalog} type="button">
              Retour au catalogue
            </button>

            <article className="placeholder-card formation-detail-hero">
              <p className="eyebrow">Fiche dediee</p>
              <div className="formation-detail-header">
                <div>
                  <h2>{selectedFormationRecommendation.formation.title}</h2>
                  <p className="formation-school">
                    {selectedFormationRecommendation.formation.institution} ·{" "}
                    {selectedFormationRecommendation.formation.city}
                  </p>
                </div>
                {selectedFormationRecommendation.score > 0 ? (
                  <span className="match-badge prominent">
                    {formatMatchScore(selectedFormationRecommendation.score)}
                  </span>
                ) : null}
              </div>

              <p className="formation-summary">{selectedFormationRecommendation.formation.summary}</p>
              <div className="formation-tags">
                <span>{selectedFormationRecommendation.formation.domain}</span>
                <span>{selectedFormationRecommendation.formation.level}</span>
                <span>{selectedFormationRecommendation.formation.mode}</span>
                <span>{selectedFormationRecommendation.formation.duration}</span>
                <span>{selectedFormationRecommendation.formation.region}</span>
              </div>
            </article>

            <section className="formation-detail-grid">
              <article className="placeholder-card formation-detail-card">
                <p className="eyebrow">Pourquoi pour ce profil</p>
                <h3>Pourquoi on te la propose</h3>
                <ul className="detail-list">
                  {(selectedFormationRecommendation.reasons.length > 0
                    ? selectedFormationRecommendation.reasons
                    : ["La fiche reste disponible meme sans signal fort, pour te laisser explorer d'autres pistes."]).map(
                    (reason) => (
                      <li key={reason}>{reason}</li>
                    ),
                  )}
                </ul>
              </article>

              <article className="placeholder-card formation-detail-card">
                <p className="eyebrow">Acces</p>
                <h3>Niveau et admission</h3>
                <p>{selectedFormationRecommendation.formation.admission}</p>
                <div className="detail-links">
                  {selectedFormationRecommendation.formation.sourceUrl ? (
                    <a
                      className="formation-link"
                      href={selectedFormationRecommendation.formation.sourceUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Voir la fiche officielle
                    </a>
                  ) : null}
                  {selectedFormationRecommendation.formation.establishmentUrl ? (
                    <a
                      className="secondary-button inline-button"
                      href={selectedFormationRecommendation.formation.establishmentUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Site de l'etablissement
                    </a>
                  ) : null}
                </div>
              </article>

              <article className="placeholder-card formation-detail-card">
                <p className="eyebrow">Au programme</p>
                <h3>Ce que tu vas travailler</h3>
                <ul className="detail-list">
                  {selectedFormationRecommendation.formation.highlights.map((highlight) => (
                    <li key={highlight}>{highlight}</li>
                  ))}
                </ul>
              </article>

              <article className="placeholder-card formation-detail-card">
                <p className="eyebrow">Debouches</p>
                <h3>Metiers ou suites possibles</h3>
                <ul className="detail-list">
                  {selectedFormationRecommendation.formation.careers.map((career) => (
                    <li key={career}>{career}</li>
                  ))}
                </ul>
              </article>

              <article className="placeholder-card formation-detail-card formation-map-card">
                <p className="eyebrow">Localisation</p>
                <h3>Ou se situe la formation</h3>
                <div className="map-frame">
                  <iframe
                    loading="lazy"
                    src={getOpenStreetMapEmbedUrl(
                      selectedFormationRecommendation.formation.latitude,
                      selectedFormationRecommendation.formation.longitude,
                    )}
                    title={`Carte de ${selectedFormationRecommendation.formation.institution}`}
                  />
                </div>
                <p className="map-caption">
                  {selectedFormationRecommendation.formation.institution} ·{" "}
                  {selectedFormationRecommendation.formation.city}
                </p>
                <a
                  className="formation-link"
                  href={getOpenStreetMapLink(
                    selectedFormationRecommendation.formation.latitude,
                    selectedFormationRecommendation.formation.longitude,
                  )}
                  rel="noreferrer"
                  target="_blank"
                >
                  Ouvrir dans OpenStreetMap
                </a>
              </article>
            </section>
          </section>
        ) : (
          <section className="main-placeholder formations-layout">
            <article className="placeholder-card formations-hero">
              <p className="eyebrow">Catalogue</p>
              <h2>{profile.firstName ? `Bonjour ${profile.firstName},` : "Bonjour,"} explore les formations.</h2>
              <p>
                {recommendedFormations.length > 0
                  ? `Je pousse d'abord les pistes qui collent a ${profileFocus}. Le tri reste modulable avec les filtres ci-dessous.`
                  : "Commence par chercher une formation, puis affine avec les filtres par region, domaine et niveau."}
              </p>
              {formationsYear ? <p className="helper-text">Source: cartographie Parcoursup {formationsYear}.</p> : null}

              {recommendedFormations.length > 0 ? (
                <div className="recommendation-strip" aria-label="Suggestions personnalisees">
                  {recommendedFormations.map(({ formation, score, reasons }) => (
                    <a
                      className="recommendation-card"
                      href={getFormationHash(formation.id)}
                      key={formation.id}
                      onClick={() => setFetchedFormationDetail(formation)}
                    >
                      <span className="match-badge">{formatMatchScore(score)}</span>
                      <strong>{formation.title}</strong>
                      <span>{formation.domain}</span>
                      <p>{reasons[0] ?? formation.summary}</p>
                    </a>
                  ))}
                </div>
              ) : null}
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
                <span>
                  {formationsLoading
                    ? "Chargement..."
                    : `${filteredFormations.length} affichee(s) sur ${formationsTotalCount} formation(s)`}
                </span>
                <button className="secondary-button inline-button" onClick={handleResetFilters} type="button">
                  Reinitialiser
                </button>
              </div>
            </section>

            <section className="formations-grid" aria-label="Liste des formations">
              {formationsLoading ? (
                <article className="placeholder-card formation-empty">
                  <h3>Chargement des formations...</h3>
                  <p>Je recupere les formations reelles et leurs etablissements.</p>
                </article>
              ) : filteredFormations.length > 0 ? (
                filteredFormations.map(({ formation, score, reasons }) => (
                  <article className="placeholder-card formation-card" key={formation.id}>
                    <div className="formation-card-top">
                      <span className="step-pill">{formation.domain}</span>
                      <div className="formation-card-badges">
                        <span className="formation-mode">{formation.mode}</span>
                        {score > 0 ? <span className="match-badge">{formatMatchScore(score)}</span> : null}
                      </div>
                    </div>
                    <h3>{formation.title}</h3>
                    <p className="formation-school">{formation.institution}</p>
                    <p className="formation-summary">{formation.summary}</p>
                    {reasons.length > 0 ? <p className="formation-guidance">{reasons[0]}</p> : null}
                    <div className="formation-tags">
                      <span>{formation.region}</span>
                      <span>{formation.city}</span>
                      <span>{formation.level}</span>
                      <span>{formation.duration}</span>
                    </div>
                    <a
                      className="formation-link"
                      href={getFormationHash(formation.id)}
                      onClick={() => setFetchedFormationDetail(formation)}
                    >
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

            {!formationsLoading && filteredFormations.length > 0 && filteredFormations.length < formationsTotalCount ? (
              <button
                className="secondary-button inline-button load-more-button"
                disabled={formationsLoadingMore}
                onClick={handleLoadMoreFormations}
                type="button"
              >
                {formationsLoadingMore ? "Chargement..." : "Afficher plus de formations"}
              </button>
            ) : null}
          </section>
        )}

        <section className={`chat-widget ${chatOpen ? "open" : ""}`} aria-label="Conseiller conversationnel">
          {chatOpen ? (
            <article className="placeholder-card chat-card floating">
              <div className="chat-card-header">
                <div>
                  <p className="eyebrow">Assistant</p>
                  <h2>Chat d'orientation</h2>
                </div>
                <div className="chat-header-actions">
                  <span className="chat-status">{chatLoading ? "Repond..." : "Gemini"}</span>
                  <button className="ghost-button chat-toggle-button" onClick={() => setChatOpen(false)} type="button">
                    Fermer
                  </button>
                </div>
              </div>

              <div className="chat-messages">
                {chatMessages.map((message, index) => (
                  <article
                    className={`chat-bubble ${message.role === "user" ? "user" : "model"}`}
                    key={`${message.role}-${index}-${message.text.slice(0, 24)}`}
                  >
                    <span className="chat-role">
                      {message.role === "user" ? "Toi" : "Assistant"}
                    </span>
                    <p>{message.text}</p>
                  </article>
                ))}
              </div>

              <form className="chat-form" onSubmit={handleSendChatMessage}>
                <label className="chat-field">
                  Ton message
                  <textarea
                    onChange={(event) => setChatInput(event.target.value)}
                    placeholder="Ex. est-ce que le BUT GEII me correspond avec mon profil ?"
                    rows={3}
                    value={chatInput}
                  />
                </label>
                <button className="primary-button inline-button" disabled={chatLoading || chatInput.trim().length === 0} type="submit">
                  {chatLoading ? "Envoi..." : "Envoyer"}
                </button>
              </form>

              {error ? <p className="feedback error">{translateFirebaseError(error)}</p> : null}
            </article>
          ) : (
            <button className="primary-button chat-launcher" onClick={() => setChatOpen(true)} type="button">
              Ouvrir le chat
            </button>
          )}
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
    hasCompletedAcademicRecords(profile.academicRecords, getAcademicRecordTemplate(profile.schoolYear)) &&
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

  if (!validateStep(3, profile)) {
    return 3;
  }

  return 4;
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
      return hasCompletedAcademicRecords(
        profile.academicRecords,
        getAcademicRecordTemplate(profile.schoolYear),
      );
    case 3:
      return profile.interestTags.length > 0 || profile.interests.trim().length > 0;
    case 4:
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

function normalizeAcademicRecords(value: unknown): AcademicRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is { yearLabel?: unknown; grades?: unknown } => typeof item === "object" && item !== null)
    .map((item) => ({
      yearLabel: typeof item.yearLabel === "string" ? item.yearLabel : "",
      grades:
        typeof item.grades === "object" && item.grades !== null
          ? Object.fromEntries(
              Object.entries(item.grades).map(([subject, grade]) => [subject, typeof grade === "string" ? grade : ""]),
            )
          : {},
    }))
    .filter((item) => item.yearLabel.trim().length > 0);
}

function getAcademicRecordTemplate(schoolYear: string): AcademicRecordTemplate[] {
  const stage = inferAcademicStage(schoolYear);

  switch (stage) {
    case "lycee":
      return [
        {
          yearLabel: "Annee N-1",
          subjects: ["Maths", "Français", "Anglais", "Physique-chimie", "SVT", "Histoire-géo"],
        },
        {
          yearLabel: "Annee en cours",
          subjects: ["Maths", "Français", "Anglais", "Physique-chimie", "SVT", "Specialite principale"],
        },
      ];
    case "bac-pro-cap":
      return [
        {
          yearLabel: "Annee N-1",
          subjects: ["Matiere technique", "Maths appliquees", "Français", "Anglais", "Gestion"],
        },
        {
          yearLabel: "Annee en cours",
          subjects: ["Matiere technique", "Maths appliquees", "Français", "Anglais", "Projet / atelier"],
        },
      ];
    case "bts":
      return [
        {
          yearLabel: "1re annee",
          subjects: ["Matiere coeur de cursus", "Maths / stats", "Français / expression", "Anglais", "Projet"],
        },
        {
          yearLabel: "2e annee",
          subjects: ["Matiere coeur de cursus", "Maths / stats", "Français / expression", "Anglais", "Projet"],
        },
      ];
    case "but-licence":
      return [
        {
          yearLabel: "1re annee",
          subjects: ["UE principale 1", "UE principale 2", "Maths / stats", "Anglais", "Projet / TP"],
        },
        {
          yearLabel: "2e annee",
          subjects: ["UE principale 1", "UE principale 2", "Maths / stats", "Anglais", "Projet / TP"],
        },
        {
          yearLabel: "3e annee",
          subjects: ["UE principale 1", "UE principale 2", "UE principale 3", "Anglais", "Memoire / projet"],
        },
      ];
    case "master":
      return [
        {
          yearLabel: "Master 1",
          subjects: ["UE principale 1", "UE principale 2", "Methodologie", "Anglais", "Projet"],
        },
        {
          yearLabel: "Master 2",
          subjects: ["UE principale 1", "UE principale 2", "Specialisation", "Anglais", "Memoire"],
        },
      ];
    case "college":
      return [
        {
          yearLabel: "Annee recente",
          subjects: ["Maths", "Français", "Anglais", "SVT", "Technologie", "Histoire-géo"],
        },
      ];
    default:
      return [
        {
          yearLabel: "Annee recente",
          subjects: ["Matiere principale", "Deuxieme matiere", "Anglais", "Projet"],
        },
      ];
  }
}

function syncAcademicRecords(
  currentRecords: AcademicRecord[],
  template: AcademicRecordTemplate[],
): AcademicRecord[] {
  return template.map((recordTemplate) => {
    const existingRecord = currentRecords.find((record) => record.yearLabel === recordTemplate.yearLabel);

    return {
      yearLabel: recordTemplate.yearLabel,
      grades: Object.fromEntries(
        recordTemplate.subjects.map((subject) => [subject, existingRecord?.grades[subject] ?? ""]),
      ),
    };
  });
}

function hasCompletedAcademicRecords(
  records: AcademicRecord[],
  template: AcademicRecordTemplate[],
) {
  if (template.length === 0) {
    return false;
  }

  return template.every((recordTemplate) => {
    const record = records.find((item) => item.yearLabel === recordTemplate.yearLabel);

    return (
      record !== undefined &&
      recordTemplate.subjects.every((subject) => (record.grades[subject] ?? "").trim().length > 0)
    );
  });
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

function inferAcademicStage(schoolYear: string): AcademicStage {
  const normalized = normalizeSearch(schoolYear);

  if (normalized.includes("college")) {
    return "college";
  }

  if (normalized.includes("bac pro") || normalized.includes("cap")) {
    return "bac-pro-cap";
  }

  if (normalized.includes("lycee")) {
    return "lycee";
  }

  if (normalized.includes("bts")) {
    return "bts";
  }

  if (normalized.includes("but") || normalized.includes("licence")) {
    return "but-licence";
  }

  if (normalized.includes("master")) {
    return "master";
  }

  return "general";
}

function scoreFormationForProfile(
  formation: Formation,
  profile: UserProfile,
): FormationRecommendation {
  const reasons: string[] = [];
  let score = 0;
  const academicStrengthTags = getAcademicStrengthTags(profile.academicRecords);

  const profileText = normalizeSearch(
    [
      profile.schoolYear,
      profile.establishmentType,
      profile.establishmentCity,
      profile.interestTags.join(" "),
      profile.interests,
      profile.desiredCareerTags.join(" "),
      profile.desiredCareers,
    ].join(" "),
  );

  const matchedKeywords = formation.keywords.filter((keyword) =>
    profileText.includes(normalizeSearch(keyword)),
  );

  if (matchedKeywords.length > 0) {
    score += Math.min(4, matchedKeywords.length + 1);
    reasons.push(`Tes interets pointent deja vers ${matchedKeywords.slice(0, 2).join(" et ")}.`);
  }

  const matchedCareers = formation.careers.filter((career) =>
    profileText.includes(normalizeSearch(career)),
  );

  if (matchedCareers.length > 0) {
    score += Math.min(4, matchedCareers.length + 1);
    reasons.push(`Cette formation peut t'emmener vers ${matchedCareers.slice(0, 2).join(" ou ")}.`);
  }

  if (
    academicStrengthTags.includes(normalizeSearch(formation.domain)) ||
    formation.keywords.some((keyword) => academicStrengthTags.includes(normalizeSearch(keyword)))
  ) {
    score += 2;
    reasons.push("Tes meilleures notes vont deja dans le sens de cette formation.");
  }

  const stage = inferAcademicStage(profile.schoolYear);

  if (formation.targetStages.includes(stage)) {
    score += 2;
    reasons.push(getStageReason(stage, formation.level));
  }

  if (
    profile.establishmentCity.trim().length > 0 &&
    normalizeSearch(profile.establishmentCity) === normalizeSearch(formation.city)
  ) {
    score += 1;
    reasons.push("La localisation est deja proche de ton etablissement actuel.");
  }

  if (
    formation.mode === "Alternance" &&
    ["bac-pro-cap", "bts", "lycee"].includes(stage)
  ) {
    score += 1;
    reasons.push("Le format alternance peut etre une bonne piste pour ton profil.");
  }

  return {
    formation,
    score,
    reasons: reasons.slice(0, 3),
  };
}

function getStageReason(stage: AcademicStage, level: string) {
  switch (stage) {
    case "college":
      return `C'est une piste coherente a garder en vue pour un parcours qui se prepare des maintenant vers ${level}.`;
    case "lycee":
      return `Le niveau ${level} correspond bien a une projection logique apres le lycee.`;
    case "bac-pro-cap":
      return `Le format ${level} peut rester accessible avec un parcours professionnel ou tres concret.`;
    case "bts":
      return `Cette poursuite vers ${level} est pertinente apres un BTS si tu veux continuer a monter en competence.`;
    case "but-licence":
      return `Le niveau ${level} colle bien a une poursuite d'etudes apres un BUT ou une licence.`;
    case "master":
      return `Cette formation s'insere bien dans une logique de specialisation de niveau master.`;
    default:
      return `Le niveau ${level} reste coherent avec ton parcours actuel.`;
  }
}

function buildProfileFocus(profile: UserProfile) {
  const signals = [
    profile.schoolYear,
    ...profile.interestTags.slice(0, 2),
    ...profile.desiredCareerTags.slice(0, 2),
  ].filter((value) => value.trim().length > 0);

  if (signals.length === 0) {
    return "ton profil";
  }

  if (signals.length === 1) {
    return signals[0];
  }

  return `${signals.slice(0, -1).join(", ")} et ${signals.at(-1)}`;
}

function getSelectedFormationIdFromHash() {
  if (typeof window === "undefined") {
    return null;
  }

  const match = window.location.hash.match(/^#formation\/(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function getFormationHash(formationId: string) {
  return `#formation/${formationId}`;
}

function formatMatchScore(score: number) {
  return `${Math.min(98, 45 + score * 6)}% compatible`;
}

function getOpenStreetMapEmbedUrl(latitude: number, longitude: number) {
  const delta = 0.045;
  const left = longitude - delta;
  const right = longitude + delta;
  const top = latitude + delta;
  const bottom = latitude - delta;

  return `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${latitude}%2C${longitude}`;
}

function getOpenStreetMapLink(latitude: number, longitude: number) {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=12/${latitude}/${longitude}`;
}

function getAcademicStrengthTags(records: AcademicRecord[]) {
  const strengths = new Set<string>();

  records.forEach((record) => {
    Object.entries(record.grades).forEach(([subject, value]) => {
      const grade = parseGrade(value);
      if (grade === null || grade < 13) {
        return;
      }

      const normalizedSubject = normalizeSearch(subject);

      if (
        /(math|stat|physique|technologie|informat|algorithm|data|reseaux)/.test(normalizedSubject)
      ) {
        strengths.add("informatique");
        strengths.add("ingenierie");
        strengths.add("sciences");
      }

      if (/(svt|biolog|chimie|sante|anatom|soin)/.test(normalizedSubject)) {
        strengths.add("sante");
        strengths.add("sciences");
        strengths.add("environnement");
      }

      if (/(design|art|image|animation|maquette|creation)/.test(normalizedSubject)) {
        strengths.add("design");
        strengths.add("art");
        strengths.add("architecture");
      }

      if (/(francais|expression|histoire|philo|redaction|droit)/.test(normalizedSubject)) {
        strengths.add("droit");
        strengths.add("psychologie");
      }

      if (/(gestion|commerce|marketing|economie|management|tourisme)/.test(normalizedSubject)) {
        strengths.add("commerce");
        strengths.add("tourisme");
      }

      if (/(anglais|langue|communication)/.test(normalizedSubject)) {
        strengths.add("tourisme");
        strengths.add("commerce");
      }
    });
  });

  return Array.from(strengths);
}

function parseGrade(value: string) {
  const normalized = value.replace(",", ".").trim();
  if (normalized.length === 0) {
    return null;
  }

  const grade = Number.parseFloat(normalized);
  return Number.isFinite(grade) ? grade : null;
}
