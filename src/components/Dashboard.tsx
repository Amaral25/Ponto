import { useState, useEffect } from 'react';
import { User, signOut } from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  Timestamp,
  limit
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Clock, 
  MapPin, 
  LogOut, 
  Coffee, 
  Briefcase, 
  History as HistoryIcon,
  ChevronRight,
  User as UserIcon
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface TimeLog {
  id: string;
  type: 'entry' | 'lunch_start' | 'lunch_end' | 'exit';
  timestamp: Timestamp;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
}

export default function Dashboard({ user }: { user: User }) {
  const [logs, setLogs] = useState<TimeLog[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    
    // Get current location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => console.error('Geolocation error:', err)
      );
    }

    // Subscribe to logs
    const q = query(
      collection(db, 'timeLogs'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(10)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const logsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as TimeLog[];
      setLogs(logsData);
    });

    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, [user.uid]);

  const handlePunch = async (type: TimeLog['type']) => {
    setLoading(true);
    setError('');
    try {
      let punchLocation = null;
      if (navigator.geolocation) {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject);
        });
        punchLocation = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude
        };
      }

      await addDoc(collection(db, 'timeLogs'), {
        userId: user.uid,
        type,
        timestamp: Timestamp.now(),
        location: punchLocation
      });
    } catch (err: any) {
      setError('Erro ao bater ponto. Verifique sua conexão e permissões.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getPunchLabel = (type: string) => {
    switch (type) {
      case 'entry': return 'Entrada';
      case 'lunch_start': return 'Início Almoço';
      case 'lunch_end': return 'Fim Almoço';
      case 'exit': return 'Saída';
      default: return type;
    }
  };

  const getPunchIcon = (type: string) => {
    switch (type) {
      case 'entry': return <Briefcase className="w-5 h-5 text-emerald-600" />;
      case 'lunch_start': return <Coffee className="w-5 h-5 text-orange-500" />;
      case 'lunch_end': return <Clock className="w-5 h-5 text-blue-500" />;
      case 'exit': return <LogOut className="w-5 h-5 text-red-500" />;
      default: return <Clock className="w-5 h-5" />;
    }
  };

  return (
    <div className="max-w-lg mx-auto min-h-screen flex flex-col pb-20">
      {/* Header */}
      <header className="p-6 bg-white border-b border-neutral-100 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <img 
            src="https://atual-it.com.br/wp-content/themes/atualit/assets/img/logo-atualit.png" 
            alt="Atual IT" 
            className="h-8 object-contain"
            referrerPolicy="no-referrer"
          />
          <div className="w-px h-6 bg-neutral-200 mx-1" />
          <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
            <UserIcon className="w-6 h-6 text-emerald-700" />
          </div>
          <div>
            <h2 className="font-bold text-neutral-800 leading-tight">
              {user.displayName || user.email?.split('@')[0]}
            </h2>
            <p className="text-xs text-neutral-500 font-medium uppercase tracking-wider">Colaborador</p>
          </div>
        </div>
        <button 
          onClick={() => signOut(auth)}
          className="p-2 hover:bg-neutral-100 rounded-full transition-colors"
        >
          <LogOut className="w-5 h-5 text-neutral-400" />
        </button>
      </header>

      <main className="flex-1 p-6 space-y-8">
        {/* Clock Section */}
        <section className="text-center py-8">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="inline-block"
          >
            <div className="text-5xl font-mono font-bold tracking-tighter text-neutral-900">
              {format(currentTime, 'HH:mm:ss')}
            </div>
            <div className="text-neutral-500 mt-2 font-medium">
              {format(currentTime, "EEEE, d 'de' MMMM", { locale: ptBR })}
            </div>
          </motion.div>

          <div className="mt-4 flex items-center justify-center gap-2 text-sm text-neutral-400">
            <MapPin className="w-4 h-4" />
            {location ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}` : 'Obtendo localização...'}
          </div>
        </section>

        {/* Punch Actions */}
        <section className="grid grid-cols-2 gap-4">
          <PunchButton 
            label="Entrada" 
            icon={<Briefcase />} 
            color="emerald" 
            onClick={() => handlePunch('entry')} 
            disabled={loading}
          />
          <PunchButton 
            label="Almoço" 
            icon={<Coffee />} 
            color="orange" 
            onClick={() => handlePunch('lunch_start')} 
            disabled={loading}
          />
          <PunchButton 
            label="Retorno" 
            icon={<Clock />} 
            color="blue" 
            onClick={() => handlePunch('lunch_end')} 
            disabled={loading}
          />
          <PunchButton 
            label="Saída" 
            icon={<LogOut />} 
            color="red" 
            onClick={() => handlePunch('exit')} 
            disabled={loading}
          />
        </section>

        {error && (
          <p className="text-red-500 text-sm text-center bg-red-50 p-3 rounded-xl border border-red-100">
            {error}
          </p>
        )}

        {/* History Section */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-neutral-800 flex items-center gap-2">
              <HistoryIcon className="w-5 h-5 text-neutral-400" />
              Últimos Registros
            </h3>
            <button className="text-sm text-emerald-600 font-semibold">Ver todos</button>
          </div>

          <div className="space-y-3">
            <AnimatePresence mode="popLayout">
              {logs.map((log) => (
                <motion.div
                  key={log.id}
                  layout
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white p-4 rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div className="p-2 rounded-xl bg-neutral-50">
                      {getPunchIcon(log.type)}
                    </div>
                    <div>
                      <p className="font-bold text-neutral-800">{getPunchLabel(log.type)}</p>
                      <p className="text-xs text-neutral-400 font-medium">
                        {format(log.timestamp.toDate(), "HH:mm '•' d 'de' MMM", { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-300" />
                </motion.div>
              ))}
            </AnimatePresence>

            {logs.length === 0 && (
              <div className="text-center py-12 bg-neutral-50 rounded-3xl border-2 border-dashed border-neutral-200">
                <p className="text-neutral-400 text-sm">Nenhum registro hoje</p>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

function PunchButton({ label, icon, color, onClick, disabled }: any) {
  const colors: any = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100',
    orange: 'bg-orange-50 text-orange-700 border-orange-100 hover:bg-orange-100',
    blue: 'bg-blue-50 text-blue-700 border-blue-100 hover:bg-blue-100',
    red: 'bg-red-50 text-red-700 border-red-100 hover:bg-red-100'
  };

  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-col items-center justify-center p-6 rounded-3xl border transition-all gap-3 ${colors[color]} disabled:opacity-50`}
    >
      <div className="p-3 rounded-2xl bg-white shadow-sm border border-black/5">
        {icon}
      </div>
      <span className="font-bold text-sm">{label}</span>
    </motion.button>
  );
}
