import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { ArrowLeft, Check, Clock3, LogOut, MailCheck, ShieldCheck, UserRound, UserX, X } from 'lucide-react';
import { auth, db, firebaseConfigured } from './firebase';
import { clearOfflineAccessGrant, readOfflineAccessGrant, saveOfflineAccessGrant } from './offlineAccess';

type AccessState = 'pending' | 'approved' | 'rejected' | 'blocked' | 'error' | 'unverified' | 'admin';

interface AccessRequest {
  uid: string;
  email: string;
  displayName?: string;
  status: 'pending' | 'approved' | 'rejected' | 'blocked';
  createdAt?: unknown;
}

interface AuthUiContextValue {
  isAdmin: boolean;
  isOfflineAuthorized: boolean;
  offlineGrantExpiresAt: number | null;
  onOpenAdminPanel: () => void;
}

export const AuthUiContext = createContext<AuthUiContextValue>({
  isAdmin: false,
  isOfflineAuthorized: false,
  offlineGrantExpiresAt: null,
  onOpenAdminPanel: () => undefined,
});

function friendlyAuthError(error: unknown) {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code)
    : '';
  const messages: Record<string, string> = {
    'auth/email-already-in-use': 'Ya existe una cuenta con este correo. Inicia sesión.',
    'auth/invalid-email': 'Escribe un correo válido.',
    'auth/weak-password': 'La contraseña es demasiado débil. Usa al menos 6 caracteres.',
    'auth/invalid-credential': 'El correo o la contraseña no coinciden.',
    'auth/user-not-found': 'No encontramos una cuenta con ese correo.',
    'auth/wrong-password': 'La contraseña no coincide.',
    'auth/too-many-requests': 'Hubo muchos intentos. Espera unos minutos y vuelve a probar.',
    'auth/network-request-failed': 'No se pudo conectar. Revisa tu conexión e inténtalo otra vez.',
    'auth/operation-not-allowed': 'El ingreso con correo y contraseña todavía no está habilitado en Firebase.',
    'auth/unauthorized-domain': 'El dominio de TAN FX todavía no está autorizado en Firebase.',
  };
  return messages[code] || 'No se pudo completar la operación. Revisa los datos e inténtalo de nuevo.';
}

function AccessCard({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen overflow-y-auto bg-[#090c12] px-4 py-8 text-slate-100">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-lg items-center">
        <section className="w-full rounded-3xl border border-slate-700 bg-[#101725] p-6 shadow-2xl sm:p-8">
          {children}
        </section>
      </div>
    </main>
  );
}

function AccountScreen({ onAuth }: { onAuth: (user: User) => void }) {
  const [view, setView] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!auth) return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      if (view === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setMessage('Te enviamos un enlace para restablecer la contraseña.');
      } else if (view === 'register') {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) await updateProfile(credential.user, { displayName: name.trim() });
        await sendEmailVerification(credential.user);
        onAuth(credential.user);
      } else {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        onAuth(credential.user);
      }
    } catch (authError) {
      setError(friendlyAuthError(authError));
    } finally {
      setBusy(false);
    }
  };

  const switchView = (next: 'login' | 'register' | 'reset') => {
    setView(next);
    setError('');
    setMessage('');
  };

  return (
    <AccessCard>
      <div className="mb-7 text-center">
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl border border-cyan-400/40 bg-cyan-950/50 text-cyan-300">
          <ShieldCheck className="h-8 w-8" />
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">TAN FX</p>
        <h1 className="mt-2 text-2xl font-black">{view === 'register' ? 'Crear cuenta' : view === 'reset' ? 'Recuperar contraseña' : 'Iniciar sesión'}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          Crea una cuenta con correo y contraseña o entra con Google. El acceso a la consola se activa cuando Tan aprueba tu solicitud.
        </p>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">{error}</p>}
      {message && <p role="status" className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">{message}</p>}

      <form onSubmit={submit} className="space-y-4">
        {view === 'register' && (
          <label className="block text-sm font-semibold text-slate-300">
            Nombre
            <span className="mt-1.5 flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 focus-within:border-cyan-400">
              <UserRound className="h-4 w-4 text-slate-500" />
              <input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)}
                className="min-h-12 w-full bg-transparent text-base text-white outline-none" placeholder="Tu nombre" />
            </span>
          </label>
        )}
        <label className="block text-sm font-semibold text-slate-300">
          Correo electrónico
          <span className="mt-1.5 flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 focus-within:border-cyan-400">
            <span className="text-slate-500">@</span>
            <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)}
              className="min-h-12 w-full bg-transparent text-base text-white outline-none" placeholder="nombre@correo.com" />
          </span>
        </label>
        {view !== 'reset' && (
          <label className="block text-sm font-semibold text-slate-300">
            Contraseña
            <input required type="password" minLength={6} autoComplete={view === 'register' ? 'new-password' : 'current-password'}
              value={password} onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-white outline-none focus:border-cyan-400"
              placeholder="Mínimo 6 caracteres" />
          </label>
        )}
        <button disabled={busy} className="min-h-12 w-full rounded-xl border border-cyan-300 bg-cyan-500 px-4 font-black tracking-wide text-slate-950 transition hover:bg-cyan-300 disabled:cursor-wait disabled:opacity-60">
          {busy ? 'Un momento…' : view === 'register' ? 'CREAR CUENTA Y PEDIR ACCESO' : view === 'reset' ? 'ENVIAR ENLACE' : 'ENTRAR'}
        </button>
      </form>

      <div className="my-4 flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">
        <span className="h-px flex-1 bg-slate-800" /><span>o</span><span className="h-px flex-1 bg-slate-800" />
      </div>
      <button type="button" disabled={busy} onClick={async () => {
        if (!auth) return;
        setBusy(true); setError('');
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: 'select_account' });
          const credential = await signInWithPopup(auth, provider);
          onAuth(credential.user);
        } catch (authError) {
          const code = typeof authError === 'object' && authError !== null && 'code' in authError
            ? String((authError as { code?: unknown }).code) : '';
          if (code !== 'auth/popup-closed-by-user') setError(friendlyAuthError(authError));
        } finally {
          setBusy(false);
        }
      }} className="min-h-12 w-full rounded-xl border border-slate-600 bg-slate-900 px-4 font-bold text-slate-100 transition hover:border-slate-400 disabled:opacity-50">
        <span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-white font-black text-[#4285F4]">G</span>
        Continuar con Google
      </button>

      <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-3 text-sm">
        {view !== 'login' && <button onClick={() => switchView('login')} className="text-slate-300 underline underline-offset-4">Volver al inicio de sesión</button>}
        {view === 'login' && <button onClick={() => switchView('register')} className="text-cyan-300 underline underline-offset-4">Crear cuenta</button>}
        {view === 'login' && <button onClick={() => switchView('reset')} className="text-slate-400 underline underline-offset-4">Olvidé mi contraseña</button>}
      </div>
      <p className="mt-6 border-t border-slate-800 pt-4 text-center text-xs leading-5 text-slate-500">
        Si creas una cuenta con correo, verifica el enlace que te enviaremos. La solicitud quedará pendiente hasta que Tan la apruebe.
      </p>
    </AccessCard>
  );
}

function AccessMessage({ state, email, onRefresh, onLogout, busy, error }: {
  state: AccessState;
  email: string;
  onRefresh: () => void;
  onLogout: () => void;
  busy: boolean;
  error: string;
}) {
  const content: Record<AccessState, { icon: React.ReactNode; title: string; body: string }> = {
    pending: { icon: <Clock3 className="h-8 w-8" />, title: 'Solicitud pendiente', body: 'Recibimos tu solicitud. Tan debe aprobarla antes de que puedas abrir la consola.' },
    approved: { icon: <Check className="h-8 w-8" />, title: 'Acceso aprobado', body: 'Tu cuenta ya puede entrar a TAN FX.' },
    rejected: { icon: <UserX className="h-8 w-8" />, title: 'Solicitud rechazada', body: 'No se aprobó esta solicitud. Si crees que es un error, contacta a Tan.' },
    blocked: { icon: <ShieldCheck className="h-8 w-8" />, title: 'Acceso pausado', body: 'Esta cuenta no tiene acceso activo. Contacta a Tan si necesitas ayuda.' },
    error: { icon: <ShieldCheck className="h-8 w-8" />, title: 'No se pudo verificar el acceso', body: 'Revisa la conexión e inténtalo nuevamente. Si el problema sigue, contacta a Tan.' },
    unverified: { icon: <MailCheck className="h-8 w-8" />, title: 'Verifica tu correo', body: 'Abre el enlace que enviamos a tu correo y vuelve aquí para comprobarlo.' },
    admin: { icon: <ShieldCheck className="h-8 w-8" />, title: 'Panel de administración', body: 'Administra las solicitudes de acceso a TAN FX.' },
  };

  const current = content[state];
  return (
    <AccessCard>
      <div className="mb-5 flex justify-center text-cyan-300">{current.icon}</div>
      <h1 className="text-center text-2xl font-black">{current.title}</h1>
      <p className="mt-3 text-center text-sm leading-6 text-slate-400">{current.body}</p>
      {email && <p className="mt-3 break-all text-center text-sm text-slate-300">{email}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">{error}</p>}
      {state === 'unverified' && (
        <div className="mt-6 grid gap-3">
          <button onClick={onRefresh} disabled={busy} className="min-h-12 rounded-xl bg-cyan-500 px-4 font-bold text-slate-950 disabled:opacity-60">
            {busy ? 'Comprobando…' : 'YA VERIFIQUÉ MI CORREO'}
          </button>
          <button onClick={onRefresh} disabled={busy} className="min-h-10 text-sm text-cyan-300 underline underline-offset-4">Enviar otra vez el correo</button>
        </div>
      )}
      {state === 'error' && <button onClick={onRefresh} className="mt-6 min-h-12 w-full rounded-xl border border-slate-600 font-bold">Volver a intentar</button>}
      {state === 'pending' && <button onClick={onRefresh} className="mt-6 min-h-12 w-full rounded-xl border border-cyan-400/50 text-cyan-200 font-bold">Comprobar estado</button>}
      {state !== 'admin' && (
        <button onClick={onLogout} className="mt-5 flex w-full items-center justify-center gap-2 py-2 text-sm text-slate-400 hover:text-white">
          <LogOut className="h-4 w-4" /> Cerrar sesión
        </button>
      )}
    </AccessCard>
  );
}

function AdminAccessPanel({ onClose, onLogout }: { onClose: () => void; onLogout: () => void }) {
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState('');
  const [error, setError] = useState('');

  const loadRequests = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    setError('');
    try {
      const result = await getDocs(collection(db, 'tanfxAccess'));
      const next = result.docs.map((item) => ({ uid: item.id, ...item.data() } as AccessRequest));
      next.sort((a, b) => Number(a.status !== 'pending') - Number(b.status !== 'pending') || a.email.localeCompare(b.email));
      setRequests(next);
    } catch {
      setError('No se pudieron cargar las solicitudes. Revisa las reglas de Firestore.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadRequests(); }, [loadRequests]);

  const setStatus = async (request: AccessRequest, status: 'approved' | 'rejected') => {
    if (!db) return;
    setBusyUid(request.uid);
    setError('');
    try {
      await updateDoc(doc(db, 'tanfxAccess', request.uid), { status, updatedAt: serverTimestamp() });
      await loadRequests();
    } catch {
      setError('No se pudo guardar la decisión. Comprueba que las reglas de Firebase estén publicadas.');
    } finally {
      setBusyUid('');
    }
  };

  const pending = requests.filter((request) => request.status === 'pending').length;
  return (
    <div className="fixed inset-0 z-[200] overflow-y-auto bg-[#090c12] text-slate-100">
      <div className="mx-auto min-h-full max-w-4xl px-4 py-5 sm:px-8">
        <div className="mb-6 flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">TAN FX • Administración</p>
            <h1 className="mt-1 text-2xl font-black">Solicitudes de acceso</h1>
            <p className="mt-1 text-sm text-slate-400">{pending} pendiente{pending === 1 ? '' : 's'}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-700 px-3 text-sm font-bold"><ArrowLeft className="h-4 w-4" /> Consola</button>
            <button onClick={onLogout} aria-label="Cerrar sesión" className="grid h-10 w-10 place-items-center rounded-lg border border-slate-700 text-slate-300"><LogOut className="h-4 w-4" /></button>
          </div>
        </div>

        {error && <p role="alert" className="mb-4 rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">{error}</p>}
        {loading ? <p className="py-14 text-center text-slate-400">Cargando solicitudes…</p> : requests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 px-5 py-14 text-center text-slate-400">Todavía no hay solicitudes.</div>
        ) : (
          <div className="space-y-3">
            {requests.map((request) => (
              <article key={request.uid} className="flex flex-col gap-4 rounded-2xl border border-slate-700 bg-[#101725] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-all font-bold text-white">{request.displayName || 'Usuario TAN FX'}</p>
                  <p className="break-all text-sm text-slate-400">{request.email}</p>
                  <p className="mt-1 text-xs uppercase tracking-wider text-slate-500">{request.status}</p>
                </div>
                {request.status === 'pending' ? (
                  <div className="flex shrink-0 gap-2">
                    <button disabled={Boolean(busyUid)} onClick={() => void setStatus(request, 'approved')} className="flex min-h-10 items-center gap-2 rounded-lg border border-emerald-400/50 bg-emerald-950/40 px-3 text-sm font-bold text-emerald-200 disabled:opacity-50"><Check className="h-4 w-4" /> Aprobar</button>
                    <button disabled={Boolean(busyUid)} onClick={() => void setStatus(request, 'rejected')} className="flex min-h-10 items-center gap-2 rounded-lg border border-red-400/40 bg-red-950/30 px-3 text-sm font-bold text-red-200 disabled:opacity-50"><X className="h-4 w-4" /> Rechazar</button>
                  </div>
                ) : (
                  <div className="flex shrink-0 gap-2">
                    {request.status !== 'approved' && <button disabled={Boolean(busyUid)} onClick={() => void setStatus(request, 'approved')} className="min-h-10 rounded-lg border border-emerald-400/50 px-3 text-sm font-bold text-emerald-200 disabled:opacity-50">Dar acceso</button>}
                    {request.status !== 'rejected' && <button disabled={Boolean(busyUid)} onClick={() => void setStatus(request, 'rejected')} className="min-h-10 rounded-lg border border-red-400/40 px-3 text-sm font-bold text-red-200 disabled:opacity-50">Quitar acceso</button>}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AccessGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessState, setAccessState] = useState<AccessState>('error');
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOfflineAuthorized, setIsOfflineAuthorized] = useState(false);
  const [offlineGrantExpiresAt, setOfflineGrantExpiresAt] = useState<number | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [authRevision, setAuthRevision] = useState(0);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setError('');
      if (!nextUser) {
        setAccessState('error');
        setIsAdmin(false);
        setIsOfflineAuthorized(false);
        setOfflineGrantExpiresAt(null);
        setAdminOpen(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!user || !db) {
      setAccessState('error');
      setIsAdmin(false);
      return;
    }

    let active = true;
    let unsubscribeRequest: (() => void) | undefined;
    let unsubscribeAdmin: (() => void) | undefined;
    setBusy(false);
    setError('');
    setAccessState('pending');
    setIsOfflineAuthorized(false);
    setOfflineGrantExpiresAt(null);

    const applyOfflineGrant = () => {
      const grant = readOfflineAccessGrant(user.uid);
      if (grant) {
        if (active) {
          setIsAdmin(grant.role === 'admin');
          setIsOfflineAuthorized(true);
          setOfflineGrantExpiresAt(grant.expiresAt);
          setAccessState('approved');
          setError('');
        }
        return true;
      }
      if (active) {
        setIsAdmin(false);
        setIsOfflineAuthorized(false);
        setOfflineGrantExpiresAt(null);
        setAccessState('error');
        setError('No hay una autorización offline vigente. Conéctate a internet para volver a validar tu acceso. La autorización guardada dura hasta 30 días desde la última validación en línea.');
      }
      return false;
    };

    const applyRequestStatus = (status: unknown) => {
      if (!active) return;
      if (status === 'approved') {
        saveOfflineAccessGrant(user.uid, 'member');
        setIsAdmin(false);
        setIsOfflineAuthorized(false);
        setOfflineGrantExpiresAt(null);
        setAccessState('approved');
        setError('');
      } else if (status === 'rejected' || status === 'blocked' || status === 'pending') {
        clearOfflineAccessGrant(user.uid);
        setIsAdmin(false);
        setIsOfflineAuthorized(false);
        setOfflineGrantExpiresAt(null);
        setAccessState(status);
      } else {
        setAccessState('error');
        setError('El estado de tu solicitud no es válido.');
      }
    };

    const checkAccess = async () => {
      if (!user.emailVerified) {
        if (active) setAccessState('unverified');
        return;
      }

      try {
        // Only a server-confirmed decision refreshes the 30-day offline authorization.
        const adminRef = doc(db, 'users', user.uid);
        const adminSnapshot = await getDocFromServer(adminRef);
        const adminData = adminSnapshot.exists() ? adminSnapshot.data() : null;
        const currentIsAdmin = adminData?.status === 'approved' && adminData?.role === 'admin';
        if (active) setIsAdmin(Boolean(currentIsAdmin));

        if (currentIsAdmin) {
          saveOfflineAccessGrant(user.uid, 'admin');
          if (active) {
            setIsOfflineAuthorized(false);
            setOfflineGrantExpiresAt(null);
            setAccessState('approved');
          }
          unsubscribeAdmin = onSnapshot(adminRef, { includeMetadataChanges: true }, (snapshot) => {
            if (!active || snapshot.metadata.fromCache) return;
            const profile = snapshot.exists() ? snapshot.data() : null;
            if (profile?.status === 'approved' && profile?.role === 'admin') {
              saveOfflineAccessGrant(user.uid, 'admin');
            } else {
              clearOfflineAccessGrant(user.uid);
              setIsAdmin(false);
              setAccessState('blocked');
              setError('El acceso de administración fue actualizado. Vuelve a iniciar sesión si necesitas comprobar el nuevo estado.');
            }
          });
          return;
        }

        const requestRef = doc(db, 'tanfxAccess', user.uid);
        const existingRequest = await getDocFromServer(requestRef);
        if (!existingRequest.exists()) {
          await setDoc(requestRef, {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'Usuario',
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          applyRequestStatus('pending');
        } else {
          applyRequestStatus(existingRequest.data().status);
        }

        unsubscribeRequest = onSnapshot(requestRef, { includeMetadataChanges: true }, (snapshot) => {
          if (!active) return;
          if (snapshot.metadata.fromCache) {
            if (!navigator.onLine) applyOfflineGrant();
            return;
          }
          applyRequestStatus(snapshot.exists() ? snapshot.data().status : 'pending');
        }, () => {
          if (!active) return;
          if (!navigator.onLine) applyOfflineGrant();
          else {
            setAccessState('error');
            setError('No se pudo leer tu solicitud. Revisa la conexión o contacta a Tan.');
          }
        });
      } catch (accessError) {
        const code = typeof accessError === 'object' && accessError !== null && 'code' in accessError
          ? String((accessError as { code?: unknown }).code)
          : '';
        const networkFailure = !navigator.onLine || ['unavailable', 'deadline-exceeded', 'network-request-failed'].some((part) => code.includes(part));
        if (networkFailure) {
          applyOfflineGrant();
        } else if (active) {
          setAccessState('error');
          setError('No se pudo registrar o verificar tu solicitud. Revisa las reglas de Firebase.');
        }
      }
    };

    void checkAccess();
    return () => { active = false; unsubscribeRequest?.(); unsubscribeAdmin?.(); };
  }, [user, authRevision]);

  const logout = async () => {
    if (auth) await signOut(auth);
  };

  const refreshAccess = async () => {
    if (!auth?.currentUser) return;
    setBusy(true);
    setError('');
    try {
      await reload(auth.currentUser);
      const updatedUser = auth.currentUser;
      setUser(updatedUser);
      setAuthRevision((revision) => revision + 1);
      if (updatedUser && !updatedUser.emailVerified) await sendEmailVerification(updatedUser);
    } catch (refreshError) {
      setError(friendlyAuthError(refreshError));
    } finally {
      setBusy(false);
    }
  };

  if (!firebaseConfigured || !auth || !db) {
    return <AccessCard><h1 className="text-xl font-black">Falta configurar Firebase</h1><p className="mt-3 text-sm leading-6 text-slate-400">La autenticación de TAN FX aún no está conectada. Tan debe completar la configuración de Firebase y publicar las reglas de acceso.</p></AccessCard>;
  }

  if (!user) {
    return <AccountScreen onAuth={setUser} />;
  }

  if (accessState === 'unverified') {
    return <AccessMessage state="unverified" email={user.email || ''} onRefresh={() => void refreshAccess()} onLogout={() => void logout()} busy={busy} error={error} />;
  }

  if (accessState === 'pending' || accessState === 'rejected' || accessState === 'blocked' || accessState === 'error') {
    return <AccessMessage state={accessState} email={user.email || ''} onRefresh={() => void refreshAccess()} onLogout={() => void logout()} busy={busy} error={error} />;
  }

  return (
    <AuthUiContext.Provider value={{ isAdmin, isOfflineAuthorized, offlineGrantExpiresAt, onOpenAdminPanel: () => setAdminOpen(true) }}>
      {children}
      {isAdmin && (
        <>
          {adminOpen && <AdminAccessPanel onClose={() => setAdminOpen(false)} onLogout={() => void logout()} />}
        </>
      )}
    </AuthUiContext.Provider>
  );
}
