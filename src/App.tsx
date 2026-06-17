import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useEffect, useState, type FormEvent } from "react";

import "./App.css";
import { auth, db, googleProvider, hasFirebaseConfig } from "./lib/firebase";

export default function App() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setError(null);
    });

    return unsubscribe;
  }, []);

  const saveProfile = async (targetUser: User, nextDisplayName: string) => {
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

        await saveProfile(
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
      await saveProfile(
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
        signOutError instanceof Error ? signOutError.message : "Déconnexion impossible.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return (
      <main className="workspace-shell">
        <button className="ghost-button" disabled={loading} onClick={handleSignOut} type="button">
          Sign out
        </button>
      </main>
    );
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <p className="eyebrow">Study Guide</p>
        <h1>{mode === "login" ? "Se connecter" : "Créer un compte"}</h1>
        <p className="auth-copy">
          Une base propre pour construire l&apos;app de conseils d&apos;orientation et d&apos;études.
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
              Nom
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
              placeholder="Minimum 6 caractères"
              type="password"
              value={password}
            />
          </label>

          <button className="primary-button" disabled={loading || !hasFirebaseConfig} type="submit">
            {loading ? "Chargement..." : mode === "login" ? "Connexion" : "Créer mon compte"}
          </button>
        </form>

        <p className="auth-switch">
          {mode === "login" ? "Pas encore de compte ?" : "Déjà un compte ?"}
          {" "}
          <button
            className="link-button"
            onClick={() => {
              resetError();
              setMode(mode === "login" ? "register" : "login");
            }}
            type="button"
          >
            {mode === "login" ? "Créer un compte" : "Se connecter"}
          </button>
        </p>

        {error ? <p className="feedback error">{translateFirebaseError(error)}</p> : null}
      </section>
    </main>
  );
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
