import React, { useState } from 'react';
import { BookOpen, Mic, PenTool, Headphones, Award, Activity, Loader2 } from 'lucide-react';
import { AppStage, ListeningData, ReadingData, AssessmentScores } from './types';
import { Button, Card } from './components';
import { ListeningModule, ReadingModule, WritingModule, SpeakingModule, ModuleCard } from './Assessment';
import { Dashboard } from './Dashboard';

export default function App() {
  const [stage, setStage] = useState<AppStage>(AppStage.LOGIN);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("Loading...");
  
  // Assessment State
  const [scores, setScores] = useState<AssessmentScores>({
    listening: null, reading: null, writing: null, speaking: null, overall: null
  });
  
  // Data Placeholders (Caching test data)
  const [listeningData, setListeningData] = useState<ListeningData | null>(null);
  const [readingData, setReadingData] = useState<ReadingData | null>(null);
  const [writingPrompt, setWritingPrompt] = useState<string>("");
  const [speakingPrompt, setSpeakingPrompt] = useState<string>("");

  // --- Handlers ---
  const handleLogin = () => {
    setIsLoading(true); setLoadingText("Authenticating...");
    setTimeout(() => { setIsLoading(false); setStage(AppStage.ONBOARDING); }, 1500);
  };

  const calculateOverall = (newScores: AssessmentScores) => {
    const validScores = [newScores.listening, newScores.reading, newScores.writing, newScores.speaking].filter(s => s !== null) as number[];
    if (validScores.length === 4) {
      const avg = validScores.reduce((a, b) => a + b, 0) / 4;
      return Math.round(avg * 2) / 2;
    }
    return null;
  };

  const finishSection = (section: keyof AssessmentScores, score: number) => {
    const updatedScores = { ...scores, [section]: score };
    updatedScores.overall = calculateOverall(updatedScores);
    setScores(updatedScores);
    setStage(AppStage.ASSESSMENT_HUB);
  };

  // --- Screens ---

  if (stage === AppStage.LOGIN) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-teal-900 flex flex-col items-center justify-center p-6 text-white relative overflow-hidden">
        <div className="z-10 max-w-md w-full text-center space-y-8">
          <div className="mx-auto w-20 h-20 bg-teal-500 rounded-3xl flex items-center justify-center shadow-2xl shadow-teal-500/50 transform rotate-3"><Award size={40} className="text-white" /></div>
          <div><h1 className="text-4xl font-bold">IELTS Prep AI</h1><p className="text-indigo-200 mt-2">Personal AI Mentor</p></div>
          <div className="bg-white/10 backdrop-blur-lg border border-white/10 p-8 rounded-3xl shadow-xl">
             <button onClick={handleLogin} className="w-full bg-white text-slate-900 hover:bg-slate-50 py-4 px-6 rounded-xl font-bold flex items-center justify-center gap-3 transition-transform hover:scale-105">
               Continue with Google
             </button>
          </div>
        </div>
      </div>
    );
  }

  if (stage === AppStage.ONBOARDING) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <Card className="max-w-2xl w-full text-center space-y-6">
          <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4"><Activity size={32} /></div>
          <h2 className="text-3xl font-bold text-slate-900">Let's check your level</h2>
          <p className="text-slate-600 text-lg">We need to assess your current skills to help you track your progress.</p>
          <Button onClick={() => setStage(AppStage.ASSESSMENT_HUB)} className="w-full">Start Assessment</Button>
        </Card>
      </div>
    );
  }

  // Modules
  if (stage === AppStage.ASSESSMENT_LISTENING) return <ListeningModule onComplete={(s) => finishSection('listening', s)} data={listeningData} setData={setListeningData} setIsLoading={setIsLoading} setLoadingText={setLoadingText} />;
  if (stage === AppStage.ASSESSMENT_READING) return <ReadingModule onComplete={(s) => finishSection('reading', s)} data={readingData} setData={setReadingData} setIsLoading={setIsLoading} setLoadingText={setLoadingText} />;
  if (stage === AppStage.ASSESSMENT_WRITING) return <WritingModule onComplete={(s) => finishSection('writing', s)} prompt={writingPrompt} setPrompt={setWritingPrompt} setIsLoading={setIsLoading} setLoadingText={setLoadingText} />;
  if (stage === AppStage.ASSESSMENT_SPEAKING) return <SpeakingModule onComplete={(s) => finishSection('speaking', s)} prompt={speakingPrompt} setPrompt={setSpeakingPrompt} setIsLoading={setIsLoading} setLoadingText={setLoadingText} />;

  // Hub
  if (stage === AppStage.ASSESSMENT_HUB) {
    const isComplete = scores.listening !== null && scores.reading !== null && scores.writing !== null && scores.speaking !== null;
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-4xl mx-auto space-y-8">
          <header className="mb-8"><h1 className="text-3xl font-bold text-slate-900">Assessment Hub</h1><p className="text-slate-600">Take tests to unlock your score.</p></header>
          <div className="grid md:grid-cols-2 gap-6">
            <ModuleCard title="Listening" icon={<Headphones />} score={scores.listening} color="bg-blue-500" onClick={() => setStage(AppStage.ASSESSMENT_LISTENING)} />
            <ModuleCard title="Reading" icon={<BookOpen />} score={scores.reading} color="bg-emerald-500" onClick={() => setStage(AppStage.ASSESSMENT_READING)} />
            <ModuleCard title="Writing" icon={<PenTool />} score={scores.writing} color="bg-amber-500" onClick={() => setStage(AppStage.ASSESSMENT_WRITING)} />
            <ModuleCard title="Speaking" icon={<Mic />} score={scores.speaking} color="bg-rose-500" onClick={() => setStage(AppStage.ASSESSMENT_SPEAKING)} />
          </div>
          <div className="flex justify-end pt-8">
             <Button disabled={!isComplete} onClick={() => setStage(AppStage.DASHBOARD)} className={!isComplete ? "opacity-50" : ""}>{isLoading ? <Loader2 className="animate-spin" /> : "Go to Dashboard"}</Button>
          </div>
        </div>
      </div>
    );
  }

  if (stage === AppStage.DASHBOARD) return <Dashboard scores={scores} />;

  return (
    <>
      {isLoading && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex flex-col items-center justify-center z-50 text-white">
          <Loader2 size={48} className="animate-spin mb-4" />
          <p className="text-lg font-medium animate-pulse">{loadingText}</p>
        </div>
      )}
    </>
  );
}