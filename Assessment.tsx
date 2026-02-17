import React, { useState, useEffect, useRef } from 'react';
import { Headphones, Square, Play, BookOpen, PenTool, Mic, CheckCircle } from 'lucide-react';
import { Card, Button, decodeAudio } from './components';
import * as Gemini from './services/geminiService';

// Pre-defined IELTS Speaking Part 2 Topics to ensure stability
const SPEAKING_TOPICS = [
    "Describe a book that you enjoyed reading because you had to think a lot.",
    "Describe a time when you helped a child.",
    "Describe a uniform you wear (at your school or work) or you have worn.",
    "Describe a difficult decision that you once made.",
    "Describe a useful website that you visit frequently.",
    "Describe a time when you received money as a gift.",
    "Describe a person who inspired you to do something interesting.",
    "Describe a memorable journey you have taken.",
    "Describe a skill that was difficult for you to learn."
];

interface ModuleProps {
    onComplete: (score: number) => void;
    data?: any;
    setData?: any;
    prompt?: string;
    setPrompt?: any;
    setIsLoading: (val: boolean) => void;
    setLoadingText: (val: string) => void;
}

export const ModuleCard = ({ title, icon, score, color, onClick }: any) => {
  const isDone = score !== null;
  return (
    <div 
      onClick={isDone ? undefined : onClick}
      className={`relative overflow-hidden rounded-2xl p-6 transition-all ${isDone ? 'bg-white border-2 border-slate-100 opacity-75' : 'bg-white border-2 border-slate-100 hover:border-indigo-500 cursor-pointer shadow-sm hover:shadow-md'}`}
    >
      <div className={`absolute top-0 right-0 p-4 opacity-10 ${isDone ? 'text-slate-500' : 'text-indigo-500'}`}>
        {React.cloneElement(icon, { size: 64 })}
      </div>
      <div className="flex items-center gap-4 mb-4">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white ${color}`}>
          {isDone ? <CheckCircle /> : icon}
        </div>
        <div>
          <h3 className="text-xl font-bold text-slate-900">{title}</h3>
          <p className="text-sm text-slate-500">{isDone ? 'Completed' : 'Not started'}</p>
        </div>
      </div>
      {isDone && (
        <div className="mt-4 pt-4 border-t border-slate-100">
           <span className="text-3xl font-bold text-slate-800">{score}</span>
           <span className="text-sm text-slate-400 font-medium uppercase ml-2">Band Score</span>
        </div>
      )}
    </div>
  )
};

export const ListeningModule = ({ onComplete, data, setData, setIsLoading, setLoadingText }: ModuleProps) => {
  const [currentQ, setCurrentQ] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [localAnswers, setLocalAnswers] = useState<number[]>([]);
  const [audioSource, setAudioSource] = useState<AudioBufferSourceNode | null>(null);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (!data && !initialized.current) {
      initialized.current = true;
      Gemini.getStaticListeningTest().then(res => {
        setData(res);
      });
    }
  }, [data, setData]);

  const stopAudio = () => {
      // Stop Web Audio API
      if (audioSource) {
          try { audioSource.stop(); } catch(e) {}
      }
      // Stop Browser Speech Synthesis
      window.speechSynthesis.cancel();
      setIsPlaying(false);
  };

  const playAudio = async () => {
    if (!data?.script) return;
    
    // Toggle off
    if (isPlaying) {
        stopAudio();
        return;
    }

    setIsPlaying(true);

    try {
        let ctx = audioContext;
        if (!ctx) {
            ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            setAudioContext(ctx);
        }

        // 1. Try playing cached buffer
        if (audioBuffer && ctx) {
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);
            source.start();
            setAudioSource(source);
            source.onended = () => setIsPlaying(false);
            return;
        }

        // 2. Try fetching from Gemini TTS
        const audioBase64 = await Gemini.generateSpeech(data.script);
        
        if (audioBase64 && ctx) {
            const arrayBuffer = decodeAudio(audioBase64);
            const decodedBuffer = await ctx.decodeAudioData(arrayBuffer);
            setAudioBuffer(decodedBuffer); // Cache it

            const source = ctx.createBufferSource();
            source.buffer = decodedBuffer;
            source.connect(ctx.destination);
            source.start();
            setAudioSource(source);
            source.onended = () => setIsPlaying(false);
        } else {
            // 3. Fallback to Browser TTS
            throw new Error("Gemini Audio failed or returned empty");
        }

    } catch (e) {
        console.warn("Falling back to native browser speech", e);
        const u = new SpeechSynthesisUtterance(data.script.replace(/\(.*\):/g, ''));
        u.lang = 'en-US';
        u.rate = 0.9;
        u.onend = () => setIsPlaying(false);
        u.onerror = () => setIsPlaying(false);
        window.speechSynthesis.speak(u);
    }
  };

  const next = () => {
    if (currentQ < (data?.questions.length || 0) - 1) {
      setCurrentQ(currentQ + 1);
    } else {
      stopAudio(); // Ensure audio stops when finishing
      let correct = 0;
      data.questions.forEach((q: any, i: number) => {
        if (localAnswers[i] === q.correctAnswer) correct++;
      });
      
      // Scoring Logic for 8 questions
      let band = 3.5;
      if (correct === 8) band = 9.0;
      else if (correct === 7) band = 8.0;
      else if (correct === 6) band = 7.0;
      else if (correct === 5) band = 6.0;
      else if (correct === 4) band = 5.0;
      else if (correct === 3) band = 4.5;
      
      onComplete(band);
    }
  };

  if (!data) return null;
  const question = data.questions[currentQ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col p-6">
      <Card className="max-w-2xl mx-auto w-full flex-1 flex flex-col">
        <div className="flex items-center justify-between mb-8 border-b border-slate-100 pb-4">
           <h2 className="text-2xl font-bold flex items-center gap-2"><Headphones className="text-teal-600" /> Listening Section</h2>
           <span className="bg-slate-100 px-3 py-1 rounded-full text-sm font-mono">Q{currentQ + 1}/{data.questions.length}</span>
        </div>
        <div className="mb-8 p-6 bg-slate-50 rounded-xl flex flex-col items-center justify-center gap-4 border-2 border-dashed border-slate-200">
           <div className={`w-16 h-16 rounded-full flex items-center justify-center cursor-pointer transition-all ${isPlaying ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-teal-100 text-teal-600 hover:scale-110'}`} onClick={playAudio}>
             {isPlaying ? <Square fill="currentColor" /> : <Play fill="currentColor" className="ml-1" />}
           </div>
           <p className="text-sm font-medium text-slate-500">{isPlaying ? "Playing Audio..." : "Click to start audio track"}</p>
        </div>
        <div className="space-y-6 mb-8">
           <p className="text-lg font-medium text-slate-800">{question.text}</p>
           <div className="space-y-3">
             {question.options.map((opt: string, idx: number) => (
               <div key={idx} onClick={() => { const na = [...localAnswers]; na[currentQ] = idx; setLocalAnswers(na); }} 
                 className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${localAnswers[currentQ] === idx ? 'border-teal-500 bg-teal-50 text-teal-800' : 'border-slate-100 hover:border-slate-300'}`}>
                 <div className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${localAnswers[currentQ] === idx ? 'border-teal-600' : 'border-slate-300'}`}>
                      {localAnswers[currentQ] === idx && <div className="w-3 h-3 bg-teal-600 rounded-full" />}
                    </div>
                    {opt}
                 </div>
               </div>
             ))}
           </div>
        </div>
        <div className="mt-auto flex justify-end">
           <Button onClick={next} disabled={localAnswers[currentQ] === undefined}>{currentQ === data.questions.length - 1 ? "Finish" : "Next"}</Button>
        </div>
      </Card>
    </div>
  );
};

export const ReadingModule = ({ onComplete, data, setData, setIsLoading, setLoadingText }: ModuleProps) => {
    const [currentQ, setCurrentQ] = useState(0);
    const [localAnswers, setLocalAnswers] = useState<number[]>([]);
    const initialized = useRef(false);

    useEffect(() => {
        if (!data && !initialized.current) {
            initialized.current = true;
            setIsLoading(true);
            setLoadingText("Generating Academic Reading Test (10 Questions)...");
            Gemini.generateReadingTest().then(res => { setData(res); setIsLoading(false); });
        }
    }, [data]);

    const handleAnswer = (optionIdx: number) => {
        const newAnswers = [...localAnswers];
        newAnswers[currentQ] = optionIdx;
        setLocalAnswers(newAnswers);
    };

    const next = () => {
        if (currentQ < (data?.questions.length || 0) - 1) {
            setCurrentQ(currentQ + 1);
        } else {
            let correct = 0;
            data.questions.forEach((q: any, i: number) => { if (localAnswers[i] === q.correctAnswer) correct++; });
            
            // Calculate Score based on 10 questions
            let band = 4.0;
            if (correct >= 9) band = 9.0;
            else if (correct === 8) band = 8.0;
            else if (correct === 7) band = 7.0;
            else if (correct === 6) band = 6.5;
            else if (correct === 5) band = 6.0;
            else if (correct === 4) band = 5.0;
            
            onComplete(band);
        }
    };

    if (!data) return null;
    const question = data.questions[currentQ];

    return (
        <div className="min-h-screen bg-slate-50 flex p-6 gap-6 h-screen">
            <Card className="w-1/2 overflow-y-auto h-full border-r-4 border-indigo-100">
                <h3 className="text-xl font-bold mb-4 text-indigo-900 sticky top-0 bg-white pb-4 border-b">Reading Passage</h3>
                <p className="leading-relaxed text-lg text-slate-700 font-serif whitespace-pre-wrap">{data.passage}</p>
            </Card>
            <Card className="w-1/2 flex flex-col">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold flex items-center gap-2"><BookOpen className="text-indigo-600" /> Questions</h2>
                    <span className="text-sm font-mono text-slate-400">Q{currentQ + 1} of {data.questions.length}</span>
                </div>
                <div className="flex-1">
                    <p className="text-lg font-medium text-slate-800 mb-6">{question.text}</p>
                    <div className="space-y-3">
                        {question.options.map((opt: string, idx: number) => (
                        <div key={idx} onClick={() => handleAnswer(idx)}
                            className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${localAnswers[currentQ] === idx ? 'border-indigo-500 bg-indigo-50 text-indigo-800' : 'border-slate-100 hover:border-slate-300'}`}>
                            {opt}
                        </div>
                        ))}
                    </div>
                </div>
                <div className="mt-6 flex justify-end">
                    <Button onClick={next} variant="secondary" disabled={localAnswers[currentQ] === undefined}>{currentQ === data.questions.length - 1 ? "Finish" : "Next"}</Button>
                </div>
            </Card>
        </div>
    )
}

export const WritingModule = ({ onComplete, prompt, setPrompt, setIsLoading, setLoadingText }: ModuleProps) => {
    const [essay, setEssay] = useState("");
    const initialized = useRef(false);

    useEffect(() => {
        if (!prompt && !initialized.current) {
            initialized.current = true;
            setIsLoading(true);
            setLoadingText("Generating Writing Topic...");
            Gemini.generateWritingPrompt().then(res => { setPrompt(res); setIsLoading(false); });
        }
    }, [prompt]);

    const submit = async () => {
        if (essay.length < 50) { alert("Please write at least 50 characters."); return; }
        setIsLoading(true); setLoadingText("AI is Grading your essay...");
        const result = await Gemini.evaluateWriting(prompt!, essay);
        setIsLoading(false); alert(`Graded! Feedback: ${result.feedback}`);
        onComplete(result.score);
    }

    return (
        <div className="min-h-screen bg-slate-50 p-6 flex flex-col">
            <Card className="max-w-4xl mx-auto w-full flex-1 flex flex-col">
                <div className="mb-6">
                    <h2 className="text-2xl font-bold flex items-center gap-2 mb-2"><PenTool className="text-amber-600" /> Writing Task 2</h2>
                    <div className="bg-amber-50 p-4 rounded-xl border border-amber-100 text-amber-900">
                        <span className="font-bold block mb-1">Topic:</span>{prompt || "Loading prompt..."}
                    </div>
                </div>
                <textarea className="flex-1 w-full p-4 border-2 border-slate-200 rounded-xl resize-none focus:outline-none focus:border-amber-500 font-serif text-lg leading-relaxed"
                    placeholder="Start typing your essay here..." value={essay} onChange={(e) => setEssay(e.target.value)} />
                <div className="mt-4 flex justify-between items-center">
                    <span className="text-slate-400 font-mono text-sm">{essay.split(/\s+/).filter(w => w.length > 0).length} words</span>
                    <Button onClick={submit} className="bg-amber-600 hover:bg-amber-700 shadow-amber-600/20">Submit for Grading</Button>
                </div>
            </Card>
        </div>
    )
}

export const SpeakingModule = ({ onComplete, prompt, setPrompt, setIsLoading, setLoadingText }: ModuleProps) => {
    const [isRecording, setIsRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
    const [recordingMimeType, setRecordingMimeType] = useState<string>("");
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const initialized = useRef(false);

    useEffect(() => {
        // We pick a random topic from our static list instantly
        if (!prompt && !initialized.current) {
            initialized.current = true;
            const randomTopic = SPEAKING_TOPICS[Math.floor(Math.random() * SPEAKING_TOPICS.length)];
            setPrompt(randomTopic);
        }
    }, [prompt, setPrompt]);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            // Determine a supported mime type for this browser
            let mimeType = 'audio/webm'; 
            if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
                mimeType = 'audio/webm;codecs=opus';
            } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
                mimeType = 'audio/mp4';
            }
            
            setRecordingMimeType(mimeType);

            const mediaRecorder = new MediaRecorder(stream, { mimeType });
            mediaRecorderRef.current = mediaRecorder;
            const chunks: BlobPart[] = [];
            
            mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
            mediaRecorder.onstop = () => { 
                const blob = new Blob(chunks, { type: mimeType }); 
                setAudioBlob(blob); 
            };
            
            mediaRecorder.start(); 
            setIsRecording(true);
        } catch (e) { 
            console.error(e);
            alert("Microphone access denied. Please allow microphone permissions in your browser settings."); 
        }
    };

    const submit = async () => {
        if (!audioBlob) return;
        setIsLoading(true); setLoadingText("AI Examiner is listening and grading your response...");
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
            const base64data = (reader.result as string).split(',')[1];
            // Pass the actual recorded mime type to Gemini
            const result = await Gemini.evaluateSpeaking(prompt!, base64data, recordingMimeType);
            setIsLoading(false); alert(`Graded! Feedback: ${result.feedback}`);
            onComplete(result.score);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
            <Card className="max-w-xl w-full text-center py-12">
                <div className="w-20 h-20 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-6"><Mic size={40} /></div>
                <h2 className="text-2xl font-bold mb-2">Speaking Part 2</h2>
                <div className="bg-slate-50 border border-slate-200 p-6 rounded-xl mb-8 mx-4 text-left shadow-sm">
                     <p className="font-semibold text-slate-500 text-xs uppercase mb-2">Describe the following:</p>
                     <p className="text-lg font-medium text-slate-800">{prompt || "Loading topic..."}</p>
                </div>
                {!audioBlob ? (
                    <button onClick={isRecording ? () => { if(mediaRecorderRef.current) { mediaRecorderRef.current.stop(); setIsRecording(false); } } : startRecording}
                        className={`w-24 h-24 rounded-full flex items-center justify-center transition-all ${isRecording ? 'bg-red-500 animate-pulse shadow-red-500/50 shadow-xl' : 'bg-rose-600 hover:bg-rose-700 shadow-xl shadow-rose-600/30'}`}>
                        {isRecording ? <Square fill="white" className="text-white" size={32} /> : <Mic className="text-white" size={32} />}
                    </button>
                ) : (
                    <div className="space-y-4">
                        <div className="bg-green-50 text-green-700 p-3 rounded-lg flex items-center justify-center gap-2"><CheckCircle size={18} /> Recording saved</div>
                        <div className="flex gap-4 justify-center"><Button variant="outline" onClick={() => setAudioBlob(null)}>Retry</Button><Button className="bg-rose-600 hover:bg-rose-700" onClick={submit}>Submit Analysis</Button></div>
                    </div>
                )}
                <p className="mt-6 text-slate-400 text-sm">{isRecording ? "Recording... Click to stop." : audioBlob ? "Ready to submit." : "Click to start recording."}</p>
            </Card>
        </div>
    )
}